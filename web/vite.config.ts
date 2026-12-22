import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { Plugin } from 'vite'
import { defineConfig, configDefaults } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { devGateDecision, gatedKind } from './src/site/devStudioGate'
import { STUDIO_TOKEN_COOKIE, studioDevToken } from './scripts/lib/studioToken.mjs'
import { reelRecorder } from './viteReelRecorder'

// 開發時也提供 /robots.txt(正式環境由 scripts/seo.mjs 在 build 時寫進 dist),內容來自同一份 src/seo/build.ts,每次請求即時產生。
// /sitemap.xml 由後端依資料庫產生,開發時不提供。
function seoDevFiles(): Plugin {
  return {
    name: 'seo-dev-files',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = req.url?.split('?')[0]
        if (path !== '/robots.txt') return next()
        try {
          const seo = await server.ssrLoadModule('/src/seo/build.ts')
          res.setHeader('Content-Type', 'text/plain; charset=utf-8')
          res.end(seo.robotsTxt())
        } catch (e) {
          next(e)
        }
      })
    },
  }
}

// 試聽語音頁(/materials/voice-samples):列出並提供 recordings/voice-samples/ 底下的 mp3(npm run voice -- --sample 的輸出)。
// 只在開發時存在、唯讀;recordings/ 不進版控,檔案只在本機。路徑限定在該資料夾內,/__studio/ 本身已由 devStudioGate 擋管理員。
function voiceSamples(): Plugin {
  const root = path.resolve(import.meta.dirname, 'recordings/voice-samples')
  const walk = (dir: string): string[] =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.mp3') ? [path.join(dir, e.name)] : []))
  return {
    name: 'voice-samples',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__studio/voice-samples', (req, res, next) => {
        if (req.method !== 'GET') return next()
        let rel: string
        try {
          rel = decodeURIComponent((req.url ?? '/').split('?')[0]).replace(/^\/+/, '')
        } catch {
          res.statusCode = 404 // 壞掉的網址編碼
          return void res.end()
        }
        if (!rel) {
          const files = fs.existsSync(root)
            ? walk(root).map((f) => ({ path: path.relative(root, f).split(path.sep).join('/'), bytes: fs.statSync(f).size, mtime: fs.statSync(f).mtimeMs }))
            : []
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.setHeader('Cache-Control', 'no-store')
          return void res.end(JSON.stringify({ files }))
        }
        const file = path.resolve(root, rel)
        if (!file.startsWith(root + path.sep) || !file.endsWith('.mp3') || !fs.existsSync(file)) {
          res.statusCode = 404
          return void res.end()
        }
        res.setHeader('Content-Type', 'audio/mpeg')
        res.setHeader('Cache-Control', 'no-store')
        fs.createReadStream(file).pipe(res)
      })
    },
  }
}

// 開發時也擋研發基地:向本機 Go server 確認登入的是不是管理員(判定條件與正式環境相同)。
// 例外:scripts/record-live.mjs 錄影時帶本機的 token(存在 node_modules/.cache,不進版控);
// 要在本機略過檢查時用 DEV_OPEN_STUDIO=1 npm run dev。

function devStudioGate(): Plugin {
  return {
    name: 'dev-studio-gate',
    apply: 'serve',
    configureServer(server) {
      if (process.env.DEV_OPEN_STUDIO === '1') {
        server.config.logger.warn('DEV_OPEN_STUDIO=1:研發基地不檢查權限')
        return
      }
      const token = studioDevToken(import.meta.dirname)
      server.middlewares.use(async (req, res, next) => {
        const url = req.url ?? '/'
        const kind = gatedKind(url.split('?')[0])
        if (!kind) return next()
        const cookie = req.headers.cookie ?? ''
        if (cookie.split(/;\s*/).includes(`${STUDIO_TOKEN_COOKIE}=${token}`)) return next()

        let status: number | null = null
        try {
          status = (await fetch('http://127.0.0.1:8190/api/admin/me', { headers: { cookie } })).status
        } catch {
          server.config.logger.warn('連不上 Go server(8190),無法確認研發基地的權限,先擋下', { timestamp: true })
        }
        const decision = devGateDecision(kind, status)
        if (decision === 'pass' || decision === 'shell') return next()
        res.setHeader('Cache-Control', 'no-store')
        if (decision === 'login') {
          res.statusCode = 302
          res.setHeader('Location', `/login?next=${encodeURIComponent(url)}`)
        } else {
          res.statusCode = 404
        }
        res.end()
      })
    },
  }
}

