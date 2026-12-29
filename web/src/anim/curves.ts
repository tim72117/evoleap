// 各部位獨立的動作曲線(do:'curves'):每個通道有自己的關鍵影格、緩動與延遲。
// 通道名 =「部件或身體位置.屬性」(rot x y sx sy variant),或整個角色的位置 root.x / root.y。
// keys[i].ease 是「走到第 i 格」這一段的緩動;第一格的 t > 0 時從原本的姿勢緩動過去。
import { EASE } from './depth.ts'
import { keyToPart } from './rig.ts'
import type { Action, Channel, Character, CurveEase, CurveKey } from './types.ts'

export type CurvesAction = Extract<Action, { do: 'curves' }>
export type KeysAction = Extract<Action, { do: 'keys' }>
export const PROPS = ['rot', 'x', 'y', 'sx', 'sy', 'variant'] as const
export type Prop = (typeof PROPS)[number]
/** 同時開始、同時停的容許誤差(ms) */
export const STIFF_MS = 40

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n))
const BACK = 1.70158
const BACK2 = BACK * 1.525

const EXTRA: Record<'anticipate' | 'overshoot' | 'anticipateOvershoot', (p: number) => number> = {
  anticipate: (p) => p * p * ((BACK + 1) * p - BACK),
  overshoot: EASE.back,
  anticipateOvershoot: (p) => (p < 0.5 ? ((2 * p) ** 2 * ((BACK2 + 1) * 2 * p - BACK2)) / 2 : ((2 * p - 2) ** 2 * ((BACK2 + 1) * (2 * p - 2) + BACK2) + 2) / 2),
}
export const CURVE_EASES = [...Object.keys(EASE), ...Object.keys(EXTRA).filter((k) => !(k in EASE))]

/** CSS cubic-bezier(x1,y1,x2,y2):x1、x2 在 0–1;y 可超出,做出預備與衝過頭 */
function bezier([x1, y1, x2, y2]: [number, number, number, number], p: number): number {
  if (p <= 0 || p >= 1) return clamp01(p)
  const at = (a: number, b: number, t: number): number => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3
  let lo = 0
  let hi = 1
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2
    if (at(x1, x2, mid) < p) lo = mid
    else hi = mid
  }
  return at(y1, y2, (lo + hi) / 2)
}

export const validEase = (e: unknown): boolean =>
  e === undefined || (Array.isArray(e) ? e.length === 4 && e.every((n) => Number.isFinite(n)) && e[0] >= 0 && e[0] <= 1 && e[2] >= 0 && e[2] <= 1 : typeof e === 'string' && CURVE_EASES.includes(e))

export const easeAt = (e: CurveEase | undefined, p: number): number =>
  Array.isArray(e) ? bezier(e, p) : ((EASE as Record<string, (p: number) => number>)[e ?? 'inOut'] ?? EXTRA[e as keyof typeof EXTRA])(p)

export function splitChannel(name: string): { part: string; prop: Prop } {
  const i = name.lastIndexOf('.')
  return { part: name.slice(0, i), prop: name.slice(i + 1) as Prop }
}
/** 通道名裡的身體位置換成這個角色的部件名,比對用 */
export function canonical(c: Character, name: string): string {
  const { part, prop } = splitChannel(name)
  return part === 'root' ? name : `${keyToPart(c, part)}.${prop}`
}

const sorted = (ch: Channel): CurveKey[] => [...ch.keys].sort((p, q) => p.t - q.t)

/** 通道在 ms(相對動作的 at)的值;還沒到 delay 回 undefined(不影響原本姿勢) */
export function channelValue(ch: Channel, ms: number, base: number | string | undefined): number | string | undefined {
  const local = ms - (ch.delay ?? 0)
  if (local < 0) return undefined
  let value = base
  let prevT = 0
  for (const k of sorted(ch)) {
    const span = k.t - prevT
    const p = span <= 0 ? 1 : clamp01((local - prevT) / span)
    const e = easeAt(k.ease, p)
    if (typeof k.v === 'string') value = e >= 0.5 ? k.v : value
    else {
      const from = typeof value === 'number' ? value : 0
      value = from + (k.v - from) * e
    }
    if (p < 1) break
    prevT = k.t
  }
  return value
}

