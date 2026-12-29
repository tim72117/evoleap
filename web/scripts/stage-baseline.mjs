#!/usr/bin/env node
// stage-baseline.mjs — 舊課畫面基準:重構舞台前先 capture,之後每一階段 compare,證明畫面沒變。
//
//   node scripts/stage-baseline.mjs capture            抓腳本快照 + 建基準
//   node scripts/stage-baseline.mjs compare            用快照重畫,和基準比(DOM + 像素);有差異結束碼 1
//   預設只跑上架課程的腳本(publishedScripts:訪客看得到的單課 + 課程簡介影片,不含兒童課);--all 跑資料庫全部腳本(capture 才看這兩個)
//         --list-url(上架清單從哪讀,預設正式站 https://evoleap.io;只做不帶憑證的公開 GET)
//   選項:--only 字串(只跑路徑含它的腳本,逗號分隔多個)、--jobs N(預設 6)、--url(dev server,預設 http://localhost:5190)、
//        --inject-css "…"(compare 時在瀏覽器端加樣式,驗證工具抓得到差異;不改原始碼)
//
// 只讀:瀏覽器裡非 GET 的請求一律中斷;/api 與站外的 GET 第一次抓下來存進快照,之後都用快照(腳本在資料庫改了不影響比對)。
// 固定的雜訊(這些就是基準看不到的):Math.random 固定種子;時鐘凍結(每個時間點固定推進 500ms);
// CSS 動畫與過渡在截圖時快轉到終點/歸零;Vite 的 HMR 連線切掉;數字只留三位小數;will-change 一律關掉;
// Chrome 用軟體繪圖(CHROME_ARGS);很小的像素雜訊不算(NOISE)。
// capture 每個版面畫兩次(base、base-alt,符合任一份就算一樣);compare 有差異的版面重畫 RETRIES 次,每次都不同才報。
// 輸出:node_modules/.cache/stage-baseline/{snapshot,base,current}/、report.txt
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import zlib from 'node:zlib'
import { chromium } from '@playwright/test'
import { STUDIO_TOKEN_COOKIE, studioDevToken } from './lib/studioToken.mjs'

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ROOT = path.join(WEB, 'node_modules/.cache/stage-baseline')
const SNAP = path.join(ROOT, 'snapshot')
const LAYOUTS = {
  'flat-desktop': { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 0.75 },
  'flat-mobile': { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 },
  landscape: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 0.5 },
  portrait: { viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 0.5 },
}

const argv = process.argv.slice(2)
const mode = argv[0]
const opt = (name, def) => {
  const i = argv.indexOf(`--${name}`)
  return i >= 0 ? argv[i + 1] : def
}
if (mode !== 'capture' && mode !== 'compare') {
  console.error('用法:node scripts/stage-baseline.mjs capture|compare [--all] [--list-url URL] [--only 字串] [--jobs N] [--url URL] [--inject-css CSS]')
  process.exit(2)
}
const BASE_URL = opt('url', 'http://localhost:5190').replace(/\/$/, '')
const HOST = new URL(BASE_URL).host
const JOBS = Number(opt('jobs', 6))
const ONLY = opt('only')
const INJECT = mode === 'compare' ? opt('inject-css') : undefined
const ALL = argv.includes('--all')
const LIST_URL = opt('list-url', 'https://evoleap.io').replace(/\/$/, '')
const OUT = path.join(ROOT, mode === 'capture' ? 'base' : 'current')

// 讓同一份畫面每次畫出一樣的像素:關掉 GPU 光柵化(3D 用軟體的 SwiftShader)、局部重畫、多執行緒光柵與動畫
const CHROME_ARGS = [
  '--disable-gpu',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--force-color-profile=srgb',
  '--disable-partial-raster',
  '--num-raster-threads=1',
  '--disable-skia-runtime-opts',
  '--disable-lcd-antialiasing',
  '--disable-composited-antialiasing',
  '--disable-threaded-animation',
  '--disable-checker-imaging',
  '--run-all-compositor-stages-before-draw',
  '--disable-new-content-rendering-timeout',
]
// 上面消不掉的像素雜訊(漸層、圖示邊緣的反鋸齒):只有「色差很小而且像素很少」兩個都成立才不算差異;DOM 不同一律算
const NOISE = { maxDelta: 8, maxPixels: 200 }
const RETRIES = 2
const RETRY_FRAMES = 4 // 一個版面最多幾個畫面不同才當可能是雜訊、重畫確認
const sha = (s) => createHash('sha256').update(s).digest('hex')
const writeJson = (file, data) => {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(data, null, 1))
}
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'))
const jobName = (script, layout) => `${script.replace(/\.json$/, '').replace(/\//g, '__')}@${layout}`

