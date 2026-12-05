// 「帶著做」的 git 課(互動點寫 "keep": true,live/README.md):旁白進行時腳本直接操作同一個練習面板,學員的結果保留。
// 這裡是純函式:依目前狀態判斷小任務做到沒、哪些步驟跟著播放位置走。
import { riskOf, stateAfter } from '../live/actors/fc2-git/actor'

export type GitState = ReturnType<typeof stateAfter>

/** 小任務:until 沒寫就只是停下來讓學員做,按播放才往下 */
export type GuideTask = { task: string; until?: 'ignored-one' | 'ignored-all' | 'committed' }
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
export const isViewStep = (step: Record<string, unknown>): boolean => 'term' in step || 'pane' in step || 'chat' in step

/**
 * 播放位置在 t 時,終端機這一層要補演哪些步驟。applied 是已經演到第幾個 term/pane 動作(views 依時間排好)。
 * 往前:把還沒演的補上(一次跳過去也一樣);往回(back,或少了幾步):清掉終端機與對話、回到畫面,再從頭演到 t(其他動作是學員的結果,不倒退)。
 */
export function viewSteps(views: { at: number; step: Record<string, unknown> }[], applied: number, t: number, back = false): { steps: Record<string, unknown>[]; applied: number } {
  const n = views.filter((v) => v.at <= t).length
  if (!back && n === applied) return { steps: [], applied }
  if (!back && n > applied) return { steps: views.slice(applied, n).map((v) => v.step), applied: n }
  const chat = views.some((v) => 'chat' in v.step) ? [{ chat: 'clear' }] : []
  return { steps: [{ term: 'clear' }, ...chat, { pane: 'screen' }, ...views.slice(0, n).map((v) => v.step)], applied: n }
}

/** 目前的狀態做不做得了這一步(腳本示範前先看,學員做過的就跳過) */
export function canPerform(props: Record<string, unknown>, history: Record<string, unknown>[], step: Record<string, unknown>): boolean {
  try {
    stateAfter(props, [...history, step])
    return true
  } catch {
    return false
  }
}
