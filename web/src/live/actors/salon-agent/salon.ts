// 沙龍預約的資料、工具與模擬對話(純函式)。資料、工具的參數與回傳照 onagent 的沙龍案例
// (apps/landing/showcase/src/cases/support/SupportDemo.tsx);原案例的週曆依真實日期推算,這裡固定在 2026-09-14(週一)那一週,畫面可重現。
// 不連 LLM:要呼叫哪個工具、回什麼話都是事先寫好的。
import type { ScriptStep } from '../../types'

export const TIME_ROWS = ['10am', '11am', '1pm', '2pm', '3pm'] as const
export type Time = (typeof TIME_ROWS)[number]
export const STYLISTS = ['Amy', 'Jordan', 'Priya'] as const
export type Stylist = (typeof STYLISTS)[number]
export const STYLIST_COLORS: Record<Stylist, string> = { Amy: '#2f8a53', Jordan: '#3f7cc9', Priya: '#c9578f' }
export const STYLIST_AVATARS: Record<Stylist, string> = { Amy: '👩‍🦰', Jordan: '👨‍🦱', Priya: '👩🏽‍🦱' }
export const CUSTOMER = 'Jordan Lee'
export const TODAY = '2026-09-14'

type Cell = { stylist: Stylist; booked: boolean }
const day = (name: string, date: number, byTime: Partial<Record<Time, Cell>>) => ({ day: name, date, isoDate: `2026-09-${date}`, byTime })
const c = (stylist: Stylist, booked: boolean): Cell => ({ stylist, booked })
export const WEEK = [
  day('Mon', 14, {}),
  day('Tue', 15, { '10am': c('Amy', true), '2pm': c('Jordan', false) }),
  day('Wed', 16, { '11am': c('Amy', false), '2pm': c('Priya', true) }),
  day('Thu', 17, { '10am': c('Jordan', true), '3pm': c('Priya', false) }),
  day('Fri', 18, { '2pm': c('Amy', false), '3pm': c('Priya', true) }),
  day('Sat', 19, { '11am': c('Jordan', true), '1pm': c('Priya', true) }),
  day('Sun', 20, {}),
]

export const slotId = (isoDate: string, time: string): string => `${isoDate}-${time}`
const parseSlot = (id: string) => {
  const cut = id.lastIndexOf('-')
  const d = WEEK.find((x) => x.isoDate === id.slice(0, cut))!
  const time = id.slice(cut + 1) as Time
  return { d, time, cell: d.byTime[time]! }
}

export const QUESTIONS = {
  wed: 'Amy 星期三有空嗎？',
  tue: 'Amy 星期二有空嗎？',
  book: '幫我訂',
  mine: '我有哪些預約？',
  cancel: '取消',
} as const
export type Question = keyof typeof QUESTIONS
export const GREETING = '嗨！我是 Acme 沙龍的預約 AI 助理。歡迎問我這週誰有空檔，或任何跟預約有關的問題。'

export const TABS = { app: '完成品', peek: '幕後', code: '程式' } as const
export type Tab = keyof typeof TABS
export const SECTIONS = { tool: '工具定義', handler: '前端 handler', steps: 'onagent 步驟' } as const
export type Section = keyof typeof SECTIONS
export const MARKS = ['name', 'description', 'parameters'] as const
export type Mark = (typeof MARKS)[number]

export const KINDS = ['ask', 'tab', 'code', 'mark', 'again'] as const
export type Kind = (typeof KINDS)[number]
export type Step = { ask?: Question; tab?: Tab; code?: Section; mark?: Mark | false; again?: boolean; ms?: number }
export type Call = { name: string; args: Record<string, unknown>; result: Record<string, unknown> }
export type Msg = { from: 'ai' | 'user'; text: string }
export type SalonState = {
  tab: Tab
  section: Section
  mark: Mark | null
  /** 這位客人訂到的時段 */
  mine: string[]
  /** 上一次查到、還沒訂的空檔(「幫我訂」要訂哪一個) */
  pending: string | null
  msgs: Msg[]
  calls: Call[]
}

export const initState = (): SalonState => ({ tab: 'app', section: 'tool', mark: null, mine: [], pending: null, msgs: [{ from: 'ai', text: GREETING }], calls: [] })

export const isBooked = (mine: string[], isoDate: string, time: Time): boolean => !!WEEK.find((d) => d.isoDate === isoDate)?.byTime[time]?.booked || mine.includes(slotId(isoDate, time))

function checkAvailability(mine: string[], date: string, stylist: Stylist) {
  const slots = WEEK.filter((d) => d.isoDate === date).flatMap((d) =>
    TIME_ROWS.flatMap((time) => {
      const cell = d.byTime[time]
      if (!cell || cell.stylist !== stylist) return []
      return [{ slotId: slotId(d.isoDate, time), date: d.isoDate, day: d.day, time, stylist: cell.stylist, available: !isBooked(mine, d.isoDate, time) }]
    }),
  )
  return { slots }
}