// ---------- 快照(腳本、其他 GET) ----------
const memo = new Map()
/** 快照裡有就用;沒有時 capture 去抓、compare 回 null(腳本類)或照抓(其他) */
async function snapshot(url) {
  const u = new URL(url)
  const local = u.host === HOST
  const key = local ? u.pathname + u.search : url
  const script = local && u.pathname.startsWith('/api/scripts')
  const file = path.join(SNAP, script ? 'api' : 'other', sha(key).slice(0, 32) + '.json')
  if (!memo.has(key)) {
    memo.set(
      key,
      (async () => {
        if (fs.existsSync(file)) return readJson(file)
        if (mode === 'compare' && script) return null
        const res = await fetch(url, { signal: AbortSignal.timeout(20000) })
        const rec = { key, status: res.status, type: res.headers.get('content-type') ?? '', body: Buffer.from(await res.arrayBuffer()).toString('base64') }
        writeJson(file, rec)
        return rec
      })(),
    )
  }
  return memo.get(key)
}

// ---------- 上架課程的腳本 ----------
/**
 * 訪客在課程頁看得到的腳本:GET /api/courses(未發布主題的課不在裡面)→ 各課的 map,
 * 取沒隱藏的單元裡 status=open 的單課腳本,加課程簡介影片;兒童課(kids)不算。不帶任何憑證,只讀公開 GET。
 */
async function publishedScripts(base) {
  const get = async (p) => {
    const res = await fetch(base + p, { signal: AbortSignal.timeout(20000) })
    if (!res.ok) throw new Error(`GET ${base}${p} 回 ${res.status}`)
    return res.json()
  }
  const lessons = new Set()
  const scripts = new Set()
  const courses = (await get('/api/courses')).courses.filter((c) => c.id !== 'kids' && !c.draft)
  for (const c of courses) {
    const map = await get(`/api/courses/${c.id}/map`)
    for (const u of map.units.filter((u) => !u.hidden))
      for (const l of u.lessons.filter((l) => l.status === 'open' && l.script && !l.script.startsWith('kids/'))) {
        lessons.add(`${c.id}/${l.id}`)
        scripts.add(l.script)
      }
    if (map.introScript) scripts.add(map.introScript)
  }
  return { source: base, lessons: [...lessons].sort(), scripts: [...scripts].sort() }
}

// ---------- 瀏覽器 ----------
const SEED = `(() => { let s = 12345; Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } })()`
const HTML = `<!doctype html><html lang="zh-Hant"><head><meta charset="UTF-8"><title>stage baseline</title></head><body><script type="module">import R from '/@react-refresh'; R.injectIntoGlobalHook(window); window.$RefreshReg$ = () => {}; window.$RefreshSig$ = () => (t) => t; window.__vite_plugin_react_preamble_installed__ = true</script><script type="module" src="/scripts/stage-baseline/page.js"></script></body></html>`
const T0 = new Date('2026-01-15T09:00:00+08:00')

async function withPage(browser, layout, fn) {
  const context = await browser.newContext({ ...LAYOUTS[layout], locale: 'zh-TW', timezoneId: 'Asia/Taipei', serviceWorkers: 'block' })
  const errors = []
  const blocked = []
  try {
    await context.addCookies([{ name: STUDIO_TOKEN_COOKIE, value: studioDevToken(WEB), url: BASE_URL }])
    await context.addInitScript(SEED)
    await context.clock.install({ time: T0 })
    await context.clock.pauseAt(new Date(T0.getTime() + 1000))
    await context.routeWebSocket(/.*/, () => {})
    await context.route(
      (u) => u.host !== HOST || u.pathname.startsWith('/api/') || u.pathname.startsWith('/mcp') || u.pathname === '/__stage-baseline.html',
      async (route) => {
        const req = route.request()
        const u = new URL(req.url())
        if (req.method() !== 'GET') {
          blocked.push(`${req.method()} ${u.pathname}`)
          return route.abort()
        }
        if (u.pathname === '/__stage-baseline.html') return route.fulfill({ contentType: 'text/html', body: HTML })
        try {
          const rec = await snapshot(req.url())
          if (!rec) {
            errors.push(`快照沒有:${u.pathname}`)
            return await route.fulfill({ status: 404, body: '' })
          }
          await route.fulfill({ status: rec.status, headers: { 'content-type': rec.type, 'access-control-allow-origin': '*' }, body: Buffer.from(rec.body, 'base64') })
        } catch (e) {
          errors.push(`請求失敗:${req.url()} ${e.message}`)
          await route.abort().catch(() => {})
        }
      },
    )
    const page = await context.newPage()
    const pending = new Set()
    page.on('request', (r) => pending.add(r))
    page.on('requestfinished', (r) => pending.delete(r))
    page.on('requestfailed', (r) => pending.delete(r))
    page.on('pageerror', (e) => errors.push(`pageerror:${e.message}`))
    page.on('console', (m) => m.type() === 'error' && errors.push(`console:${m.text()}`))
    await page.goto(`${BASE_URL}/__stage-baseline.html`)
    await page.waitForFunction(() => !!window.__sb, null, { timeout: 60000, polling: 100 })
    return await fn(page, errors, blocked, pending)
  } finally {
    await context.close()
  }
}

