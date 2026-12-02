// v2:繽紛版。課程操作畫面(/materials/promo?record=1 舞台)縮進彩色框,其餘字卡與貼紙是這裡疊的 DOM,全部依時間算(可逐格重現)。
// node rec2.mjs stills 秒,秒 | node rec2.mjs video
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
const STARTS = [0, 4200, 7750, 12150, 15350, 21600, 25100]
const END = 29200
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } })
await page.context().addCookies([{ name: STUDIO_TOKEN_COOKIE, value: studioDevToken(WEB), url }])
const problems = []
await page.context().route((u) => u.pathname.startsWith('/api/scripts/'), (route) => {
  const rel = decodeURIComponent(new URL(route.request().url()).pathname.slice(13))
  const f = path.join(B, 'scripts2', rel)
  route.fulfill({ status: fs.existsSync(f) ? 200 : 404, contentType: 'application/json', body: fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : 'null' })
})
await page.routeWebSocket(/.*/, () => {}) // 不接 vite 熱更新,免得別人改檔時錄到一半重整
page.on('pageerror', (e) => problems.push(e.message))
await page.goto(`${url}/materials/promo?script=promo/print3d-reel.json&record=1&aspect=portrait`)
await page.waitForFunction(() => window.__promoReady === true || document.querySelector('[role=alert]'), null, { timeout: 60000 })
if (!(await page.evaluate(() => window.__promoReady === true))) { console.log(await page.locator('[role=alert]').innerText()); process.exit(1) }
console.log('stage duration', await page.evaluate(() => window.__promo.duration))

