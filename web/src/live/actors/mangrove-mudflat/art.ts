// 泥灘上各種東西的 SVG 字串。座標是工作區的 px,s 是整體大小的倍率;只由參數決定。
const n = (v: number) => v.toFixed(1)

/** 固定的假亂數(泥地上的顆粒) */
const speck = (i: number, k: number) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
  return v - Math.floor(v)
}

/** 天空、潮水、泥灘、潮溝。dense 0–1:小苗越密,泥越高越硬、潮溝越窄、卡住垃圾 */
export function ground(w: number, h: number, s: number, dense: number, ms: number): string {
  const sea = h * 0.2
  const wave = (y: number, amp: number, shift: number) => {
    let d = `M0 ${n(y)}`
    for (let i = 0; i <= 12; i++) d += ` L${n((w * i) / 12)} ${n(y + Math.sin(i * 1.4 + shift) * amp)}`
    return d
  }
  let out = `<defs>
<linearGradient id="mg-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe8ee"/><stop offset="1" stop-color="#f4efdc"/></linearGradient>
<linearGradient id="mg-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5f9fb0"/><stop offset="1" stop-color="#9ac6c2"/></linearGradient>
<linearGradient id="mg-mud" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b39c76"/><stop offset=".35" stop-color="#977c58"/><stop offset="1" stop-color="#6f5639"/></linearGradient>
</defs>
<rect width="${n(w)}" height="${n(sea)}" fill="url(#mg-sky)"/>
<circle cx="${n(w * 0.12)}" cy="${n(h * 0.075)}" r="${n(30 * s)}" fill="#ffe29a" opacity="${n(1 - dense * 0.5)}"/>
<path d="M0 ${n(h * 0.115)} Q${n(w * 0.2)} ${n(h * 0.07)} ${n(w * 0.42)} ${n(h * 0.115)} T${n(w)} ${n(h * 0.1)} V${n(h * 0.13)} H0 Z" fill="#a9c3b4"/>
<rect y="${n(h * 0.115)}" width="${n(w)}" height="${n(sea)}" fill="url(#mg-sea)"/>`
  for (let i = 0; i < 3; i++) out += `<path d="${wave(h * (0.14 + i * 0.025), 3 * s, ms / 900 + i * 2)}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="${n(2 * s)}"/>`
  out += `<path d="${wave(sea, 9 * s, ms / 1400)} L${n(w)} ${n(h)} L0 ${n(h)} Z" fill="url(#mg-mud)"/>
<path d="${wave(sea, 9 * s, ms / 1400)}" fill="none" stroke="#eef6ee" stroke-opacity=".7" stroke-width="${n(5 * s)}"/>`
  // 開闊泥地的反光
  for (let i = 0; i < 7; i++) {
    const x = w * (0.08 + speck(i, 1) * 0.8)
    const y = h * (0.32 + speck(i, 2) * 0.6)
    out += `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n((50 + speck(i, 3) * 60) * s)}" ry="${n((7 + speck(i, 4) * 8) * s)}" fill="#e9dcc0" opacity="${n(0.2 * (1 - dense))}"/>`
  }
  for (let i = 0; i < 180; i++) {
    const x = speck(i, 5) * w
    const y = h * (0.23 + speck(i, 6) * 0.77)
    out += `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n((1.5 + speck(i, 7) * 4) * s)}" ry="${n((1 + speck(i, 7) * 2) * s)}" fill="${speck(i, 8) > 0.5 ? '#f6e7c4' : '#33230f'}" opacity=".2"/>`
  }
  // 潮溝:密了就變窄、變濁
  const width = (58 - dense * 40) * s
  const creek = `M${n(w * 0.5)} ${n(sea)} C${n(w * 0.4)} ${n(h * 0.45)} ${n(w * 0.68)} ${n(h * 0.6)} ${n(w * 0.55)} ${n(h * 0.75)} S${n(w * 0.34)} ${n(h * 0.9)} ${n(w * 0.4)} ${n(h * 1.02)}`
  out += `<path d="${creek}" fill="none" stroke="#5d4830" stroke-width="${n(width + 12 * s)}" stroke-linecap="round" opacity=".55"/>
<path d="${creek}" fill="none" stroke="${dense > 0.6 ? '#7f8a72' : '#86b4b2'}" stroke-width="${n(width)}" stroke-linecap="round"/>
<path d="${creek}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="${n(3 * s)}" stroke-dasharray="${n(26 * s)} ${n(40 * s)}" stroke-dashoffset="${n(-ms / 30)}"/>`
  // 淤積的泥堆
  if (dense > 0.4) {
    const o = Math.min(1, (dense - 0.4) * 2.5)
    for (const [x, y, r] of [[0.46, 0.55, 46], [0.63, 0.72, 60], [0.45, 0.86, 52]]) out += `<ellipse cx="${n(w * x)}" cy="${n(h * y)}" rx="${n(r * s)}" ry="${n(r * 0.32 * s)}" fill="#a58a62" opacity="${n(o * 0.85)}"/>`
    // 卡住的垃圾:瓶子和塑膠袋
    out += `<g opacity="${n(o)}" transform="translate(${n(w * 0.545)} ${n(h * 0.75)}) scale(${n(s)})">
<g transform="rotate(-24)"><rect x="-30" y="-9" width="44" height="18" rx="8" fill="#d8eef2" stroke="#5c8a96" stroke-width="2.5"/><rect x="14" y="-5" width="11" height="10" rx="2" fill="#2f7fc0"/></g>
<path d="M14 22 q8 -20 20 -8 q16 -2 10 16 q-14 12 -30 -8 z" fill="#f4f4ee" stroke="#9b9b92" stroke-width="2"/></g>`
  }
  return out
}

