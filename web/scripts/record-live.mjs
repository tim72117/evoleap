#!/usr/bin/env node
// record-live.mjs — 把「即時教學畫面」的宣傳影片腳本逐格錄成 1080p mp4(橫式 1920×1080;--aspect portrait 是直式 1080×1920)。
//
//   npm run record:live -- tech-news/0.promo-intro.json
//   npm run record:live -- tech-news/0.promo-intro.json --from 0 --to 8000     只錄 0–8 秒(試做用,輸出檔名會加上範圍)
//   npm run record:live -- tech-news/portrait-demo.json --aspect portrait   直式 1080×1920(輸出檔名加 .portrait);預設 landscape 是 1920×1080
//   選項:--fps 30(預設 30)  --url http://localhost:5190(指定已經在跑的 dev server;沒指定時先找 5190,沒有就自己起一個)
//
// 腳本與旁白清單以線上資料庫為準(lib/liveScripts.mjs,透過 evoleap CLI,先 evoleap login);--api URL 換伺服器(預設 https://evoleap.io),
// --dir 資料夾 改讀本機檔案(還沒上傳的草稿)。--draft 讀伺服器上的草稿(腳本、.voice.json 都優先用草稿,沒有草稿的檔退回已發布版本,啟動時逐檔印出用哪一版;
//   例如 npm run record:live -- --api http://127.0.0.1:8190 --draft launch/1.1-ai.json;與 --dir 同時給以 --dir 為準)。--url 的 dev server 只提供畫面程式,頁面要的腳本由本工具攔下、改用上述來源回應。
//
// 做法:用 Playwright(本機用系統的 Chrome)開 /record?script=…&record=1。這個模式只顯示 1920×1080 的舞台,
// 畫面是時間的純函式,所以逐格呼叫 window.__promo.renderAt(ms) 再截圖,截圖用管線交給 ffmpeg 合成 mp4(H.264、yuv420p)。
//
// 旁白:腳本旁有 <名稱>.voice.json(npm run voice 產生)時,依各段旁白的開始時間(stage.narrations 的 at)
// 把音檔用 ffmpeg 混成一條音軌(adelay + amix),和畫面一起壓進 mp4。音檔先下載到 recordings/mix/.cache/(同 mix.mjs,沒有的才下載)。
// 角色台詞(腳本 voice.speakers)和旁白同一份時間表(stage.narrations:頂層步驟的 say 在該步後 300ms;demo 內的 say 是 flattenDemos 排好的時間),一起混進音軌;
// 腳本有 speakers 但 .voice.json 缺台詞音檔時報錯中止,音軌重疊會警告。沒有語音(且沒有 speakers)就只輸出無聲影片。兩種情況都另外輸出字幕檔 .srt(和 mp4 同名)。
//
// 輸出:web/recordings/promo/<腳本名>.mp4 與 .srt(recordings/ 已在 .gitignore)
// 需要 ffmpeg。

