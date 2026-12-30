// 黏土與紙盤的立體形狀(純函式,只算頂點;不碰 WebGL)。
// 座標:x 往右、y 往上、z 朝向看的人(紙盤的中心軸)。黏土由俯視的輪廓長出厚度:輪廓面積不變、厚度不變,體積就不變。
import { kit } from '../../kit'
import { angleOf, berrySpots, clayArea, N, PLATE, RAD, slotOf, TAU, type DecoKind } from './clay'
import { HOLE_IN, HOLE_X, type Cord, type Ring } from './model'

export type Solid = { pos: number[]; idx: number[]; uv: number[] }
export type V3 = [number, number, number]
const empty = (): Solid => ({ pos: [], idx: [], uv: [] })
/** 俯視位置 → 貼圖座標(860 是編輯台座標的邊長) */
export const UV_SPAN = 860

function add(to: Solid, from: Solid, move: (v: V3) => V3 = (v) => v): Solid {
  const base = to.pos.length / 3
  for (let i = 0; i < from.pos.length; i += 3) to.pos.push(...move([from.pos[i], from.pos[i + 1], from.pos[i + 2]]))
  to.uv.push(...from.uv)
  for (const i of from.idx) to.idx.push(base + i)
  return to
}
/** 一圈一圈的點連成面;每圈 n 個點,從外面看逆時針 */
function skin(rings: V3[][], closed = true): Solid {
  const out = empty()
  const n = rings[0].length
  for (const ring of rings) for (const [x, y, z] of ring) {
    out.pos.push(x, y, z)
    out.uv.push(x / UV_SPAN + 0.5, y / UV_SPAN + 0.5)
  }
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, d] = [k * n + i, k * n + ((i + 1) % n)]
    const [b, c] = [a + n, d + n]
    out.idx.push(a, c, b, a, d, c)
  }
  return out
}

type Puff = {
  /** 下半部的圓度:1 上下對稱、0 底面是平的 */
  under?: number
  rings?: number
  /** 由中心(0)到邊緣(1)的高度比例 */
  profile?: (u: number) => number
  /** 整塊往上下彎多少 */
  bend?: (x: number, y: number) => number
}
const round = (power: number) => (u: number): number => Math.sqrt(Math.max(0, 1 - u ** power))
/** 輪廓長成一塊圓潤的黏土 */
export function puff(r: readonly number[], h: number, { under = 0, rings = 12, profile = round(kit.lerp(4, 2, under)), bend = () => 0 }: Puff = {}): Solid {
  const ring = (u: number, z: number): V3[] =>
    r.map((v, i): V3 => {
      const [x, y] = [Math.cos(angleOf(i)) * v * u, -Math.sin(angleOf(i)) * v * u]
      return [x, y, z + bend(x, y)]
    })
  // 越靠近邊緣切越密,邊才圓
  const us = Array.from({ length: rings + 1 }, (_, k) => Math.sin((k / rings) * (Math.PI / 2)))
  const top = us.map((u) => ring(u, h * profile(u)))
  const low = us.slice(0, -1).reverse().map((u) => ring(u, -h * under * profile(u)))
  return skin([...top, ...low])
}

/** 立體形狀的體積(封閉的三角面) */
export function volume({ pos, idx }: Solid): number {
  let sum = 0
  const at = (i: number): V3 => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [at(idx[i]), at(idx[i + 1]), at(idx[i + 2])]
    sum += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])
  }
  return sum / 6
}

/** 葉子:中脈凹一點、葉尖翹起來 */
export const leafSolid = (r: readonly number[], h: number, under: number, curl: number, rings = 12): Solid =>
  puff(r, h, { under, rings, bend: (x, y) => curl * (Math.abs(x) * 0.16 + (Math.max(0, y) / 340) ** 2 * 46 + (Math.max(0, -y) / 340) ** 2 * 14) })