export function mudHole(x: number, y: number, s: number): string {
  return `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(19 * s)}" ry="${n(8 * s)}" fill="#c0a67c" opacity=".7"/><ellipse cx="${n(x)}" cy="${n(y + 1 * s)}" rx="${n(10 * s)}" ry="${n(4.5 * s)}" fill="#4a3620"/>`
}

type SeedLook = { lean?: number; up?: number; grow?: number; fade?: number; loose?: boolean; falling?: boolean; held?: boolean }

/** 胎生苗:像一枝筆的下胚軸(下端尖),上面一對葉子 */
export function seedling(x: number, y: number, s: number, o: SeedLook = {}): string {
  const { lean = 0, up = 0, grow = 1, fade = 1, loose = false, falling = false, held = false } = o
  let out = `<g opacity="${n(fade)}">`
  if (!falling) {
    out += `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(24 * s)}" ry="${n(9 * s)}" fill="#33220f" opacity=".32"/>`
    if (held) out += `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(34 * s)}" ry="${n(15 * s)}" fill="none" stroke="#ffd966" stroke-width="${n(4 * s)}"/>`
  }
  out += `<g transform="translate(${n(x)} ${n(y - up)}) rotate(${n(lean)}) scale(${n(s * Math.max(0.01, grow))})">
<path d="M0 ${loose || falling ? 22 : 2} C-5 -6 -11 -30 -7 -62 C-5 -80 -3 -92 -1 -100 L4 -100 C6 -88 9 -70 8 -50 C7 -26 4 -4 0 ${loose || falling ? 22 : 2} Z" fill="#7f8f34" stroke="#44521c" stroke-width="2.5"/>
<path d="M-3 -80 C-6 -56 -5 -32 -1 -12" fill="none" stroke="#d3d98a" stroke-width="3" stroke-linecap="round" opacity=".75"/>
<path d="M1 -98 C-12 -104 -34 -106 -40 -126 C-18 -132 -2 -118 1 -98 Z" fill="#3f8650" stroke="#245234" stroke-width="2"/>
<path d="M3 -98 C16 -102 38 -102 46 -120 C26 -130 6 -118 3 -98 Z" fill="#59a362" stroke="#245234" stroke-width="2"/>
<path d="M2 -98 C-6 -112 -4 -126 3 -134 C11 -124 10 -110 2 -98 Z" fill="#8cc474"/>
</g></g>`
  return out
}

