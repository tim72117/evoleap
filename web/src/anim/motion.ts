// 動作庫:把場景的 actions 在時間 ms 換算成每個角色的位置、朝向、姿勢。
import { channelValue, curvesEnd, splitChannel, type CurvesAction } from './curves.ts'
import { EASE } from './depth.ts'
import { GESTURES, gesturePose, jumpAt, LANDING, livelyWeight, TAKEOFF, type Gesture } from './lively.ts'
import { face, keyToPart, metrics, partId, resolve, type Role } from './rig.ts'
import { apply, ik2, invert, local, mul, partById, solveWorld, type Mat } from './skeleton.ts'
import type { Action, Character, Hand, Pose, PartPose, SceneActor, Vec } from './types.ts'

/** 進出動作時從原姿勢混合的時間 */
export const BLEND = 320
const STRIDE = 90
const LIFT = 34
/** 一步花的時間下限,用來提醒走太快 */
export const MIN_STEP_MS = 220

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n))
const lerp = (a: number, b: number, p: number): number => a + (b - a) * p

export function actionEnd(a: Action): number {
  if (a.do === 'curves') return curvesEnd(a)
  return a.at + (a.do === 'keys' ? Math.max(0, ...a.keys.map((k) => k.t)) : a.dur)
}
/** 這個角色一步走多遠(未乘 scale) */
export const strideOf = (c: Character): number => STRIDE * metrics(c).u * (c.motion?.stride ?? 1)
/** 步數與步長:讓走完剛好停在整步上 */
export function steps(distance: number, scale: number, stride = STRIDE): { n: number; len: number } {
  const n = Math.max(1, Math.round(Math.abs(distance) / (stride * scale)))
  return { n, len: Math.abs(distance) / n / scale }
}

export interface ActorState {
  x: number
  depth: number
  dir: 1 | -1
  scale: number
  pose: Pose
  /** 離地高度與身體伸縮(跳躍) */
  lift: number
  squash: number
}

/** 走路造成的位置、深度與朝向 */
export function placeAt(a: SceneActor, ms: number): { x: number; depth: number; dir: 1 | -1 } {
  let x = a.x
  let depth = a.depth ?? 0
  let dir: 1 | -1 = a.facing === 'left' ? -1 : 1
  const moves = (a.actions ?? []).filter((q) => q.do === 'walk' || q.do === 'jump').sort((p, q) => p.at - q.at)
  for (const w of moves) {
    if (ms < w.at) break
    const toX = w.toX ?? x
    // 跳躍只在離地期間移動
    const p = w.do === 'jump' ? clamp01(((ms - w.at) / w.dur - TAKEOFF) / (LANDING - TAKEOFF)) : clamp01((ms - w.at) / w.dur)
    if (toX !== x) dir = toX > x ? 1 : -1
    x = lerp(x, toX, p)
    if (w.do === 'walk') depth = lerp(depth, w.toDepth ?? depth, p)
  }
  return { x, depth, dir }
}
/** 一段 walk 在地面上走的距離 */
export function walkDistance(a: SceneActor, w: Extract<Action, { do: 'walk' }>): number {
  const from = placeAt(a, w.at - 0.001)
  return Math.hypot((w.toX ?? from.x) - from.x, (w.toDepth ?? from.depth) - from.depth)
}

function mix(base: Pose, over: Pose, w: number): Pose {
  const out: Pose = { ...base }
  for (const [id, o] of Object.entries(over)) {
    const b = base[id] ?? {}
    const n: PartPose = {
      rot: lerp(b.rot ?? 0, o.rot ?? b.rot ?? 0, w),
      x: lerp(b.x ?? 0, o.x ?? b.x ?? 0, w),
      y: lerp(b.y ?? 0, o.y ?? b.y ?? 0, w),
      sx: lerp(b.sx ?? 1, o.sx ?? b.sx ?? 1, w),
      sy: lerp(b.sy ?? 1, o.sy ?? b.sy ?? 1, w),
    }
    const v = w >= 0.5 ? (o.variant ?? b.variant) : b.variant
    if (v) n.variant = v
    out[id] = n
  }
  return out
}

/** 兩節肢體伸到 root 座標的 target */
function limbTo(c: Character, pose: Pose, upper: string, lower: string, end: Vec, target: Vec, bend: 1 | -1): { pose: Pose; reached: boolean } {
  const up = partById(c, upper)
  const world = solveWorld(c, pose, local(0, 0, 0))
  const parent: Mat = up.parent ? world.get(up.parent)! : local(0, 0, 0)
  const t = apply(invert(parent), target)
  const s: Vec = [up.at[0] + (pose[upper]?.x ?? 0), up.at[1] + (pose[upper]?.y ?? 0)]
  const a = Math.hypot(...partById(c, lower).at)
  const b = Math.hypot(...end)
  const r = ik2(s, t, a, b, bend)
  return { pose: { [upper]: { rot: r.upper }, [lower]: { rot: r.lower } }, reached: r.reached }
}