/** 圓球(可以壓扁) */
function ball(radius: number, at: V3, squash: V3 = [1, 1, 1], n = 20, rows = 12): Solid {
  const rings = Array.from({ length: rows + 1 }, (_, k) => {
    const a = (k / rows) * Math.PI
    return Array.from({ length: n }, (_, i): V3 => {
      const b = -(i / n) * TAU
      return [at[0] + Math.sin(a) * Math.cos(b) * radius * squash[0], at[1] + Math.sin(a) * Math.sin(b) * radius * squash[1], at[2] + Math.cos(a) * radius * squash[2]]
    })
  })
  return skin(rings)
}
/** 沿著一條線的管子 */
export function tube(path: readonly V3[], radius: number | ((t: number) => number), sides = 8, flat = 1, closed = false, ref: V3 = [0, 0, 1]): Solid {
  const n = path.length
  const rings = path.map((p, k): V3[] => {
    const [a, b] = closed ? [path[(k + n - 1) % n], path[(k + 1) % n]] : [path[Math.max(0, k - 1)], path[Math.min(n - 1, k + 1)]]
    const d = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]])
    // 側向:和 ref 垂直(預設躺在 xy 平面上)
    const across = cross(d, ref)
    const side = Math.hypot(...across) < 0.01 ? ([1, 0, 0] as V3) : unit(across)
    const up = cross(side, d)
    const q = typeof radius === 'number' ? radius : radius(k / (n - 1))
    return Array.from({ length: sides }, (_, i): V3 => {
      const w = -(i / sides) * TAU
      const [c, s] = [Math.cos(w) * q, Math.sin(w) * q * flat]
      return [p[0] + side[0] * c + up[0] * s, p[1] + side[1] * c + up[1] * s, p[2] + side[2] * c + up[2] * s]
    })
  })
  const cap = (ring: V3[]): V3[] => {
    const m = [0, 1, 2].map((j) => ring.reduce((t, v) => t + v[j], 0) / ring.length) as V3
    return ring.map(() => m)
  }
  return skin(closed ? [...rings, rings[0]] : [cap(rings[0]), ...rings, cap(rings[n - 1])])
}
const unit = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

/** 一個部件:shade 比黏土本來的顏色深(負)或淺(正);paint 是用哪張壓紋 */
export type Part = { solid: Solid; shade: number; paint?: 'bow' }

/** 圓盤裡的位置對應到捏過的輪廓裡(y 往上) */
const warp = (r: readonly number[], x: number, y: number): [number, number] => {
  const at = slotOf(Math.atan2(x, y) / RAD)
  const i = Math.floor(at) % N
  const q = kit.lerp(r[i], r[(i + 1) % N], at - Math.floor(at))
  return [x * q, y * q]
}
/** 每個高度的左右寬 */
function widths(r: readonly number[], rows: number): { y: number; mid: number; w: number }[] {
  const pts = r.map((v, i) => [Math.cos(angleOf(i)) * v, -Math.sin(angleOf(i)) * v])
  const ys = pts.map((p) => p[1])
  const [lo, hi] = [Math.min(...ys), Math.max(...ys)]
  return Array.from({ length: rows + 1 }, (_, k) => {
    const y = kit.lerp(hi, lo, (1 - Math.cos((k / rows) * Math.PI)) / 2)
    let [a, b] = [Infinity, -Infinity]
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % N]
      if ((p[1] - y) * (q[1] - y) > 0 || p[1] === q[1]) return
      const x = kit.lerp(p[0], q[0], (y - p[1]) / (q[1] - p[1]))
      a = Math.min(a, x)
      b = Math.max(b, x)
    })
    return a > b ? { y, mid: 0, w: 1 } : { y, mid: (a + b) / 2, w: Math.max(1, (b - a) / 2) }
  })
}