export function splash(x: number, y: number, s: number, p: number): string {
  let out = ''
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.12 + (i / 8) * 0.76)
    const d = (40 + speck(i, 9) * 50) * s * p
    out += `<circle cx="${n(x + Math.cos(a) * d)}" cy="${n(y - Math.sin(a) * d * 1.4 + p * p * 70 * s)}" r="${n((3 + speck(i, 10) * 5) * s * (1 - p * 0.5))}" fill="#4d3820" opacity="${n(1 - p)}"/>`
  }
  return out
}

/** 招潮蟹和牠的洞;up 0–1 從洞裡爬出多少 */
export function crab(x: number, y: number, s: number, up: number, t: number, flip: boolean): string {
  let out = `<ellipse cx="${n(x)}" cy="${n(y + 10 * s)}" rx="${n(20 * s)}" ry="${n(8 * s)}" fill="#3a2815" opacity="${n(0.35 + up * 0.35)}"/>`
  if (up <= 0.02) return out
  const wave = Math.sin(t) * 6
  const legs = [-1, 1]
    .map((d) => [0, 1, 2].map((i) => `<path d="M${d * 12} ${i * 4 - 3} q${d * 10} ${-6 + i} ${d * (17 - i)} ${6 + i * 3}"/>`).join(''))
    .join('')
  out += `<g transform="translate(${n(x)} ${n(y + (1 - up) * 14 * s)}) scale(${n(s * 1.25 * up * (flip ? -1 : 1))} ${n(s * 1.25 * up)})" opacity="${n(Math.min(1, up * 2))}">
<g fill="none" stroke="#b9481f" stroke-width="3.2" stroke-linecap="round">${legs}<path d="M-6 -8 L-8 -21"/><path d="M6 -8 L8 -21"/></g>
<circle cx="-8" cy="-22" r="3.6" fill="#231a12"/><circle cx="8" cy="-22" r="3.6" fill="#231a12"/><circle cx="-9" cy="-23" r="1.1" fill="#fff"/><circle cx="7" cy="-23" r="1.1" fill="#fff"/>
<path d="M-17 0 C-18 -12 18 -12 17 0 C15 11 -15 11 -17 0 Z" fill="#e8662c" stroke="#8f3413" stroke-width="2"/>
<path d="M-9 -5 q9 -4 18 0" fill="none" stroke="#ffb27a" stroke-width="2.5" stroke-linecap="round"/>
<g transform="translate(0 ${n(wave - 3)})"><path d="M15 2 C18 -16 38 -22 43 -10 L31 -9 L42 -4 C38 8 20 12 15 2 Z" fill="#ffc23d" stroke="#a55f10" stroke-width="2"/></g>
<path d="M-15 0 q-9 -7 -12 0 q4 6 12 3 z" fill="#e8662c" stroke="#8f3413" stroke-width="1.6"/>
</g>`
  return out
}

/** 白色水鳥:stay 1 站在泥灘上覓食,0 飛走了 */
export function bird(x: number, y: number, s: number, stay: number, flip: boolean): string {
  if (stay <= 0.02) return ''
  return `<g transform="translate(${n(x)} ${n(y - (1 - stay) * 120 * s)}) scale(${n(flip ? -s : s)} ${n(s)})" opacity="${n(stay)}">
<ellipse cx="0" cy="2" rx="30" ry="6" fill="#33220f" opacity="${n(0.25 * stay)}"/>
<path d="M-4 -34 L-8 0 M8 -34 L10 0" stroke="#3a342c" stroke-width="3" stroke-linecap="round" fill="none"/>
<path d="M-36 -50 C-22 -68 18 -66 24 -48 C16 -30 -16 -28 -36 -50 Z" fill="#fdfdf8" stroke="#8d9698" stroke-width="2"/>
<path d="M14 -52 C34 -60 18 -80 30 -92" fill="none" stroke="#fdfdf8" stroke-width="9" stroke-linecap="round"/>
<circle cx="32" cy="-93" r="8" fill="#fdfdf8" stroke="#8d9698" stroke-width="1.5"/><circle cx="34" cy="-95" r="1.8" fill="#222"/>
<path d="M39 -94 L64 -86 L38 -88 Z" fill="#e5a32c"/></g>`
}

