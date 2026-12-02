// 「帶著做」的 git 課(互動點寫 "keep": true,live/README.md):旁白進行時腳本直接操作同一個練習面板,學員的結果保留。
// 這裡是純函式:依目前狀態判斷小任務做到沒、算出面板小區塊要顯示的內容。指令輸出一律照目前的模擬狀態算,不寫死。
import { riskOf, stateAfter } from '../live/actors/fc2-git/actor'
import { checkIgnoreVerbose, gitignoreLines, statusShort } from './terminal'

export type GitState = ReturnType<typeof stateAfter>

/** 小任務:until 沒寫就只是停下來讓學員做,按「下一步」才往下 */
export type GuideTask = { task: string; until?: 'ignored-one' | 'ignored-all' | 'committed' }
/** 面板小區塊:kind 是照狀態算的內容,其他是腳本寫好的文字 */
export type GuidePanel = { kind?: 'reasons' | 'gitignore' | 'status' | 'check-ignore' | 'log-env'; title?: string; text?: string }

/** 起始時工作區裡不該存的檔 */
export const riskyFiles = (props: Record<string, unknown>): string[] => Object.keys((props.work as Record<string, string> | undefined) ?? {}).filter((n) => riskOf(n))

export function taskDone(until: GuideTask['until'], props: Record<string, unknown>, st: GitState): boolean {
  if (until === 'ignored-one') return riskyFiles(props).some((n) => st.ignored.includes(n))
  if (until === 'ignored-all') return riskyFiles(props).every((n) => st.ignored.includes(n))
  if (until === 'committed') return st.commits.length > ((props.commits as string[] | undefined)?.length ?? 0)
  return false
}

export { gitignoreLines, statusShort }
/** git check-ignore -v:行號照 .gitignore 的內容(寫法在 terminal.ts,終端機和面板用同一份) */
export const checkIgnore = checkIgnoreVerbose

/** git log --all --oneline -- .env:照做過的步驟找出把 .env 存進去的 commit */
export function logOf(props: Record<string, unknown>, steps: Record<string, unknown>[], file: string): string[] {
  const out: string[] = []
  steps.forEach((step, i) => {
    if (typeof step.commit !== 'string') return
    const before = stateAfter(props, steps.slice(0, i))
    if (!before.stage.some((f) => f.name === file)) return
    const commit = stateAfter(props, steps.slice(0, i + 1)).commits.at(-1)!
    out.unshift(`${commit.id} ${commit.msg}`)
  })
  return out
}

export function panelContent(panel: GuidePanel, props: Record<string, unknown>, steps: Record<string, unknown>[]): { title: string; body: string; note?: string } {
  const st = () => stateAfter(props, steps)
  switch (panel.kind) {
    case 'reasons':
      return { title: '不該存的檔與原因', body: riskyFiles(props).map((n) => `${n}\n　${riskOf(n)}`).join('\n') }
    case 'gitignore':
      return { title: '目前的 .gitignore', body: gitignoreLines(st().rules).join('\n') || '(還是空的)' }
    case 'status':
      return { title: '$ git status --short', body: statusShort(st()) }
    case 'check-ignore':
      return { title: '$ git check-ignore -v(被忽略的檔)', body: checkIgnore(st()) }
    case 'log-env': {
      const found = logOf(props, steps, '.env')
      return found.length
        ? { title: '$ git log --all --oneline -- .env', body: found.join('\n'), note: '.env 被存進去過：要從版控移除，並到服務後台換新金鑰。' }
        : { title: '$ git log --all --oneline -- .env', body: '', note: '(沒有任何輸出：.env 從來沒有被 commit 過)' }
    }
    default:
      return { title: panel.title ?? '', body: panel.text ?? '' }
  }
}

/** 終端機分頁與裡面打的指令(term、pane)是「播放位置」的結果,不是學員做過的東西:往回拖要跟著回去 */
export const isViewStep = (step: Record<string, unknown>): boolean => 'term' in step || 'pane' in step

/**
 * 播放位置在 t 時,終端機這一層要補演哪些步驟。applied 是已經演到第幾個 term/pane 動作(views 依時間排好)。
 * 往前:把還沒演的補上(一次跳過去也一樣);往回:清掉終端機、回到畫面,再從頭演到 t(其他動作是學員的結果,不倒退)。
 */
export function viewSteps(views: { at: number; step: Record<string, unknown> }[], applied: number, t: number): { steps: Record<string, unknown>[]; applied: number } {
  const n = views.filter((v) => v.at <= t).length
  if (n === applied) return { steps: [], applied }
  if (n > applied) return { steps: views.slice(applied, n).map((v) => v.step), applied: n }
  return { steps: [{ term: 'clear' }, { pane: 'screen' }, ...views.slice(0, n).map((v) => v.step)], applied: n }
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
