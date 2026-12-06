// 大象種子場景的插圖(SVG 字串)。座標單位:s 是舞台比例;大象與樹各自在自己的座標裡畫,再用 transform 放到位置。
// 光影用漸層與疊層表現:受光面、背光面、皺褶、地面陰影。

const h = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

export const defs = (): string => `<defs>
  <linearGradient id="es-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe0f2"/><stop offset=".62" stop-color="#f6efd8"/><stop offset="1" stop-color="#f9e7bd"/></linearGradient>
  <radialGradient id="es-sun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6c8"/><stop offset=".45" stop-color="#ffe9a0" stop-opacity=".8"/><stop offset="1" stop-color="#ffe9a0" stop-opacity="0"/></radialGradient>
  <linearGradient id="es-soil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9a266"/><stop offset="1" stop-color="#a8793f"/></linearGradient>
  <linearGradient id="es-soil2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9b678"/><stop offset="1" stop-color="#bf9250"/></linearGradient>
  <linearGradient id="es-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9bcc6"/><stop offset=".55" stop-color="#9b9ea9"/><stop offset="1" stop-color="#7d808b"/></linearGradient>
  <linearGradient id="es-back" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8e919c"/><stop offset="1" stop-color="#6c6f7a"/></linearGradient>
  <linearGradient id="es-ear" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a4a7b1"/><stop offset="1" stop-color="#858894"/></linearGradient>
  <linearGradient id="es-tusk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#e3d8bd"/></linearGradient>
  <radialGradient id="es-leaf" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#7cb860"/><stop offset="1" stop-color="#3f7a35"/></radialGradient>
  <radialGradient id="es-leaf2" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#8fc46b"/><stop offset="1" stop-color="#4f8f3d"/></radialGradient>
  <linearGradient id="es-dust" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#b98a5c" stop-opacity="0"/><stop offset="1" stop-color="#a8774a" stop-opacity=".5"/></linearGradient>
  <linearGradient id="es-rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".25" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <radialGradient id="es-ao" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#3b3d48" stop-opacity=".55"/><stop offset="1" stop-color="#3b3d48" stop-opacity="0"/></radialGradient>
  <pattern id="es-skin" width="11" height="11" patternUnits="userSpaceOnUse"><circle cx="2" cy="3" r=".9" fill="#4a4c58" opacity=".22"/><circle cx="7.5" cy="8" r="1.1" fill="#4a4c58" opacity=".18"/><path d="M5 1 l3 2" stroke="#4a4c58" stroke-width=".7" opacity=".2"/></pattern>
  <linearGradient id="es-bark" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a6439"/><stop offset=".5" stop-color="#6b4a2b"/><stop offset="1" stop-color="#4f361d"/></linearGradient>
</defs>`

/** 天空、太陽、遠山與遠處的樹影 */
export function sky(w: number, hh: number, s: number, horizon: number): string {
  let out = `<rect width="${w}" height="${horizon}" fill="url(#es-sky)"/>
    <circle cx="${w * 0.82}" cy="${horizon * 0.22}" r="${120 * s}" fill="url(#es-sun)"/><circle cx="${w * 0.82}" cy="${horizon * 0.22}" r="${26 * s}" fill="#fff3b8"/>`
  // 雲
  for (const [cx, cy, sc] of [[0.2, 0.16, 1], [0.55, 0.1, 0.7], [0.72, 0.28, 0.55]] as const) {
    const [x, y, k] = [cx * w, cy * horizon, sc * s]
    out += `<g opacity=".85" fill="#fff"><ellipse cx="${x}" cy="${y}" rx="${64 * k}" ry="${16 * k}"/><ellipse cx="${x - 26 * k}" cy="${y - 10 * k}" rx="${30 * k}" ry="${16 * k}"/><ellipse cx="${x + 22 * k}" cy="${y - 13 * k}" rx="${36 * k}" ry="${18 * k}"/></g>`
  }
  // 遠山(兩層)
  out += `<path d="M0 ${horizon} L0 ${horizon - 54 * s} C${w * 0.12} ${horizon - 96 * s} ${w * 0.22} ${horizon - 40 * s} ${w * 0.34} ${horizon - 70 * s} S${w * 0.55} ${horizon - 100 * s} ${w * 0.66} ${horizon - 52 * s} S${w * 0.9} ${horizon - 86 * s} ${w} ${horizon - 48 * s} L${w} ${horizon}Z" fill="#cdd9c3" opacity=".75"/>
    <path d="M0 ${horizon} L0 ${horizon - 26 * s} C${w * 0.18} ${horizon - 52 * s} ${w * 0.3} ${horizon - 14 * s} ${w * 0.46} ${horizon - 34 * s} S${w * 0.78} ${horizon - 50 * s} ${w} ${horizon - 22 * s} L${w} ${horizon}Z" fill="#b9c9a6" opacity=".85"/>`
  // 遠處的傘形樹影
  for (let i = 0; i < 7; i++) {
    const x = (0.08 + i * 0.14 + h(i) * 0.05) * w
    const k = (0.55 + h(i + 9) * 0.3) * s
    out += `<g transform="translate(${x} ${horizon - 6 * s}) scale(${k})" fill="#8aa072" opacity=".7"><rect x="-2" y="-34" width="4" height="34"/><ellipse cx="0" cy="-38" rx="34" ry="9"/></g>`
  }
  void hh
  return out
}