/** 載入腳本:先等真實的網路;超過 3 秒還沒好才推進假時鐘(有些演員載入時等計時器) */
async function loadInPage(page, script, layout) {
  await page.evaluate(([s, l]) => window.__sb.start(s, l), [script, layout])
  const t0 = Date.now()
  for (;;) {
    const state = await page.evaluate(() => window.__sb.state)
    if (state) return state
    if (Date.now() - t0 > 45000) return { error: '載入逾時(45 秒)' }
    await new Promise((r) => setTimeout(r, 40))
    if (Date.now() - t0 > 3000) await page.clock.runFor(100)
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** 等頁面沒有進行中的請求(3D 模型、字型、圖片這類畫面叫出來才抓的東西) */
async function settle(pending) {
  const t0 = Date.now()
  let quiet = 0
  while (quiet < 3 && Date.now() - t0 < 15000) {
    await sleep(20)
    quiet = pending.size ? 0 : quiet + 1
  }
}

/** 3D(WebGL)演員的模組與繪圖環境是非同步起來的:畫布還沒設大小就推進假時鐘等它,最多約 3 秒 */
async function canvases(page) {
  for (let i = 0; i < 30; i++) {
    if (!(await page.evaluate(() => window.__sb.blankCanvas()))) return
    await sleep(50)
    await page.clock.runFor(100)
  }
}

/** DOM 和畫面都連續兩次一樣才算穩定 */
async function shoot(page) {
  const take = async () => ({ dom: await page.evaluate(() => window.__sb.dom()), png: await page.screenshot({ type: 'png', animations: 'disabled', caret: 'hide' }) })
  let prev = await take()
  for (let i = 0; i < 8; i++) {
    const next = await take()
    if (next.png.equals(prev.png) && next.dom === prev.dom) return { ...next, stable: true }
    prev = next
    await sleep(100)
  }
  return { ...prev, stable: false }
}

async function runJob(browser, { script, layout }, out = OUT) {
  const dir = path.join(out, jobName(script, layout))
  fs.rmSync(dir, { recursive: true, force: true })
  fs.mkdirSync(dir, { recursive: true })
  const baseMeta = mode === 'compare' ? readJson(path.join(ROOT, 'base', jobName(script, layout), 'meta.json')) : null
  const meta = { script, layout, frames: [] }
  try {
    await withPage(browser, layout, async (page, errors, blocked, pending) => {
      if (INJECT) await page.addStyleTag({ content: INJECT })
      const state = await loadInPage(page, script, layout)
      if (state.error) meta.error = state.error
      else {
        Object.assign(meta, state.info)
        // compare 一律用基準的時間點,時間表變了另外在 steps/duration 報
        const times = baseMeta?.times ?? meta.times
        for (const [i, t] of times.entries()) {
          const frame = { at: t.at, label: t.label }
          try {
            await page.evaluate((ms) => window.__sb.render(ms), t.at)
            await page.clock.runFor(500)
            await page.evaluate(() => window.__sb.assets())
            await settle(pending)
            await canvases(page)
            const { png, dom, stable } = await shoot(page)
            frame.dom = sha(dom)
            frame.png = sha(png)
            if (!stable) frame.unstable = true
            fs.writeFileSync(path.join(dir, `${i}.png`), png)
            fs.writeFileSync(path.join(dir, `${i}.dom.gz`), zlib.gzipSync(dom))
          } catch (e) {
            frame.error = String(e.message).split('\n')[0]
          }
          meta.frames.push(frame)
        }
      }
      meta.errors = [...new Set(errors)].sort()
      if (blocked.length) meta.blocked = [...new Set(blocked)].sort()
    })
  } catch (e) {
    meta.error = `工具錯誤:${String(e.message).split('\n')[0]}`
  }
  writeJson(path.join(dir, 'meta.json'), meta)
  return meta
}

async function pool(items, n, fn) {
  let next = 0
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (next < items.length) await fn(items[next++])
    }),
  )
}