await page.evaluate((STARTS) => {
  const stage = document.querySelector('[class*="record-stage"]')
  const root = stage.parentElement
  const svg = (p) => `<svg viewBox="0 0 64 64" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`
  const ICON = {
    cube: svg('<path d="M32 8 54 20v24L32 56 10 44V20z M10 20l22 12 22-12 M32 32v24"/>'),
    star: svg('<path d="M32 8l7 15 16 2-12 11 3 17-14-8-14 8 3-17L9 25l16-2z" fill="#fff"/>'),
    spool: svg('<circle cx="32" cy="32" r="23"/><circle cx="32" cy="32" r="8"/>'),
    layers: svg('<path d="M14 48h36 M17 37h30 M22 26h20 M28 15h8"/>'),
    cup: svg('<path d="M18 28h28v28H18z M24 28V10l5-4 3 8v14 M40 28l5-18"/>'),
    vase: svg('<path d="M24 8h16 M27 8c0 12-13 16-13 30 0 10 7 18 11 18h14c4 0 11-8 11-18 0-14-13-18-13-30"/>'),
    phone: svg('<path d="M24 8h24l-8 34H16z M10 52h44 M40 42l8 10"/>'),
    box: svg('<path d="M10 24h44v30H10z M7 14h50v10H7z M26 36h12"/>'),
    leaf: svg('<path d="M12 52C10 26 26 10 54 10c2 28-14 44-38 40 M14 52l26-28"/>'),
    key: svg('<circle cx="22" cy="22" r="13"/><path d="M31 31l22 22 M44 44l7-7"/>'),
    bulb: svg('<path d="M24 44c-6-5-10-10-10-18a18 18 0 0 1 36 0c0 8-4 13-10 18z M25 52h14 M29 59h6"/>'),
  }
  const COL = { orange: ['#ffb259', '#ff7a2f'], teal: ['#4fdcc6', '#0fa595'], purple: ['#ad92ff', '#7650ee'], pink: ['#ff9cc4', '#f5498c'], yellow: ['#ffd84d', '#f7a400'], sky: ['#7cc9ff', '#2d8ff0'] }
  const grad = (c) => `linear-gradient(160deg,${COL[c][0]},${COL[c][1]})`
  const css = document.createElement('style')
  css.textContent = `
  .slot{transform:none!important}
  .A-print3d-layers.pl-tallscreen .pl-scene{flex:0 0 498px!important}
  .A-print3d-layers.pl-tallscreen .pl-panel{flex:1 1 0!important;min-height:0!important;overflow:hidden!important}
  .A-print3d-nametag.nt-tallscreen{grid-template-rows:116px 355px minmax(0,1fr)!important}
  .pv{position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;font-family:"Noto Sans TC","PingFang TC",sans-serif;color:#2b2140;text-align:center;pointer-events:none}
  .pv *{box-sizing:border-box}.pv p{margin:0}.pv .abs{position:absolute}
  .pv svg{display:block;width:62%;height:62%}
  .toy{position:absolute;border-radius:28%;display:flex;align-items:center;justify-content:center;box-shadow:inset 0 4px 0 rgba(255,255,255,.55),inset 0 -8px 0 rgba(0,0,0,.14),0 18px 28px -12px rgba(70,30,80,.45)}
  .card{position:absolute;left:70px;width:940px;display:flex;flex-direction:column;align-items:center}
  .kick{display:inline-block;padding:14px 34px;border-radius:99px;background:#fff;font-size:36px;font-weight:800;color:#8a3d12;box-shadow:0 10px 24px -10px rgba(150,60,40,.45)}
  .pill{display:inline-block;padding:18px 48px;border-radius:99px;font-size:64px;font-weight:900;color:#fff;border:6px solid #fff;box-shadow:0 16px 30px -12px rgba(80,30,90,.5);white-space:nowrap}
  .bubble{display:inline-block;background:#fff;border-radius:48px;padding:30px 50px;box-shadow:0 10px 0 rgba(43,33,64,.14),0 26px 40px -20px rgba(80,30,90,.45);white-space:nowrap}
  .big{font-size:76px;font-weight:900;line-height:1.25}
  .num{display:flex;align-items:center;gap:18px;background:#fff;border-radius:99px;padding:12px 34px 12px 14px;font-size:42px;font-weight:800;box-shadow:0 14px 26px -14px rgba(80,30,90,.55);white-space:nowrap}
  .num b{display:inline-block;color:#fff;border-radius:99px;padding:4px 20px;font-size:36px}
  .title{font-size:196px;font-weight:900;line-height:1.1;background:linear-gradient(180deg,#ff8a2a 10%,#f5367a 90%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 7px 0 #fff) drop-shadow(0 18px 24px rgba(245,54,122,.3));white-space:nowrap}
  .tile{position:absolute;width:420px;height:245px;border-radius:44px;border:7px solid #fff;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;box-shadow:0 22px 34px -18px rgba(60,20,80,.55)}
  .tile .ics{display:flex;height:104px;gap:6px;justify-content:center}.tile .ics svg{width:104px;height:104px}
  .tile .t{font-size:46px;font-weight:900;white-space:nowrap}.tile .u{font-size:30px;font-weight:700;opacity:.95}
  `
  document.head.appendChild(css)
  const back = document.createElement('div'); back.className = 'pv'
  const front = document.createElement('div'); front.className = 'pv'
  back.innerHTML = `<div class="abs" id="bg0" style="inset:0"></div><div class="abs" id="bg" style="inset:0"></div>
   <div class="abs" style="inset:0;background-image:radial-gradient(circle,rgba(255,255,255,.75) 5px,transparent 6px);background-size:64px 64px"></div>
   <div id="blobs"></div><div class="abs" id="frame" style="border-radius:58px;background:#2b2140"></div>`
  root.insertBefore(back, stage); root.appendChild(front)
  root.style.background = '#fff'
  Object.assign(stage.style, { transformOrigin: '0 0', clipPath: 'inset(0px 40px 760px 0px round 44px)' })
  const blobs = [[-160, 120, 520, '#ffd23f'], [760, -80, 500, '#ff7fb0'], [720, 1500, 600, '#5cc8ff'], [-200, 1340, 560, '#8ee06b'], [820, 760, 380, '#b79bff']]
  back.querySelector('#blobs').innerHTML = blobs.map(([x, y, s, c]) => `<div class="abs" style="left:${x}px;top:${y}px;width:${s}px;height:${s}px;border-radius:50%;background:${c};opacity:.55"></div>`).join('')
  const toys = [[40, 120, 112, -14, 'orange', 'cube'], [918, 140, 100, 12, 'teal', 'spool'], [24, 760, 96, -18, 'sky', 'layers'], [954, 1000, 90, 18, 'yellow', 'star'], [52, 1560, 130, 10, 'purple', 'cube'], [850, 1610, 140, -10, 'pink', 'star'], [460, 1700, 96, 14, 'teal', 'layers'], [480, 70, 78, -8, 'yellow', 'star']]
  front.innerHTML = toys.map(([x, y, s, r, c, i]) => `<div class="toy t" style="left:${x}px;top:${y}px;width:${s}px;height:${s}px;background:${grad(c)}">${ICON[i]}</div>`).join('') +
   `<div id="confetti"></div>
   <div class="card sc" data-s="0" style="top:236px"><p class="pop" style="font-size:64px;font-weight:900">全新課程</p><p class="title pop">3D 列印</p><p class="pill pop" style="background:${grad('teal')};margin-top:8px;font-size:56px;padding:12px 44px">邊學習邊操作</p></div>
   <div class="card sc" data-s="1" style="top:260px"><p class="pill pop" style="background:${grad('purple')}">給 12 歲左右的孩子</p><div class="pop" style="margin-top:42px"><p class="bubble big">從<span style="color:#f5367a">認識印表機</span>開始</p></div></div>
   <div class="card sc" data-s="2" style="top:260px"><p class="pill pop" style="background:${grad('orange')}">做出自己的作品</p><div class="pop" style="margin-top:42px"><p class="bubble big" style="font-size:72px">設計<span style="color:#f5367a">自己的名牌吊飾</span></p></div></div>
   <div class="card sc" data-s="3" style="top:260px"><p class="pill pop" style="background:${grad('pink')}">邊學習邊操作</p><div class="pop" style="margin-top:42px"><p class="bubble big" style="font-size:68px">跟著老師學，<span style="color:#0fa595">自己動手試</span></p></div></div>
   <div class="card sc" data-s="4" style="top:260px"><p class="pill pop" style="background:${grad('sky')}">規劃中</p><div class="pop" style="margin-top:30px"><p class="bubble big">之後還會有…</p></div></div>
   <div class="card sc" data-s="5" style="top:250px"><p class="pill pop" style="background:${grad('sky')}">規劃中・最後一站</p><div class="pop" style="margin-top:28px"><p class="bubble" style="font-size:62px;font-weight:900;line-height:1.35">幫身邊的人<br><span style="color:#f5367a">解決一個小問題</span></p></div></div>
   <div id="grid">${[['筆筒・花瓶', '玩形狀', 'pink', ['cup', 'vase']], ['手機架', '印得成功', 'teal', ['phone']], ['收納盒・轉盤', '做得剛剛好', 'orange', ['box', 'spool']], ['省料的盒子', '省料又耐用', 'sky', ['leaf', 'box']], ['鑰匙圈', '跟 AI 一起做', 'purple', ['key']], ['我的作品', '解決一個小問題', 'yellow', ['bulb']]]
     .map(([t, u, c, ics], i) => `<div class="tile" style="left:${105 + (i % 2) * 450}px;top:${672 + Math.floor(i / 2) * 272}px;background:${grad(c)}"><div class="ics">${ics.map((k) => ICON[k]).join('')}</div><p class="t">${t}</p><p class="u">${u}</p></div>`).join('')}</div>
   <div class="card sc" data-s="6" style="top:250px"><p class="kick pop">evoleap・給孩子的 3D 列印課</p><p class="title pop" style="margin-top:24px">3D 列印</p><p class="pop" style="font-size:78px;font-weight:900">邊學習邊操作</p>
     <p class="pill pop" style="background:${grad('orange')};margin-top:34px;font-size:90px;padding:12px 90px;transform-origin:50% 50%">免費</p>
     <div class="pop" style="margin-top:36px"><p class="bubble" style="font-size:42px;font-weight:800;line-height:1.55">認識印表機<br>設計自己的名牌吊飾</p></div>
     <p class="pill pop" style="background:#2b2140;margin-top:40px;font-size:50px;padding:22px 42px">evoleap.io/courses/print3d</p>
     <p class="pop" style="font-size:30px;font-weight:700;line-height:1.6;margin-top:28px">動手印出作品需要一台入門 3D 印表機<br>噴頭和熱床很燙，列印和取件由大人操作</p></div>`
  const clamp = (v) => Math.max(0, Math.min(1, v))
  const back_ = (t) => { const c = 2.2; const u = clamp(t) - 1; return 1 + (c + 1) * u * u * u + c * u * u }
  const BG = ['linear-gradient(170deg,#ffe9a8,#ffc4b0 45%,#ffb3d9)', 'linear-gradient(170deg,#c9f1ff,#cfd8ff 50%,#e6c9ff)', 'linear-gradient(170deg,#fff0a6,#ffd3a1 50%,#ffb8b8)', 'linear-gradient(170deg,#d3ffd9,#b8f0ee 50%,#bcdcff)', 'linear-gradient(170deg,#e3d4ff,#ffd0ec 50%,#fff0b8)', 'linear-gradient(170deg,#c8f4e4,#fff2b0 50%,#ffcfa8)', 'linear-gradient(170deg,#ffe38f,#ffbfae 45%,#ffaed6 70%,#d4bcff)']
  window.__pv = (ms) => {
    let s = 0; STARTS.forEach((a, i) => { if (ms >= a) s = i })
    const t = ms - STARTS[s]
    back.querySelector('#bg0').style.background = BG[Math.max(0, s - 1)]
    Object.assign(back.querySelector('#bg').style, { background: BG[s], opacity: s === 0 ? 1 : clamp(t / 350) })
    back.querySelectorAll('#blobs > div').forEach((el, i) => { el.style.transform = `translate(${Math.sin(ms / 1900 + i * 2) * 36}px,${Math.cos(ms / 2300 + i) * 36}px)` })
    front.querySelectorAll('.t.toy').forEach((el, i) => {
      const [, , , r] = toys[i]
      const hide = (s === 4 || s === 5) && (i === 2 || i === 3) // 作品格子出現時,收掉會疊到的兩個
      const enter = back_((ms + 700 - i * 70) / 500)
      el.style.display = hide ? 'none' : ''
      el.style.transform = `translateY(${Math.sin(ms / 520 + i * 1.7) * 12}px) rotate(${r + Math.sin(ms / 700 + i) * 8}deg) scale(${enter})`
    })
    front.querySelectorAll('.sc').forEach((el) => {
      const on = Number(el.dataset.s) === s
      el.style.display = on ? '' : 'none'
      if (!on) return
      el.querySelectorAll(':scope > .pop').forEach((c, i) => {
        const p = (t - i * 110) / 420
        // 第一格就要看得到標題(當封面)
        const k = s === 0 ? 0.9 + 0.1 * back_((ms - i * 110) / 420) : 0.4 + 0.6 * back_(p)
        c.style.opacity = s === 0 ? 1 : clamp(p * 3)
        c.style.transform = `scale(${k}) rotate(${(1 - clamp(p)) * (i % 2 ? 6 : -6) * (s === 0 ? 0 : 1)}deg)`
      })
    })
    // 操作畫面框(前四段)
    const show = s < 4
    const sc = 0.68, x = 186, y = 696, pad = 16
    stage.style.display = show ? '' : 'none'
    stage.style.transform = `translate(${x}px,${y}px) scale(${sc})`
    const out = clamp((STARTS[4] - ms) / 260)
    const dip = Math.min(...[[4650, 60], [8450, 230], [12600, 60]].map(([c, hold]) => clamp((Math.abs(ms - c) - hold) / 220)))
    stage.style.opacity = Math.min(dip, out)
    const fr = back.querySelector('#frame')
    const colors = ['#f5498c', '#7650ee', '#ff7a2f', '#0fa595']
    Object.assign(fr.style, { display: show ? '' : 'none', left: `${x - pad}px`, top: `${y - pad}px`, width: `${Math.round(1040 * sc) + pad * 2}px`, height: `${Math.round(1160 * sc) + pad * 2}px`, boxSizing: 'border-box', background: '#fff', border: `10px solid color-mix(in srgb, ${colors[Math.min(s, 3)]} ${Math.round(100 * (s === 0 || s > 3 ? 1 : clamp(t / 350)))}%, ${colors[Math.min(Math.max(0, s - 1), 3)]})`, boxShadow: '0 40px 60px -24px rgba(80,30,90,.5)', opacity: out })
    const grid = front.querySelector('#grid')
    grid.style.display = s === 4 || s === 5 ? '' : 'none'
    grid.querySelectorAll('.tile').forEach((el, i) => {
      const p = (ms - STARTS[4] - 500 - i * 620) / 450
      const last = s === 5 && i === 5
      const pulse = last ? 1 + 0.07 * back_((ms - STARTS[5]) / 500) + 0.015 * Math.sin(ms / 220) : 1
      el.style.opacity = clamp(p * 3) * (s === 5 && i !== 5 ? 0.45 : 1)
      el.style.transform = `scale(${(0.3 + 0.7 * back_(p)) * pulse}) rotate(${(i % 2 ? 2.5 : -2.5) + Math.sin(ms / 650 + i) * 1.2}deg)`
    })
    const cf = front.querySelector('#confetti')
    if (!cf.children.length) cf.innerHTML = Array.from({ length: 46 }, (_, i) => `<div class="abs" style="width:${14 + (i % 3) * 5}px;height:${26 + (i % 4) * 5}px;border-radius:6px;background:${Object.values(COL)[i % 6][1]}"></div>`).join('')
    cf.style.display = s === 6 ? '' : 'none'
    // 彩紙只落在左右兩側,不蓋字
    Array.from(cf.children).forEach((el, i) => {
      const yy = ((i * 197) % 1900) - 300 + t * (0.12 + (i % 5) * 0.02)
      const xx = i % 2 ? 8 + ((i * 53) % 100) : 960 + ((i * 41) % 100)
      el.style.transform = `translate(${xx + Math.sin(t / 300 + i) * 10}px,${yy % 1960}px) rotate(${i * 37 + t / 6}deg)`
    })
  }
}, STARTS)

