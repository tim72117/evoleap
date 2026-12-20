// player 的示範用 AI 面板:只畫、不接流程。狀態規則與時間表都是純函式(DOM 在 actor.ts)。
// 回覆的詞彙與 ai-assistant 相同(claude-desktop 的步驟:user、thinking、say、tool、edit、todos、ask、choose、mode),
// 對話由展示員 claude(ai-assistant/presenters.ts)畫,和真的 AI 面板同一份畫面。
import { panelPose } from '../../stageUnits'
import { chatKindOf, chatStepMs, TOGGLE_MS, type ReplyStep } from '../ai-assistant/model'

export const DEMO_KINDS = ['demoOpen', 'demoClose', 'demoAi', 'demoSuggest'] as const
export type DemoKind = (typeof DEMO_KINDS)[number]
export const isDemoKind = (k: string): k is DemoKind => (DEMO_KINDS as readonly string[]).includes(k)

export interface DemoAiState {
  open: boolean
  chat: ReplyStep[]
  /** 建議句(顯示在輸入框上方);null 是沒有 */
  suggest: string[] | null
}
export const initDemoAi = (): DemoAiState => ({ open: false, chat: [], suggest: null })

const fail = (m: string): never => {
  throw new Error(`player:${m}`)
}

export function applyDemo(st: DemoAiState, kind: DemoKind, step: Record<string, unknown>): DemoAiState {
  if (kind === 'demoOpen') return { ...st, open: true }
  if (kind === 'demoClose') return { ...st, open: false }
  if (kind === 'demoSuggest') {
    const v = step.demoSuggest
    if (v !== null && !(Array.isArray(v) && v.length > 0 && v.every((s) => typeof s === 'string' && s))) fail('demoSuggest 要寫建議句清單(文字),或 null 清掉')
    return { ...st, suggest: v as string[] | null }
  }
  const s = step.demoAi as ReplyStep | undefined
  if (!s || typeof s !== 'object' || !chatKindOf(s)) return fail('demoAi 要寫一則對話,例如 { "user": "…" }、{ "thinking": true }、{ "say": "…" }')
  // 使用者送出一句,建議句就收掉;對話一出現面板就是開著的
  return { open: true, chat: [...st.chat, s], suggest: 'user' in s ? null : st.suggest }
}

export function demoDuration(kind: DemoKind, step: Record<string, unknown>): number {
  if (kind === 'demoOpen' || kind === 'demoClose') return TOGGLE_MS
  if (kind === 'demoSuggest') return 1
  const s = step.demoAi as ReplyStep | undefined
  return s && typeof s === 'object' && chatKindOf(s) ? chatStepMs(s) : 1
}

/** 建議句在使用者送出的那一步,前 CHIP_MS 毫秒還看得到(點選的瞬間) */
const CHIP_MS = 450

export interface DemoView {
  /** 面板的顯示姿態(0–1 不透明度、往上抬多少 em) */
  shown: number
  lift: number
  chat: ReplyStep[]
  /** 最後一則演到哪(0–1) */
  p: number
  suggest: string[] | null
}
export interface DemoEv {
  kind: string
  p: number
  local: number
}

/** 狀態 + 目前進行中的動作 → 這一格看到的面板(純函式:同樣的輸入永遠同樣的畫面,所以 seek 回溯一致) */
export function demoView(st: DemoAiState, prev: DemoAiState, ev: DemoEv | null): DemoView {
  const toggling = ev && isDemoKind(ev.kind) && st.open !== prev.open ? ev.local : null
  const open = st.open
  const pose = panelPose(open, prev.open, toggling)
  const talking = ev?.kind === 'demoAi'
  const sending = talking && st.suggest === null && prev.suggest !== null
  return {
    shown: pose.shown,
    lift: pose.lift,
    chat: st.chat,
    p: talking ? ev!.p : 1,
    suggest: sending ? (ev!.local < CHIP_MS ? prev.suggest : null) : st.suggest,
  }
}
