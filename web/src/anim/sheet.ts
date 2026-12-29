// 角色設定圖:全身(左右向、剪影、縮小)、替換件特寫、部件拆解(支點)。
// 部件的大小要靠瀏覽器量:先渲染 probeSvg、量出每個 id 的 bbox,再交給 characterSheetSvg。
import { partId } from './rig.ts'
import { apply, local, solveWorld, type Mat } from './skeleton.ts'
import type { Character, Part, Vec } from './types.ts'

export interface Box {
  x: number
  y: number
  w: number
  h: number
}
/** 部件 id(或 id:替換件)→ 以支點為原點的 bbox */
export type Boxes = Record<string, Box>

const PROBE = 600
const keyOf = (part: string, variant?: string): string => (variant ? `${part}:${variant}` : part)

export function shapes(c: Character): { key: string; svg: string }[] {
  return c.parts.flatMap((p) => (p.variants ? Object.entries(p.variants).map(([v, svg]) => ({ key: keyOf(p.id, v), svg })) : p.svg ? [{ key: p.id, svg: p.svg }] : []))
}

export function probeSvg(c: Character): { svg: string; keys: string[] } {
  const list = shapes(c)
  const body = list.map((s, i) => `<g id="probe${i}">${s.svg}</g>`).join('')
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${PROBE * 2}" height="${PROBE * 2}" viewBox="${-PROBE} ${-PROBE} ${PROBE * 2} ${PROBE * 2}">${body}</svg>`, keys: list.map((s) => s.key) }
}

const f = (n: number): string => (Math.round(n * 100) / 100).toString()
const shapeOf = (p: Part, variant?: string): string => (p.variants ? ((variant && p.variants[variant]) || Object.values(p.variants)[0]!) : (p.svg ?? ''))
const boxKey = (p: Part, variant?: string): string => (p.variants ? keyOf(p.id, variant ?? Object.keys(p.variants)[0]) : p.id)

/** 中性姿勢下指定部件畫出來的 SVG 與範圍(角色座標) */
function assemble(c: Character, world: Map<string, Mat>, boxes: Boxes, only: Set<string>, variants: Record<string, string> = {}): { svg: string; box: Box } {
  const parts = [...c.parts].filter((p) => only.has(p.id)).sort((a, b) => a.z - b.z)
  const pts: Vec[] = []
  const svg = parts
    .map((p) => {
      const m = world.get(p.id)!
      const b = boxes[boxKey(p, variants[p.id])]
      if (b) for (const q of [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]] as Vec[]) pts.push(apply(m, q))
      return `<g transform="matrix(${m.map(f).join(' ')})">${shapeOf(p, variants[p.id])}</g>`
    })
    .join('')
  const xs = pts.length ? pts.map((p) => p[0]) : [0]
  const ys = pts.length ? pts.map((p) => p[1]) : [0]
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { svg, box: { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y } }
}

