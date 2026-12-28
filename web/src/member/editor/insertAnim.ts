// 「新增場景 → 時間軸撐開塞入」的動畫計畫(純函式)。找出新場景與插入位置,以及後面內容要讓出多少時間。
import type { SceneChange, SceneChangeEntry, TimelineData } from './contract'

export interface InsertPlan {
  /** 新場景(最早一個)在新時間軸上的起點(毫秒) */
  at: number
  /** 後面的內容要往右讓出的時間(毫秒);0 = 只長出新場景、後面不動 */
  shift: number
  /** 新場景色塊的 data-scene-key(同 sceneBlockKey) */
  sceneKeys: string[]
}

/** 場景色塊在時間軸上的穩定 key(SceneTrack 的 React key 與動畫用的 data 屬性共用) */
export const sceneBlockKey = (sc: { top?: boolean; checkpoint: string; step: number; id: string }): string => `${sc.top ? 'top' : ''}${sc.checkpoint}/${sc.step}/${sc.id}`

/** 時間軸最右端(區塊與場景的最大結束時間) */
export function timelineEnd(t: TimelineData): number {
  let m = 0
  for (const b of t.blocks) m = Math.max(m, b.start + b.dur)
  for (const s of t.scenes) m = Math.max(m, s.end)
  return m
}

/**
 * 新舊兩版時間軸 + 這次的場景差異 → 動畫計畫;沒有新增場景、新場景在新時間軸找不到、或舊版是空的(初次載入)回 null。
 * shift = 時間軸變長的量,但不超過新場景自己的總長(避免其他同時發生的改動被當成塞入的寬度)。
 */
export function planInsertAnim(prev: TimelineData | null | undefined, next: TimelineData, changes: SceneChange[]): InsertPlan | null {
  if (!prev || (prev.blocks.length === 0 && prev.scenes.length === 0)) return null
  const added = next.scenes.filter((s) => changes.some((c) => c.kind === 'added' && c.scene === s.id && (c.location === 'top') === !!s.top))
  if (added.length === 0) return null
  const at = Math.min(...added.map((s) => s.start))
  const own = added.reduce((a, s) => a + Math.max(0, s.end - s.start), 0)
  const growth = Math.max(0, timelineEnd(next) - timelineEnd(prev))
  const shift = own > 0 ? Math.min(growth, own) : growth
  return { at, shift, sceneKeys: added.map(sceneBlockKey) }
}

/** 區塊是否「起點在插入點之前、結束在插入點之後」:這種區塊會被新場景撐長,不是整塊位移 */
export function crossesInsert(start: number, end: number, at: number): boolean {
  return Number.isFinite(start) && Number.isFinite(end) && start < at && end > at
}

/**
 * 決定這次時間軸引用變更要不要播插入動畫(純邏輯)。
 * 異動紀錄(以 at 辨識)最新一筆只消耗一次,在收到它之後的第一次時間軸變更時處理;
 * 更新的一筆進來時,舊的未處理異動自然作廢(只看 entries[0])。不用時間戳判斷過期。
 */
export function decideInsertAnim(entries: SceneChangeEntry[], handledAt: number, timelineChanged: boolean): { entry: SceneChangeEntry | null; handledAt: number } {
  if (!timelineChanged) return { entry: null, handledAt }
  const latest = entries[0]
  if (!latest || latest.at === handledAt) return { entry: null, handledAt }
  return { entry: latest.source === 'mcp' ? latest : null, handledAt: latest.at }
}
