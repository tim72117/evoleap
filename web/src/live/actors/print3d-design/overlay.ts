// 疊在 3D 畫面上的 SVG:座標軸、選取把手、尺寸線、視角方塊(print3d-design 與 print3d-nametag 共用)
import type { Vec } from '../../../shapes/mesh'
import { PLATE, corners, cubeFaces, dimensions, type Box, type View } from './scene'

const AXES: [string, Vec, string][] = [['X', [1, 0, 0], '#d9483b'], ['Y', [0, 1, 0], '#2f9a46'], ['Z', [0, 0, 1], '#2569d6']]
const DIM_NAMES = { width: '寬', depth: '深', height: '高' } as const
const f1 = (v: number) => v.toFixed(1)
export const mm = (v: number) => +v.toFixed(0)

/** 疊在 3D 畫面上的座標軸、選取把手、尺寸線 */
export function overlay(view: View, box: Box, plate = PLATE): string {
  const line = (a: number[], b: number[], cls: string, color = '') => `<line class="${cls}" x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}"${color ? ` style="stroke:${color}"` : ''}/>`
  const origin: Vec = [-plate, -plate, 0]
  let out = ''
  for (const [name, dir, color] of AXES) {
    const end = origin.map((v, i) => v + dir[i] * 22) as Vec
    const tip = origin.map((v, i) => v + dir[i] * 30) as Vec
    const [a, b, c] = [view.p(origin), view.p(end), view.p(tip)]
    // 正對鏡頭的軸縮成一點,不畫
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 14) continue
    out += `${line(a, b, 'pd-axis', color)}<text class="pd-axis-name" x="${f1(c[0])}" y="${f1(c[1])}" style="fill:${color}">${name}</text>`
  }
  const c = corners(box)
  for (const v of [c[0], c[1], c[2], c[3]]) {
    const [x, y] = view.p(v)
    out += `<rect class="pd-handle" x="${f1(x - 7)}" y="${f1(y - 7)}" width="14" height="14"/>`
  }
  for (const d of dimensions(view, box)) {
    const away = (v: Vec, n: number) => view.p(v.map((q, i) => q + d.out[i] * n) as Vec)
    const [a, b] = [away(d.from, 11), away(d.to, 11)]
    // 看過去縮成一點的方向(例如上面視角的高)不標
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 24) continue
    const [ax, bx] = [view.p(d.from), view.p(d.to)]
    const text = `${DIM_NAMES[d.axis]} ${mm(d.mm)} mm`
    const wide = text.length * 14 + 22
    let x = (a[0] + b[0]) / 2
    let y = (a[1] + b[1]) / 2
    // 標籤往模型外側推,不壓在模型上
    const [mx, my] = view.p([(d.from[0] + d.to[0]) / 2, (d.from[1] + d.to[1]) / 2, (d.from[2] + d.to[2]) / 2])
    const len = Math.hypot(x - mx, y - my) || 1
    const [ux, uy] = [(x - mx) / len, (y - my) / len]
    x += ux * (Math.abs(ux) * (wide / 2) + 4)
    y += uy * 22
    x = Math.min(view.width - wide / 2 - 4, Math.max(wide / 2 + 4, x))
    y = Math.min(view.height - 24, Math.max(24, y))
    out += `<g class="pd-dim" data-dim="${d.axis}">${line(ax, away(d.from, 14), 'pd-ext')}${line(bx, away(d.to, 14), 'pd-ext')}${line(a, b, 'pd-span')}<circle cx="${f1(a[0])}" cy="${f1(a[1])}" r="4"/><circle cx="${f1(b[0])}" cy="${f1(b[1])}" r="4"/><rect x="${f1(x - wide / 2)}" y="${f1(y - 20)}" width="${wide}" height="40" rx="20"/><text x="${f1(x)}" y="${f1(y)}">${text}</text></g>`
  }
  return out
}

export const cube = (yaw: number, pitch: number): string =>
  cubeFaces(yaw, pitch, 34)
    .map((f) => `<polygon points="${f.points.map((q) => `${f1(q[0])},${f1(q[1])}`).join(' ')}" style="fill-opacity:${(0.55 + 0.4 * f.facing).toFixed(2)}"/>${f.facing > 0.35 ? `<text x="${f1(f.center[0])}" y="${f1(f.center[1])}">${f.name}</text>` : ''}`)
    .join('')