import { execFileSync, spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { findOverlaps, missingSpeakerClips, planAudio, splitMissingByRange } from './lib/recordAudio.mjs'
import { isManifest, normalizeRel, openSource, sourceArgs } from './lib/liveScripts.mjs'
import { STUDIO_TOKEN_COOKIE, studioDevToken } from './lib/studioToken.mjs'

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = path.join(WEB, 'recordings/promo')
const CACHE = path.join(WEB, 'recordings/mix/.cache')
const VOICE_BASE = 'https://storage.googleapis.com/shuttle-voice/'
const VITE_PORT = 5292

const die = (msg) => {
  console.error(`錯誤:${msg}`)
  process.exit(1)
}

// ---------- 參數 ----------
let common, source
try {
  common = sourceArgs(process.argv.slice(2))
  if (common.push) die('record-live 只讀腳本、不上傳,不用 --push')
  source = openSource(common)
} catch (e) {
  die(e.message)
}
const argv = common.rest
const opt = (name) => {
  const i = argv.indexOf(`--${name}`)
  return i >= 0 ? argv[i + 1] : undefined
}
const optNames = new Set(['from', 'to', 'fps', 'url', 'aspect', 'flat-width'])
const positional = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && optNames.has(argv[i - 1].replace(/^--/, '')) && argv[i - 1].startsWith('--')))
if (!positional[0]) die('請指定腳本,例如 npm run record:live -- tech-news/0.promo-intro.json [--from 毫秒] [--to 毫秒]')
let script
let scriptJson
try {
  script = normalizeRel(positional[0])
  scriptJson = await source.json(script)
  const note = await source.pendingNote(script.replace(/\.json$/, '.voice.json'))
  if (note) console.warn(note)
} catch (e) {
  die(e.message)
}
const num = (name, def) => {
  const v = opt(name)
  if (v === undefined) return def
  const n = Number(v)
  if (!Number.isFinite(n) || n < 0) die(`--${name} 要是非負的數字(毫秒)`)
  return n
}
const FPS = num('fps', 30) || 30
const ASPECT = opt('aspect') ?? 'landscape'
if (ASPECT !== 'landscape' && ASPECT !== 'portrait') die('--aspect 要是 landscape 或 portrait')
const [VW, VH] = ASPECT === 'portrait' ? [1080, 1920] : [1920, 1080]
// 舞台種類照腳本原本的設定(同 src/record/RecordPage.tsx):有互動點 demo 或用 ai-assistant 的課程腳本(或明寫 flat)走乾淨舞台,其餘(宣傳片)維持縮放舞台、1920×1080
const FLAT = ASPECT === 'landscape' && scriptJson?.stage !== 'scaled' && (scriptJson?.stage === 'flat' || Object.values(scriptJson?.cast ?? {}).some((c) => c?.actor === 'ai-assistant') || (scriptJson?.steps ?? []).some((x) => Array.isArray(x?.demo)))
// flat:視窗約 1280×720、像素密度 1.5(字級 16px 在 1080p 影片裡清楚),輸出仍是 1920×1080;--flat-width 可改視窗寬
const FLAT_W = FLAT ? Number(opt('flat-width') ?? 1280) : VW
const SCALE = FLAT ? VW / FLAT_W : 1
try {
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-version'], { stdio: 'pipe' })
} catch {
  die('找不到 ffmpeg')
}

// ---------- dev server ----------
async function alive(url) {
  try {
    return (await fetch(url)).ok
  } catch {
    return false
  }
}
async function findServer() {
  const given = opt('url')
  if (given) {
    if (!(await alive(given))) die(`連不上 ${given}`)
    return { url: given, proc: null }
  }
  if (await alive('http://localhost:5190')) return { url: 'http://localhost:5190', proc: null }
  const proc = spawn('npx', ['vite', '--port', String(VITE_PORT), '--host', '127.0.0.1', '--strictPort'], { cwd: WEB, stdio: 'ignore', detached: true, env: { ...process.env, DEV_HOST: '' } })
  const url = `http://127.0.0.1:${VITE_PORT}`
  for (let i = 0; i < 100; i++) {
    if (await alive(url)) return { url, proc }
    await new Promise((r) => setTimeout(r, 300))
  }
  process.kill(-proc.pid)
  die(`vite dev server 沒有起來(${VITE_PORT} 被占用嗎?)`)
}

// ---------- 字幕與音訊 ----------
const pad = (n, w = 2) => String(n).padStart(w, '0')
function srtTime(ms) {
  const t = Math.max(0, Math.round(ms))
  return `${pad(Math.floor(t / 3600000))}:${pad(Math.floor(t / 60000) % 60)}:${pad(Math.floor(t / 1000) % 60)},${pad(t % 1000, 3)}`
}
/** 字幕轉 .srt;範圍外的丟掉,範圍內的時間減掉 from */
function toSrt(captions, from, to) {
  const lines = []
  let n = 0
  for (const c of captions) {
    const a = Math.max(c.from, from)
    const b = Math.min(c.to, to)
    if (b <= a) continue
    lines.push(`${++n}\n${srtTime(a - from)} --> ${srtTime(b - from)}\n${c.text}\n`)
  }
  return lines.join('\n')
}

async function clipFile(file) {
  // 以 / 開頭的是網站自己的檔案(public/ 底下,例如只在本機用的錄音),直接讀本機檔案
  if (file.startsWith('/')) {
    const local = path.join(WEB, 'public', file)
    if (!fs.existsSync(local)) die(`找不到本機音檔 ${file}(應該在 web/public${file})`)
    return local
  }
  const dest = path.join(CACHE, file.replace(/\//g, '_'))
  if (fs.existsSync(dest)) return dest
  const res = await fetch(VOICE_BASE + file)
  if (!res.ok) die(`下載旁白音檔 ${file} 失敗:${res.status}`)
  fs.mkdirSync(CACHE, { recursive: true })
  fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()))
  return dest
}

