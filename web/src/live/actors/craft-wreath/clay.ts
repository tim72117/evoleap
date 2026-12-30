// 黏土的形狀(純函式):一塊黏土 = 從中心往 80 個方向量的距離。捏一下某個方向,其他地方跟著變,黏土總量不變。
import { kit } from '../../kit'

export type Pt = [number, number]
export const N = 80
export const TAU = Math.PI * 2
export const RAD = Math.PI / 180
const LO = 34
const HI = 430
/** 紙盤半徑(花圈座標);直徑約 23 公分 */
export const PLATE = 420
/** 每公分幾個花圈座標單位 */
export const CM = (PLATE * 2) / 23

/** 第 i 個方向的角度(0 在正上方,順時針) */
export const angleOf = (i: number): number => (i / N) * TAU - Math.PI / 2
/** 時鐘方向的度數(0 在正上方,順時針)換成 80 格裡的位置(可有小數) */
export const slotOf = (deg: number): number => ((((deg % 360) + 360) % 360) / 360) * N

export const clayArea = (r: readonly number[]): number => r.reduce((s, v) => s + v * v, 0) * (Math.PI / N)

/** 黏土量守恆:把形狀縮放到和 target 一樣多 */
export function keepClay(r: readonly number[], target: number): number[] {
  let out = r.map((v) => kit.clamp(v, LO, HI))
  for (let k = 0; k < 24; k++) {
    const q = Math.sqrt(target / clayArea(out))
    if (Math.abs(q - 1) < 1e-4) break
    out = out.map((v) => kit.clamp(v * q, LO, HI))
  }
  return out
}

export type Finger = 'tip' | 'palm'
/** 手指碰到的範圍(弧度):指尖捏一小段,手掌推一大片 */
const REACH: Record<Finger, number> = { tip: 0.16, palm: 0.4 }

/** 在 deg 方向往外拉(by 正)或往內壓(by 負) */
export function pinchClay(r: readonly number[], deg: number, by: number, finger: Finger = 'tip'): number[] {
  const at = slotOf(deg)
  return keepClay(
    r.map((v, i) => {
      const gap = Math.abs(i - at)
      return v + by * Math.exp(-((((Math.min(gap, N - gap) / N) * TAU) / REACH[finger]) ** 2))
    }),
    clayArea(r),
  )
}

export const softenClay = (r: readonly number[]): number[] =>
  keepClay(
    r.map((v, i) => (r[(i + N - 1) % N] + 2 * v + r[(i + 1) % N]) / 4),
    clayArea(r),
  )

/** 多邊形(中心在 0,0)換成 80 個方向的距離 */
export function fromPoly(poly: readonly Pt[]): number[] {
  return Array.from({ length: N }, (_, i) => {
    const dx = Math.cos(angleOf(i))
    const dy = Math.sin(angleOf(i))
    let best = 0
    poly.forEach(([ax, ay], k) => {
      const [bx, by] = poly[(k + 1) % poly.length]
      const ex = bx - ax
      const ey = by - ay
      const det = dx * ey - dy * ex
      if (Math.abs(det) < 1e-9) return
      const t = (ax * ey - ay * ex) / det
      const u = (ax * dy - ay * dx) / det
      if (t > 0 && u >= -1e-9 && u <= 1 + 1e-9) best = Math.max(best, t)
    })
    return best || LO
  })
}
const mirror = (half: readonly Pt[]): number[] =>
  fromPoly([...half, ...half.filter(([x]) => x > 0).reverse().map(([x, y]): Pt => [-x, y])])
const circle = (r: number): number[] => Array<number>(N).fill(r)

export type LeafKind = 'holly' | 'point' | 'slim' | 'round'
export type DecoKind = 'berry' | 'star' | 'cone' | 'bell' | 'bow'
export type ItemKind = 'leaf' | DecoKind

const LEAF_HALF: Record<LeafKind, Pt[]> = {
  point: [[0, -340], [70, -250], [135, -125], [160, 10], [132, 140], [70, 250], [0, 330]],
  slim: [[0, -350], [48, -240], [92, -110], [104, 20], [84, 150], [44, 255], [0, 345]],
  round: [[0, -290], [100, -235], [178, -130], [205, 0], [180, 125], [100, 225], [0, 285]],
  holly: [[0, -350], [62, -238], [168, -232], [104, -108], [212, -40], [112, 44], [190, 146], [84, 188], [50, 262], [0, 325]],
}
const LEAF_CLAY = clayArea(mirror(LEAF_HALF.point))
/** 四種葉子用一樣多的黏土 */
export const LEAVES = Object.fromEntries(
  Object.entries(LEAF_HALF).map(([k, half]) => [k, keepClay(mirror(half), LEAF_CLAY)]),
) as Record<LeafKind, number[]>