/** 裝飾的立體部件(編輯台座標,底部在 z=0 附近);berry 是三顆一組,single 只要一顆 */
export function decoParts(kind: DecoKind, r: readonly number[], single = false): Part[] {
  const mean = Math.sqrt(clayArea(r) / Math.PI)
  if (kind === 'berry') {
    const spots = single ? [[0, 0]] : berrySpots(r).map(([x, y]) => [x, -y])
    const body = empty()
    const eyes = empty()
    spots.forEach(([x, y], k) => {
      add(body, puff(r, mean, { under: 1, rings: 10 }), ([a, b, c]) => [a + x, b + y, c + mean])
      // 牙籤壓的小叉叉,朝外偏一點
      const lean = single ? [0.2, 0.25] : [x / mean * 0.25 + 0.1 * (k - 1), y / mean * 0.25]
      for (const d of [1, -1]) {
        const p: V3 = [x + lean[0] * mean, y + lean[1] * mean, mean * (1 + Math.sqrt(1 - lean[0] ** 2 - lean[1] ** 2))]
        add(eyes, ball(mean * 0.12, [0, 0, 0], [2.3, 0.45, 0.55]), ([a, b, c]) => [p[0] + (a - b * d) * 0.71, p[1] + (a * d + b) * 0.71, p[2] + c])
      }
    })
    return [{ solid: body, shade: 0 }, { solid: eyes, shade: -0.75 }]
  }
  if (kind === 'star') return [{ solid: puff(r, 104, { rings: 10, profile: (u) => (u > 0.93 ? 0.2 * Math.sqrt(Math.max(0, 1 - ((u - 0.93) / 0.07) ** 2)) : 0.2 + 0.8 * (1 - u / 0.93)) }), shade: 0 }]
  if (kind === 'cone') {
    const depth = mean * 0.9
    const core = puff(r, depth * 0.86, { under: 1, rings: 9 })
    const scales = empty()
    const lips = empty()
    // 小鱗片一圈一圈繞著長軸,從下往上疊
    for (let row = 0; row < 9; row++) {
      const y = kit.lerp(-0.86, 0.88, row / 8)
      const wide = Math.sqrt(1 - y * y)
      const count = Math.max(4, Math.round(wide * 11))
      for (let i = 0; i < count; i++) {
        const a = ((i + (row % 2) / 2) / count) * TAU
        const n: V3 = [Math.sin(a) * wide, y, Math.cos(a) * wide]
        const [px, py] = warp(r, n[0], n[1])
        const at: V3 = [px, py, n[2] * depth]
        // 鱗片往外、往上張開
        const out = unit([n[0], n[1] * 0.4, n[2]])
        const side = unit(cross([0, 1, 0], out))
        const up = unit([out[0] * 0.75, 0.75, out[2] * 0.75])
        const w = ((wide * mean * TAU) / count) * 0.62 + 6
        const place = (k: number) => ([sx, sy, sz]: V3): V3 => {
          const q = cross(side, up)
          return [0, 1, 2].map((j) => at[j] + side[j] * sx * w + up[j] * (sy * 46 + 14 * k) + q[j] * sz * 13) as V3
        }
        const chip = ball(1, [0, 0, 0], [1, 1, 1], 10, 6)
        add(scales, chip, place(0))
        add(lips, ball(0.62, [0, 0.62, 0], [1, 1, 1], 8, 5), place(1))
      }
    }
    const lift = (s: Solid): Solid => add(empty(), s, ([x, y, z]) => [x, y, z + depth])
    return [{ solid: lift(core), shade: -0.5 }, { solid: lift(scales), shade: 0 }, { solid: lift(lips), shade: 0.28 }]
  }
  if (kind === 'bell') {
    const rows = widths(r, 26)
    const deep = 0.78
    const zc = Math.max(...rows.map((q) => q.w)) * deep
    const ringAt = (q: { y: number; mid: number; w: number }, grow = 1): V3[] => Array.from({ length: 40 }, (_, i): V3 => {
      const a = -(i / 40) * TAU
      return [q.mid + Math.cos(a) * q.w * grow, q.y, zc - Math.sin(a) * q.w * deep * grow]
    })
    const [top, low] = [rows[0], rows[rows.length - 1]]
    const bands = empty()
    for (const [t, thick] of [[0.7, 9], [0.86, 15]] as const) {
      const y = kit.lerp(top.y, low.y, t)
      const k = rows.findIndex((q) => q.y <= y)
      add(bands, tube(ringAt(rows[Math.max(0, k)], 1.005), thick, 8, 1, true, [0, 1, 0]))
    }
    const hook = tube(Array.from({ length: 24 }, (_, i): V3 => [top.mid + Math.cos((i / 24) * TAU) * 30, top.y + 18 + Math.sin((i / 24) * TAU) * 30, zc]), 11, 8, 1, true)
    return [{ solid: skin(rows.map((q) => ringAt(q))), shade: 0 }, { solid: bands, shade: 0.12 }, { solid: hook, shade: -0.18 }, { solid: ball(48, [low.mid, low.y - 14, zc]), shade: -0.32 }]
  }
  // 蝴蝶結:兩個圈鼓起來、尾巴貼平,中間壓著一個結
  const bow = puff(r, 58, { rings: 16, bend: (x, y) => (y > -60 ? 52 * Math.exp(-(((Math.abs(x) - 190) / 90) ** 2)) : 8) })
  const knot = add(empty(), ball(1, [0, 0, 0]), ([x, y, z]) => [x * 74, y * 78 - 2, 58 + z * 58])
  return [{ solid: bow, shade: 0, paint: 'bow' }, { solid: knot, shade: 0.06 }]
}