// 研發基地的內容(只有管理員能下載,見 server/cmd/server/static.go):輸出到 assets/internal/。
// src/record 是宣傳影片錄影頁與它專用的演員(/record,不屬於研發基地,同樣只有管理員能下載)。
// src/studio/interactive 是公開互動課程也會用到的引擎,不算內部內容。
const INTERNAL_MODULE = /\/src\/studio\/(?!interactive\/)|\/src\/record\/|\/src\/seo\/internalPages|\/src\/content\/live\/(lab|promo)\/|\/src\/live\/README\.md/
const isInternalChunk = (moduleIds: string[]) => moduleIds.some((id) => INTERNAL_MODULE.test(id))

// build 時確認內部內容沒有混進公開檔案;公開頁面誤引用內部模組時,與其默默外流或讓公開頁壞掉,不如讓 build 失敗。
function internalBundleGuard(): Plugin {
  return {
    name: 'internal-bundle-guard',
    apply: 'build',
    generateBundle(_, bundle) {
      const chunks = Object.values(bundle).flatMap((f) => (f.type === 'chunk' ? [f] : []))
      const leaked = chunks.filter((c) => !c.fileName.startsWith('assets/internal/') && isInternalChunk(c.moduleIds))
      if (leaked.length) this.error(`內部內容混進公開檔案:${leaked.map((c) => c.fileName).join(', ')}`)
      // 從入口靜態 import 得到的檔案每個訪客都要下載,不能放在受保護的路徑。
      const byName = new Map(chunks.map((c) => [c.fileName, c]))
      const seen = new Set<string>()
      const walk = (name: string) => {
        if (seen.has(name)) return
        seen.add(name)
        byName.get(name)?.imports.forEach(walk)
      }
      chunks.filter((c) => c.isEntry).forEach((c) => walk(c.fileName))
      const blocked = [...seen].filter((n) => n.startsWith('assets/internal/'))
      if (blocked.length) this.error(`公開入口依賴了內部檔案(可能有公開頁面 import 了 src/studio):${blocked.join(', ')}`)
      if (!chunks.some((c) => c.fileName.startsWith('assets/internal/StudioApp-'))) {
        this.error('找不到 assets/internal/StudioApp-*.js:研發基地沒有拆成獨立 chunk')
      }
      if (!chunks.some((c) => c.fileName.startsWith('assets/internal/RecordApp-'))) {
        this.error('找不到 assets/internal/RecordApp-*.js:/record 沒有拆成獨立 chunk')
      }
    },
  }
}

// 授權同意頁與練習頁(可撤銷授權)不能被嵌進 iframe;正式的靜態處理器也加同樣的標頭(server/cmd/server/static.go)
function noFraming(): Plugin {
  return {
    name: 'no-framing',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathname = req.url?.split('?')[0]
        if (pathname === '/connect/mcp' || pathname === '/practice/git') {
          res.setHeader('X-Frame-Options', 'DENY')
          res.setHeader('Content-Security-Policy', "frame-ancestors 'none'")
        }
        next()
      })
    },
  }
}


// 腳本草稿只存在正式機:開發站的草稿清單(/api/admin/script-drafts)與所有腳本(/api/scripts/…,一律加 ?draft=1)轉發到 evoleap.io,
// 帶 evoleap CLI 登入的 token(先 evoleap login;存放位置同 server/cmd/evoleap/token.go,依主機網址的 SHA-256 分檔)。
// 不轉送本機 cookie;沒有 token 時正式機回 401,草稿就是讀不到。
const DRAFT_API = process.env.DRAFT_API || 'https://evoleap.io'
function cliToken(): string {
  const dir =
    process.platform === 'darwin'
      ? path.join(os.homedir(), 'Library/Application Support')
      : process.platform === 'win32'
        ? (process.env.APPDATA ?? '')
        : (process.env.XDG_CONFIG_HOME ?? path.join(os.homedir(), '.config'))
  const file = path.join(dir, 'evoleap', 'token-' + crypto.createHash('sha256').update(DRAFT_API).digest('hex'))
  try {
    return fs.readFileSync(file, 'utf8').trim()
  } catch {
    return ''
  }
}
// 啟動時就沒有 token(沒登入過)就不轉發,維持讀本機 8190,免得整個開發站讀不到腳本;登入後要重開 dev server
const draftEnabled = cliToken() !== ''
if (!draftEnabled) console.warn('[draft-proxy] 沒有 evoleap CLI 登入 token,腳本與草稿讀本機資料庫;evoleap login 後重開 dev server 才會改讀正式機')
const draftProxy = {
  target: DRAFT_API,
  changeOrigin: true,
  secure: true,
  configure: (proxy: { on: (ev: string, fn: (req: { removeHeader: (k: string) => void; setHeader: (k: string, v: string) => void }) => void) => void }) => {
    proxy.on('proxyReq', (req) => {
      req.removeHeader('cookie')
      const t = cliToken()
      if (t) req.setHeader('Authorization', 'Bearer ' + t)
      else console.warn('[draft-proxy] 找不到 evoleap CLI 登入 token(先跑 evoleap login),正式機會拒絕草稿請求')
    })
  },
}