/** 依 stage.narrations(旁白與角色台詞同一份時間表,見 lib/recordAudio.mjs)排出音軌要用的片段(範圍內的),回傳 [{ file, delay, skip, … }] */
async function audioPlan(narrations, from, to) {
  const voice = await source.json(script.replace(/\.json$/, '.voice.json'))
  // 腳本有角色配音(voice.speakers)卻缺台詞的音檔:不要靜默錄成無聲,直接中止(先 npm run voice)
  // 只錄部分範圍(--from/--to)時,只有範圍內用到的台詞缺音檔才中止,範圍外的只警告
  const { needed: missing, skipped } = splitMissingByRange(missingSpeakerClips(scriptJson, voice), narrations, from, to)
  if (skipped.length) console.warn(`警告:錄影範圍外的台詞缺音檔(不影響這次):${skipped.map((t) => `「${t}」`).join('')}`)
  if (missing.length) die(`腳本有角色配音(voice.speakers),但 .voice.json ${voice ? '缺這些台詞的音檔' : '不存在'}:\n${missing.map((t) => `  「${t}」`).join('\n')}\n先執行 npm run voice -- ${script}`)
  if (!voice) return []
  const plan = planAudio(narrations, voice.clips, from, to)
  for (const o of findOverlaps(plan)) console.warn(`警告:音軌重疊 ${o.ms}ms:「${o.a}」與「${o.b}」`)
  for (const p of plan) p.file = await clipFile(p.file)
  return plan
}

function audioArgs(plan) {
  const inputs = []
  const filters = []
  plan.forEach((p, k) => {
    inputs.push('-i', p.file)
    const trim = p.skip > 0 ? `atrim=start=${(p.skip / 1000).toFixed(3)},asetpts=PTS-STARTPTS,` : ''
    filters.push(`[${k + 1}:a]${trim}aresample=48000,aformat=channel_layouts=stereo,adelay=${Math.round(p.delay)}|${Math.round(p.delay)}[a${k}]`)
  })
  const labels = plan.map((_, k) => `[a${k}]`).join('')
  filters.push(`${labels}amix=inputs=${plan.length}:normalize=0:dropout_transition=0[aout]`)
  return { inputs, filter: filters.join(';') }
}

