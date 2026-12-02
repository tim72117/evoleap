// 用現有的 /materials/promo?record=1 舞台逐格截圖,疊上標題文字,交給 ffmpeg。
// node rec.mjs stills 秒,秒,... | node rec.mjs video [配音清單.json]
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
const WEB = '/Users/caitingyu/Documents/evoleap/web'
const B = path.dirname(new URL(import.meta.url).pathname)
const { chromium } = await import(WEB + '/node_modules/@playwright/test/index.mjs')
const { STUDIO_TOKEN_COOKIE, studioDevToken } = await import(WEB + '/scripts/lib/studioToken.mjs')
const url = 'http://localhost:5190'
const [mode, arg] = process.argv.slice(2)
const FPS = 30
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } })
await page.context().addCookies([{ name: STUDIO_TOKEN_COOKIE, value: studioDevToken(WEB), url }])
const problems = []
await page.context().route((u) => u.pathname.startsWith('/api/scripts/'), (route) => {
  const rel = decodeURIComponent(new URL(route.request().url()).pathname.slice(13))
  const f = path.join(B, 'scripts', rel)
  route.fulfill({ status: fs.existsSync(f) ? 200 : 404, contentType: 'application/json', body: fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : 'null' })
})
page.on('pageerror', (e) => problems.push(e.message))
await page.goto(`${url}/materials/promo?script=promo/print3d-reel.json&record=1&aspect=portrait`)
await page.waitForFunction(() => window.__promoReady === true || document.querySelector('[role=alert]'), null, { timeout: 60000 })
if (!(await page.evaluate(() => window.__promoReady === true))) { console.log(await page.locator('[role=alert]').innerText()); process.exit(1) }
const duration = await page.evaluate(() => window.__promo.duration)
// 章節開始時間
const gen = JSON.parse(fs.readFileSync(path.join(B, 'scripts/promo/print3d-reel.json'), 'utf8'))
const at = {}; let t = 0
for (const s of gen.steps) { if (s.chapter) at[s.chapter] = t; t += s.ms + (s.pause ?? 0) }
console.log('duration', duration, 'sum', t, JSON.stringify(at))
const TEXT = {
  hook: null,
  parts: ['先認識印表機', '噴頭、熱床、線材，點一點就知道'],
  move: ['讓噴頭動起來', 'X、Y、Z 三個方向'],
  layer: ['換個層高', '看它一層一層印出來'],
  name: ['打上名字', '做一個自己的名牌吊飾'],
  check: ['印之前先檢查', '字夠不夠大、孔會不會斷'],
  slice: ['切片', '把模型分成一層一層'],
  save: ['存檔', '存進虛擬檔案夾'],
  file: ['選檔列印', '裝料、選檔、開始'],
  print: ['列印', '底板長高，最後印上名字'],
  pickup: ['取件', '等熱床涼了再拿'],
  end: null,
}
await page.evaluate(() => {
  const o = document.createElement('div'); o.id = 'promo-ov'
  o.innerHTML = `<style>
  #promo-ov{position:fixed;inset:0;z-index:100000;pointer-events:none;font-family:"PingFang TC",sans-serif;color:#14181d;text-align:center}
  #promo-ov div{position:absolute;left:0;right:0}
  #ov-top{top:150px}#ov-top .k{font-size:44px;font-weight:600;color:#0c6a63;letter-spacing:2px}
  #ov-top .h{font-size:88px;font-weight:700;margin-top:34px;line-height:1.2}
  #ov-top .s{font-size:46px;margin-top:22px;color:#3d4650}
  #ov-top p{margin:0;position:static}
  #ov-hook{top:130px}#ov-hook p{margin:0}
  #ov-end{top:0;bottom:0;background:#f7f4ec;display:flex;flex-direction:column;justify-content:center;align-items:center;padding-bottom:180px}
  #ov-end p{margin:0}
  </style><div id="ov-hook"><p style="font-size:60px;font-weight:600;color:#0c6a63">全新課程</p><p style="font-size:128px;font-weight:800;line-height:1.25">3D 列印</p><p style="font-size:68px;font-weight:700;margin-top:8px">邊學習邊操作</p></div>
  <div id="ov-top"></div>
  <div id="ov-end"><p style="font-size:60px;font-weight:600;color:#0c6a63">全新課程</p><p style="font-size:132px;font-weight:800;line-height:1.3">3D 列印</p><p style="font-size:76px;font-weight:700">邊學習邊操作</p>
  <p style="font-size:46px;margin-top:80px;line-height:1.8">適合 12 歲左右的孩子・免費<br>1.1 一層一層長出來<br>1.2 第一次列印<br>免登入就能看</p>
  <p style="font-size:50px;font-weight:700;margin-top:80px;color:#fff;background:#0c6a63;border-radius:999px;padding:30px 48px">evoleap.io/courses/print3d</p></div>`
  document.body.appendChild(o)
})
async function frame(ms) {
  let key = 'hook'; for (const [k, a] of Object.entries(at)) if (ms >= a + (k === 'hook' || k === 'end' ? 0 : 500)) key = k
  await page.evaluate(([ms, key, text, since]) => {
    window.__promo.renderAt(ms)
    const q = (id) => document.getElementById(id)
    q('ov-hook').style.display = key === 'hook' ? '' : 'none'
    q('ov-end').style.display = key === 'end' ? '' : 'none'
    q('ov-end').style.opacity = Math.min(1, since / 350)
    const top = q('ov-top'); top.style.display = text ? '' : 'none'
    if (text) {
      top.innerHTML = `<p class="k">全新課程 3D 列印</p><p class="h">${text[0]}</p><p class="s">${text[1]}</p>`
    }
    // 結尾淡入時底下仍是最後的取件畫面
  }, [ms, key, TEXT[key], ms - at[key] - (key === 'end' ? 0 : 500)])
  return page.screenshot({ type: 'png' })
}
if (mode === 'stills') {
  for (const s of arg.split(',')) fs.writeFileSync(path.join(B, `out/still-${s}.png`), await frame(Number(s) * 1000))
} else {
  const voice = arg ? JSON.parse(fs.readFileSync(arg, 'utf8')) : []
  const args = ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-']
  const fl = []
  voice.forEach((v, k) => { args.push('-i', v.file); fl.push(`[${k + 1}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${Math.round(at[v.at] + (v.at === 'hook' ? 150 : 650))}:all=1[a${k}]`) })
  if (voice.length) args.push('-filter_complex', `${fl.join(';')};${voice.map((_, k) => `[a${k}]`).join('')}amix=inputs=${voice.length}:normalize=0,apad[aout]`, '-map', '0:v', '-map', '[aout]', '-c:a', 'aac', '-b:a', '160k')
  args.push('-t', (duration / 1000).toFixed(3), '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(B, 'out/print3d-promo-1080x1920.mp4'))
  const ff = spawn('ffmpeg', args, { stdio: ['pipe', 'inherit', 'inherit'] })
  const done = new Promise((r) => ff.on('close', r))
  const n = Math.ceil((duration / 1000) * FPS)
  for (let i = 0; i < n; i++) if (!ff.stdin.write(await frame((i * 1000) / FPS))) await new Promise((r) => ff.stdin.once('drain', r))
  ff.stdin.end(); console.log('ffmpeg', await done, 'frames', n)
}
console.log(problems.join('\n'))
await browser.close()
