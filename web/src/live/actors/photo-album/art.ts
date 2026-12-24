// 相簿裡的照片:全部是程式畫的 SVG 插圖(九份、老街、茶、夜景、山海、小吃…),用種子決定細節與色調,不用真實照片、檔案很小。
// 同一個 (場景, 種子) 一定畫出同一張;前三張「主角」(street、teahouse、tea)與 tripace 模擬網頁(content/live/profit/site/tp-*)的三張照片是同一批。
export const SCENES = ['street', 'teahouse', 'tea', 'harbor', 'sunset', 'snack', 'temple', 'stairs', 'leaves', 'bamboo', 'rain'] as const
export type Scene = (typeof SCENES)[number]
/** 主角照片:腳本用名字指定(scroll、pick、target) */
export const HEROES = ['street', 'teahouse', 'tea'] as const
export type Hero = (typeof HEROES)[number]

function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296)
  }
}
const f = (n: number): string => n.toFixed(1)
const svg = (inner: string): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice">${inner}</svg>`
const defs = (p: string): string =>
  `<defs><radialGradient id="${p}g"><stop offset="0" stop-color="#ff9a4a" stop-opacity=".75"/><stop offset="1" stop-color="#ff6a2a" stop-opacity="0"/></radialGradient><radialGradient id="${p}w"><stop offset="0" stop-color="#ffd089" stop-opacity=".9"/><stop offset="1" stop-color="#ff9a4a" stop-opacity="0"/></radialGradient></defs>`
const sky = (p: string, a: string, b: string, c: string): string =>
  `<linearGradient id="${p}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".6" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient><rect x="-400" width="1100" height="400" fill="url(#${p}s)"/>`
function lanterns(p: string, ys: number[], x0: number, x1: number, n: number, r: number, rnd: () => number): string {
  let o = ''
  for (const y of ys) {
    o += `<path d="M${x0} ${y} Q${f((x0 + x1) / 2)} ${y + 16} ${x1} ${y}" stroke="#2a1a14" stroke-width="1.2" fill="none"/>`
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n
      const x = x0 + (x1 - x0) * t
      const yy = y + 64 * t * (1 - t)
      const rr = r * (0.8 + rnd() * 0.4)
      o += `<circle cx="${f(x)}" cy="${f(yy + rr)}" r="${f(rr * 2.4)}" fill="url(#${p}g)"/><ellipse cx="${f(x)}" cy="${f(yy + rr)}" rx="${f(rr)}" ry="${f(rr * 1.15)}" fill="#d8402a"/><rect x="${f(x - rr * 0.5)}" y="${f(yy - 1)}" width="${f(rr)}" height="2.5" fill="#3a2418"/>`
    }
  }
  return o
}
const person = (x: number, y: number, s: number, c: string): string => `<circle cx="${x}" cy="${y}" r="${f(5 * s)}" fill="${c}"/><path d="M${f(x - 8 * s)} ${f(y + 34 * s)} q0 ${f(-26 * s)} ${f(8 * s)} ${f(-26 * s)} q${f(8 * s)} 0 ${f(8 * s)} ${f(26 * s)}z" fill="${c}"/>`

