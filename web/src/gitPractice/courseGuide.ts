// 「帶著做」的 git 課(互動點寫 "keep": true,live/README.md):旁白進行時腳本直接操作同一個練習面板,學員的結果保留。
// 這裡是純函式:依目前狀態判斷小任務做到沒、算出面板小區塊要顯示的內容。指令輸出一律照目前的模擬狀態算,不寫死。
import { riskOf, stateAfter } from '../live/actors/fc2-git/actor'

export type GitState = ReturnType<typeof stateAfter>

/** 小任務:until 沒寫就只是停下來讓學員做,按「下一步」才往下 */
export type GuideTask = { task: string; until?: 'ignored-one' | 'ignored-all' | 'committed' }
/** 面板小區塊:kind 是照狀態算的內容,其他是腳本寫好的文字 */
export type GuidePanel = { kind?: 'reasons' | 'gitignore' | 'status' | 'check-ignore' | 'log-env'; title?: string; text?: string }

const matches = (rule: string, name: string): boolean =>
  rule.endsWith('/') ? name.startsWith(rule) || name === rule.slice(0, -1) : rule.startsWith('*.') ? name.endsWith(rule.slice(1)) : name === rule || name.endsWith(`/${rule}`)

/** 起始時工作區裡不該存的檔 */
export const riskyFiles = (props: Record<string, unknown>): string[] => Object.keys((props.work as Record<string, string> | undefined) ?? {}).filter((n) => riskOf(n))

export function taskDone(until: GuideTask['until'], props: Record<string, unknown>, st: GitState): boolean {
  if (until === 'ignored-one') return riskyFiles(props).some((n) => st.ignored.includes(n))
  if (until === 'ignored-all') return riskyFiles(props).every((n) => st.ignored.includes(n))
  if (until === 'committed') return st.commits.length > ((props.commits as string[] | undefined)?.length ?? 0)
  return false
}

const COMMENTS: [(rule: string) => boolean, string][] = [
  [(r) => /\.env|\.pem|\.key/.test(r), '# 密碼與金鑰：絕對不能進版控'],
  [(r) => /node_modules/.test(r), '# 套件：可以重新安裝'],
  [(r) => /^(data\/|.*\.(db|sqlite3?))/.test(r), '# 資料庫：本機資料，可能有個資'],
  [(r) => /^(dist|build)\//.test(r), '# build 產物：可以重新產生'],
  [(r) => /\.log$/.test(r), '# 執行紀錄檔'],
  [(r) => /DS_Store|Thumbs/.test(r), '# 系統自動產生的檔案'],
]
/** 目前的規則排成 .gitignore 的內容:同一類放一起,上面一行註解 */
export function gitignoreLines(rules: string[]): string[] {
  const groups = new Map<string, string[]>()
  for (const rule of rules) {
    const comment = COMMENTS.find(([is]) => is(rule))?.[1] ?? '# 其他'
    groups.set(comment, [...(groups.get(comment) ?? []), rule])
  }
  return [...groups].flatMap(([comment, list], i) => [...(i ? [''] : []), comment, ...list])
}

/** git status --short */
export function statusShort(st: GitState): string {
  const staged = st.stage.map((f) => `${f.st === 'U' ? 'A' : f.st}  ${f.name}`)
  // 沒存過的 .gitignore 是新檔(演員只標「修改」)
  const work = st.work.map((f) => `${f.st === 'U' || (f.name === '.gitignore' && !st.tracked.includes(f.name)) ? '??' : ` ${f.st}`} ${f.name}`)
  return [...staged, ...work].join('\n') || '(沒有變更)'
}

/** git check-ignore -v:行號照上面那份 .gitignore */
export function checkIgnore(st: GitState): string {
  const lines = gitignoreLines(st.rules)
  const out = st.ignored.flatMap((name) => {
    const rule = st.rules.find((r) => matches(r, name))
    return rule ? [`.gitignore:${lines.indexOf(rule) + 1}:${rule}\t${name}`] : []
  })
  return out.join('\n') || '(沒有輸出:目前沒有檔案被擋住)'
}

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

/** 目前的狀態做不做得了這一步(腳本示範前先看,學員做過的就跳過) */
export function canPerform(props: Record<string, unknown>, history: Record<string, unknown>[], step: Record<string, unknown>): boolean {
  try {
    stateAfter(props, [...history, step])
    return true
  } catch {
    return false
  }
}