const pad = (b: Box, n: number): Box => ({ x: b.x - n, y: b.y - n, w: b.w + n * 2, h: b.h + n * 2 })
const view = (x: number, y: number, w: number, h: number, box: Box, body: string): string => `<svg x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" viewBox="${f(box.x)} ${f(box.y)} ${f(box.w)} ${f(box.h)}" overflow="hidden">${body}</svg>`
const label = (x: number, y: number, s: string, size = 20, weight = 'normal'): string => `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" font-family="sans-serif" fill="#222">${s.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`
const card = (x: number, y: number, w: number, h: number): string => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="#fff" stroke="#c9d1dc" stroke-width="2"/>`

const WIDTH = 1920
const M = 24

export function characterSheetSvg(c: Character, boxes: Boxes, name: string): string {
  const world = solveWorld(c, {}, local(0, 0, 0))
  const all = assemble(c, world, boxes, new Set(c.parts.map((p) => p.id)))
  const body = pad(all.box, 16)
  let out = label(M, 46, `角色設定圖:${name}(${c.parts.length} 個部件,高 ${Math.round(all.box.h)})`, 30, 'bold')
  let y = 70

  // 全身
  const H1 = 620
  const cw = 420
  const full = (x: number, title: string, inner: string): string => card(x, y, cw, H1) + label(x + 14, y + 30, title, 20, 'bold') + view(x + 10, y + 44, cw - 20, H1 - 54, body, inner)
  const mirrored = `<g transform="translate(${f(body.x * 2 + body.w)} 0) scale(-1 1)">${all.svg}</g>`
  out += full(M, '朝右(原始)', all.svg)
  out += full(M + cw + M, '朝左(鏡像)', mirrored)
  out += full(M + (cw + M) * 2, '剪影', `<filter id="ink" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 .12 0 0 0 0 .12 0 0 0 0 .18 0 0 0 1 0"/></filter><g filter="url(#ink)">${all.svg}</g>`)
  const sx = M + (cw + M) * 3
  out += card(sx, y, WIDTH - M - sx, H1) + label(sx + 14, y + 30, '縮小後是否看得清', 20, 'bold')
  let tx = sx + 30
  for (const k of [0.4, 0.22, 0.12]) {
    out += view(tx, y + 320 - body.h * k, body.w * k, body.h * k, body, all.svg) + label(tx, y + 350, `${Math.round(k * 100)}%`, 18)
    tx += body.w * k + 36
  }
  y += H1 + M

  // 替換件:連同父部件一起看
  const childrenOf = (id: string): string[] => c.parts.filter((p) => p.parent === id).flatMap((p) => [p.id, ...childrenOf(p.id)])
  const cell = 224
  const perRow = Math.floor((WIDTH - M) / (cell + 12))
  const variants = c.parts.filter((p) => p.variants && p.id !== partId(c, 'handFar'))
  if (variants.length) {
    out += label(M, y + 24, '替換件(連同父部件)', 24, 'bold')
    y += 40
    for (const p of variants) {
      const names = Object.keys(p.variants!)
      const set = new Set(p.parent ? [p.parent, ...childrenOf(p.parent)] : [p.id])
      const frame = assemble(c, world, boxes, set, { [p.id]: names[0]! }).box
      const side = pad(frame, Math.max(frame.w, frame.h) * 0.08)
      names.forEach((v, i) => {
        const x = M + (i % perRow) * (cell + 12)
        const yy = y + Math.floor(i / perRow) * (cell + 40)
        out += card(x, yy, cell, cell + 30) + view(x + 6, yy + 6, cell - 12, cell - 12, side, assemble(c, world, boxes, set, { [p.id]: v }).svg) + label(x + 12, yy + cell + 18, `${p.id} / ${v}`, 18)
      })
      y += Math.ceil(names.length / perRow) * (cell + 40)
    }
    y += M
  }

  // 部件拆解
  out += label(M, y + 24, '部件拆解(紅十字 = 支點,藍點 = 末端)', 24, 'bold')
  y += 40
  c.parts.forEach((p, i) => {
    const b = boxes[boxKey(p)] ?? { x: -10, y: -10, w: 20, h: 20 }
    // 支點一定要在框裡
    const x0 = Math.min(b.x, 0, p.tip?.[0] ?? 0)
    const y0 = Math.min(b.y, 0, p.tip?.[1] ?? 0)
    const side = pad({ x: x0, y: y0, w: Math.max(b.x + b.w, 0, p.tip?.[0] ?? 0) - x0, h: Math.max(b.y + b.h, 0, p.tip?.[1] ?? 0) - y0 }, 10)
    const x = M + (i % perRow) * (cell + 12)
    const yy = y + Math.floor(i / perRow) * (cell + 56)
    const u = Math.max(side.w, side.h) / (cell - 12)
    const mark = `<path d="M${f(-9 * u)} 0H${f(9 * u)}M0 ${f(-9 * u)}V${f(9 * u)}" stroke="#e11" stroke-width="${f(2 * u)}"/>` + (p.tip ? `<circle cx="${p.tip[0]}" cy="${p.tip[1]}" r="${f(5 * u)}" fill="#06c"/>` : '')
    out += card(x, yy, cell, cell + 46) + view(x + 6, yy + 6, cell - 12, cell - 12, side, shapeOf(p) + mark) + label(x + 12, yy + cell + 16, p.id, 18, 'bold') + label(x + 12, yy + cell + 36, `父 ${p.parent ?? '無'} · z ${f(p.z)}`, 15)
  })
  y += Math.ceil(c.parts.length / perRow) * (cell + 56) + M

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${y}" viewBox="0 0 ${WIDTH} ${y}"><rect width="${WIDTH}" height="${y}" fill="#eef1f5"/>${out}</svg>`
}
