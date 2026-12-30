// 佈景場景組、色調的中文名與一句話說明(時間軸標籤、面板用)。沒有場景組資料相依,可以隨意 import。
import { setId } from '../../../live/sceneryRegistry'
const SET_NAMES: Record<string, string> = { park: '公園', classroom: '教室', 'bobo-park': '波波公園', 'bobo-home': '波波餐桌' }
const MOOD_NAMES: Record<string, string> = { day: '白天', dusk: '黃昏', night: '夜晚', evening: '入夜' }

/** 自訂場景組的名稱:清單讀到後記下(sceneryApi.ts) */
const titles = new Map<string, string>()
export const rememberTitles = (sets: readonly { id: string; title: string }[]): void => sets.forEach((x) => titles.set(x.id, x.title))

export const setName = (v: string): string => SET_NAMES[setId(v)] ?? titles.get(setId(v)) ?? v
export const moodName = (v: string): string => MOOD_NAMES[v] ?? v

/** 整個佈景(合併後的狀態),null = 沒有佈景 */
export function stateName(s: { set?: string; mood?: string } | null): string {
  if (!s) return '無佈景'
  return `${s.set ? setName(s.set) : '自帶物件'}・${moodName(s.mood ?? 'day')}`
}

/** 一步換景改了什麼 */
export function changeName(change: unknown): string {
  if (change === false) return '關閉佈景'
  if (!change || typeof change !== 'object') return '換景'
  const c = change as { set?: unknown; mood?: unknown }
  const parts = [typeof c.set === 'string' ? setName(c.set) : '', typeof c.mood === 'string' ? moodName(c.mood) : '']
  if (!parts.some(Boolean)) return '調整佈景'
  return parts.filter(Boolean).join('・')
}
