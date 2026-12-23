// object-3d 的姿態:純資料與純函式(不碰 three、不碰 DOM),狀態與補間都由這裡決定,畫面只是姿態的函式。

export const SHAPES = ['cube', 'sphere', 'cone', 'cylinder', 'torus', 'gem'] as const
export type Shape = (typeof SHAPES)[number]
export const DEFAULT_SHAPE: Shape = 'gem'
export const DEFAULT_COLOR = '#83a56f'

export type Vec2 = [number, number]
export type Vec3 = [number, number, number]
/** 鏡頭繞物件的位置:az 水平角(度,0 = 正面,正值往右繞)、el 仰角(度,正值從上往下看)、dist 距離(物件大小約 2,預設 5) */
export type Cam = { az: number; el: number; dist: number }
/** 一個姿態:rot 是三軸旋轉(度)、pos 是在位置範圍內的偏移(-1..1,0 在正中央,x 往右、y 往上)、scale 是縮放倍率 */
export type Pose = { rot: Vec3; pos: Vec2; scale: number; color: string | null; cam: Cam }

export type PoseStep = {
  pose: true
  rotate?: Vec3
  /** 位置偏移(不叫 move,避免和舞台的 move 動作撞名) */
  shift?: Vec2
  scale?: number
  color?: string
  camera?: Partial<Cam>
  /** 補間曲線:linear、inOut、out(預設) */
  ease?: 'linear' | 'inOut' | 'out'
}

export const DEFAULT_MS = 900

export const initPose = (): Pose => ({ rot: [0, 0, 0], pos: [0, 0], scale: 1, color: null, cam: { az: 0, el: 15, dist: 5 } })

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i
export const isColor = (v: unknown): v is string => typeof v === 'string' && HEX.test(v)
const num = (v: unknown, what: string, min: number, max: number): number => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) throw new Error(`object-3d:${what} 要是 ${min} 到 ${max} 的數字`)
  return v
}
const vec = (v: unknown, n: 2 | 3, what: string, min: number, max: number): number[] => {
  if (!Array.isArray(v) || v.length !== n) throw new Error(`object-3d:${what} 要是 ${n} 個數字的陣列`)
  return v.map((x, i) => num(x, `${what}[${i}]`, min, max))
}

/** 套用一步:沒寫的欄位沿用上一個姿態;欄位不合格就丟錯(載入腳本時就知道) */
export function applyPose(st: Pose, step: PoseStep): Pose {
  const next: Pose = { rot: [...st.rot], pos: [...st.pos], scale: st.scale, color: st.color, cam: { ...st.cam } }
  if (step.rotate !== undefined) next.rot = vec(step.rotate, 3, 'rotate', -3600, 3600) as Vec3
  if (step.shift !== undefined) next.pos = vec(step.shift, 2, 'shift', -2, 2) as Vec2
  if (step.scale !== undefined) next.scale = num(step.scale, 'scale', 0.01, 20)
  if (step.color !== undefined) {
    if (!isColor(step.color)) throw new Error('object-3d:color 要是 #rgb 或 #rrggbb')
    next.color = step.color
  }
  if (step.camera !== undefined) {
    const c = step.camera
    if (typeof c !== 'object' || c === null) throw new Error('object-3d:camera 要是物件 {az, el, dist}')
    if (c.az !== undefined) next.cam.az = num(c.az, 'camera.az', -3600, 3600)
    if (c.el !== undefined) next.cam.el = num(c.el, 'camera.el', -89, 89)
    if (c.dist !== undefined) next.cam.dist = num(c.dist, 'camera.dist', 1.5, 40)
  }
  return next
}

const mix = (a: number, b: number, t: number): number => a + (b - a) * t
const mixVec = <T extends number[]>(a: T, b: T, t: number): T => a.map((x, i) => mix(x, b[i], t)) as T

function hexToRgb(h: string): Vec3 {
  const s = h.length === 4 ? '#' + [...h.slice(1)].map((c) => c + c).join('') : h
  return [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)]
}
const rgbToHex = (c: Vec3): string => '#' + c.map((x) => Math.round(Math.min(255, Math.max(0, x))).toString(16).padStart(2, '0')).join('')

export const easeOf = (name: PoseStep['ease']): ((p: number) => number) =>
  name === 'linear' ? (p) => p : name === 'inOut' ? (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2) : (p) => 1 - Math.pow(1 - p, 3)

/** 從 a 補間到 b(t 0..1,已經過曲線);color 是 null 代表「沿用物件原本的顏色」,兩端有一端是 null 時到點才切換 */
export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  let color: string | null
  if (a.color && b.color) color = rgbToHex(mixVec(hexToRgb(a.color), hexToRgb(b.color), t))
  else color = t >= 1 ? b.color : a.color
  return {
    rot: mixVec(a.rot, b.rot, t),
    pos: mixVec(a.pos, b.pos, t),
    scale: mix(a.scale, b.scale, t),
    color,
    cam: { az: mix(a.cam.az, b.cam.az, t), el: mix(a.cam.el, b.cam.el, t), dist: mix(a.cam.dist, b.cam.dist, t) },
  }
}

/** 這一刻的姿態:動作進行中依進度補間,結束後停在新的姿態(只由 prev、state、進度決定) */
export function poseAt(prev: Pose, state: Pose, ev: { p: number; step: object } | null): Pose {
  if (!ev) return state
  const ease = easeOf((ev.step as PoseStep).ease)
  return lerpPose(prev, state, ease(Math.min(1, Math.max(0, ev.p))))
}