/** 從黏土底下擠出來一點的白膠(編輯台座標) */
export function glueSolid(kind: 'leaf' | DecoKind): Solid {
  const spots: V3[] = kind === 'leaf' ? [[0, -300, 86], [-126, -60, 62], [116, 30, 58]] : kind === 'berry' ? [[0, -330, 120], [-330, 60, 110], [320, 80, 110]] : [[-190, -170, 104], [180, -190, 110], [0, 240, 84]]
  return spots.reduce((out, [x, y, r]) => add(out, ball(r, [x, y, 6], [1.15, 0.9, 0.2])), empty())
}

// ---------- 紙盤 ----------
/** 紙盤的外緣在這個方向多遠(a 是從正上方順時針的弧度) */
export const rimAt = (g: Ring, a: number): number => (g.edge === 'round' ? g.outer : g.outer - g.amp * (1 - Math.abs(Math.cos((a * g.waves) / 2))))
/** 紙盤表面多高:中間平、外圍斜上去 */
export const plateZ = (q: number): number => {
  const t = kit.clamp((q - 322) / (PLATE - 322))
  return 7 + 30 * t * t * (3 - 2 * t)
}
const RIDGES = 84
/** 紙盤:中間平、外圍一圈壓紋往上翹;inner 是洞的半徑(0 = 還沒剪) */
export function plateSolid(g: Ring, inner: number): Solid {
  const n = RIDGES * 5
  const steps = 16
  const face = (top: boolean): V3[][] =>
    Array.from({ length: steps + 1 }, (_, k) =>
      Array.from({ length: n }, (_, i): V3 => {
        const a = (i / n) * TAU
        const q = kit.lerp(Math.max(1, inner), rimAt(g, a), k / steps)
        const press = 2.8 * kit.clamp((q - 338) / 14) * Math.cos(a * RIDGES)
        const groove = -3 * Math.exp(-(((q - 330) / 6) ** 2))
        return [Math.sin(a) * q, Math.cos(a) * q, plateZ(q) + press + groove - (top ? 0 : 7)]
      }),
    )
  const [up, down] = [face(true), face(false).reverse()]
  // 上下兩面在外緣、內緣接起來;邊緣的點各自一份,邊才利
  const out = skin(up)
  add(out, skin(down))
  add(out, skin([up[steps], down[0]]))
  add(out, skin([down[steps], up[0]]))
  return out
}
/** 剪下來的那塊圓片 */
export const discSolid = (radius: number): Solid => skin([[1, 7], [radius, 7], [radius, 0], [1, 0]].map(([q, z]) => Array.from({ length: 64 }, (_, i): V3 => [Math.sin((i / 64) * TAU) * q, Math.cos((i / 64) * TAU) * q, z])))
/** 畫在紙盤上的線:沿著內圈,畫了 part 這麼多 */
export const arcSolid = (radius: number, part: number, z: number, thick: number): Solid => {
  const n = Math.max(2, Math.round(96 * part))
  return tube(Array.from({ length: n + 1 }, (_, i): V3 => [Math.sin((i / n) * part * TAU) * radius, Math.cos((i / n) * part * TAU) * radius, z]), thick, 6)
}

