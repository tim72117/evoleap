// 工具列的形狀小圖示:用和模型同一套幾何(shapes/mesh.ts)畫在 2D canvas 上,由遠到近疊,不用另外畫插圖。
import { DEFAULTS, buildMesh, normal, type ShapeKind, type ShapeParams, type Vec } from '../../../shapes/mesh'
import { basis, boxOf } from './scene'

const SHAPE: Record<ShapeKind, Partial<ShapeParams>> = {
  box: { width: 30, depth: 30, height: 28 },
  prism: { sides: 6, radius: 18, height: 32 },
  cone: { sides: 32, radius: 20, taper: 0.4, height: 32 },
  sphere: { radius: 19, height: 38 },
  vase: { radius: 15, height: 40, taper: 0.8, wave: 5, waves: 1.5 },
  twist: { sides: 4, radius: 18, height: 38, twist: 90 },
  star: { sides: 5, radius: 22, inner: 0.5, height: 16, twist: 0 },
}

export function drawIcon(canvas: HTMLCanvasElement, kind: ShapeKind) {
  const g = canvas.getContext('2d')
  if (!g) return
  const p = { ...DEFAULTS, ...SHAPE[kind], kind }
  const { right, up, forward } = basis(32, 30)
  const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  const mid = boxOf(p).hi[2] / 2
  const k = canvas.width / 52
  const flat = (v: Vec) => {
    const d: Vec = [v[0], v[1], v[2] - mid]
    return [canvas.width / 2 + dot(d, right) * k, canvas.height / 2 - dot(d, up) * k]
  }
  const faces = buildMesh(p)
    .map((t) => ({ t, n: normal(t), depth: dot(t[0], forward) + dot(t[1], forward) + dot(t[2], forward) }))
    .filter((f) => dot(f.n, forward) < 0)
    .sort((a, b) => b.depth - a.depth)
  g.clearRect(0, 0, canvas.width, canvas.height)
  g.lineJoin = 'round'
  g.lineWidth = 1
  for (const { t, n } of faces) {
    const lit = Math.max(0, dot(n, [-0.35, -0.55, 0.76]))
    g.fillStyle = g.strokeStyle = `rgb(${Math.round(24 + 128 * lit)},${Math.round(112 + 118 * lit)},${Math.round(103 + 112 * lit)})`
    g.beginPath()
    t.map(flat).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
    g.closePath()
    g.fill()
    g.stroke()
  }
}