/** 右上角保留的紅樹林:支柱根、樹冠、圍起來的繩子與告示 */
export function keepArea(w: number, h: number, s: number, warn: number): string {
  const [x0, y1] = [w * 0.69, h * 0.38]
  let out = `<path d="M${n(x0)} ${n(h * 0.2)} Q${n(w * 0.84)} ${n(h * 0.17)} ${n(w)} ${n(h * 0.2)} V${n(y1)} H${n(x0 + 20 * s)} Q${n(x0)} ${n(y1)} ${n(x0)} ${n(y1 - 20 * s)} Z" fill="#5b4a2c" opacity=".35"/>`
  const trees: [number, number, number][] = [[0.75, 0.27, 0.8], [0.93, 0.25, 0.95], [0.84, 0.31, 1.1], [0.97, 0.32, 0.75]]
  for (const [tx, ty, k] of trees) {
    const [x, y, u] = [w * tx, h * ty, Math.min(s, w / 1100) * k]
    out += `<g transform="translate(${n(x)} ${n(y)}) scale(${n(u)})">
<g fill="none" stroke="#5a4326" stroke-width="6" stroke-linecap="round"><path d="M0 -40 V8"/><path d="M0 -18 Q-20 -12 -28 10"/><path d="M0 -14 Q20 -8 30 10"/><path d="M0 -6 Q-10 0 -12 12"/></g>
<g fill="#2c6240"><circle cx="-34" cy="-48" r="30"/><circle cx="32" cy="-50" r="32"/><circle cx="0" cy="-72" r="40"/><circle cx="0" cy="-42" r="30"/></g>
<g fill="#488756"><circle cx="-22" cy="-70" r="20"/><circle cx="18" cy="-78" r="22"/><circle cx="34" cy="-52" r="15"/></g>
<g fill="#7db274" opacity=".8"><circle cx="-8" cy="-88" r="9"/><circle cx="24" cy="-90" r="7"/><circle cx="-34" cy="-60" r="8"/></g></g>`
  }
  const fence = `M${n(x0)} ${n(h * 0.2)} V${n(y1)} H${n(w)}`
  out += `<path d="${fence}" fill="none" stroke="${warn > 0.5 ? '#ff7b4a' : '#ffe6a3'}" stroke-width="${n((4 + warn * 5) * s)}" stroke-dasharray="${n(16 * s)} ${n(10 * s)}"/>`
  const posts = [[x0, h * 0.23], [x0, h * 0.3], [x0, y1], [w * 0.8, y1], [w * 0.9, y1]]
  for (const [x, y] of posts) out += `<rect x="${n(x - 5 * s)}" y="${n(y - 26 * s)}" width="${n(10 * s)}" height="${n(32 * s)}" rx="${n(3 * s)}" fill="#a5774a" stroke="#593c20" stroke-width="${n(2 * s)}"/>`
  out += `<g transform="translate(${n(w * 0.845)} ${n(y1 + 4 * s)}) scale(${n(s * (1 + warn * 0.1))})">
<rect x="-92" y="-18" width="184" height="42" rx="10" fill="${warn > 0.5 ? '#c4461d' : '#fff6da'}" stroke="#8a5a22" stroke-width="3"/>
<text y="11" text-anchor="middle" font-size="25" font-weight="700" fill="${warn > 0.5 ? '#fff' : '#6b3d12'}">保留區　不能拔</text></g>`
  return out
}