const starPoly = Array.from({ length: 10 }, (_, i): Pt => {
  const a = i * 36 * RAD - Math.PI / 2
  const r = i % 2 ? 150 : 325
  return [Math.cos(a) * r, Math.sin(a) * r]
})
export const DECOS: Record<DecoKind, number[]> = {
  berry: circle(200),
  star: softenClay(fromPoly(starPoly)),
  cone: mirror([[0, -275], [80, -240], [150, -150], [190, -20], [196, 90], [160, 190], [85, 250], [0, 265]]),
  bell: softenClay(mirror([[0, -265], [85, -238], [138, -150], [158, 10], [196, 105], [268, 172], [225, 212], [0, 228]])),
  bow: softenClay(mirror([[0, -62], [60, -66], [215, -180], [305, -130], [315, 50], [235, 112], [100, 58], [205, 275], [112, 305], [0, 105]])),
}
export const DECO_KINDS = Object.keys(DECOS) as DecoKind[]
export const LEAF_KINDS = Object.keys(LEAF_HALF) as LeafKind[]

/** 放到花圈上的大小(編輯台座標的幾倍)與厚度(公分) */
export const SIZE: Record<ItemKind, { s: number; cm: number }> = {
  leaf: { s: 0.28, cm: 0.35 },
  berry: { s: 0.12, cm: 0 },
  star: { s: 0.22, cm: 0.6 },
  cone: { s: 0.24, cm: 1.6 },
  bell: { s: 0.21, cm: 1.3 },
  bow: { s: 0.42, cm: 0.6 },
}
/** 紅果三顆一組:每顆離中心多遠(編輯台座標) */
export const berrySpots = (r: readonly number[]): Pt[] => {
  const d = Math.sqrt(clayArea(r) / Math.PI) * 1.13
  return [-90, 30, 150].map((a): Pt => [Math.cos(a * RAD) * d, Math.sin(a * RAD) * d])
}

/** 做一個要搓多大的黏土球(公分) */
export function ballCm(kind: ItemKind, r: readonly number[]): number {
  const { s, cm } = SIZE[kind]
  const area = clayArea(r) * (s / CM) ** 2
  return kind === 'berry' ? 2 * Math.sqrt(area / Math.PI) : Math.cbrt((6 * area * cm) / Math.PI)
}

export const points = (r: readonly number[], s = 1, rot = 0): Pt[] =>
  r.map((v, i): Pt => [Math.cos(angleOf(i) + rot * RAD) * v * s, Math.sin(angleOf(i) + rot * RAD) * v * s])

/** 點在形狀裡面嗎(x、y 相對中心;pad 往外多算一點) */
export function inside(r: readonly number[], x: number, y: number, s = 1, rot = 0, pad = 0): boolean {
  const deg = Math.atan2(y, x) / RAD + 90 - rot
  const at = slotOf(deg)
  const i = Math.floor(at) % N
  const edge = kit.lerp(r[i], r[(i + 1) % N], at - Math.floor(at)) * s
  return Math.hypot(x, y) <= edge + pad
}

const f = (n: number): string => String(Math.round(n * 10) / 10)
/** 按鈕小圖用的輪廓 */
export const outline = (pts: readonly Pt[]): string => `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`

/** 做葉子的五個樣子:搓圓 → 水滴 → 壓扁 → 捏尖(學員的形狀)→ 劃葉脈 */
export const FORMS = ['ball', 'drop', 'flat', 'tip', 'vein'] as const
export type Form = (typeof FORMS)[number]
const DROP = mirror([[0, -205], [40, -135], [84, -40], [104, 44], [84, 112], [0, 142]])
const FLAT = keepClay(mirror([[0, -285], [85, -190], [165, -50], [190, 80], [140, 190], [0, 245]]), LEAF_CLAY * 0.95)
/** 這個階段的輪廓,以及立體的樣子:h 厚度、under 下半部有多圓(1 是球、0 是平的貼在桌上) */
export const formShape = (form: Form, leaf: readonly number[]): { r: readonly number[]; h: number; under: number } =>
  form === 'ball' ? { r: circle(108), h: 108, under: 1 } : form === 'drop' ? { r: DROP, h: 86, under: 0.9 } : form === 'flat' ? { r: FLAT, h: 40, under: 0.1 } : { r: leaf, h: LEAF_H, under: 0 }
/** 葉子的厚度(編輯台座標) */
export const LEAF_H = 45
