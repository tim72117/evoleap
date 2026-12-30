// 步驟的「動作種類」與一句話摘要。純函式。
// 種類以舞台排好的結果為準(時間軸區塊的 kind,舞台依演員定義的 kinds 判斷);腳本裡的欄位順序不可靠
// (後端把腳本存成 map,輸出按字母排序),所以不能拿「第一個欄位」當種類。
import type { Step, TimelineBlock } from './contract'
import { changeName } from './scenery/sceneryNames'

/** 步驟裡不是動作內容的共通欄位 */
export const COMMON_FIELDS = new Set(['narration', 'chapter', 'ms', 'pause', 'on', 'focus', 'lessonStep', 'selectable', 'foreground', 'shot', 'transition'])

/** 修飾用的欄位:說明時排在最後,不當主要內容 */
const MODIFIERS = new Set(['ease'])

/** 常見欄位的白話(摘要裡用);沒有的欄位直接顯示欄位名 */
const FIELD_WORDS: Record<string, string> = { rotate: '轉動', shift: '移動', scale: '縮放', color: '換色', camera: '鏡頭' }

/** 沒有舞台結果時的備案:第一個非共通欄位(只是猜測,欄位順序不保證) */
export function guessKind(step: Step): string {
  return Object.keys(step).find((k) => !COMMON_FIELDS.has(k)) ?? '—'
}

/** 腳本第 index 步的種類:優先用舞台算出來的(blocks),沒有就猜 */
export function stepKindOf(index: number, blocks: readonly TimelineBlock[], step: Step): string {
  return blocks.find((b) => b.index === index)?.kind ?? guessKind(step)
}

/** 演員定義了 kinds 時,種類就是步驟裡出現的那個 kind 欄位(演員實驗室用) */
export function kindAmong(step: Step, kinds: readonly string[]): string {
  return kinds.find((k) => k in step) ?? guessKind(step)
}

const cut = (v: string, n: number): string => (v.length > n ? v.slice(0, n) + '…' : v)

/** 區塊與清單上的短標籤:動作種類 + 這一步改了什麼 */
export function stepSummary(kind: string, step: Step): string {
  const v = step[kind]
  if (kind === 'scenery') return `換景${(step as { mid?: unknown }).mid === true ? '(翻頁時)' : ''}:${changeName(v)}`
  if (typeof v === 'string') return `${kind}:${cut(v, 14)}`
  if (typeof v === 'number') return `${kind} ${v}`
  // 動作本身是布林或物件(例如 pose: true):列出這一步動了哪些欄位,修飾欄位排後面
  const keys = Object.keys(step).filter((k) => !COMMON_FIELDS.has(k) && k !== kind)
  const main = keys.filter((k) => !MODIFIERS.has(k))
  if (main.length === 0) return kind
  const order = Object.keys(FIELD_WORDS)
  main.sort((a, b) => {
    const ia = order.indexOf(a)
    const ib = order.indexOf(b)
    return (ia < 0 ? order.length : ia) - (ib < 0 ? order.length : ib) || a.localeCompare(b)
  })
  return `${kind} · ${cut(main.map((k) => FIELD_WORDS[k] ?? k).join('＋'), 16)}`
}