/** 地面:母樹林的草地、右邊沒有樹的乾地,加草叢、石頭與裂紋 */
export function ground(w: number, hh: number, s: number, horizon: number, gapFrom: number): string {
  const gx = gapFrom * w
  let out = `<rect y="${horizon - 34 * s}" width="${w}" height="${40 * s}" fill="#ecd9a8"/>
    <rect y="${horizon}" width="${gx}" height="${hh - horizon}" fill="url(#es-soil)"/>
    <rect x="${gx}" y="${horizon}" width="${w - gx}" height="${hh - horizon}" fill="url(#es-soil2)"/>
    <path d="M${gx} ${horizon} L${gx} ${hh}" stroke="rgba(110,80,40,.25)" stroke-width="${2 * s}" stroke-dasharray="${8 * s} ${8 * s}"/>`
  // 草叢(母樹林這一側密、空地這一側稀)
  for (let i = 0; i < 46; i++) {
    const x = h(i * 3.1) * w
    const dense = x < gx
    if (!dense && h(i + 50) > 0.28) continue
    const y = horizon + (6 + h(i + 17) * (hh - horizon - 20 * s) / s) * s * 0.9
    const k = (0.7 + h(i + 5) * 0.7) * s
    out += `<g transform="translate(${x} ${y}) scale(${k})" stroke="${dense ? '#5f8e3f' : '#a58b4a'}" stroke-width="2.2" stroke-linecap="round" fill="none"><path d="M0 0 q-3 -12 -9 -16"/><path d="M0 0 q1 -14 0 -20"/><path d="M0 0 q4 -12 10 -15"/></g>`
  }
  // 石頭與乾裂的土
  for (let i = 0; i < 9; i++) {
    const x = gx + (0.05 + h(i + 70) * 0.9) * (w - gx)
    const y = horizon + (0.25 + h(i + 80) * 0.65) * (hh - horizon)
    out += `<ellipse cx="${x}" cy="${y}" rx="${(7 + h(i) * 7) * s}" ry="${(4 + h(i + 3) * 3) * s}" fill="#9a8058" opacity=".55"/>`
  }
  for (let i = 0; i < 5; i++) {
    const x = gx + (0.08 + h(i + 90) * 0.8) * (w - gx)
    const y = horizon + (0.55 + h(i + 95) * 0.35) * (hh - horizon)
    out += `<path d="M${x} ${y} l${14 * s} ${5 * s} l${-6 * s} ${9 * s} M${x + 14 * s} ${y + 5 * s} l${12 * s} ${-2 * s}" stroke="rgba(110,80,40,.35)" stroke-width="${1.6 * s}" fill="none" stroke-linecap="round"/>`
  }
  return out
}