// ---------- 主流程 ----------
fs.mkdirSync(OUT, { recursive: true })
const { url, proc } = await findServer()
// 本機用系統的 Chrome(同 playwright.config.ts、mix.mjs),不必另外下載瀏覽器
const browser = await chromium.launch({ channel: process.env.CI ? undefined : 'chrome' })
let ffmpeg = null
try {
  const page = await browser.newPage({ viewport: { width: Math.round(VW / SCALE), height: Math.round(VH / SCALE) }, deviceScaleFactor: SCALE })
  // dev server 會擋研發基地(vite.config.ts 的 devStudioGate),錄影帶本機的 token 通過
  await page.context().addCookies([{ name: STUDIO_TOKEN_COOKIE, value: studioDevToken(WEB), url }])
  const problems = []
  // 頁面向 dev server 要的腳本一律改由這裡回應(和上面驗證的是同一個來源),不會用到 dev server 後端的資料庫
  await page.context().route((u) => u.pathname.startsWith('/api/scripts/'), async (route) => {
    const rel = decodeURIComponent(new URL(route.request().url()).pathname.slice('/api/scripts/'.length))
    try {
      const body = await source.get(rel)
      await route.fulfill({ status: 200, contentType: 'application/json', body: body ?? 'null' })
    } catch (e) {
      problems.push(e.message)
      await route.fulfill({ status: isManifest(rel) ? 200 : 404, contentType: 'application/json', body: 'null' })
    }
  })
  // 佈景的場景組也跟著同一個來源(--api),不用 dev server 後端的資料庫
  await page.context().route((u) => u.pathname.startsWith('/api/scenery-sets/'), async (route) => {
    const ref = decodeURIComponent(new URL(route.request().url()).pathname.slice('/api/scenery-sets/'.length))
    try {
      const body = await source.scenerySet(ref)
      if (body === null) await route.continue()
      else await route.fulfill({ status: 200, contentType: 'application/json', body })
    } catch (e) {
      problems.push(e.message)
      const missing = e.exitCode === 4
      await route.fulfill({ status: missing ? 404 : 502, contentType: 'application/json', body: JSON.stringify({ error: missing ? 'scenery_set_not_found' : 'unavailable' }) })
    }
  })
  page.on('pageerror', (e) => problems.push(`頁面錯誤:${e.message}`))
  page.on('console', (m) => m.type() === 'error' && problems.push(`console:${m.text()}`))
  await page.goto(`${url}/record?script=${encodeURIComponent(script)}&record=1${ASPECT === 'portrait' ? '&aspect=portrait' : ''}`)
  await page.waitForFunction(() => window.__promoReady === true || document.querySelector('[role=alert]'), null, { timeout: 60000 })
  if (!(await page.evaluate(() => window.__promoReady === true))) die(`腳本載入失敗:${await page.locator('[role=alert]').innerText()}${problems.length ? `\n${problems.join('\n')}` : ''}`)

  const info = await page.evaluate(() => ({
    flat: !!window.__promo.flat,
    duration: window.__promo.duration,
    narrations: window.__promo.narrations,
    captions: window.__promo.captions,
  }))
  if (info.flat !== FLAT) die(`舞台種類判斷不一致(工具 ${FLAT ? 'flat' : '縮放'},頁面 ${info.flat ? 'flat' : '縮放'})`)
  const from = Math.min(num('from', 0), info.duration)
  const to = Math.min(num('to', info.duration), info.duration)
  if (to <= from) die(`範圍是空的:--from ${from} --to ${to}(腳本長度 ${info.duration} 毫秒)`)
  const frames = Math.ceil(((to - from) / 1000) * FPS)
  const partial = from > 0 || to < info.duration
  const base = path.basename(script).replace(/\.json$/, '') + (ASPECT === 'portrait' ? '.portrait' : '') + (partial ? `.${Math.round(from)}-${Math.round(to)}` : '')
  const mp4 = path.join(OUT, `${base}.mp4`)
  const srt = path.join(OUT, `${base}.srt`)

  const plan = await audioPlan(info.narrations, from, to)
  console.log(`腳本來源:${source.label};舞台:${FLAT ? `flat(視窗 ${Math.round(VW / SCALE)}×${Math.round(VH / SCALE)},像素密度 ${SCALE})` : '縮放(1920×1080)'}`)
  console.log(`${script}:總長 ${(info.duration / 1000).toFixed(1)} 秒,錄 ${(from / 1000).toFixed(1)}–${(to / 1000).toFixed(1)} 秒,${frames} 格(${FPS} fps),${plan.length ? `旁白 ${plan.length} 段` : '無旁白語音(只輸出無聲影片)'}`)

  fs.writeFileSync(srt, toSrt(info.captions, from, to))

  const a = plan.length ? audioArgs(plan) : null
  const args = ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-', ...(a ? a.inputs : [])]
  if (a) args.push('-filter_complex', a.filter, '-map', '0:v', '-map', '[aout]', '-c:a', 'aac', '-b:a', '160k', '-t', ((to - from) / 1000).toFixed(3))
  args.push('-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-movflags', '+faststart', mp4)
  ffmpeg = spawn('ffmpeg', args, { stdio: ['pipe', 'inherit', 'inherit'] })
  const done = new Promise((resolve) => ffmpeg.on('close', resolve))
  ffmpeg.stdin.on('error', () => {})

  const t0 = Date.now()
  for (let i = 0; i < frames; i++) {
    const ms = Math.min(from + (i * 1000) / FPS, info.duration)
    await page.evaluate((t) => window.__promo.renderAt(t), ms)
    const png = await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: Math.round(VW / SCALE), height: Math.round(VH / SCALE) } })
    if (!ffmpeg.stdin.write(png)) await new Promise((r) => ffmpeg.stdin.once('drain', r))
    if (i % FPS === 0 || i === frames - 1) {
      const elapsed = (Date.now() - t0) / 1000
      const eta = (elapsed / (i + 1)) * (frames - i - 1)
      process.stdout.write(`\r進度 ${i + 1}/${frames}(${Math.round(((i + 1) / frames) * 100)}%),已用 ${elapsed.toFixed(0)} 秒,約剩 ${eta.toFixed(0)} 秒   `)
    }
  }
  ffmpeg.stdin.end()
  const code = await done
  process.stdout.write('\n')
  if (code !== 0) die(`ffmpeg 失敗(結束碼 ${code})`)
  if (problems.length) console.warn(`頁面回報了問題:\n${[...new Set(problems)].join('\n')}`)
  console.log(`輸出:${path.relative(WEB, mp4)}\n字幕:${path.relative(WEB, srt)}`)
} finally {
  await browser.close()
  if (proc) process.kill(-proc.pid)
}