// ---------- 主流程 ----------
const started = Date.now()
const secs = () => ((Date.now() - started) / 1000).toFixed(0)
const browser = await chromium.launch({ channel: process.env.CI ? undefined : 'chrome', args: CHROME_ARGS })
let code = 0
try {
  // 先開一次讓 Vite 做完相依預先打包(第一次可能整頁重載)
  await withPage(browser, 'landscape', async () => {}).catch(() => {})
  const jobsFile = path.join(ROOT, 'base', 'jobs.json')
  let jobs
  if (mode === 'capture') {
    if (!ONLY) fs.rmSync(ROOT, { recursive: true, force: true })
    else fs.rmSync(SNAP, { recursive: true, force: true })
    const list = await snapshot(`${BASE_URL}/api/scripts`)
    if (list.status !== 200) throw new Error(`GET /api/scripts 回 ${list.status}(本機後端要加 -open-studio)`)
    const all = JSON.parse(Buffer.from(list.body, 'base64')).paths
    const published = ALL ? null : await publishedScripts(LIST_URL)
    const missing = published?.scripts.filter((p) => !all.includes(p)) ?? []
    if (missing.length) console.warn(`上架但本機沒有的腳本(沒測到):${missing.join('、')}`)
    const scripts = (published?.scripts.filter((p) => all.includes(p)) ?? all).filter((p) => !/\.(voice|mix)\.json$/.test(p) && (!ONLY || ONLY.split(',').some((o) => p.includes(o))))
    if (published) writeJson(path.join(ROOT, 'base', 'published.json'), { ...published, missing })
    if (published) console.log(`上架課 ${published.lessons.length} 堂(依 ${LIST_URL},不含兒童課)`)
    console.log(`腳本 ${scripts.length} 支,判斷舞台種類…`)
    jobs = []
    const unreadable = []
    await pool(scripts, JOBS, async (script) => {
      let flat = false
      for (const p of [script, script.replace(/\.json$/, '.voice.json')]) {
        const rec = await snapshot(`${BASE_URL}/api/scripts/${p}`)
        if (p === script && rec.status !== 200) unreadable.push(`${p}(HTTP ${rec.status})`)
      }
      try {
        flat = await withPage(browser, 'landscape', (page) => page.evaluate((s) => window.__sb.flatness(s), script))
      } catch {
        /* 本來就載不起來的:照縮放舞台跑,錯誤在下面記下 */
      }
      for (const layout of flat ? ['flat-desktop', 'flat-mobile'] : ['landscape', 'portrait']) jobs.push({ script, layout })
    })
    jobs.sort((a, b) => jobName(a.script, a.layout).localeCompare(jobName(b.script, b.layout)))
    writeJson(jobsFile, jobs)
    writeJson(path.join(ROOT, 'base', 'unreadable.json'), unreadable)
    console.log(`舞台種類判斷完成(${secs()} 秒):${jobs.length} 個(腳本×版面)`)
  } else {
    jobs = readJson(jobsFile).filter((j) => !ONLY || ONLY.split(',').some((o) => j.script.includes(o)))
    fs.rmSync(OUT, { recursive: true, force: true })
  }

  const results = []
  await pool(jobs, JOBS, async (job) => {
    results.push(await runJob(browser, job))
    // 基準畫兩次:偶發的另一種光柵結果也記下來
    if (mode === 'capture') await runJob(browser, job, path.join(ROOT, 'base-alt'))
    if (results.length % 50 === 0) console.log(`  ${results.length}/${jobs.length}(${secs()} 秒)`)
  })
  results.sort((a, b) => jobName(a.script, a.layout).localeCompare(jobName(b.script, b.layout)))
  const frames = results.reduce((n, r) => n + r.frames.length, 0)
  const summary = `${new Set(results.map((r) => r.script)).size} 支腳本、${results.length} 個(腳本×版面)、${frames} 個畫面,${secs()} 秒`

  if (!frames) {
    console.error('沒有任何畫面:工具本身失敗或沒有符合的腳本')
    code = 2
  }
  if (mode === 'capture') {
    const lines = [summary]
    for (const r of results) {
      const errs = [r.error && `載入失敗:${r.error}`, ...(r.errors ?? []), ...r.frames.filter((f) => f.error).map((f) => `${f.at}ms:${f.error}`), ...r.frames.filter((f) => f.unstable).map((f) => `${f.at}ms:畫面不穩定`), ...(r.blocked ?? []).map((b) => `已擋下 ${b}`)].filter(Boolean)
      if (errs.length) lines.push(`${r.script} [${r.layout}]`, ...errs.map((e) => `    ${e.slice(0, 300)}`))
    }
    fs.writeFileSync(path.join(ROOT, 'capture.txt'), lines.join('\n') + '\n')
    console.log(`${summary}\n有錯誤或警告的清單:${path.join(ROOT, 'capture.txt')}`)
  } else {
    code = (await compare(browser, results, summary)) || code
  }
} finally {
  await browser.close()
}
process.exit(code)

