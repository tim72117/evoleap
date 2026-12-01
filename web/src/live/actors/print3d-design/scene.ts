// print3d-design 的鏡頭與標註:全部用 mm 的世界座標(x 右、y 往後、z 往上)。純函式,不碰畫面。
// 3D 畫面(gl.ts)和疊在上面的尺寸線、座標軸、視角方塊用同一套透視公式,轉到哪裡都對得上。
import { buildMesh, type ShapeParams, type Vec } from '../../../shapes/mesh'

/** 工作平面的半寬 mm */
export const PLATE = 60
/** 鏡頭到轉動中心的距離 mm(越小透視越明顯) */
export const DIST = 700
const RAD = Math.PI / 180

export type Box = { lo: Vec; hi: Vec }
export type Point = [number, number]

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/** 模型的外框 */
export function boxOf(p: ShapeParams): Box {
  const lo: Vec = [Infinity, Infinity, Infinity]
  const hi: Vec = [-Infinity, -Infinity, -Infinity]
  for (const t of buildMesh(p)) {
    for (const v of t) {
      for (let i = 0; i < 3; i++) {
        lo[i] = Math.min(lo[i], v[i])
        hi[i] = Math.max(hi[i], v[i])
      }
    }
  }
  return { lo, hi }
}

export const sizeOf = ({ lo, hi }: Box): Vec => [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]]

export const corners = ({ lo, hi }: Box): Vec[] => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]])

/** 鏡頭的三個方向(往右、往上、往前) */
export function basis(yaw: number, pitch: number): { right: Vec; up: Vec; forward: Vec } {
  const [ca, sa, cb, sb] = [Math.cos(yaw * RAD), Math.sin(yaw * RAD), Math.cos(pitch * RAD), Math.sin(pitch * RAD)]
  return { right: [ca, -sa, 0], up: [sa * sb, ca * sb, cb], forward: [sa * cb, ca * cb, -sb] }
}

export type View = ReturnType<typeof basis> & {
  eye: Vec
  target: Vec
  /** 取景:畫面 px = (鏡頭平面座標 - c) × scale + 畫面中心 */
  scale: number
  center: Point
  width: number
  height: number
  /** 世界座標 → 畫面 px */
  p: (v: Vec) => Point
}

/** 整個工作平面和模型剛好放進 width×height。高度至少算半個平面寬,小東西看起來就是小的 */
export function viewFor(yaw: number, pitch: number, box: Box, width: number, height: number, plate = PLATE): View {
  const b = basis(yaw, pitch)
  const target: Vec = [0, 0, Math.max(20, box.hi[2] / 2)]
  const eye = b.forward.map((f, i) => target[i] - f * DIST) as Vec
  const flat = (v: Vec): Point => {
    const d: Vec = [v[0] - target[0], v[1] - target[1], v[2] - target[2]]
    const k = DIST / (DIST + dot(d, b.forward))
    return [dot(d, b.right) * k, -dot(d, b.up) * k]
  }
  const fit = [...corners({ lo: [-plate, -plate, 0], hi: [plate, plate, 0] }), ...corners(box), [0, 0, plate] as Vec].map(flat)
  const xs = fit.map((q) => q[0])
  const ys = fit.map((q) => q[1])
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  // 四周留邊給尺寸標籤
  const scale = Math.max(0.1, Math.min((width * 0.82) / (x1 - x0), (height * 0.82) / (y1 - y0)))
  const center: Point = [(x0 + x1) / 2, (y0 + y1) / 2]
  const p = (v: Vec): Point => {
    const [x, y] = flat(v)
    return [(x - center[0]) * scale + width / 2, (y - center[1]) * scale + height / 2]
  }
  return { ...b, eye, target, scale, center, width, height, p }
}

export type Dim = { axis: 'width' | 'depth' | 'height'; mm: number; from: Vec; to: Vec; /** 尺寸線離模型的方向 */ out: Vec }

/** 寬、深、高三條尺寸線:放在朝向鏡頭的那一側,轉視角時跟著換邊 */
export function dimensions(view: View, box: Box): Dim[] {
  const { lo, hi } = box
  const [w, d, h] = sizeOf(box)
  const front = view.eye[1] > 1e-6 ? 1 : -1
  const side = view.eye[0] < -1e-6 ? -1 : 1
  const y = front > 0 ? hi[1] : lo[1]
  const x = side > 0 ? hi[0] : lo[0]
  // 高:畫面上最左邊的那條直邊
  const edges: Vec[] = [[lo[0], lo[1], 0], [hi[0], lo[1], 0], [hi[0], hi[1], 0], [lo[0], hi[1], 0]]
  const left = edges.reduce((a, b) => (view.p(b)[0] < view.p(a)[0] - 0.5 ? b : a))
  return [
    { axis: 'width', mm: w, from: [lo[0], y, lo[2]], to: [hi[0], y, lo[2]], out: [0, front, 0] },
    { axis: 'depth', mm: d, from: [x, lo[1], lo[2]], to: [x, hi[1], lo[2]], out: [side, 0, 0] },
    { axis: 'height', mm: h, from: [left[0], left[1], lo[2]], to: [left[0], left[1], hi[2]], out: view.right.map((v) => -v) as Vec },
  ]
}

export type Face = { name: string; points: Point[]; center: Point; /** 面朝鏡頭的程度 0–1 */ facing: number }

const FACES: [string, Vec, Vec, Vec][] = [
  ['上', [0, 0, 1], [1, 0, 0], [0, 1, 0]],
  ['下', [0, 0, -1], [1, 0, 0], [0, 1, 0]],
  ['前', [0, -1, 0], [1, 0, 0], [0, 0, 1]],
  ['後', [0, 1, 0], [1, 0, 0], [0, 0, 1]],
  ['左', [-1, 0, 0], [0, 1, 0], [0, 0, 1]],
  ['右', [1, 0, 0], [0, 1, 0], [0, 0, 1]],
]

/** 視角方塊:看得到的面(邊長 2×half,中心在原點的畫面座標) */
export function cubeFaces(yaw: number, pitch: number, half: number): Face[] {
  const { right, up, forward } = basis(yaw, pitch)
  const flat = (v: Vec): Point => [dot(v, right) * half, -dot(v, up) * half]
  return FACES.flatMap(([name, n, u, v]) => {
    const facing = -dot(n, forward)
    if (facing < 0.02) return []
    const at = (a: number, b: number) => flat([n[0] + u[0] * a + v[0] * b, n[1] + u[1] * a + v[1] * b, n[2] + u[2] * a + v[2] * b])
    return [{ name, facing, center: flat(n), points: [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)] }]
  })
}
