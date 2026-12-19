// skill-agent 角色的走位:全部是「時間 → 位置、已走距離、面向」的純函式(拖時間軸回放才會一樣)。
// 一段行程(Trip)是幾段路(Leg)依序排好;路與路之間站著不動。位置的單位是畫板 viewBox。
export interface Pt {
  x: number
  y: number
}
/** 走路速度(單位/秒):時間夠就用這個速度,不夠才加快 */
export const WALK_SPEED = 160
/** 一步走多遠(單位):步伐相位 = 已走距離 ÷ STEP × π,腳步才對得上位移 */
export const STEP = 34

export interface Leg {
  from: Pt
  to: Pt
  /** 起步與到站的時間(毫秒,行程內) */
  start: number
  end: number
  /** 路徑長(含彎曲) */
  len: number
  /** 往行進方向左手邊彎出去的幅度(占直線距離的比例;負的往右) */
  bend: number
}
export interface Sample extends Pt {
  /** 從行程開始累計走了多遠 */
  dist: number
  /** 這一刻是不是在走 */
  moving: boolean
  /** 行進方向(單位向量);站著時是 0 */
  dx: number
  dy: number
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v))

/** 彎曲路徑的長度:直線 × (1 + (πb)²/4),b 小的時候很準 */
export const pathLen = (from: Pt, to: Pt, bend: number): number => Math.hypot(to.x - from.x, to.y - from.y) * (1 + 2.4674 * bend * bend)

/**
 * 排一段路:要在 arrive 這一刻到站,用固定速度往回推起步時間;
 * 最早只能在 earliest 起步,來不及就加快(仍在 arrive 到)。
 */
export function legTo(from: Pt, to: Pt, arrive: number, earliest: number, bend = 0): Leg {
  const len = pathLen(from, to, bend)
  const start = Math.max(earliest, arrive - (len / WALK_SPEED) * 1000)
  return { from, to, start: Math.min(start, arrive), end: arrive, len, bend }
}

/** 行程在 at 這一刻的位置(at 在第一段之前:站在起點;兩段之間、最後一段之後:站在前一段的終點) */
export function sampleTrip(legs: readonly Leg[], home: Pt, at: number): Sample {
  let dist = 0
  let here = legs.length ? legs[0].from : home
  for (const leg of legs) {
    if (at < leg.start) break
    const span = leg.end - leg.start
    if (at < leg.end && span > 0) {
      const u = clamp01((at - leg.start) / span)
      const cx = leg.to.x - leg.from.x
      const cy = leg.to.y - leg.from.y
      const chord = Math.hypot(cx, cy) || 1
      // 往左手邊彎:(cy, -cx) 是畫面座標(y 往下)裡行進方向的左邊
      const off = leg.bend * Math.sin(Math.PI * u) * chord
      const nx = cy / chord
      const ny = -cx / chord
      // 切線方向(含彎曲)
      const k = leg.bend * Math.PI * Math.cos(Math.PI * u)
      const tx = cx / chord + nx * k
      const ty = cy / chord + ny * k
      const tl = Math.hypot(tx, ty) || 1
      return { x: leg.from.x + cx * u + nx * off, y: leg.from.y + cy * u + ny * off, dist: dist + leg.len * u, moving: leg.len > 0.5, dx: tx / tl, dy: ty / tl }
    }
    dist += leg.len
    here = leg.to
  }
  return { x: here.x, y: here.y, dist, moving: false, dx: 0, dy: 0 }
}

/** 往 target 看時的面向(-1 左~1 右):斜的方向也轉得夠明顯 */
export const faceToward = (dx: number, dy: number): number => {
  const d = Math.hypot(dx, dy)
  return d < 1e-6 ? 0 : Math.max(-1, Math.min(1, (dx / d) * 1.7))
}
