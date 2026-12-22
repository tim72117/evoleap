// 時間軸的純運算:刻度、時間↔像素、吸附、插入位置、著色。不碰 React 與 store,方便閱讀與單獨推敲。
import type { NarrationBlock, TimelineBlock } from './contract'

/** 時間(毫秒)→ 像素 */
export const msToPx = (ms: number, pxPerSec: number): number => (ms / 1000) * pxPerSec
/** 像素 → 時間(毫秒) */
export const pxToMs = (px: number, pxPerSec: number): number => (px / pxPerSec) * 1000
/** 10ms 取整 */
export const round10 = (ms: number): number => Math.round(ms / 10) * 10

/** 刻度間隔候選(秒) */
const TICK_STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800]
/** 自動選刻度間隔(秒):相鄰大刻度至少隔 minPx 像素 */
export function pickTickStep(pxPerSec: number, minPx = 80): number {
  return TICK_STEPS.find((s) => s * pxPerSec >= minPx) ?? TICK_STEPS[TICK_STEPS.length - 1]
}

/** mm:ss 或 mm:ss.s */
export function formatTime(ms: number, tenth = true): string {
  const t = Math.max(0, ms)
  const totalTenths = Math.floor(t / 100)
  const m = Math.floor(totalTenths / 600)
  const s = Math.floor((totalTenths % 600) / 10)
  const d = totalTenths % 10
  const base = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return tenth ? `${base}.${d}` : base
}

/** 適應寬度:讓整段影片剛好塞進 viewW 像素(扣掉左右留白) */
export function fitPxPerSec(durationMs: number, viewW: number): number {
  if (durationMs <= 0) return 60
  return Math.max(8, Math.min(400, ((viewW - 40) / durationMs) * 1000))
}

// ----- 吸附 -----

/** 把 t 吸到最近的候選點(距離 ≤ thresholdMs 才吸),否則原樣回傳 */
export function snapTo(t: number, candidates: number[], thresholdMs: number): number {
  let best = t
  let bestD = thresholdMs + 1
  for (const c of candidates) {
    const d = Math.abs(c - t)
    if (d < bestD) {
      bestD = d
      best = c
    }
  }
  return bestD <= thresholdMs ? best : t
}

/** 其他區塊的開始與結束時間(調整長度時當吸附點) */
export function edgeCandidates(blocks: TimelineBlock[], excludeId: string | null): number[] {
  const out: number[] = []
  for (const b of blocks) {
    if (b.id === excludeId) continue
    out.push(b.start, b.start + b.dur)
  }
  return out
}

// ----- 步驟邊界(排序、插入)-----

export interface Boundary {
  /** 「插在原腳本第 index 步之前」;最後一個邊界 = steps.length */
  index: number
  /** 該邊界在時間軸上的時間 */
  time: number
}

/** 腳本時間是步驟依序排出來的:每個可編輯步驟的開始時間就是一個插入邊界,最後再加「全部結束」 */
export function boundaries(blocks: TimelineBlock[], totalSteps: number): Boundary[] {
  const byIndex = new Map<number, number>()
  let end = 0
  for (const b of blocks) {
    end = Math.max(end, b.start + b.dur)
    if (b.index < 0) continue
    const prev = byIndex.get(b.index)
    byIndex.set(b.index, prev === undefined ? b.start : Math.min(prev, b.start))
  }
  const list = [...byIndex.entries()].sort((a, b) => a[0] - b[0]).map(([index, time]) => ({ index, time }))
  list.push({ index: totalSteps, time: end })
  return list
}

/** 離時間 t 最近的步驟邊界(同距離取後面的),沒有任何邊界時回傳 null */
export function nearestBoundary(blocks: TimelineBlock[], totalSteps: number, t: number): Boundary | null {
  let best: Boundary | null = null
  for (const b of boundaries(blocks, totalSteps)) {
    if (!best || Math.abs(b.time - t) <= Math.abs(best.time - t)) best = b
  }
  return best
}

/** 依時間找插入索引(播放頭位置 → 要插在第幾步之前) */
export function insertIndexAt(blocks: TimelineBlock[], totalSteps: number, t: number): number {
  return nearestBoundary(blocks, totalSteps, t)?.index ?? totalSteps
}

/** 把步驟 from 拖到「第 slot 步之前」時,要傳給 moveStep 的 (from, to);原地不動回 null */
export function moveTarget(from: number, slot: number): { from: number; to: number } | null {
  if (slot === from || slot === from + 1) return null
  return { from, to: slot > from ? slot - 1 : slot }
}

// ----- 旁白 -----

export interface NarrationSeg {
  start: number
  end: number
  text: string
}
/** 旁白每段從 start 到下一段開始;最後一段(或下一段太遠)用字數估算長度(每字約 250ms,至少 800ms) */
export function narrationSegments(list: NarrationBlock[], durationMs: number): NarrationSeg[] {
  const sorted = [...list].sort((a, b) => a.start - b.start)
  return sorted.map((n, i) => {
    const est = Math.max(800, n.text.length * 250)
    const next = sorted[i + 1]?.start
    let end = n.start + est
    if (next !== undefined) end = Math.min(end, next)
    else if (durationMs > 0) end = Math.min(end, Math.max(durationMs, n.start + 800))
    return { start: n.start, end, text: n.text }
  })
}

// ----- 著色 -----

const KIND_HUE: Record<string, number> = {
  wait: 215,
  card: 38,
  show: 160,
  hide: 350,
  say: 280,
  tween: 190,
  draw: 135,
}
/** 依動作種類著色:常見種類固定色相,其餘依名稱雜湊;唯讀(index<0)區塊用灰色 */
export function kindColor(kind: string, readonly = false): { bg: string; border: string } {
  if (readonly) return { bg: '#3a3c44', border: '#4b4e58' }
  let h = KIND_HUE[kind]
  if (h === undefined) {
    h = 0
    for (let i = 0; i < kind.length; i++) h = (h * 31 + kind.charCodeAt(i)) % 360
  }
  return { bg: `hsl(${h} 42% 34%)`, border: `hsl(${h} 55% 52%)` }
}
