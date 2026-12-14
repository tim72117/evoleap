// 「錄 Reel」頁(/materials/reel)的後端:只在本機開發站存在(apply: 'serve'),不進正式建置。
// 用現成的 scripts/record-live.mjs(--aspect portrait)把 promo 腳本錄成 1080×1920 mp4,一次只跑一個。
// 開發站可能經 tailscale 對外,所以只接受本機直接連(loopback、Host 與 Origin 都是 localhost/127.0.0.1、沒經過代理)。
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import path from 'node:path'
import type { Plugin } from 'vite'
import type { ReelJob, ReelSource as Source } from './src/studio/materials/reelTypes'

const BASE = '/__studio/reel'
const SOURCES: Record<Source, string> = { local: 'http://localhost:8190', prod: 'https://evoleap.io' }

const SCRIPT_PATH = /^[a-z0-9_-]+(\/[a-z0-9_.-]+)*\.json$/
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1'])
const LOG_LINES = 8

// 放在 globalThis:改 vite.config 時 dev server 在同一個程序裡重啟,進行中的錄製與「一次一個」的限制要留著
const state = globalThis as typeof globalThis & { __reelJob?: ReelJob }

/** 從使用者貼的內容取出腳本路徑。只解析字串,不會連到那個網址 */
function scriptOf(input: string): string {
  let text = input.trim()
  if (!text) throw new Error('請貼上宣傳片預覽網址,或腳本路徑(例如 promo/xxx.json)')
  if (/^https?:\/\//i.test(text) || text.includes('?') || text.includes('/materials/')) {
    let url: URL
    try {
      url = new URL(/^https?:\/\//i.test(text) ? text : `http://${text}`)
    } catch {
      throw new Error('看不懂這個網址')
    }
    const script = url.searchParams.get('script')
    if (url.pathname.replace(/\/+$/, '') !== '/materials/promo' || !script) {
      throw new Error('只支援本專案的宣傳片預覽網址(路徑是 /materials/promo?script=…),不支援下載 FB 等外部影片')
    }
    text = script.trim()
  }
  if (!SCRIPT_PATH.test(text) || text.includes('..') || text.startsWith('-') || /\.(voice|mix)\.json$/.test(text)) {
    throw new Error(`認不得的腳本路徑:${text.slice(0, 120)}(要像 promo/xxx.json,只能用小寫英數、-、_、.)`)
  }
  return text
}

const hostnameOf = (value: string): string | null => {
  try {
    return new URL(value).hostname
  } catch {
    return null
  }
}

function isLocalRequest(req: IncomingMessage): boolean {
  const addr = req.socket.remoteAddress ?? ''
  if (addr !== '::1' && !addr.replace(/^::ffff:/, '').startsWith('127.')) return false
  // tailscale serve 等代理也是從本機連進來,靠它加的標頭擋掉
  if (Object.keys(req.headers).some((h) => h === 'forwarded' || h.startsWith('x-forwarded-') || h.startsWith('tailscale-'))) return false
  if (!LOCAL_HOSTS.has(hostnameOf(`http://${req.headers.host ?? ''}`) ?? '')) return false
  const { origin } = req.headers
  // 同源的 GET(含 <video>)不帶 Origin;會改狀態的請求一定要帶
  if (origin === undefined) return req.method === 'GET' || req.method === 'HEAD'
  return LOCAL_HOSTS.has(hostnameOf(origin) ?? '')
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}

export function reelRecorder(): Plugin {
  const web = import.meta.dirname
  const out = path.join(web, 'recordings/promo')

  const outputs = () =>
    fs.existsSync(out)
      ? fs
          .readdirSync(out, { withFileTypes: true })
          .filter((e) => e.isFile() && /\.(mp4|srt)$/.test(e.name))
          .map((e) => e.name)
      : []

  function listFiles() {
    const names = new Set(outputs())
    const job = state.__reelJob
    // 錄製中的那支還沒寫完,先不列
    const busy = job?.status === 'running' ? `${path.basename(job.script, '.json')}.portrait.mp4` : null
    return [...names]
      .filter((n) => n.endsWith('.mp4') && n !== busy)
      .map((name) => {
        const stat = fs.statSync(path.join(out, name))
        const srt = name.replace(/\.mp4$/, '.srt')
        return { name, bytes: stat.size, mtime: stat.mtimeMs, srt: names.has(srt) ? srt : null }
      })
      .sort((a, b) => b.mtime - a.mtime)
  }

  function start(script: string, source: Source, devUrl: string): ReelJob {
    const job: ReelJob = { status: 'running', script, source, log: [], startedAt: Date.now() }
    state.__reelJob = job
    // 參數陣列、不經 shell
    const child = spawn(process.execPath, ['scripts/record-live.mjs', script, '--aspect', 'portrait', '--api', SOURCES[source], '--url', devUrl], {
      cwd: web,
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 30 * 60_000,
    })
    let lastError = ''
    let partial = ''
    const push = (line: string) => {
      if (!line) return
      if (line.startsWith('錯誤:')) lastError = line.slice(3)
      const mp4 = line.match(/^輸出:recordings\/promo\/(.+\.mp4)$/)
      if (mp4) job.mp4 = mp4[1]
      const srt = line.match(/^字幕:recordings\/promo\/(.+\.srt)$/)
      if (srt) job.srt = srt[1]
      // 進度是用 \r 覆寫同一行,只留最新的一行
      if (line.startsWith('進度') && job.log.at(-1)?.startsWith('進度')) job.log.pop()
      job.log = [...job.log, line].slice(-LOG_LINES)
    }
    const onData = (chunk: string) => {
      const parts = (partial + chunk).split(/[\r\n]+/)
      partial = parts.pop() ?? ''
      for (const p of parts) push(p.trim())
      // 進度行後面沒有換行,直接收下
      if (partial.startsWith('進度')) {
        push(partial.trim())
        partial = ''
      }
    }
    for (const stream of [child.stdout, child.stderr]) {
      stream.setEncoding('utf8')
      stream.on('data', onData)
    }
    const finish = (error?: string) => {
      if (job.status !== 'running') return
      job.status = error ? 'error' : 'done'
      job.error = error
      job.endedAt = Date.now()
    }
    child.on('error', (e) => finish(`無法啟動錄製工具:${e.message}`))
    child.on('close', (code, signal) => {
      push(partial.trim())
      if (code === 0 && job.mp4) finish()
      else finish(lastError || (signal ? `錄製被中斷(${signal})` : `錄製失敗(結束碼 ${code}),請看下面的輸出`))
    })
    return job
  }

  function serveFile(req: IncomingMessage, res: ServerResponse, name: string, download: boolean) {
    // 只能是資料夾裡既有的檔名,不拿請求內容組路徑
    if (!outputs().includes(name)) return send(res, 404, { error: '沒有這個檔案' })
    const file = path.join(out, name)
    const { size } = fs.statSync(file)
    res.setHeader('Content-Type', name.endsWith('.mp4') ? 'video/mp4' : 'application/x-subrip; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Accept-Ranges', 'bytes')
    if (download) res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(name)}`)
    // 影片拖曳進度需要 Range(Safari 播放也需要)
    const range = req.headers.range?.match(/^bytes=(\d*)-(\d*)$/)
    let start = 0
    let end = size - 1
    if (range && (range[1] || range[2])) {
      if (range[1]) {
        start = Number(range[1])
        if (range[2]) end = Math.min(Number(range[2]), end)
      } else start = Math.max(0, size - Number(range[2]))
      if (start > end) {
        res.statusCode = 416
        res.setHeader('Content-Range', `bytes */${size}`)
        return void res.end()
      }
      res.statusCode = 206
      res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`)
    }
    res.setHeader('Content-Length', String(Math.max(0, end - start + 1)))
    if (req.method === 'HEAD' || size === 0) return void res.end()
    fs.createReadStream(file, { start, end }).pipe(res)
  }

  return {
    name: 'reel-recorder',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(BASE, (req, res) => {
        if (!isLocalRequest(req)) return send(res, 403, { error: '只能在這台電腦上用 http://localhost 開啟時使用' })
        const url = new URL(req.url ?? '/', 'http://localhost')
        const read = req.method === 'GET' || req.method === 'HEAD'

        if (url.pathname.startsWith('/file/') && read) {
          let name: string
          try {
            name = decodeURIComponent(url.pathname.slice('/file/'.length))
          } catch {
            return send(res, 404, { error: '沒有這個檔案' })
          }
          return serveFile(req, res, name, url.searchParams.has('download'))
        }
        if (url.pathname !== '/') return send(res, 404, { error: '沒有這個端點' })
        if (read) return send(res, 200, { job: state.__reelJob ?? null, files: listFiles() })
        if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json')) return send(res, 405, { error: '只接受 POST JSON' })

        let raw = ''
        req.setEncoding('utf8')
        req.on('data', (chunk) => {
          raw += chunk
          if (raw.length > 4096) req.destroy()
        })
        req.on('end', () => {
          try {
            const body = JSON.parse(raw) as { input?: unknown; source?: unknown }
            const script = scriptOf(String(body.input ?? ''))
            const source: Source = body.source === 'prod' ? 'prod' : 'local'
            if (state.__reelJob?.status === 'running') return send(res, 409, { error: `正在錄 ${state.__reelJob.script},等它完成再錄下一支` })
            const port = req.socket.localPort
            send(res, 202, { job: start(script, source, `http://localhost:${port}`) })
          } catch (e) {
            send(res, 400, { error: e instanceof Error ? e.message : String(e) })
          }
        })
      })
    },
  }
}