// ---------- 比對 ----------
function domDiff(a, b) {
  const x = a.split('\n')
  const y = b.split('\n')
  let s = 0
  while (s < x.length && s < y.length && x[s] === y[s]) s++
  let e = 0
  while (e < x.length - s && e < y.length - s && x[x.length - 1 - e] === y[y.length - 1 - e]) e++
  const cut = (l) => l.trim().slice(0, 220)
  const old = x.slice(s, x.length - e)
  const now = y.slice(s, y.length - e)
  // 挑第一行不同的地方,並指出差在行內哪裡
  const o = old[0] ?? ''
  const n = now[0] ?? ''
  let k = 0
  while (k < o.length && o[k] === n[k]) k++
  const at = Math.max(0, k - 60)
  return [`DOM 第 ${s + 1} 行起不同(基準 ${old.length} 行、現在 ${now.length} 行):`, `- ${cut(o.slice(at))}`, `+ ${cut(n.slice(at))}`]
}

async function compare(browser, results, summary) {
  const tool = await (await browser.newContext()).newPage()
  const pixelDiff = (a, b) =>
    tool.evaluate(
      async ([a, b]) => {
        const load = async (d) => createImageBitmap(await (await fetch(`data:image/png;base64,${d}`)).blob())
        const [x, y] = await Promise.all([load(a), load(b)])
        if (x.width !== y.width || x.height !== y.height) return { text: `大小不同 ${x.width}×${x.height} → ${y.width}×${y.height}` }
        // 用一般 canvas 的 toDataURL(同步);convertToBlob 要等瀏覽器閒置,在 CHROME_ARGS 下一張要好幾秒
        const c = Object.assign(document.createElement('canvas'), { width: x.width, height: x.height })
        const g = c.getContext('2d', { willReadFrequently: true })
        g.drawImage(x, 0, 0)
        const p = g.getImageData(0, 0, x.width, x.height)
        g.drawImage(y, 0, 0)
        const q = g.getImageData(0, 0, x.width, x.height).data
        let n = 0, max = 0, l = x.width, t = x.height, r = 0, btm = 0
        for (let i = 0; i < q.length; i += 4) {
          const d = Math.max(Math.abs(p.data[i] - q[i]), Math.abs(p.data[i + 1] - q[i + 1]), Math.abs(p.data[i + 2] - q[i + 2]))
          if (!d) continue
          n++
          max = Math.max(max, d)
          const px = (i / 4) % x.width, py = Math.floor(i / 4 / x.width)
          l = Math.min(l, px); r = Math.max(r, px); t = Math.min(t, py); btm = Math.max(btm, py)
          q[i] = 255; q[i + 1] = 0; q[i + 2] = 255
        }
        g.putImageData(new ImageData(q, x.width, x.height), 0, 0)
        return { n, max, text: n ? `像素差 ${n}(${((n * 100) / (x.width * x.height)).toFixed(3)}%),最大 ${max},範圍 [${l},${t}–${r},${btm}]` : '', diff: n ? c.toDataURL().split(',')[1] : '' }
      },
      [a.toString('base64'), b.toString('base64')],
    )
  /** 一個畫面和一份基準比;回 { lines:差異說明(空陣列是一樣), noise:靠容忍門檻才算一樣 } */
  const frameDiff = async (baseDir, x, curDir, y, i) => {
    if (x && y && x.dom === y.dom && x.png === y.png && x.error === y.error) return { lines: [] }
    if (!x?.dom || !y?.dom) return { lines: [`基準:${x?.error ?? (x ? '有畫面' : '無')};現在:${y?.error ?? (y ? '有畫面' : '無')}`] }
    const out = []
    let noise = false
    if (x.dom !== y.dom) out.push(...domDiff(...[baseDir, curDir].map((d) => zlib.gunzipSync(fs.readFileSync(path.join(d, `${i}.dom.gz`))).toString())))
    if (x.png !== y.png) {
      const d = await pixelDiff(fs.readFileSync(path.join(baseDir, `${i}.png`)), fs.readFileSync(path.join(curDir, `${i}.png`)))
      // PNG 位元組不同但像素相同不算差異
      if (d.text && d.max <= NOISE.maxDelta && d.n <= NOISE.maxPixels) noise = true
      else if (d.text) {
        out.push(d.text)
        if (d.diff) {
          const file = path.join(curDir, `${i}.diff.png`)
          fs.writeFileSync(file, Buffer.from(d.diff, 'base64'))
          out.push(`差異圖 ${file}`)
        }
      }
    }
    return { lines: out, noise: noise && !out.length }
  }

  /** 一個(腳本×版面)這次畫的結果和基準(兩次 capture,符合任一次就算一樣)比 */
  const jobDiff = async (r, curRoot) => {
    const name = jobName(r.script, r.layout)
    const bases = ['base', 'base-alt'].map((d) => path.join(ROOT, d, name)).map((dir) => ({ dir, meta: readJson(path.join(dir, 'meta.json')) }))
    const b = bases[0].meta
    const meta = []
    for (const k of ['error', 'errors', 'duration', 'steps', 'chapters', 'captions']) {
      if (bases.every((v) => JSON.stringify(v.meta[k]) !== JSON.stringify(r[k]))) meta.push(`${k} 不同:${JSON.stringify(b[k])?.slice(0, 200)} → ${JSON.stringify(r[k])?.slice(0, 200)}`)
    }
    const frames = new Map()
    let noise = 0
    for (let i = 0; i < Math.max(b.frames.length, r.frames.length); i++) {
      let first
      for (const v of bases) {
        const d = await frameDiff(v.dir, v.meta.frames[i], path.join(curRoot, name), r.frames[i], i)
        if (!d.lines.length) {
          first = d
          break
        }
        first ??= d
      }
      if (first.noise) noise++
      if (first.lines.length) {
        const x = b.frames[i] ?? r.frames[i]
        frames.set(i, [`時間 ${x.at}ms(${x.label})`, ...first.lines].join('\n      '))
      }
    }
    return { meta, frames, noise }
  }

  const lines = []
  const found = new Map()
  let diffs = 0
  let noise = 0
  let retried = 0
  await pool(results, JOBS, async (r) => {
    const first = await jobDiff(r, OUT)
    noise += first.noise
    // 有差異的整個重畫,最多兩次:真的改動每次都一樣,偶發的光柵雜訊不會
    // 不一樣的畫面很多就是真的改了,不用重畫
    for (let n = 0; n < RETRIES && (first.meta.length || first.frames.size) && first.frames.size <= RETRY_FRAMES; n++) {
      retried++
      const dir = path.join(ROOT, 'retry')
      const again = await jobDiff(await runJob(browser, r, dir), dir)
      first.meta = first.meta.filter((m) => again.meta.includes(m))
      for (const i of first.frames.keys()) if (!again.frames.has(i)) first.frames.delete(i)
    }
    const out = [...first.meta, ...first.frames.values()]
    if (out.length) {
      diffs++
      found.set(r, out)
    }
  })
  for (const r of results) if (found.has(r)) lines.push(`${r.script} [${r.layout}]`, ...found.get(r).map((l) => `    ${l}`))
  const head = `${summary};有差異:${diffs} 個(腳本×版面);容忍的雜訊畫面 ${noise} 個(色差≤${NOISE.maxDelta} 且≤${NOISE.maxPixels} 像素),重畫確認 ${retried} 次${INJECT ? `(已注入 CSS:${INJECT})` : ''}`
  fs.writeFileSync(path.join(ROOT, 'report.txt'), [head, ...lines].join('\n') + '\n')
  console.log(`${head}\n${lines.slice(0, 40).join('\n')}${lines.length > 40 ? `\n…(完整:${path.join(ROOT, 'report.txt')})` : ''}`)
  return diffs ? 1 : 0
}
