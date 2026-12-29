// 動畫感:預備與收尾、手勢與表情、跳躍(擠壓拉伸)。全部是時間的純函式。
import { face, metrics, resolve, type Expression } from './rig.ts'
import type { Action, Character, Pose } from './types.ts'

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n))
const smooth = (p: number): number => p * p * (3 - 2 * p)
/** 衝過頭再回來 */
export const backOut = (p: number): number => 1 + 2.70158 * (p - 1) ** 3 + 1.70158 * (p - 1) ** 2

/** 動作的混合權重:先往反向蓄力,衝過頭,再收回。t 是動作內時間 */
export function livelyWeight(t: number, dur: number, blend: number): number {
  const out = dur - t
  if (out < blend) return smooth(clamp01(out / blend))
  const p = clamp01(t / (blend * 1.5))
  return p < 0.25 ? -0.14 * Math.sin((p / 0.25) * Math.PI) : backOut((p - 0.25) / 0.75)
}

export type Gesture = 'surprise' | 'angry' | 'sad' | 'shrug'
export const GESTURES: Gesture[] = ['surprise', 'angry', 'sad', 'shrug']

export function gesturePose(c: Character, kind: Gesture, t: number): Pose {
  const { u } = metrics(c)
  const build = (pose: Pose, expression: Expression): Pose => ({ ...resolve(c, pose), ...face(c, expression) })
  switch (kind) {
    case 'surprise':
      return build({ chest: { rot: -10 }, head: { rot: -12 }, armNear: { rot: -70 }, forearmNear: { rot: -70 }, armFar: { rot: -45 }, forearmFar: { rot: -80 }, handNear: { variant: 'open' }, handFar: { variant: 'open' } }, 'surprised')
    case 'angry': {
      const shake = Math.sin(t / 35) * 3
      return build({ chest: { rot: 12 + shake * 0.5 }, head: { rot: 8 + shake }, armNear: { rot: 25 }, forearmNear: { rot: -75 + shake * 2 }, armFar: { rot: 30 }, forearmFar: { rot: -70 - shake * 2 } }, 'angry')
    }
    case 'sad':
      return build({ chest: { rot: 13 }, head: { rot: 20, y: 6 * u }, armNear: { rot: -14 }, forearmNear: { rot: 2 }, armFar: { rot: -8 }, forearmFar: { rot: 2 } }, 'sad')
    case 'shrug':
      return build({ head: { rot: -14 }, chest: { y: -6 * u }, armNear: { rot: -30, y: -12 * u }, forearmNear: { rot: -95 }, armFar: { rot: 20, y: -12 * u }, forearmFar: { rot: -100 }, handNear: { variant: 'open' }, handFar: { variant: 'open' } }, 'unsure')
  }
}

/** 跳躍的時間分段(佔 dur 的比例) */
export const TAKEOFF = 0.26
export const LANDING = 0.74

export interface JumpState {
  /** 腳離地高度(角色座標) */
  lift: number
  /** 整個身體的高度比例(寬度反向,保持體積) */
  sy: number
  pose: Pose
}

const crouch = (c: Character, k: number): Pose => resolve(c, { // 臀部下降量照腿彎的角度算,腳才不會陷進地面
  pelvis: { y: metrics(c).leg * (1 - Math.cos((35 * k * Math.PI) / 180)) }, thighNear: { rot: -35 * k }, shinNear: { rot: 70 * k }, footNear: { rot: -35 * k }, thighFar: { rot: -35 * k }, shinFar: { rot: 70 * k }, footFar: { rot: -35 * k }, chest: { rot: 18 * k }, armNear: { rot: 45 * k }, armFar: { rot: 50 * k } })

export function jumpAt(c: Character, q: Extract<Action, { do: 'jump' }>, ms: number, squash: boolean): JumpState {
  const p = clamp01((ms - q.at) / q.dur)
  const { u: legs } = metrics(c)
  const bounce0 = c.motion?.bounce ?? 1
  const height = q.height ?? 140 * legs
  if (p < TAKEOFF) {
    const k = Math.sin(Math.min(1, p / (TAKEOFF * 0.7)) * Math.PI * 0.5) * (p > TAKEOFF * 0.7 ? (TAKEOFF - p) / (TAKEOFF * 0.3) : 1)
    return { lift: 0, sy: squash ? 1 - 0.16 * bounce0 * k : 1, pose: crouch(c, k) }
  }
  if (p < LANDING) {
    const u = (p - TAKEOFF) / (LANDING - TAKEOFF)
    const top = Math.sin(u * Math.PI)
    const speed = Math.abs(1 - u * 2)
    return {
      lift: height * 4 * u * (1 - u),
      // 離地與觸地各用一小段漸進,避免身體高度硬切
      sy: squash ? 1 + 0.14 * bounce0 * speed * smooth(Math.min(1, u / 0.18, (1 - u) / 0.18)) : 1,
      pose: { ...resolve(c, { thighNear: { rot: -55 * top }, shinNear: { rot: 80 * top }, thighFar: { rot: -20 * top }, shinFar: { rot: 65 * top }, armNear: { rot: -115 * top }, forearmNear: { rot: -20 }, armFar: { rot: -95 * top } }), ...face(c, 'joy') },
    }
  }
  const u = (p - LANDING) / (1 - LANDING)
  const k = Math.sin(Math.min(1, u * 1.7) * Math.PI) * (u < 0.6 ? 1 : 0)
  const bounce = u >= 0.6 ? Math.sin(((u - 0.6) / 0.4) * Math.PI) * 0.05 : 0
  return { lift: 0, sy: squash ? 1 - (0.2 * k - bounce) * bounce0 : 1, pose: crouch(c, k * 0.9) }
}
