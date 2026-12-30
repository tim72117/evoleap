// 學習計畫(行事曆)的資料與純函式。時段是「每週固定」的:星期 0 是週一 … 6 是週日(和兒童模式的時段同一個慣例),
// 月曆上每個符合星期的日期都會顯示它。目前先存在這台瀏覽器(localStorage,每位會員一份),之後再接帳號的資料表(server store/studyplan.go)。

export interface PlanSlot {
  id: string
  /** 0 週一 … 6 週日 */
  day: number
  /** 開始時間 "HH:MM" */
  time: string
  /** 長度(分鐘) */
  minutes: number
  course: string
  note: string
}

/** 週視圖顯示的時間範圍(小時) */
export const DAY_START_HOUR = 6
export const DAY_END_HOUR = 24
export const MIN_MINUTES = 15
export const MAX_MINUTES = 240
export const MAX_SLOTS = 21
/** 存在瀏覽器的哪個鍵:一位會員一份,同一台電腦換帳號不會看到彼此的計畫 */
export function storageKey(userId: string): string {
  return `evoleap.planner.v1.${userId}`
}

export function toMinutes(time: string): number {
  const m = /^(\d{2}):(\d{2})$/.exec(time)
  if (!m) return -1
  const h = Number(m[1])
  const mi = Number(m[2])
  return h > 23 || mi > 59 ? -1 : h * 60 + mi
}

export function toTime(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function endTime(s: Pick<PlanSlot, 'time' | 'minutes'>): string {
  return toTime(toMinutes(s.time) + s.minutes)
}

/** 某個日期所在週的週一(本地時間 00:00) */
export function mondayOf(d: Date): Date {
  const out = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  out.setDate(out.getDate() - ((out.getDay() + 6) % 7))
  return out
}

export function addDays(d: Date, n: number): Date {
  const out = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  out.setDate(out.getDate() + n)
  return out
}

export function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

/** 某個日期是星期幾(0 週一 … 6 週日) */
export function dayIndex(d: Date): number {
  return (d.getDay() + 6) % 7
}

/** 月曆要畫的格子:從該月 1 號所在週的週一,畫滿完整的週(5 或 6 列) */
export function monthGrid(year: number, month: number): Date[] {
  const first = new Date(year, month, 1)
  const start = mondayOf(first)
  const last = new Date(year, month + 1, 0)
  const weeks = Math.ceil(((last.getTime() - start.getTime()) / 86400000 + 1) / 7)
  return Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i))
}

export function sortSlots(slots: PlanSlot[]): PlanSlot[] {
  return [...slots].sort((a, b) => a.day - b.day || toMinutes(a.time) - toMinutes(b.time))
}

export type SlotProblem = 'time' | 'minutes' | 'overflow' | 'overlap' | 'full'

/** 檢查一個時段能不能放進計畫(except 是正在編輯的那個,不跟自己比);沒問題回 null */
export function slotProblem(slot: Omit<PlanSlot, 'id'>, all: PlanSlot[], except?: string): SlotProblem | null {
  const start = toMinutes(slot.time)
  if (start < 0) return 'time'
  if (!Number.isInteger(slot.minutes) || slot.minutes < MIN_MINUTES || slot.minutes > MAX_MINUTES) return 'minutes'
  if (start + slot.minutes > 24 * 60) return 'overflow'
  const others = all.filter((s) => s.id !== except)
  if (except === undefined && others.length >= MAX_SLOTS) return 'full'
  for (const o of others) {
    if (o.day !== slot.day) continue
    const os = toMinutes(o.time)
    if (start < os + o.minutes && os < start + slot.minutes) return 'overlap'
  }
  return null
}

function isSlot(x: unknown): x is PlanSlot {
  if (!x || typeof x !== 'object') return false
  const s = x as Record<string, unknown>
  return (
    typeof s.id === 'string' &&
    typeof s.day === 'number' && s.day >= 0 && s.day <= 6 &&
    typeof s.time === 'string' && toMinutes(s.time) >= 0 &&
    typeof s.minutes === 'number' &&
    typeof s.course === 'string' &&
    typeof s.note === 'string'
  )
}

export function loadSlots(userId: string, storage: Pick<Storage, 'getItem'> = localStorage): PlanSlot[] {
  try {
    const raw = storage.getItem(storageKey(userId))
    const data: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(data) ? sortSlots(data.filter(isSlot)) : []
  } catch {
    return []
  }
}

export function saveSlots(slots: PlanSlot[], userId: string, storage: Pick<Storage, 'setItem'> = localStorage): void {
  try {
    storage.setItem(storageKey(userId), JSON.stringify(slots))
  } catch {
    // 儲存空間滿了或被瀏覽器擋住:這次的計畫只留在畫面上
  }
}

let counter = 0
export function newSlotId(): string {
  counter += 1
  return `s${Date.now().toString(36)}${counter}`
}