// 開發時 /api 轉發到本機 Go server(go run ./cmd/server,預設 :8190),
// 正式環境前端由 Go server 以 go:embed 提供,同源不需要 proxy。
export default defineConfig({
  plugins: [react(), noFraming(), seoDevFiles(), devStudioGate(), voiceSamples(), reelRecorder(), internalBundleGuard()],
  build: {
    rollupOptions: {
      output: {
        chunkFileNames: (chunk) =>
          isInternalChunk(chunk.moduleIds) ? 'assets/internal/[name]-[hash].js' : 'assets/[name]-[hash].js',
        assetFileNames: (asset) =>
          asset.names.some((n) => n.startsWith('StudioApp') || n.startsWith('RecordApp') || n.startsWith('RecordPage') || n.startsWith('PromoPlayer')) ? 'assets/internal/[name]-[hash][extname]' : 'assets/[name]-[hash][extname]',
      },
    },
  },
  server: {
    // 5190/8190:避開其他本機專案常用的 5173-5179、8080-8082;
    // strictPort 讓 port 被占用時直接報錯,不會默默換 port 造成 proxy 對不上。
    port: 5190,
    strictPort: true,
    // 預設只聽本機。要從 Tailscale 上的其他裝置連(例如用手機測旁白):npm run dev:tailscale,
    // 只綁在這台機器的 Tailscale IP,區網上的其他人連不到(dev server 有寫檔的端點,不開放給區網)。
    host: process.env.DEV_HOST || 'localhost',
    // 用 MagicDNS 名稱(xxx.tailnet.ts.net)連時,Vite 預設會擋掉不認得的 Host
    allowedHosts: ['.ts.net'],
    // src/studio/docs/registry.ts 以 ?raw 讀取 web/ 外層的 Markdown 文件,dev server 需放行上一層目錄。
    fs: {
      allow: ['..'],
      // 放行整個 repo 之後,本機資料庫與研發基地的 token 也會被讀走(連得到開發站的人用 /@fs/… 就能下載),要另外擋。
      // 設了 deny 會取代 Vite 的預設清單,前六項是預設值
      deny: ['.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '**/.git/**', '.npmrc', '.yarnrc.yml', '*.db', '*.db-*', '*.db.*', 'studio-dev-token'],
    },
    // 產生旁白語音(npm run voice、mix)時每段都會改寫 .voice.json / .mix.json,不忽略的話頁面會一直重新載入;
    // 改過的語音設定要重開 dev server 才會讀到
    // 旁白與章節音軌清單(產生時會大量改寫)、錄影輸出、Blender 渲染圖與場景檔、建置輸出都不是模組,不用監聽
    watch: { ignored: ['**/*.voice.json', '**/*.mix.json', '**/recordings/**', '**/art/**/renders/**', '**/test-results/**'] },
    // 遠端 MCP 與 OAuth 要保留瀏覽器／工具用的 Host(changeOrigin: false):伺服器用它組網址、比對 Origin。
    // 所以在 dev server 上,MCP 網址就是 http://localhost:5190/mcp。比 /api 長的前綴要寫在前面。
    proxy: {
      '/api/oauth': { target: 'http://127.0.0.1:8190', changeOrigin: false },
      '^/mcp$': { target: 'http://127.0.0.1:8190', changeOrigin: false },
      '/oauth/': { target: 'http://127.0.0.1:8190', changeOrigin: false },
      '/.well-known/': { target: 'http://127.0.0.1:8190', changeOrigin: false },
      ...(draftEnabled ? { '/api/admin/script-drafts': draftProxy } : {}),
      // 腳本一律讀正式機,有草稿就是草稿(不論網址有沒有 ?draft=1);沒有草稿的照已發布版本
      ...(draftEnabled ? { '^/api/scripts/': { ...draftProxy, rewrite: (p: string) => (/[?&]draft=1/.test(p) ? p : p + (p.includes('?') ? '&' : '?') + 'draft=1') } } : {}),
      '/api': 'http://127.0.0.1:8190',
    },
  },
  // 單元測試(npm test):src 內的 *.test.ts(x);E2E 測試在 e2e/,由 Playwright 執行。
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    // 研發基地(/studio)的項目不測;interactive、practice 是學員的單課頁在用的,照測
    exclude: [...configDefaults.exclude, 'src/studio/!(interactive|practice)/**'],
  },
})
