// bill-method 的狀態與內容(和畫面分開,好測):一種收費方式(先做訂閱)講三段,
// 收費循環(cycle)、適用的服務(fit)、要注意的事項(care)。學員點哪一張圖卡,就看到那一張的說明。
import type { CommonStepFields, ScriptStep } from '../../types'

export const PARTS = ['cycle', 'fit', 'care'] as const
export type Part = (typeof PARTS)[number]
export const KINDS = ['cycle', 'plan', 'fit', 'care', 'restart'] as const
export type Kind = (typeof KINDS)[number]
export type Plan = 'month' | 'year'
export type Step = CommonStepFields & { cycle?: number; plan?: Plan; fit?: string; care?: string; restart?: boolean }

export type BillState = { part: Part | null; cycle: number; plan: Plan; fit: string | null; care: string | null }

export type Card = { id: string; title: string; sub: string; detail: string }

export const CYCLE: Card[] = [
  { id: '1', title: '使用者訂閱', sub: '選月繳或年繳', detail: '第一次訂閱時，使用者選一個週期：每個月付一次，或每年付一次。年繳通常比月繳便宜一點。' },
  { id: '2', title: '自動扣款', sub: '每期固定一筆', detail: '到了扣款日，金流服務自動從使用者的付款方式扣一筆固定的錢，不用每次再手動付。' },
  { id: '3', title: '持續使用', sub: '付了才能用', detail: '扣款成功，這個週期的服務就開著；使用者可以一直用到這一期結束。' },
  { id: '4', title: '停付即失效', sub: '或繼續續約', detail: '使用者取消、或扣款一直失敗，下一期就不再開通。沒取消的話，回到「自動扣款」繼續下一圈。' },
]
export const PLAN_LABEL: Record<Plan, string> = { month: '月繳', year: '年繳' }
export const PLAN_NOTE: Record<Plan, string> = { month: '每個月扣一次，隨時可以停', year: '每年扣一次，通常比 12 個月加起來便宜' }

export const FIT: Card[] = [
  { id: 'ongoing', title: '會持續使用', sub: '預約、記帳、客戶管理', detail: '使用者每週、每月都會打開來用。價值是一直有的，每期付費才合理。' },
  { id: 'data', title: '資料存在你這裡', sub: '換掉成本高', detail: '使用者的紀錄都在你的服務裡，搬走很麻煩，所以願意長期付費。' },
  { id: 'cost', title: '每月有成本', sub: '伺服器、寄信、AI', detail: '你每個月都要付伺服器、寄信或 AI 呼叫的錢，那就每個月收錢，收支才對得起來。' },
  { id: 'value', title: '越用越有價值', sub: '歷史紀錄、報表', detail: '用得越久，累積的紀錄和報表越有用，使用者不想中斷。' },
]

export const CARE: Card[] = [
  { id: 'reason', title: '要有每月都想用的理由', sub: '用一次就夠，很快被取消', detail: '只需要用一次的服務，使用者用完就會取消。先確認他每個月都有理由回來。' },
  { id: 'cancel', title: '取消與退款先講清楚', sub: '收第一筆錢之前就訂好', detail: '怎麼取消、什麼時候失效、哪些情況可以退款，要在收第一筆錢之前就寫清楚，否則會變成爭議。' },
  { id: 'monthly', title: '先給月繳，再給年繳', sub: '別一開始就要人付一整年', detail: '還沒用過就要先付一整年，願意的人很少。先讓人用月繳試用，再提供年繳折扣。' },
  { id: 'fail', title: '處理扣款失敗', sub: '重試、通知、寬限期', detail: '信用卡過期或額度不足很常見。要自動重試、通知使用者、給幾天寬限期，不能一失敗就立刻停用。' },
  { id: 'remind', title: '續約前先提醒', sub: '減少亂扣款的爭議', detail: '自動續約前先寄通知，使用者才不會覺得被亂扣錢，也比較不會事後要求退款。' },
  { id: 'truth', title: '狀態以金流為準', sub: '能不能用看金流回報', detail: '使用者現在能不能用，要看金流服務回報的訂閱狀態，不要自己另外記一份，兩邊才不會對不上。' },
]

const isPart = (v: unknown): v is Part => v === 'cycle' || v === 'fit' || v === 'care'
export const initState = (props: { part?: unknown } = {}): BillState => {
  if (props.part !== undefined && !isPart(props.part)) throw new Error('part 要寫 cycle、fit 或 care')
  return { part: props.part ?? null, cycle: 0, plan: 'month', fit: null, care: null }
}

const has = (list: Card[], id: unknown): boolean => list.some((c) => c.id === id)

export function applyStep(st: BillState, kind: Kind, step: Step): BillState {
  if (kind === 'restart') return initState({ part: st.part ?? undefined })
  if (kind === 'cycle') {
    if (typeof step.cycle !== 'number' || !has(CYCLE, String(step.cycle))) throw new Error('cycle 要寫 1 到 4')
    return { ...st, cycle: step.cycle }
  }
  if (kind === 'plan') {
    if (step.plan !== 'month' && step.plan !== 'year') throw new Error('plan 要寫 month 或 year')
    return { ...st, plan: step.plan }
  }
  if (kind === 'fit') {
    if (!has(FIT, step.fit)) throw new Error(`fit 要寫 ${FIT.map((c) => c.id).join('、')}`)
    return { ...st, fit: step.fit as string }
  }
  if (!has(CARE, step.care)) throw new Error(`care 要寫 ${CARE.map((c) => c.id).join('、')}`)
  return { ...st, care: step.care as string }
}

/** 學員點了 name 時要演的步驟;不能點回傳 null */
export function pressSteps(st: BillState, name: string): ScriptStep[] | null {
  const [what, a] = name.split(':')
  const one = (s: Step): ScriptStep[] => [s as ScriptStep]
  if (what === 'cycle') return has(CYCLE, a) && st.cycle !== Number(a) ? one({ cycle: Number(a) }) : null
  if (what === 'plan') return (a === 'month' || a === 'year') && st.plan !== a ? one({ plan: a }) : null
  if (what === 'fit') return has(FIT, a) && st.fit !== a ? one({ fit: a }) : null
  if (what === 'care') return has(CARE, a) && st.care !== a ? one({ care: a }) : null
  if (what === 'restart') return st.cycle || st.fit || st.care ? one({ restart: true }) : null
  return null
}