function walkPose(c: Character, base: Pose, w: Extract<Action, { do: 'walk' }>, distance: number, scale: number, ms: number): Pose {
  const { n, len } = steps(distance, scale, strideOf(c))
  const { u, ankle: ankleH } = metrics(c)
  const id = (role: Role): string => partId(c, role)
  // 一個週期 = 兩步;著地的腳相對臀部往後退的量 = 臀部前進的量,所以不會滑步
  const cycle = (clamp01((ms - w.at) / w.dur) * n) / 2
  const bob = (-Math.abs(Math.sin(cycle * Math.PI * 2)) * 6 + 8) * u
  let pose: Pose = { ...base, ...resolve(c, { pelvis: { y: bob }, chest: { rot: 4 } }) }
  for (const [side, offset] of [['Near', 0], ['Far', 0.5]] as const) {
    const p = (cycle + offset) % 1
    const swing = p >= 0.5 ? (p - 0.5) * 2 : 0
    const footX = p < 0.5 ? len / 2 - p * 2 * len : -len / 2 + EASE.inOut(swing) * len
    const thigh = id(`thigh${side}`)
    const shin = id(`shin${side}`)
    const foot = partById(c, id(`foot${side}`))
    const hipX = partById(c, id('pelvis')).at[0] + partById(c, thigh).at[0]
    const ankle: Vec = [hipX + footX, -ankleH - Math.sin(swing * Math.PI) * LIFT * u]
    const leg = limbTo(c, pose, thigh, shin, foot.at, ankle, -1).pose
    const flat = -((leg[thigh]!.rot ?? 0) + (leg[shin]!.rot ?? 0))
    pose = { ...pose, ...leg, [foot.id]: { rot: flat } }
    pose[id(`arm${side}`)] = { rot: Math.cos(p * Math.PI * 2) * 28 }
    pose[id(`forearm${side}`)] = { rot: -18 }
  }
  return pose
}

function keysPose(c: Character, a: Extract<Action, { do: 'keys' }>, base: Pose, ms: number): Pose {
  const keys = [...a.keys].sort((p, q) => p.t - q.t)
  let pose = base
  let prevT = 0
  for (const k of keys) {
    const span = k.t - prevT
    const p = span <= 0 ? 1 : clamp01((ms - a.at - prevT) / span)
    pose = mix(pose, Object.fromEntries(Object.entries(k.pose).map(([key, v]) => [keyToPart(c, key), v])), EASE[k.ease ?? 'inOut'](p))
    if (p < 1) break
    prevT = k.t
  }
  return pose
}

/** 取代型通道:從目前姿勢緩動到通道的值,做完停住 */
function curvesPose(c: Character, a: CurvesAction, base: Pose, ms: number): Pose {
  let pose = base
  for (const [name, ch] of Object.entries(a.channels)) {
    const { part, prop } = splitChannel(name)
    if (part === 'root' || ch.add) continue
    const id = keyToPart(c, part)
    const v = channelValue(ch, ms - a.at, pose[id]?.[prop] ?? (prop === 'variant' ? undefined : prop === 'sx' || prop === 'sy' ? 1 : 0))
    if (v !== undefined) pose = { ...pose, [id]: { ...pose[id], [prop]: v } }
  }
  return pose
}

/** 整個角色的位移(root 通道,舞台 px,y 向下) */
function rootOffset(a: SceneActor, ms: number): { x: number; y: number } {
  const out = { x: 0, y: 0 }
  for (const q of [...(a.actions ?? [])].sort((p, r) => p.at - r.at)) {
    if (q.do !== 'curves' || ms < q.at) continue
    for (const axis of ['x', 'y'] as const) {
      const ch = q.channels[`root.${axis}`]
      if (!ch) continue
      const v = channelValue(ch, ms - q.at, ch.add ? 0 : out[axis])
      if (typeof v === 'number') out[axis] = ch.add ? out[axis] + v : v
    }
  }
  return out
}

/** 疊加型通道:蓋在所有動作的結果上面 */
function layered(c: Character, a: SceneActor, pose: Pose, ms: number): Pose {
  for (const q of [...(a.actions ?? [])].sort((p, r) => p.at - r.at)) {
    if (q.do !== 'curves' || ms < q.at) continue
    for (const [name, ch] of Object.entries(q.channels)) {
      const { part, prop } = splitChannel(name)
      if (part === 'root' || !ch.add || prop === 'variant') continue
      const scale = prop === 'sx' || prop === 'sy'
      const v = channelValue(ch, ms - q.at, scale ? 1 : 0)
      if (typeof v !== 'number') continue
      const id = keyToPart(c, part)
      const now = pose[id]?.[prop] ?? (scale ? 1 : 0)
      pose = { ...pose, [id]: { ...pose[id], [prop]: scale ? now * v : now + v } }
    }
  }
  return pose
}

const handTarget = (x: number, dir: 1 | -1, ground: number, scale: number): ((t: Vec) => Vec) => (t) => [((t[0] - x) * dir) / scale, (t[1] - ground) / scale]

export function reachSolve(c: Character, pose: Pose, hand: Hand, rootTarget: Vec): { pose: Pose; reached: boolean } {
  const side = hand === 'front' ? 'Near' : 'Far'
  return limbTo(c, pose, partId(c, `arm${side}`), partId(c, `forearm${side}`), partById(c, partId(c, `hand${side}`)).at, rootTarget, 1)
}

