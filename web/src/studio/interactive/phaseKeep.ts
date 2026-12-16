// 段落進度(腳本的 phases)切段不重置:每一段各自記「畫面(一個 StaticActor 實體)和播放位置」。純資料,InteractiveScenePage 用。
// - 照順序往下做:同一個互動點裡,實體跟著學員走到下一段(上一段之後要看,重新照腳本畫它做完的樣子)
// - 點段落:去過的回到原處,沒去過的從頭開一個新的;原本那個實體藏著不動
// - 播放自然走到另一段、而那一段留著更後面的進度:跳回那個位置
import type { DemoPlan } from './demoEngine'

export type PhaseAt = { label: string; at: number; moment: string }

/** from 是互動點 id,或「互動點id/示範項目id」(同一個互動點分好幾段) */
export function phasesAt(list: { label: string; from: string }[] | undefined, momentAt: Record<string, number>, demos?: Record<string, DemoPlan>): PhaseAt[] {
  return (list ?? []).flatMap((p, i) => {
    const [id, item] = p.from.split('/')
    const at = momentAt[id]
    const plan = demos?.[id]
    const index = item ? (plan?.items.findIndex((x) => x.id === item) ?? -1) : 0
    if (at == null || index < 0) return []
    return [{ label: p.label, at: i ? at + (item ? plan!.starts[index] : 0) : 0, moment: id }]
  })
}

type Slot<M> = { moment: M; key: string | null; t: number; touched: boolean; review?: boolean }
export type PhaseKeep<M> = { slots: Map<number, Slot<M>>; active: string; phase: number; t: number; made: number; pending?: number }

export const newPhaseKeep = <M,>(): PhaseKeep<M> => ({ slots: new Map(), active: '', phase: -1, t: 0, made: 0 })

/** 走到這一段的開頭多近算「剛進來」;兩次畫面更新差多少以內算播放自然往下走 */
const HEAD_MS = 3000

/** 目前在第 i 段:決定用哪一個實體。回傳要跳回的播放位置(不用跳是 undefined) */
export function enterPhase<M extends { id: string }>(keep: PhaseKeep<M>, i: number, moment: M, now: { t: number; playing: boolean }, start: number): number | undefined {
  const slot = keep.slots.get(i)
  if (keep.phase === i && slot?.key && slot.moment.id === moment.id) {
    keep.active = slot.key
    // 要跳回的位置在真的跳過去之前一直回報(React 開發模式會把同一次畫面算兩遍)
    return keep.pending
  }
  // 從前面的段落走到這一段的開頭(播放、學員一步步做到這裡都算;不看是否正在播)
  const arrived = keep.phase >= 0 && keep.phase < i && now.t >= start - HEAD_MS && now.t < start + HEAD_MS
  if (arrived && slot?.key && slot.key !== keep.active && slot.t > start + HEAD_MS) {
    keep.active = slot.key
    keep.phase = i
    keep.pending = slot.t
    return slot.t
  }
  const from = keep.slots.get(keep.phase)
  // 同一個互動點:手上這個實體跟著走(學員的操作還在上面);跳到別的互動點用那一段自己的
  let key = from?.key && from.moment.id === moment.id && from.key === keep.active ? from.key : slot?.moment.id === moment.id ? slot.key : null
  key ??= `${moment.id}:${keep.made++}`
  if (from && from !== slot && from.key === key) from.key = null
  keep.slots.set(i, { moment, key, t: now.t, touched: slot?.touched ?? false, review: slot?.key === key && slot.review })
  keep.active = key
  keep.phase = i
}

export function recordPhase<M>(keep: PhaseKeep<M>, i: number, t: number, touched: boolean): void {
  const slot = keep.slots.get(i)
  if (!slot || keep.phase !== i) return
  slot.t = t
  slot.touched = touched
  keep.t = t
}

/** 點了第 i 段:要跳到哪、要不要停著 */
export function jumpPhase<M extends { id: string }>(keep: PhaseKeep<M>, i: number, start: number): { t: number; pause: boolean; touched: boolean } {
  const slot = keep.slots.get(i)
  keep.phase = i
  if (!slot) {
    // 沒去過:新的實體,下一次 enterPhase 建
    keep.active = ''
    keep.phase = -1
    keep.t = start + 1
    return { t: start + 1, pause: false, touched: false }
  }
  // 走過去的段落(實體已經帶往下一段):照腳本重畫它做完的樣子
  const passed = !slot.key
  slot.key ??= `${slot.moment.id}:${keep.made++}`
  if (passed) slot.review = true
  keep.active = slot.key
  keep.t = slot.t
  return { t: slot.t, pause: passed || slot.touched, touched: slot.touched }
}

/** 要掛著的實體 */
export const instances = <M,>(keep: PhaseKeep<M>): { key: string; moment: M; review?: boolean }[] =>
  [...keep.slots.values()].flatMap((s) => (s.key ? [{ key: s.key, moment: s.moment, review: s.review }] : [])).sort((a, b) => a.key.localeCompare(b.key))
