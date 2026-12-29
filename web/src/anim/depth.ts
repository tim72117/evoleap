// 遠近:一個深度值決定大小、視差、腳底高度、遮擋與淡化。
// 深度 0 = 表演面(和沒有深度時一樣),越大越遠,負值在表演面前方。比例 k = FOCAL / (FOCAL + depth)。
import { HOME, type Camera } from '../parallax/parallax.ts'
import type { CameraKey, Ease } from './types.ts'

export { factor, FOCAL, HOME, HORIZON, layerMatrix as layerMat, layerZoom, MIN_DEPTH, project, type Camera } from '../parallax/parallax.ts'

const c1 = 1.70158
export const EASE: Record<Ease, (p: number) => number> = {
  linear: (p) => p,
  in: (p) => p * p,
  out: (p) => 1 - (1 - p) ** 2,
  inOut: (p) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2),
  back: (p) => 1 + (c1 + 1) * (p - 1) ** 3 + c1 * (p - 1) ** 2,
  elastic: (p) => (p <= 0 || p >= 1 ? p : 2 ** (-10 * p) * Math.sin(((p * 10 - 0.75) * 2 * Math.PI) / 3) + 1),
  bounce: (p) => {
    if (p < 1 / 2.75) return 7.5625 * p * p
    if (p < 2 / 2.75) return 7.5625 * (p - 1.5 / 2.75) ** 2 + 0.75
    if (p < 2.5 / 2.75) return 7.5625 * (p - 2.25 / 2.75) ** 2 + 0.9375
    return 7.5625 * (p - 2.625 / 2.75) ** 2 + 0.984375
  },
  cut: (p) => (p >= 1 ? 1 : 0),
}


/** 關鍵影格之間補間;沒寫的欄位沿用上一格 */
export function cameraAt(keys: CameraKey[] | undefined, ms: number, followX?: (actor: string) => number): Camera {
  let prev: Camera = HOME
  let prevAt = 0
  for (const [i, k] of [...(keys ?? [])].sort((a, b) => a.at - b.at).entries()) {
    const next: Camera = { x: k.follow && followX ? followX(k.follow) : (k.x ?? prev.x), y: k.y ?? prev.y, zoom: k.zoom ?? prev.zoom }
    if (ms < k.at) {
      if (i === 0) return next
      const p = EASE[k.ease ?? 'inOut']((ms - prevAt) / (k.at - prevAt))
      return { x: prev.x + (next.x - prev.x) * p, y: prev.y + (next.y - prev.y) * p, zoom: prev.zoom + (next.zoom - prev.zoom) * p }
    }
    prev = next
    prevAt = k.at
  }
  return prev
}

/** 震動造成的位移 */
export function shakeAt(keys: CameraKey[] | undefined, ms: number): [number, number] {
  let x = 0
  let y = 0
  for (const k of keys ?? []) {
    const t = ms - k.at
    if (!k.shake || t < 0 || t > 400) continue
    const a = k.shake * (1 - t / 400)
    x += Math.sin(t / 17) * a
    y += Math.cos(t / 13) * a
  }
  return [x, y]
}

/** 淡化程度 0–0.5(以 0.05 為級距) */
export const hazeOf = (depth: number): number => Math.round(Math.min(0.5, Math.max(0, depth / 4000) * 0.8) * 20) / 20
