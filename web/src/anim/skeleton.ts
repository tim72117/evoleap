// 正向運動學(部件 → 世界矩陣)與兩節 IK。
import type { Character, Part, Pose, Vec } from './types.ts'

/** SVG matrix(a b c d e f) */
export type Mat = [number, number, number, number, number, number]

export const mul = (m: Mat, n: Mat): Mat => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
]
export const apply = (m: Mat, p: Vec): Vec => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]]
export const invert = (m: Mat): Mat => {
  const det = m[0] * m[3] - m[1] * m[2]
  const [a, b, c, d] = [m[3] / det, -m[1] / det, -m[2] / det, m[0] / det]
  return [a, b, c, d, -(a * m[4] + c * m[5]), -(b * m[4] + d * m[5])]
}
export const local = (x: number, y: number, deg: number, sx = 1, sy = 1): Mat => {
  const r = (deg * Math.PI) / 180
  return [Math.cos(r) * sx, Math.sin(r) * sx, -Math.sin(r) * sy, Math.cos(r) * sy, x, y]
}

export function partById(c: Character, id: string): Part {
  const p = c.parts.find((q) => q.id === id)
  if (!p) throw new Error(`角色沒有部件「${id}」(有:${c.parts.map((q) => q.id).join('、')})`)
  return p
}

/** 每個部件在 root 座標系裡的矩陣 */
export function solveWorld(c: Character, pose: Pose, root: Mat): Map<string, Mat> {
  const out = new Map<string, Mat>()
  const visit = (p: Part, seen: number): Mat => {
    const hit = out.get(p.id)
    if (hit) return hit
    if (seen > c.parts.length) throw new Error(`部件「${p.id}」的 parent 形成迴圈`)
    const base = p.parent ? visit(partById(c, p.parent), seen + 1) : root
    const q = pose[p.id] ?? {}
    const m = mul(base, local(p.at[0] + (q.x ?? 0), p.at[1] + (q.y ?? 0), q.rot ?? 0, q.sx ?? 1, q.sy ?? 1))
    out.set(p.id, m)
    return m
  }
  c.parts.forEach((p) => visit(p, 0))
  return out
}

const deg = (r: number): number => (r * 180) / Math.PI
/** 「往下垂」的肢體轉到指向 (dx, dy) 需要的角度 */
const aim = (dx: number, dy: number): number => deg(Math.atan2(-dx, dy))

/**
 * 兩節 IK(座標在上節的父部件座標系):支點 s、目標 t、長度 a、b。
 * bend = 1 手肘往後(手臂),-1 膝蓋往前(腿)。回傳上節角度、下節相對角度、是否夠得到。
 */
export function ik2(s: Vec, t: Vec, a: number, b: number, bend: 1 | -1): { upper: number; lower: number; reached: boolean } {
  const dx = t[0] - s[0]
  const dy = t[1] - s[1]
  const d0 = Math.hypot(dx, dy)
  const d = Math.min(Math.max(d0, Math.abs(a - b) + 0.01), a + b - 0.01)
  const alpha = deg(Math.acos(Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d)))))
  const upper = aim(dx, dy) + bend * alpha
  const r = (upper * Math.PI) / 180
  const elbow: Vec = [s[0] - Math.sin(r) * a, s[1] + Math.cos(r) * a]
  const k = d / (d0 || 1)
  let lower = aim(s[0] + dx * k - elbow[0], s[1] + dy * k - elbow[1]) - upper
  while (lower > 180) lower -= 360
  while (lower < -180) lower += 360
  return { upper, lower, reached: d0 <= a + b + 1 }
}