const myAppointments = (mine: string[]) => ({
  appointments: WEEK.flatMap((d) =>
    TIME_ROWS.flatMap((time) => (mine.includes(slotId(d.isoDate, time)) ? [{ slotId: slotId(d.isoDate, time), date: d.isoDate, day: d.day, time, stylist: d.byTime[time]!.stylist }] : [])),
  ),
})

/** 客人問一句:回傳工具呼叫、回覆與之後的預約狀態 */
export function answer(st: SalonState, q: Question): { calls: Call[]; reply: string; mine: string[]; pending: string | null } {
  let { mine, pending } = st
  const calls: Call[] = []
  const call = (name: string, args: Record<string, unknown>, result: Record<string, unknown>) => calls.push({ name, args, result })
  let reply: string

  if (q === 'wed' || q === 'tue') {
    const date = q === 'wed' ? '2026-09-16' : '2026-09-15'
    const zh = q === 'wed' ? '星期三' : '星期二'
    call('get_today_date', { format: 'date' }, { isoDate: TODAY })
    const result = checkAvailability(mine, date, 'Amy')
    call('check_availability', { date, stylist: 'Amy' }, result)
    const open = result.slots.filter((s) => s.available)
    pending = open[0]?.slotId ?? null
    reply = open.length
      ? `有的，${zh}有空檔：\n${open.map((s) => `• ${s.day}, ${s.time}, ${s.stylist}`).join('\n')}\n要幫你訂嗎？`
      : `${zh} Amy 沒有空檔，${result.slots.map((s) => `${s.day}, ${s.time}`).join('、')} 已經被預約了。`
  } else if (q === 'book') {
    if (!pending) reply = '想訂哪個時段呢？先問我誰有空檔吧。'
    else {
      const { d, time, cell } = parseSlot(pending)
      call('book_appointment', { slotId: pending, action: 'book' }, { booked: true, date: d.isoDate, time, stylist: cell.stylist, customer: CUSTOMER })
      mine = [...mine, pending]
      pending = null
      reply = `訂好了，${CUSTOMER}：\n• ${d.day}, ${time}, ${cell.stylist}`
    }
  } else if (q === 'mine') {
    const result = myAppointments(mine)
    call('get_my_appointments', {}, result)
    reply = result.appointments.length
      ? `你目前的預約：\n${result.appointments.map((a) => `• ${a.day}, ${a.time}, ${a.stylist}`).join('\n')}`
      : '你目前沒有預約。'
  } else {
    const found = myAppointments(mine)
    call('get_my_appointments', {}, found)
    const target = found.appointments[found.appointments.length - 1]
    if (!target) reply = '你名下沒有可以取消的預約。'
    else {
      call('book_appointment', { slotId: target.slotId, action: 'cancel' }, { cancelled: true, date: target.date, time: target.time, stylist: target.stylist })
      mine = mine.filter((id) => id !== target.slotId)
      pending = null
      reply = `已經取消：\n• ${target.day}, ${target.time}, ${target.stylist}`
    }
  }
  return { calls, reply, mine, pending }
}

/** 一句問話演出的時間點(毫秒):打字送出 → 每個工具呼叫(先參數、再回傳)→ 回覆 */
export const SENT = 700
export const CALL_MS = 1500
export const callAt = (i: number): number => SENT + 400 + i * CALL_MS
export const resultAt = (i: number): number => callAt(i) + 750
export const askMs = (calls: number): number => callAt(calls) + 900

export function applyStep(st: SalonState, kind: Kind, step: Step): SalonState {
  switch (kind) {
    case 'ask': {
      const q = step.ask!
      if (!Object.hasOwn(QUESTIONS, q)) throw new Error(`沒有這句問話:${q}(可用 ${Object.keys(QUESTIONS).join('、')})`)
      const a = answer(st, q)
      return { ...st, mine: a.mine, pending: a.pending, msgs: [...st.msgs, { from: 'user', text: QUESTIONS[q] }, { from: 'ai', text: a.reply }], calls: [...st.calls, ...a.calls] }
    }
    case 'tab':
      if (!Object.hasOwn(TABS, step.tab!)) throw new Error(`沒有這個分頁:${step.tab}`)
      return { ...st, tab: step.tab!, mark: null }
    case 'code':
      if (!Object.hasOwn(SECTIONS, step.code!)) throw new Error(`沒有這段程式:${step.code}`)
      return { ...st, tab: 'code', section: step.code!, mark: null }
    case 'mark':
      if (step.mark !== false && !MARKS.includes(step.mark as Mark)) throw new Error(`mark 要是 ${MARKS.join('、')} 或 false`)
      return { ...st, tab: 'code', section: 'tool', mark: step.mark || null }
    case 'again':
      return initState()
  }
}

/** 學員點身上的 data-t 要演的步驟 */
export function pressSteps(name: string): ScriptStep[] | null {
  const [head, arg = ''] = name.split(':')
  if (head === 'ask' && Object.hasOwn(QUESTIONS, arg)) return [{ ask: arg }]
  if (head === 'tab' && Object.hasOwn(TABS, arg)) return [{ tab: arg }]
  if (head === 'code' && Object.hasOwn(SECTIONS, arg)) return [{ code: arg }]
  if (name === 'again') return [{ again: true }]
  return null
}