export type Species = { color: string; canopy: string; tall: number; wide: number; fruit: 'drop' | 'round' | 'big' }
/** 一棵果樹:樹根、有紋路的樹幹、一團一團的樹冠與果實。(x, base) 是樹根的位置 */
export function tree(x: number, base: number, s: number, sp: Species, seed: number): string {
  const trunkH = 118 * s * sp.tall
  const crown = 84 * s * sp.wide
  let out = `<ellipse cx="${x}" cy="${base + 6 * s}" rx="${crown * 1.25}" ry="${14 * s}" fill="rgba(70,52,25,.22)"/>`
  // 樹幹(上細下粗)加樹根、紋路
  out += `<path d="M${x - 17 * s} ${base} C${x - 12 * s} ${base - trunkH * 0.5} ${x - 9 * s} ${base - trunkH * 0.85} ${x - 8 * s} ${base - trunkH} L${x + 8 * s} ${base - trunkH} C${x + 9 * s} ${base - trunkH * 0.85} ${x + 12 * s} ${base - trunkH * 0.5} ${x + 18 * s} ${base} Q${x + 8 * s} ${base + 5 * s} ${x} ${base + 3 * s} Q${x - 8 * s} ${base + 5 * s} ${x - 17 * s} ${base}Z" fill="url(#es-bark)"/>
    <path d="M${x - 14 * s} ${base} q${-10 * s} ${5 * s} ${-18 * s} ${6 * s} M${x + 15 * s} ${base} q${11 * s} ${4 * s} ${19 * s} ${5 * s}" stroke="#5a3d20" stroke-width="${5 * s}" stroke-linecap="round" fill="none"/>
    <path d="M${x - 3 * s} ${base - 6 * s} q${3 * s} ${-trunkH * 0.35} ${-1 * s} ${-trunkH * 0.7} M${x + 5 * s} ${base - 8 * s} q${-2 * s} ${-trunkH * 0.3} ${2 * s} ${-trunkH * 0.6}" stroke="rgba(40,26,10,.35)" stroke-width="${1.6 * s}" fill="none" stroke-linecap="round"/>`
  // 樹枝
  out += `<path d="M${x} ${base - trunkH * 0.7} q${-26 * s} ${-18 * s} ${-44 * s} ${-26 * s} M${x} ${base - trunkH * 0.8} q${28 * s} ${-14 * s} ${46 * s} ${-28 * s}" stroke="#6b4a2b" stroke-width="${6 * s}" stroke-linecap="round" fill="none"/>`
  // 樹冠:後層(暗)→前層(亮),由大小不一的圓疊起來
  const cy = base - trunkH - crown * 0.25
  const blobs = 9
  for (let layer = 0; layer < 2; layer++)
    for (let i = 0; i < blobs; i++) {
      const a = (i / blobs) * Math.PI * 2 + seed
      const r = crown * (layer ? 0.5 : 0.62) * (0.8 + h(seed + i + layer * 7) * 0.4)
      const dx = Math.cos(a) * crown * (layer ? 0.55 : 0.78)
      const dy = Math.sin(a) * crown * (layer ? 0.32 : 0.46) - (layer ? crown * 0.12 : 0)
      out += `<circle cx="${x + dx}" cy="${cy + dy}" r="${r}" fill="${layer ? 'url(#es-leaf2)' : 'url(#es-leaf)'}"/>`
    }
  // 葉片的亮部
  out += `<ellipse cx="${x - crown * 0.25}" cy="${cy - crown * 0.35}" rx="${crown * 0.4}" ry="${crown * 0.16}" fill="#fff" opacity=".16"/>`
  // 果實
  const n = sp.fruit === 'big' ? 5 : 8
  for (let i = 0; i < n; i++) {
    const fx = x + (h(seed + i * 3) - 0.5) * crown * 1.5
    const fy = cy + (h(seed + i * 5 + 2) - 0.2) * crown * 0.7
    const r = (sp.fruit === 'big' ? 11 : sp.fruit === 'drop' ? 7 : 6) * s
    if (sp.fruit === 'drop') out += `<path d="M${fx} ${fy - r * 1.2} C${fx + r * 1.3} ${fy - r * 0.2} ${fx + r} ${fy + r * 1.1} ${fx} ${fy + r * 1.2} C${fx - r} ${fy + r * 1.1} ${fx - r * 1.3} ${fy - r * 0.2} ${fx} ${fy - r * 1.2}Z" fill="${sp.color}"/>`
    else out += `<circle cx="${fx}" cy="${fy}" r="${r}" fill="${sp.color}"/>`
    out += `<circle cx="${fx - r * 0.35}" cy="${fy - r * 0.35}" r="${r * 0.3}" fill="#fff" opacity=".5"/>`
  }
  return out
}

