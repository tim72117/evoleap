// launch-plan 的狀態與規則(和畫面分開,好測):小森烘焙的網站有兩個部分,
// 只有畫面的菜單頁、和要接住資料的訂購單,各自放到哪裡、資料存在哪裡,客人試用就會得到不同的結果。
import type { CommonStepFields, ScriptStep } from '../../types'

export type Part = 'menu' | 'order'
export type Where = 'static' | 'server'
export type Store = 'local' | 'cloud'
export const KINDS = ['put', 'save', 'visit', 'restart'] as const
export type Kind = (typeof KINDS)[number]
export type Step = CommonStepFields & { put?: Part; to?: Where; save?: Store; visit?: boolean; restart?: boolean }

/** part:這個畫面只管哪個部分(分頁用:靜態網站頁只管菜單頁,後端與資料庫頁只管訂購單);null = 兩個都管 */
export type PlanState = { menu: Where | null; order: Where | null; store: Store | null; visited: boolean; part: Part | null }
export type Result = { part: Part; tone: 'ok' | 'warn' | 'bad'; text: string }

export const PARTS: Record<Part, string> = { menu: '菜單頁', order: '訂購單' }
export const WHERE: Record<Where, string> = { static: '靜態網站託管', server: '伺服器' }

const isPart = (v: unknown): v is Part => v === 'menu' || v === 'order'
export const initState = (props: { part?: unknown } = {}): PlanState => {
  if (props.part !== undefined && !isPart(props.part)) throw new Error('part 要寫 menu 或 order')
  return { menu: null, order: null, store: null, visited: false, part: props.part ?? null }
}

const isWhere = (v: unknown): v is Where => v === 'static' || v === 'server'

/** 客人可以試用了嗎:兩個部分都放好,訂購單在伺服器的話資料也選了存哪 */
const menuReady = (st: PlanState): boolean => !!st.menu
const orderReady = (st: PlanState): boolean => !!st.order && (st.order !== 'server' || !!st.store)
export const ready = (st: PlanState): boolean => (st.part !== 'order' ? menuReady(st) : true) && (st.part !== 'menu' ? orderReady(st) : true)

export function applyStep(st: PlanState, kind: Kind, step: Step): PlanState {
  if (kind === 'restart') return initState({ part: st.part ?? undefined })
  if (kind === 'put') {
    if (!isPart(step.put)) throw new Error('put 要寫 menu 或 order')
    if (st.part && step.put !== st.part) throw new Error(`這個畫面只管 ${st.part}`)
    if (!isWhere(step.to)) throw new Error('to 要寫 static 或 server')
    const next = { ...st, [step.put]: step.to, visited: false }
    // 訂購單搬離伺服器,資料存哪就不用選了
    return next.order === 'server' ? next : { ...next, store: null }
  }
  if (kind === 'save') {
    if (step.save !== 'local' && step.save !== 'cloud') throw new Error('save 要寫 local 或 cloud')
    if (st.order !== 'server') throw new Error('訂購單要先放到伺服器,才有資料要存')
    return { ...st, store: step.save, visited: false }
  }
  if (!ready(st)) throw new Error('visit 之前,要先放好(訂購單在伺服器的話,資料也要選存哪)')
  return { ...st, visited: true }
}

/** 客人試用的結果(兩個部分各一則) */
export function results(st: PlanState): Result[] {
  const out: Result[] = []
  if (st.part === 'order') return orderResults(st)
  if (st.menu === 'static') out.push({ part: 'menu', tone: 'ok', text: '客人直接看到檔案,不用開伺服器,很多託管是免費的。' })
  else if (st.menu === 'server') out.push({ part: 'menu', tone: 'warn', text: '看得到,但只有畫面的頁面,犯不著開一台一直開著的伺服器(要付費、還要維護)。' })
  if (st.part === 'menu') return out
  return out.concat(orderResults(st))
}

function orderResults(st: PlanState): Result[] {
  const out: Result[] = []
  if (st.order === 'static') out.push({ part: 'order', tone: 'bad', text: '客人按下送出,沒有程式接住,訂單就這樣消失了。' })
  else if (st.order === 'server' && st.store === 'local') out.push({ part: 'order', tone: 'bad', text: '訂單存在你的電腦裡。你一關機,伺服器就找不到資料,客人也查不到訂單。' })
  else if (st.order === 'server' && st.store === 'cloud') out.push({ part: 'order', tone: 'ok', text: '訂單由伺服器接住,存進一直開著、有備份的雲端資料庫,你的電腦關了也沒事。' })
  return out
}

/** 兩邊都放對了 */
export const solved = (st: PlanState): boolean => (st.part === 'order' || st.menu === 'static') && (st.part === 'menu' || (st.order === 'server' && st.store === 'cloud'))

/** 學員點了 name 時要演的步驟;不能點回傳 null */
export function pressSteps(st: PlanState, name: string): ScriptStep[] | null {
  const [what, a, b] = name.split(':')
  const one = (s: Step): ScriptStep[] => [s as ScriptStep]
  if (what === 'put') return isPart(a) && (!st.part || a === st.part) && isWhere(b) && st[a] !== b ? one({ put: a, to: b }) : null
  if (what === 'save') return (a === 'local' || a === 'cloud') && st.order === 'server' && st.store !== a ? one({ save: a }) : null
  if (what === 'visit') return ready(st) && !st.visited ? one({ visit: true }) : null
  if (what === 'restart') return st.menu || st.order ? one({ restart: true }) : null
  return null
}

export type Node = 'phone' | 'static' | 'server' | 'local' | 'cloud'
/** 客人試用時請求走過的路:每個部分一條(菜單頁:手機→放的地方;訂購單:手機→放的地方→存資料的地方);還沒放就只畫到放好的那一站 */
export function flowOf(st: PlanState, part: Part): Node[] {
  const where = st[part]
  if (!where) return ['phone']
  const path: Node[] = ['phone', where]
  if (part === 'order' && where === 'server' && st.store) path.push(st.store)
  return path
}