/** 角色在 ms 的完整狀態。root 座標 = 腳底原點、朝右、未縮放 */
export function actorState(c: Character, a: SceneActor, ground: number, ms: number, lively = true): ActorState {
  const { x, depth, dir } = placeAt(a, ms)
  const scale = a.scale ?? 1
  // 待機:呼吸 + 眨眼(依 id 錯開)
  const seed = [...a.id].reduce((n, ch) => n + ch.charCodeAt(0), 0)
  const breathe = Math.sin((ms + seed * 37) / 520)
  const { u } = metrics(c)
  let pose: Pose = resolve(c, {
    chest: { rot: 0, y: breathe * 2 * u },
    head: { rot: breathe * 1.2 },
    armNear: { rot: -4 },
    armFar: { rot: 6 },
    forearmNear: { rot: -6 },
    forearmFar: { rot: -6 },
  })
  if ((ms + seed * 53) % 3200 < 130) pose = { ...pose, ...face(c, 'blink') }

  let lift = 0
  let squash = 1
  const offset = rootOffset(a, ms)
  for (const q of [...(a.actions ?? [])].sort((p, r) => p.at - r.at)) {
    if (ms < q.at) continue
    const end = actionEnd(q)
    if (q.do === 'keys') {
      // 做完停在最後一格
      pose = keysPose(c, q, pose, ms)
      continue
    }
    if (q.do === 'curves') {
      pose = curvesPose(c, q, pose, ms)
      continue
    }
    if (ms >= end) continue
    const blend = Math.min(BLEND, q.dur / 3)
    const t = ms - q.at
    const plain = EASE.inOut(clamp01(Math.min(t, end - ms) / blend))
    const w = lively ? livelyWeight(t, q.dur, blend) : plain
    if (q.do === 'walk') {
      const distance = walkDistance(a, q)
      if (distance > 0) pose = mix(pose, walkPose(c, pose, q, distance, scale, ms), plain)
    } else if (q.do === 'jump') {
      const j = jumpAt(c, q, ms, lively)
      lift = j.lift
      squash = j.sy
      pose = mix(pose, j.pose, 1)
    } else if (GESTURES.includes(q.do as Gesture)) {
      pose = mix(pose, gesturePose(c, q.do as Gesture, t), w)
      if (lively && q.do === 'surprise' && t < 420) {
        lift = Math.sin((t / 420) * Math.PI) * 38 * u
        squash = 1 + Math.sin((t / 420) * Math.PI * 2) * 0.1 * (c.motion?.bounce ?? 1)
      }
    } else if (q.do === 'wave') {
      const side = q.hand === 'back' ? 'Far' : 'Near'
      pose = mix(pose, { ...resolve(c, { [`arm${side}`]: { rot: -115 }, [`forearm${side}`]: { rot: -50 + Math.sin(t / 110) * 28 }, [`hand${side}`]: { variant: 'open' } }), ...face(c, 'happy') }, w)
    } else if (q.do === 'talk') {
      const shapes = ['open', 'closed', 'wide', 'open', 'closed', 'open']
      pose = mix(pose, resolve(c, { mouth: { variant: shapes[Math.floor(t / 110) % shapes.length] }, head: { rot: Math.sin(t / 260) * 4 } }), plain > 0 ? 1 : 0)
    } else if (q.do === 'reach') {
      const h = q.hand ?? 'front'
      const r = reachSolve(c, pose, h, handTarget(x + offset.x, dir, ground, scale)(q.target))
      pose = mix(pose, { ...r.pose, [partId(c, h === 'front' ? 'handNear' : 'handFar')]: { variant: 'open' } }, w)
    }
  }
  pose = layered(c, a, pose, ms)
  if (lively) {
    // 次要動作:依 100ms 前的位置與高度,讓有 sway 的部件慢半拍
    const before = placeAt(a, ms - 100)
    const vx = ((x - before.x) * dir) / scale / 100
    const jump = (a.actions ?? []).find((q) => q.do === 'jump' && ms >= q.at && ms < actionEnd(q))
    const vy = jump?.do === 'jump' ? (lift - jumpAt(c, jump, ms - 100, false).lift) / 100 : 0
    for (const p of c.parts) {
      if (!p.sway) continue
      const rot = Math.max(-50, Math.min(50, (-vx * 70 + vy * 45) * p.sway)) + Math.sin((ms + seed * 11) / 300) * 4 * p.sway
      pose = { ...pose, [p.id]: { ...pose[p.id], rot: (pose[p.id]?.rot ?? 0) + rot } }
    }
  }
  return { x: x + offset.x, depth, dir, scale, pose, lift: lift - offset.y / scale, squash }
}

export const rootMat = (s: ActorState, ground: number): Mat => mul([1, 0, 0, 1, s.x, ground - s.lift * s.scale], [(s.dir * s.scale) / Math.sqrt(s.squash), 0, 0, s.scale * s.squash, 0, 0])