export const curvesEnd = (a: CurvesAction): number => a.at + Math.max(0, ...Object.values(a.channels).map((ch) => (ch.delay ?? 0) + Math.max(0, ...ch.keys.map((k) => k.t))))

/** 舊的 keys 動作 → 各自獨立的通道,畫出來完全一樣 */
export function curvesFromKeys(c: Character, a: KeysAction): CurvesAction {
  const keys = [...a.keys].sort((p, q) => p.t - q.t)
  const channels: Record<string, Channel> = {}
  const last: Record<string, number> = {}
  keys.forEach((k, i) => {
    for (const [name, pose] of Object.entries(k.pose)) {
      for (const prop of PROPS) {
        const v = pose[prop]
        if (v === undefined) continue
        const id = `${keyToPart(c, name)}.${prop}`
        const prevT = i ? keys[i - 1]!.t : 0
        const ch = (channels[id] ??= { keys: [], ...(prevT ? { delay: prevT } : {}) })
        const delay = ch.delay ?? 0
        // 中間有幾格沒寫這個通道:先停住,再從上一格的時間開始動
        if (ch.keys.length && last[id] !== i - 1) ch.keys.push({ t: prevT - delay, v: ch.keys[ch.keys.length - 1]!.v, ease: 'linear' })
        ch.keys.push({ t: k.t - delay, v, ...(k.ease ? { ease: k.ease } : {}) })
        last[id] = i
      }
    }
  })
  return { do: 'curves', at: a.at, channels }
}

/** 通道實際在動的時間(相對 at);沒在動回 null */
export function movingSpan(name: string, ch: Channel): [number, number] | null {
  const { part, prop } = splitChannel(name)
  // 疊加與 root 通道的起點已知;其他通道的起點是原本的姿勢,第一段一律算有動
  let value: number | string | undefined = ch.add || part === 'root' ? (prop === 'sx' || prop === 'sy' ? 1 : 0) : undefined
  let prevT = 0
  let span: [number, number] | null = null
  for (const k of sorted(ch)) {
    if (k.t > prevT && k.v !== value) span = [span?.[0] ?? (ch.delay ?? 0) + prevT, (ch.delay ?? 0) + k.t]
    value = k.v
    prevT = k.t
  }
  return span
}

/** 所有通道同時開始又同時停 → 回傳提示文字 */
export function stiffHint(a: CurvesAction): string | null {
  const moving = Object.entries(a.channels).flatMap(([name, ch]) => {
    const span = movingSpan(name, ch)
    return span ? [{ name, span }] : []
  })
  if (moving.length < 3 || new Set(moving.map((m) => splitChannel(m.name).part)).size < 2) return null
  const spread = (i: 0 | 1): number => Math.max(...moving.map((m) => m.span[i])) - Math.min(...moving.map((m) => m.span[i]))
  if (spread(0) > STIFF_MS || spread(1) > STIFF_MS) return null
  return `${moving.length} 個通道同時開始、同時停(${a.at + moving[0]!.span[0]}–${a.at + moving[0]!.span[1]}ms),看起來僵硬:讓末端晚一點(stagger),或加 anticipate / overshoot`
}

/** 鏈條錯開:chain 依序(肩→肘→腕→髮),第 i 個的 delay = 第一個的 delay + i × ms。項目可以是部件、身體位置或完整通道名;換手形、嘴型的 variant 通道只有指名時才延遲 */
export function stagger(c: Character, a: CurvesAction, chain: string[], ms: number): { action: CurvesAction; skipped: string[] } {
  const names = Object.keys(a.channels)
  const groups = chain.map((item) =>
    names.filter((n) => (item.includes('.') ? canonical(c, n) === canonical(c, item) : splitChannel(canonical(c, n)).part === (item === 'root' ? item : keyToPart(c, item)) && splitChannel(n).prop !== 'variant')),
  )
  const first = groups.findIndex((g) => g.length)
  if (first < 0) throw new Error(`這段沒有 ${chain.join('、')} 的通道(有:${names.join('、')})`)
  const base = Math.max(0, Math.min(...groups[first]!.map((n) => a.channels[n]!.delay ?? 0)) - first * ms)
  const channels = { ...a.channels }
  groups.forEach((group, i) => {
    for (const n of group) channels[n] = { ...channels[n]!, delay: Math.max(0, base + i * ms) }
  })
  return { action: { ...a, channels }, skipped: chain.filter((_, i) => !groups[i]!.length) }
}