function street(p: string, seed: number): string {
  const r = rng(seed)
  let s = defs(p) + sky(p, '#1b1f3a', '#5a3a45', '#e08a4a')
  s += '<path d="M0 60 L70 90 L70 400 L0 400z" fill="#1a1412"/><path d="M300 40 L228 84 L228 400 L300 400z" fill="#1d1613"/>'
  for (const side of [0, 1]) for (let i = 0; i < 7; i++) s += `<rect x="${side ? 240 + (i % 2) * 20 : 14 + (i % 2) * 22}" y="${110 + i * 38}" width="16" height="22" fill="#f5b25a" opacity="${f(0.5 + r() * 0.45)}"/>`
  s += '<path d="M96 400 L112 120 L188 120 L204 400z" fill="#3a2a24"/>'
  for (let i = 0; i < 14; i++) s += `<rect x="${f(110 - i * 1.2)}" y="${130 + i * 20}" width="${f(80 + i * 2.4)}" height="2.5" fill="#f0a860" opacity=".35"/>`
  s += lanterns(p, [70, 104, 140], 8, 292, 9, 6, r) + `<ellipse cx="150" cy="150" rx="80" ry="40" fill="url(#${p}w)" opacity=".45"/>`
  for (const [x, y, c] of [[130, 300, '#120c0a'], [160, 330, '#0e0908'], [190, 290, '#17100d'], [110, 360, '#0b0706'], [210, 350, '#120c0a'], [150, 270, '#1b130f']] as const) s += person(x, y, 1 + (y - 250) / 260, c)
  return svg(s)
}
function teahouse(p: string, seed: number): string {
  const r = rng(seed)
  let s = defs(p) + sky(p, '#1e2540', '#6a4150', '#d9824a')
  s += '<path d="M-400 230 L0 230 Q80 180 160 215 T300 200 L700 220 L700 400 L-400 400z" fill="#1a1a24"/>'
  s += '<rect x="46" y="130" width="170" height="250" fill="#2a1d18"/><path d="M36 134 L131 100 L226 134z" fill="#14100e"/><rect x="36" y="134" width="190" height="6" fill="#0d0908"/>'
  for (let row = 0; row < 3; row++) {
    const y = 150 + row * 70
    s += `<rect x="46" y="${y + 52}" width="170" height="5" fill="#120d0b"/>`
    for (let c = 0; c < 4; c++) { const x = 58 + c * 40; s += `<rect x="${x}" y="${y}" width="28" height="42" fill="#f6b45a" opacity="${f(0.95 - ((row + c) % 3) * 0.15)}"/><path d="M${x + 14} ${y} v42 M${x} ${y + 21} h28" stroke="#4a2f1d" stroke-width="1.4"/>` }
  }
  s += '<rect x="108" y="300" width="46" height="80" fill="#3a2418"/><rect x="114" y="308" width="34" height="72" fill="#f2a24a" opacity=".85"/>'
  s += lanterns(p, [142, 212, 282], 46, 216, 6, 6, r)
  s += '<rect x="226" y="96" width="46" height="200" rx="3" fill="#b2231c"/><rect x="226" y="96" width="46" height="6" fill="#701611"/>'
  ;[...'山城茶樓'].forEach((ch, i) => { s += `<text x="249" y="${134 + i * 38}" font-size="26" font-weight="700" text-anchor="middle" fill="#fbe9c8" font-family="serif">${ch}</text>` })
  return svg(s + '<path d="M36 380 H226 V400 H36z" fill="#120d0b"/>')
}
function tea(p: string, seed: number): string {
  const r = rng(seed)
  let s = defs(p) + `<linearGradient id="${p}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1d17"/><stop offset="1" stop-color="#4a2f1f"/></linearGradient><rect width="300" height="400" fill="url(#${p}b)"/>`
  for (let i = 0; i < 10; i++) s += `<circle cx="${Math.floor(10 + r() * 280)}" cy="${Math.floor(10 + r() * 160)}" r="${Math.floor(10 + r() * 16)}" fill="url(#${p}w)" opacity="${f(0.25 + r() * 0.35)}"/>`
  s += '<rect x="0" y="250" width="300" height="150" fill="#5b3a24"/>' + [0, 1, 2, 3, 4].map((i) => `<rect x="0" y="${262 + i * 26}" width="300" height="2" fill="#3c2415" opacity=".7"/>`).join('') + '<rect x="20" y="300" width="260" height="22" rx="4" fill="#2e1c12"/>'
  s += '<ellipse cx="108" cy="262" rx="52" ry="36" fill="#3a2a22"/><path d="M62 244 q46 -30 92 0" fill="#4a362c"/><ellipse cx="108" cy="222" rx="18" ry="7" fill="#2b1e18"/><rect x="104" y="208" width="8" height="12" rx="3" fill="#2b1e18"/><path d="M158 254 q40 -4 44 -34 l-8 -2 q-6 24 -36 26z" fill="#3a2a22"/><path d="M58 248 q-32 -4 -30 24 q2 20 30 14" stroke="#3a2a22" stroke-width="9" fill="none"/>'
  for (const [x, y] of [[212, 292], [250, 306]]) s += `<ellipse cx="${x}" cy="${y}" rx="26" ry="9" fill="#efe6d4"/><path d="M${x - 26} ${y} q4 28 26 28 q22 0 26 -28z" fill="#e6dcc8"/><ellipse cx="${x}" cy="${y}" rx="21" ry="6" fill="#c8a857"/>`
  for (const x of [96, 116, 140]) s += `<path d="M${x} 204 q-10 -22 0 -44 q10 -22 0 -44" stroke="#f3e4cc" stroke-width="5" fill="none" opacity=".35" stroke-linecap="round"/>`
  return svg(s)
}
function harbor(p: string, seed: number): string {
  const r = rng(seed)
  let s = defs(p) + sky(p, '#101a38', '#2b3a6a', '#c9775a')
  s += '<rect x="0" y="250" width="300" height="150" fill="#16213f"/>'
  for (let i = 0; i < 14; i++) s += `<rect x="${Math.floor(r() * 280)}" y="${258 + i * 9}" width="${Math.floor(30 + r() * 70)}" height="2" fill="#ffc47a" opacity="${f(0.15 + r() * 0.4)}"/>`
  s += '<path d="M0 250 L40 210 L90 238 L150 196 L220 236 L300 204 L300 250z" fill="#0d1226"/>'
  for (let i = 0; i < 26; i++) s += `<rect x="${Math.floor(r() * 290)}" y="${Math.floor(214 + r() * 34)}" width="3" height="3" fill="#ffd08a" opacity="${f(0.5 + r() * 0.5)}"/>`
  s += '<circle cx="230" cy="90" r="22" fill="#fbe9b4" opacity=".92"/><circle cx="230" cy="90" r="46" fill="url(#' + p + 'w)" opacity=".5"/>'
  return svg(s)
}
function sunset(p: string, seed: number): string {
  const r = rng(seed)
  const hue = r() < 0.5 ? ['#3a2a5a', '#d2605a', '#f6b25a'] : ['#2a3a6a', '#e07a5a', '#fbd078']
  let s = defs(p) + sky(p, hue[0], hue[1], hue[2])
  s += '<circle cx="150" cy="238" r="42" fill="#fff0c0"/><rect x="0" y="262" width="300" height="140" fill="#27304f"/>'
  for (let i = 0; i < 9; i++) s += `<rect x="${f(120 - i * 3)}" y="${268 + i * 11}" width="${f(60 + i * 6)}" height="3" fill="#ffd89a" opacity="${f(0.7 - i * 0.06)}"/>`
  s += '<path d="M-20 262 Q60 200 140 250 T300 236 L300 262z" fill="#1b2038"/>'
  return svg(s)
}
function snack(p: string, seed: number): string {
  const r = rng(seed)
  let s = defs(p) + `<rect width="300" height="400" fill="#1c1411"/>` + lanterns(p, [40, 70], 0, 300, 8, 7, r)
  s += '<rect x="20" y="210" width="260" height="120" rx="6" fill="#4a2f1f"/><rect x="20" y="200" width="260" height="16" fill="#7a4a2a"/><rect x="40" y="130" width="220" height="70" fill="#d8402a" opacity=".9"/>'
  ;[...'魚丸湯'].forEach((ch, i) => { s += `<text x="${100 + i * 50}" y="180" font-size="34" font-weight="700" text-anchor="middle" fill="#fbe9c8" font-family="serif">${ch}</text>` })
  for (let i = 0; i < 5; i++) s += `<ellipse cx="${60 + i * 46}" cy="250" rx="19" ry="10" fill="#f0e2c2"/><ellipse cx="${60 + i * 46}" cy="246" rx="15" ry="6" fill="#d9923d"/>`
  for (const x of [80, 150, 220]) s += `<path d="M${x} 236 q-8 -20 0 -40 q8 -20 0 -40" stroke="#fff" stroke-width="5" fill="none" opacity=".3" stroke-linecap="round"/>`
  s += person(60, 320, 1.4, '#0c0807') + person(235, 330, 1.5, '#0e0908')
  return svg(s)
}
function temple(p: string, seed: number): string {
  const r = rng(seed)
  let s = defs(p) + sky(p, '#1f2547', '#7b4a55', '#e39a5a')
  s += '<path d="M20 190 Q150 120 280 190 L270 204 Q150 150 30 204z" fill="#7a2a22"/><path d="M50 230 Q150 170 250 230 L240 246 Q150 196 60 246z" fill="#8f3328"/><rect x="70" y="246" width="160" height="110" fill="#5a2a20"/>'
  for (let i = 0; i < 4; i++) s += `<rect x="${86 + i * 38}" y="246" width="10" height="110" fill="#c9553f"/>`
  s += '<rect x="98" y="290" width="104" height="66" fill="#f3b25a" opacity=".85"/>' + lanterns(p, [214], 60, 240, 5, 7, r)
  return svg(s + '<rect x="0" y="356" width="300" height="44" fill="#16100e"/>')
}
function stairs(p: string, seed: number): string {
  const r = rng(seed)
  let s = defs(p) + sky(p, '#161a33', '#4a3042', '#c9754a')
  for (let i = 0; i < 16; i++) s += `<path d="M${f(60 - i * 2)} ${400 - i * 22} H${f(240 + i * 2)} V${400 - i * 22 - 18} H${f(60 - i * 2)}z" fill="${i % 2 ? '#3a2a24' : '#2a1d19'}"/><rect x="${f(60 - i * 2)}" y="${400 - i * 22 - 20}" width="${f(180 + i * 4)}" height="3" fill="#f0a860" opacity="${f(0.15 + r() * 0.2)}"/>`
  s += '<rect x="0" y="0" width="60" height="400" fill="#120d0b"/><rect x="240" y="0" width="60" height="400" fill="#140e0c"/>' + lanterns(p, [30, 70, 110], 0, 300, 7, 8, r)
  return svg(s)
}
function leaves(_p: string, seed: number): string {
  const r = rng(seed)
  let s = `<rect width="300" height="400" fill="#c9b48a"/>`
  for (let i = 0; i < 90; i++) s += `<ellipse cx="${f(r() * 300)}" cy="${f(r() * 400)}" rx="${f(8 + r() * 10)}" ry="${f(2.5 + r() * 3)}" fill="${['#5a6b3a', '#4a5a2e', '#6b7a44', '#3a4a26'][Math.floor(r() * 4)]}" transform="rotate(${f(r() * 180)} ${f(r() * 300)} ${f(r() * 400)})"/>`
  s += '<circle cx="150" cy="200" r="90" fill="#f3ead6"/><circle cx="150" cy="200" r="76" fill="#e7d9b8"/>'
  for (let i = 0; i < 40; i++) s += `<ellipse cx="${f(110 + r() * 80)}" cy="${f(160 + r() * 80)}" rx="9" ry="2.6" fill="#51622f" transform="rotate(${f(r() * 180)} 150 200)"/>`
  return svg(s)
}
function bamboo(p: string, seed: number): string {
  const r = rng(seed)
  let s = defs(p) + sky(p, '#14231c', '#2f5a45', '#a8c78a')
  for (let i = 0; i < 9; i++) { const x = 10 + i * 34 + r() * 14; const w = 10 + r() * 10; s += `<rect x="${f(x)}" y="0" width="${f(w)}" height="400" fill="${i % 2 ? '#1f3a2a' : '#2a4d37'}"/>`; for (let k = 0; k < 7; k++) s += `<rect x="${f(x)}" y="${40 + k * 56 + Math.floor(r() * 10)}" width="${f(w)}" height="3" fill="#0f1f16"/>` }
  s += `<ellipse cx="170" cy="120" rx="110" ry="140" fill="url(#${p}w)" opacity=".28"/>`
  return svg(s)
}
function rain(p: string, seed: number): string {
  const r = rng(seed)
  let s = defs(p) + sky(p, '#161b2e', '#34415e', '#8a6a6a')
  s += '<rect x="0" y="300" width="300" height="100" fill="#222a3e"/>' + lanterns(p, [60, 96], 0, 300, 8, 6, r)
  for (let i = 0; i < 60; i++) s += `<path d="M${f(r() * 300)} ${f(r() * 380)} l-4 14" stroke="#cfd8f0" stroke-width="1" opacity="${f(0.2 + r() * 0.3)}"/>`
  s += '<path d="M100 236 q50 -60 100 0z" fill="#b2231c"/><rect x="148" y="236" width="3" height="60" fill="#2a1a14"/>' + person(150, 266, 1.6, '#0d0a09')
  for (let i = 0; i < 6; i++) s += `<ellipse cx="${f(30 + r() * 240)}" cy="${f(320 + r() * 60)}" rx="${f(10 + r() * 14)}" ry="3" fill="none" stroke="#9fb0d8" opacity=".35"/>`
  return svg(s)
}
const DRAW: Record<Scene, (p: string, seed: number) => string> = { street, teahouse, tea, harbor, sunset, snack, temple, stairs, leaves, bamboo, rain }

/** 畫一張照片(p 是 SVG 內 id 的前綴,同一頁每張要不同) */
export function drawPhoto(scene: Scene, seed: number, p: string): string {
  return DRAW[scene](p, seed)
}
/** 相簿裡第 i 張照片的場景:主角固定在 heroAt 的位置,其餘依序輪流(相鄰不重複) */
export function sceneAt(i: number, heroAt: Record<Hero, number>): { scene: Scene; seed: number; hero?: Hero } {
  const hero = HEROES.find((h) => heroAt[h] === i)
  if (hero) return { scene: hero, seed: 7 }
  const rest = SCENES.filter((s) => !(HEROES as readonly string[]).includes(s))
  return { scene: rest[(i * 5 + 3) % rest.length], seed: 100 + i * 13 }
}