// ---------- 掛繩 ----------
/** 掛繩:從正面穿過兩個洞(y = -HOLE_IN),在紙盤背後往上收攏,兩頭在 y=len 打一個死結;part 是穿到哪(0–1) */
export function cordSolid(c: Cord, len: number, part = 1): { main: Solid; second: Solid } {
  const line = (dir: number): V3[] => [
    [dir * HOLE_X, -HOLE_IN, 27], [dir * HOLE_X, -HOLE_IN, 12],
    ...Array.from({ length: 39 }, (_, i): V3 => {
      const t = i / 38
      return [dir * kit.lerp(HOLE_X, 7, t ** 0.8), kit.lerp(-HOLE_IN + 8, len, t), dir * 2 - 1 + Math.sin(t * Math.PI) * 5]
    }),
  ]
  const path = (dir: number): V3[] => line(dir).slice(0, Math.max(3, Math.ceil(41 * part)))
  const bridge: V3[] = [[-HOLE_X, -HOLE_IN, 26], [0, -HOLE_IN, 30], [HOLE_X, -HOLE_IN, 26]]
  const thick = c.type === 'ribbon' ? 13 : 8
  /** 打好的結和剩下的兩小段 */
  const knot = (dir: number): Solid => {
    const out = tube([[0, len + 8, 2], [dir * 16, len + 34, 6], [dir * 26, len + 62, 2]], thick * 0.9, 8, c.type === 'ribbon' ? 0.2 : 1)
    return dir < 0 ? add(out, ball(thick * 1.75, [0, len + 6, 3], [1.15, 0.9, 0.8])) : out
  }
  const done = part >= 1
  if (c.type === 'ribbon') {
    const [main, second] = [-1, 1].map((dir) => tube(path(dir), 15, 10, 0.12))
    return { main: done ? add(add(main, knot(-1)), tube(bridge, 15, 8, 0.2)) : add(main, tube(bridge, 15, 8, 0.2)), second: done ? add(second, knot(1)) : second }
  }
  // 毛線:兩股繞在一起
  const twist = (phase: number): Solid =>
    [path(-1), path(1), ...(done ? [[[0, len + 8, 2], [-14, len + 34, 6], [-24, len + 62, 2]], [[0, len + 8, 2], [14, len + 34, 6], [24, len + 62, 2]]] as V3[][] : []), bridge].reduce((out, pts) => {
      const fine = pts.flatMap((p, i): V3[] => {
        const q = pts[Math.min(pts.length - 1, i + 1)]
        const steps = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / 5))
        return Array.from({ length: steps }, (_, k): V3 => [0, 1, 2].map((j) => kit.lerp(p[j], q[j], k / steps)) as V3)
      })
      return add(out, tube(fine.map((p, i): V3 => [p[0] + Math.cos(i * 0.5 + phase) * 4.6, p[1], p[2] + Math.sin(i * 0.5 + phase) * 4.6]), 5.4, 7))
    }, empty())
  const main = twist(0)
  return { main: done ? add(main, ball(15, [0, len + 6, 3], [1.15, 0.95, 0.9])) : main, second: twist(Math.PI) }
}

/** 一枝松枝(陳列用):沿 x 長 270 */
export function sprigSolid(seed: string): Solid {
  const rnd = kit.rand(seed)
  const out = tube(Array.from({ length: 9 }, (_, i): V3 => [i * 34, Math.sin(i * 0.5) * 12, 0]), 5, 6)
  for (let i = 0; i < 110; i++) {
    const t = i / 110
    const a = rnd() * TAU
    const len = (58 + rnd() * 26) * (1.05 - t * 0.55)
    const from: V3 = [t * 268, Math.sin(t * 4) * 12, 0]
    add(out, tube([from, [from[0] + len * 0.6, from[1] + Math.cos(a) * len * 0.75, from[2] + Math.sin(a) * len * 0.75]], (q) => 3.4 * (1 - q * 0.7), 5))
  }
  return out
}
export { ball }