export type ChannelEdit =
  | { op: 'set'; channel: string; value: Channel }
  | { op: 'delete'; channel: string }
  | { op: 'delay'; channel: string; ms: number }
  /** 改一個關鍵影格;v 給 null = 刪掉這一格 */
  | { op: 'key'; channel: string; t: number; v: number | string | null; ease?: CurveEase }
  | { op: 'stagger'; chain: string[]; ms: number }
  | { op: 'convert' }

/** 改一段動作的通道,回傳新的動作(不動原本的) */
export function editAction(c: Character, a: Action, e: ChannelEdit): { action: CurvesAction; note: string } {
  if (e.op === 'convert') {
    if (a.do !== 'keys') throw new Error(`只有 keys 動作能轉成 curves(這段是 ${a.do})`)
    return { action: curvesFromKeys(c, a), note: '已轉成 curves' }
  }
  if (a.do !== 'curves') throw new Error(a.do === 'keys' ? '這段是 keys,先用 convert 轉成 curves' : `這段是 ${a.do},沒有通道可改`)
  if (e.op === 'stagger') {
    const r = stagger(c, a, e.chain, e.ms)
    return { action: r.action, note: r.skipped.length ? `沒有通道、跳過:${r.skipped.join('、')}` : '已錯開' }
  }
  if (!e.channel?.includes('.')) throw new Error('channel 要寫成「部件.屬性」,例如 forearm_front.rot、root.y')
  const name = Object.keys(a.channels).find((n) => canonical(c, n) === canonical(c, e.channel)) ?? e.channel
  const channels = { ...a.channels }
  const old = channels[name]
  if (e.op === 'set') channels[name] = e.value
  else if (!old) throw new Error(`沒有通道「${e.channel}」(有:${Object.keys(a.channels).join('、')})`)
  else if (e.op === 'delete') delete channels[name]
  else if (e.op === 'delay') channels[name] = { ...old, delay: e.ms }
  else {
    const keys = old.keys.filter((k) => k.t !== e.t)
    const prev = old.keys.find((k) => k.t === e.t)
    if (e.v === null) {
      if (!prev) throw new Error(`通道「${e.channel}」在 t=${e.t} 沒有關鍵影格`)
    } else {
      const ease = e.ease ?? prev?.ease
      keys.push({ t: e.t, v: e.v, ...(ease ? { ease } : {}) })
    }
    channels[name] = { ...old, keys: keys.sort((p, q) => p.t - q.t) }
  }
  return { action: { ...a, channels }, note: '已更新' }
}

const easeText = (e: CurveEase | undefined): string => (e === undefined ? '' : `(${Array.isArray(e) ? `bezier ${e.join(',')}` : e})`)

/** 文字版攝影表:給 AI 讀,每個通道一行 */
export function describeAction(c: Character, a: CurvesAction | KeysAction): string {
  const channels = a.do === 'keys' ? curvesFromKeys(c, a).channels : a.channels
  const width = Math.max(0, ...Object.keys(channels).map((n) => n.length))
  return Object.entries(channels)
    .map(([name, ch]) => {
      const span = movingSpan(name, ch)
      const keys = sorted(ch).map((k) => `${k.t}:${k.v}${easeText(k.ease)}`).join(' ')
      return `  ${name.padEnd(width)}  delay ${ch.delay ?? 0}${ch.add ? ' 疊加' : ''}  動 ${span ? `${a.at + span[0]}–${a.at + span[1]}ms` : '—'}  keys ${keys}`
    })
    .join('\n')
}
