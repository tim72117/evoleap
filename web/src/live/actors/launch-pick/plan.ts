// launch-pick 的狀態與規則(和畫面分開,好測):上線前的另外兩個選擇——網址用哪一個、寄信的金鑰放哪。
// 一樣是「選了就看請求走過哪幾站」:網址兩種都通(差在長短與費用),金鑰放畫面的程式裡會被看光。
import type { CommonStepFields, ScriptStep } from '../../types'

export type Part = 'domain' | 'secret'
export const KINDS = ['pick', 'visit', 'restart'] as const
export type Kind = (typeof KINDS)[number]
export type Step = CommonStepFields & { pick?: string; visit?: boolean; restart?: boolean }
export type PlanState = { part: Part; pick: string | null; visited: boolean }
export type Tone = 'ok' | 'bad'

export type Option = { id: string; label: string; sub: string }
export const OPTIONS: Record<Part, { question: string; options: Option[] }> = {
  domain: {
    question: '客人要用哪個網址打開?',
    options: [
      { id: 'free', label: '免費網址', sub: 'bakery.github.io/shop' },
      { id: 'own', label: '自己的網域', sub: 'bakery.tw' },
    ],
  },
  secret: {
    question: '寄信服務的金鑰放在哪?',
    options: [
      { id: 'front', label: '寫在畫面的程式裡', sub: '客人的手機會下載到' },
      { id: 'server', label: '放在伺服器的設定', sub: '只留在伺服器上' },
    ],
  },
}

const isPart = (v: unknown): v is Part => v === 'domain' || v === 'secret'
export const initState = (props: { part?: unknown } = {}): PlanState => {
  if (!isPart(props.part)) throw new Error('part 要寫 domain 或 secret')
  return { part: props.part, pick: null, visited: false }
}

export const hasOption = (part: Part, id: unknown): boolean => OPTIONS[part].options.some((o) => o.id === id)

export function applyStep(st: PlanState, kind: Kind, step: Step): PlanState {
  if (kind === 'restart') return { ...st, pick: null, visited: false }
  if (kind === 'pick') {
    if (!hasOption(st.part, step.pick)) throw new Error(`pick 要寫 ${OPTIONS[st.part].options.map((o) => o.id).join(' 或 ')}`)
    return { ...st, pick: step.pick!, visited: false }
  }
  if (!st.pick) throw new Error('visit 之前,要先選一個')
  return { ...st, visited: true }
}

export type Hop = { icon: 'phone' | 'url' | 'static' | 'server' | 'code' | 'anyone' | 'mail'; label: string }
/** 客人試用時請求走過的路;還沒選就只有手機 */
export function flowOf(st: PlanState): Hop[] {
  const phone: Hop = { icon: 'phone', label: '客人' }
  if (!st.pick) return [phone]
  if (st.part === 'domain') {
    const url = OPTIONS.domain.options.find((o) => o.id === st.pick)!.sub
    return [phone, { icon: 'url', label: url }, { icon: 'static', label: '小森烘焙的網站' }]
  }
  return st.pick === 'front'
    ? [phone, { icon: 'code', label: '畫面的程式(含金鑰)' }, { icon: 'anyone', label: '任何人看原始碼' }]
    : [phone, { icon: 'server', label: '伺服器(金鑰在設定)' }, { icon: 'mail', label: '寄信服務' }]
}

/** 試用結果:tone 決定最後一站的勾或叉 */
export function resultOf(st: PlanState): { tone: Tone; text: string } | null {
  if (!st.pick) return null
  if (st.part === 'domain') {
    return st.pick === 'free'
      ? { tone: 'ok', text: '馬上能用,不用花錢,只是網址比較長,還帶著平台的名字。' }
      : { tone: 'ok', text: '短、好記、像正式的店。要自己買網域,每年付費。' }
  }
  return st.pick === 'front'
    ? { tone: 'bad', text: '金鑰寫在畫面的程式裡,任何人打開原始碼就看得到,可以拿去亂寄信。' }
    : { tone: 'ok', text: '金鑰只放在伺服器的設定裡,客人的手機下載不到,也看不到。' }
}

/** 做對了:網址兩種都行;金鑰要放伺服器 */
export const solved = (st: PlanState): boolean => !!st.pick && (st.part === 'domain' || st.pick === 'server')

export function pressSteps(st: PlanState, name: string): ScriptStep[] | null {
  const [what, id] = name.split(':')
  if (what === 'pick') return hasOption(st.part, id) && st.pick !== id ? ([{ pick: id }] as ScriptStep[]) : null
  if (what === 'visit') return st.pick && !st.visited ? ([{ visit: true }] as ScriptStep[]) : null
  if (what === 'restart') return st.pick ? ([{ restart: true }] as ScriptStep[]) : null
  return null
}
