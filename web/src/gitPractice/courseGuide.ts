// 「帶著做」的 git 課(互動點寫 "keep": true,live/README.md):旁白進行時腳本直接操作同一個練習面板,學員的結果保留。
// 這裡是純函式:依目前狀態判斷小任務做到沒、哪些步驟跟著播放位置走。
import { stateAfter as devStateAfter } from '../live/actors/browser/devtools/actor'
import { riskOf, stateAfter } from '../live/actors/fc2-git/actor'
import { stateAfter as workspaceStateAfter } from '../live/actors/workspace/actor'

export type GitState = ReturnType<typeof stateAfter>

/** 小任務:until 沒寫就只是停下來讓學員做,按播放才往下 */
export type GuideTask = { task: string; until?: 'ignored-one' | 'ignored-all' | 'committed' | 'retitled' | 'found' | `ask:${string}` }
/** 腳本裡的 panel 欄位(舊的小區塊;畫面已經不顯示,只保留寫法讓現有腳本載得進來) */
export type GuidePanel = { kind?: 'reasons' | 'gitignore' | 'status' | 'check-ignore' | 'log-env'; title?: string; text?: string }

/** 起始時工作區裡不該存的檔 */
export const riskyFiles = (props: Record<string, unknown>): string[] => Object.keys((props.work as Record<string, string> | undefined) ?? {}).filter((n) => riskOf(n))

export function taskDone(until: GuideTask['until'], props: Record<string, unknown>, st: GitState): boolean {
  if (until === 'ignored-one') return riskyFiles(props).some((n) => st.ignored.includes(n))
  if (until === 'ignored-all') return riskyFiles(props).every((n) => st.ignored.includes(n))
  if (until === 'committed') return st.commits.length > ((props.commits as string[] | undefined)?.length ?? 0)
  return false
}

/** 終端機分頁、裡面打的指令、AI 助手的對話(term、pane、chat)是「播放位置」的結果,不是學員做過的東西:往回拖要跟著回去 */
export const isViewStep = (step: Record<string, unknown>, actor = 'fc2-git'): boolean => actor === 'devtools' || 'term' in step || 'pane' in step || 'chat' in step

/**
 * 播放位置在 t 時,終端機這一層要補演哪些步驟。applied 是已經演到第幾個 term/pane 動作(views 依時間排好)。
 * 往前:把還沒演的補上(一次跳過去也一樣);往回(back,或少了幾步):清掉終端機與對話、回到畫面,再從頭演到 t(其他動作是學員的結果,不倒退)。
 */
export function viewSteps(views: { at: number; step: Record<string, unknown> }[], applied: number, t: number, back = false, actor = 'fc2-git'): { steps: Record<string, unknown>[]; applied: number } {
  const n = views.filter((v) => v.at <= t).length
  if (!back && n === applied) return { steps: [], applied }
  if (!back && n > applied) return { steps: views.slice(applied, n).map((v) => v.step), applied: n }
  const chat = views.some((v) => 'chat' in v.step) ? [{ chat: 'clear' }] : []
  // 瀏覽器課:畫面整個回到起始(分頁、Console、網頁),再演到 t,按播放時回到目前這段說明的畫面
  const base = actor === 'devtools' ? [{ reset: true }] : [{ term: 'clear' }]
  return { steps: [...base, ...chat, { pane: 'screen' }, ...views.slice(0, n).map((v) => v.step)], applied: n }
}

/** 照這個演員做過的步驟,小任務做到沒 */
/** try.until 的 ask:<代號或那句話>:有 props.asks 時代號換成那一句 */
const sayOf = (props: Record<string, unknown>, key: string): string => ((props.asks as { id?: string; say?: string }[] | undefined)?.find((a) => a.id === key)?.say ?? key)

export function reached(actor: string, until: GuideTask['until'], props: Record<string, unknown>, history: Record<string, unknown>[]): boolean {
  // 演過的步驟推不出狀態(邊角情況):當作還沒做到,不讓畫面當掉
  try {
    // 學員用 AI 圖示選了這一句(對話裡出現這句話):每個有 AI 助手的演員都一樣
    if (typeof until === 'string' && until.startsWith('ask:')) return history.some((s) => (s.chat as { user?: string } | undefined)?.user === sayOf(props, until.slice(4)))
    if (actor !== 'devtools') return taskDone(until, props, stateAfter(props, history))
    // 改過標題(之後重新整理恢復了也算)
    if (until === 'retitled') return history.some((_, i) => 'title' in devStateAfter(props, history.slice(0, i + 1)).texts)
    return until === 'found' && devStateAfter(props, history).found
  } catch {
    return false
  }
}

/** 目前的狀態做不做得了這一步(腳本示範前先看,學員做過的就跳過) */
export function canPerform(props: Record<string, unknown>, history: Record<string, unknown>[], step: Record<string, unknown>, actor = 'fc2-git'): boolean {
  try {
    ;(actor === 'devtools' ? devStateAfter : actor === 'workspace' ? workspaceStateAfter : stateAfter)(props, [...history, step])
    return true
  } catch {
    return false
  }
}