async function frame(ms) {
  await page.evaluate((ms) => { window.__promo.renderAt(Math.min(ms, window.__promo.duration)); window.__pv(ms) }, ms)
  for (let i = 0; ; i++) { try { return await page.screenshot({ type: 'png', timeout: 15000 }) } catch (e) { if (i >= 3) throw e; console.log('retry', ms); await page.bringToFront() } }
}
if (mode === 'probe') {
  const rows = []
  for (let i = 0; i < Math.ceil(15350 / 1000 * FPS); i++) {
    const ms = (i * 1000) / FPS
    rows.push(await page.evaluate((ms) => {
      window.__promo.renderAt(Math.min(ms, window.__promo.duration)); window.__pv(ms)
      const st = document.querySelector('[class*="record-stage"]')
      const sr = st.getBoundingClientRect(), k = sr.width / 1080
      const rel = (el) => { if (!el || !el.getClientRects().length) return null; const r = el.getBoundingClientRect(); return [r.left - sr.left, r.top - sr.top, r.width, r.height].map((v) => Math.round(v / k)) }
      const out = { ms: Math.round(ms), stage: [sr.left, sr.top, sr.width].map((v) => Math.round(v * 100) / 100) }
      for (const A of ['print3d-layers', 'print3d-nametag']) {
        const root = document.querySelector('.A-' + A)
        if (!root || getComputedStyle(root).visibility === 'hidden' || !root.getClientRects().length) continue
        out[A] = { root: rel(root), cls: root.className, kids: [...root.children].map((c) => [c.getAttribute('class'), rel(c)]) }
      }
      return out
    }, ms))
  }
  fs.writeFileSync(path.join(B, process.argv[3]), JSON.stringify(rows))
} else if (mode === 'stills') {
  for (const s of arg.split(',')) fs.writeFileSync(path.join(B, `out4/still-${s.padStart(5, '0')}.png`), await frame(Number(s) * 1000))
} else {
  const args = ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-']
  const fl = []
  STARTS.forEach((a, k) => { args.push('-i', path.join(B, `voice3/s${k + 1}.mp3`)); fl.push(`[${k + 1}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${a + 80}:all=1[a${k}]`) })
  args.push('-filter_complex', `${fl.join(';')};${STARTS.map((_, k) => `[a${k}]`).join('')}amix=inputs=${STARTS.length}:normalize=0,apad[aout]`, '-map', '0:v', '-map', '[aout]', '-c:a', 'aac', '-b:a', '160k')
  args.push('-t', (END / 1000).toFixed(3), '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(B, 'out4/v4.mp4'))
  const ff = spawn('ffmpeg', args, { stdio: ['pipe', 'inherit', 'inherit'] })
  const done = new Promise((r) => ff.on('close', r))
  const n = Math.ceil((END / 1000) * FPS)
  for (let i = 0; i < n; i++) if (!ff.stdin.write(await frame((i * 1000) / FPS))) await new Promise((r) => ff.stdin.once('drain', r))
  ff.stdin.end(); console.log('ffmpeg', await done, 'frames', n)
}
console.log(problems.join('\n'))
await browser.close()