/** 掉在地上的一堆(糞便與裡面的種子) */
export function dung(x: number, y: number, s: number, k: number, color: string): string {
  if (k <= 0) return ''
  return `<g transform="translate(${x} ${y}) scale(${s * k})">
    <ellipse cx="0" cy="6" rx="26" ry="9" fill="rgba(60,40,20,.28)"/>
    <ellipse cx="-9" cy="-1" rx="13" ry="9" fill="#5e4326"/><ellipse cx="9" cy="1" rx="14" ry="9.5" fill="#6b4c2b"/><ellipse cx="0" cy="-6" rx="12" ry="8" fill="#765431"/>
    <ellipse cx="-4" cy="-9" rx="5" ry="2" fill="#a07a50" opacity=".55"/>
    <circle cx="-6" cy="-5" r="3.2" fill="${color}"/><circle cx="8" cy="-3" r="3.2" fill="${color}"/><circle cx="1" cy="-10" r="2.8" fill="${color}"/>
  </g>`
}

/** 發芽的樹苗:grow 0–1。種子殼、莖、一對對葉子 */
export function sprout(x: number, y: number, s: number, color: string, grow: number): string {
  const g = Math.max(0, Math.min(1, grow))
  const hgt = (16 + 78 * g) * s
  let out = `<ellipse cx="${x}" cy="${y + 4 * s}" rx="${22 * s}" ry="${7 * s}" fill="rgba(60,40,20,.28)"/><ellipse cx="${x}" cy="${y + 1 * s}" rx="${12 * s}" ry="${5 * s}" fill="#6b4c2b"/>`
  out += `<path d="M${x} ${y} C${x - 3 * s} ${y - hgt * 0.4} ${x + 3 * s} ${y - hgt * 0.7} ${x} ${y - hgt}" stroke="#4a8a35" stroke-width="${4 * s}" fill="none" stroke-linecap="round"/>`
  const pairs = 1 + Math.round(g * 2)
  for (let i = 0; i < pairs; i++) {
    const t = 0.35 + i * 0.28
    const ly = y - hgt * t
    const sz = (10 + 12 * g) * s * (1 - i * 0.12)
    out += `<path d="M${x} ${ly} q${-sz * 1.4} ${-sz * 0.2} ${-sz * 1.7} ${-sz * 0.95} q${sz * 1.3} ${sz * 0.05} ${sz * 1.7} ${sz * 0.95}Z" fill="url(#es-leaf)"/>
      <path d="M${x} ${ly} q${sz * 1.4} ${-sz * 0.2} ${sz * 1.7} ${-sz * 0.95} q${-sz * 1.3} ${sz * 0.05} ${-sz * 1.7} ${sz * 0.95}Z" fill="url(#es-leaf2)"/>`
  }
  // 頂芽用果實的顏色點一下,看得出是哪一種樹
  out += `<circle cx="${x}" cy="${y - hgt - 3 * s}" r="${4 * s}" fill="${color}"/>`
  return out
}

/**
 * 大象:幾何低多邊形插畫(web/tools/elephant-blender/elephant.py --svg 產生,放在 public/art/elephant/)。
 * 站姿、吃東西(鼻子捲到嘴邊)、走路 8 格。圖是 1400×784 的向量,大象約在 x 271–1210,腳底在 y≈650。
 * (cx, base) 是大象身體中心與腳底的位置,length 是大象身體在畫面上的長度。
 */
const IMG = { w: 1400, h: 784, cx: 740, foot: 650, len: 939 }
export const ELEPHANT_FRAMES = ['stand', 'eat', ...Array.from({ length: 8 }, (_, i) => `walk${i}`)]
const URL_OF = (name: string): string => `/art/elephant/${name}.svg`

/** 預先載入,換格時不閃 */
export function preloadElephant(): void {
  if (typeof Image === 'undefined') return
  for (const f of ELEPHANT_FRAMES) new Image().src = URL_OF(f)
}

export function elephant(cx: number, base: number, length: number, flip: boolean, walk: number, eat: number): string {
  const k = length / IMG.len
  const name = eat > 0.45 ? 'eat' : walk > 0 ? `walk${Math.floor(walk * 24) % 8}` : 'stand'
  const x = cx - IMG.cx * k
  const y = base - IMG.foot * k
  const img = `<image href="${URL_OF(name)}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(IMG.w * k).toFixed(1)}" height="${(IMG.h * k).toFixed(1)}"/>`
  return flip ? `<g transform="translate(${cx.toFixed(1)} 0) scale(-1 1) translate(${(-cx).toFixed(1)} 0)">${img}</g>` : img
}
