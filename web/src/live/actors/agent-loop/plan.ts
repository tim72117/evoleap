// agent-loop 的狀態與規則(和畫面分開,好測):AI 助理(agent)的運作 = 模型 + 工具 + 一個迴圈。
// 一個情境是一串事件(客人問、模型推論、模型提出工具呼叫、你的程式執行、結果回來、模型回答),一步一步揭開。
import type { CommonStepFields, ScriptStep } from '../../types'

export type EventKind = 'user' | 'think' | 'call' | 'run' | 'result' | 'answer'
export type AgentEvent = { k: EventKind; text?: string; tool?: string; args?: Record<string, string>; data?: string; note?: string }
export type Scenario = { id: string; label: string; events: AgentEvent[] }

export const KINDS = ['scenario', 'next', 'restart'] as const
export type Kind = (typeof KINDS)[number]
export type Step = CommonStepFields & { scenario?: string; next?: boolean | number; restart?: boolean }
/** lens:每個情境有幾個事件(動作不用帶整份情境) */
export type PlanState = { scenario: string; shown: number; ids: string[]; lens: Record<string, number> }

const EVENT_KINDS: EventKind[] = ['user', 'think', 'call', 'run', 'result', 'answer']

export function parseScenarios(raw: unknown): Scenario[] {
  if (!Array.isArray(raw) || raw.length === 0) throw new Error('scenarios 要寫至少一個情境')
  return raw.map((s: Scenario) => {
    if (!s || typeof s.id !== 'string' || !Array.isArray(s.events) || s.events.length === 0) throw new Error('每個情境要有 id 和 events')
    for (const e of s.events) if (!EVENT_KINDS.includes(e.k)) throw new Error(`事件種類要寫 ${EVENT_KINDS.join('、')}`)
    return s
  })
}

export const initState = (props: { scenarios?: unknown } = {}): PlanState => {
  const list = parseScenarios(props.scenarios)
  return { scenario: list[0].id, shown: 0, ids: list.map((s) => s.id), lens: Object.fromEntries(list.map((s) => [s.id, s.events.length])) }
}

export function applyStep(st: PlanState, kind: Kind, step: Step): PlanState {
  if (kind === 'restart') return { ...st, shown: 0 }
  if (kind === 'scenario') {
    if (typeof step.scenario !== 'string' || !st.ids.includes(step.scenario)) throw new Error(`scenario 要寫 ${st.ids.join(' 或 ')}`)
    return { ...st, scenario: step.scenario, shown: 0 }
  }
  const n = typeof step.next === 'number' ? step.next : 1
  if (!Number.isInteger(n) || n < 1) throw new Error('next 要寫正整數')
  const len = st.lens[st.scenario]
  if (st.shown + n > len) throw new Error(`這個情境只有 ${len} 步,已經演了 ${st.shown} 步`)
  return { ...st, shown: st.shown + n }
}

export type Stage = 'user' | 'model' | 'app'
/** 目前亮的是哪一方;還沒開始是 null */
export const stageOf = (e: AgentEvent | undefined): Stage | null => (!e ? null : e.k === 'user' ? 'user' : e.k === 'run' || e.k === 'result' ? 'app' : 'model')

/** 統計:模型推論了幾次(每次 think 一次;沒有 think 的回答算一次),呼叫了幾次工具 */
export function counts(events: AgentEvent[]): { thinks: number; calls: number } {
  const shown = events
  return { thinks: shown.filter((e) => e.k === 'think').length, calls: shown.filter((e) => e.k === 'call').length }
}

export function pressSteps(st: PlanState, name: string): ScriptStep[] | null {
  const [what, id] = name.split(':')
  if (what === 'scenario') return st.ids.includes(id) && (id !== st.scenario || st.shown > 0) ? ([{ scenario: id }] as ScriptStep[]) : null
  if (what === 'next') return st.shown < st.lens[st.scenario] ? ([{ next: true }] as ScriptStep[]) : null
  if (what === 'restart') return st.shown > 0 ? ([{ restart: true }] as ScriptStep[]) : null
  return null
}
