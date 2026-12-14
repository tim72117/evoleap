// env-tabs 的純規則:分頁清單的檢查、步驟要送到哪個分頁、點分頁產生的步驟。不認得畫面與 claude-desktop。
export type TabDef = { id: string; label: string; view?: string } & Record<string, unknown>
export type TabView = 'claude-desktop' | 'browser' | 'terminal' | 'chat'
/** 這個分頁畫什麼:沒寫是 claude-desktop(AI 對話),也可以是 browser(網頁,學員能直接捲動、點擊)、terminal、chat(手機上和別人傳訊息) */
export function viewOf(tab: TabDef): TabView {
  const v = tab.view ?? 'claude-desktop'
  if (v !== 'claude-desktop' && v !== 'browser' && v !== 'terminal' && v !== 'chat') throw new Error(`env-tabs 的分頁「${tab.id}」view 要是 claude-desktop、browser、terminal 或 chat(收到「${String(v)}」)`)
  return v
}

/** 檢查 props.tabs(至少一個、代號不重複、都有名稱) */
export function checkTabs(tabs: unknown): TabDef[] {
  if (!Array.isArray(tabs) || !tabs.length) throw new Error('env-tabs 的 props.tabs 要是至少一項的清單')
  const ids = new Set<string>()
  for (const t of tabs as TabDef[]) {
    if (!t || typeof t.id !== 'string' || !t.id) throw new Error('env-tabs 的 props.tabs 每一項要有 id')
    if (typeof t.label !== 'string' || !t.label) throw new Error(`env-tabs 的分頁「${t.id}」要有 label`)
    if (ids.has(t.id)) throw new Error(`env-tabs 的分頁代號「${t.id}」重複`)
    viewOf(t)
    ids.add(t.id)
  }
  return tabs as TabDef[]
}

/** 一個 claude-desktop 的步驟要送到哪個分頁:一定要寫 env,而且是有的分頁 */
export function envOf(step: Record<string, unknown>, tabs: readonly TabDef[]): string {
  const env = step.env
  if (typeof env !== 'string') throw new Error('env-tabs 的 AI 對話步驟要寫 "env"(分頁代號)')
  if (!tabs.some((t) => t.id === env)) throw new Error(`env-tabs 沒有叫「${env}」的分頁(有:${tabs.map((t) => t.id).join('、')})`)
  return env
}

/** 學員點了分頁:name 是 "et:pane:<id>";點了預先寫好的示範:name 是 "et:run:<代號>"(props.runs) */
export function pressSteps(tabs: readonly TabDef[], name: string, runs?: Record<string, Record<string, unknown>[]>): Record<string, unknown>[] | null {
  const run = /^et:run:(.+)$/.exec(name)
  if (run) return runs && Object.hasOwn(runs, run[1]) ? runs[run[1]] : null
  const m = /^et:pane:(.+)$/.exec(name)
  return m && tabs.some((t) => t.id === m[1]) ? [{ pane: m[1] }] : null
}

/** 主幹的一步(props.stages,照順序):網頁分頁寫 data-bw-stage="key" 就是走到這一步。
 * tab+task:這一步要交代 AI 的任務(那個分頁 try.tasks 的第幾個);run:這一步要在終端機等處跑的 props.runs 代號 */
export type StageDef = { key: string; tab?: string; task?: number; run?: string }
/** 走到 key 這一步:現在的任務(每個分頁)、之前做完的任務、之前跑過的 runs;不認得的 key 回傳 null */
export function stageAt(stages: readonly StageDef[], key: string): { current: Record<string, number>; done: Record<string, number[]>; runs: string[]; run?: string } | null {
  const at = stages.findIndex((x) => x.key === key)
  if (at < 0) return null
  const current: Record<string, number> = {}
  const done: Record<string, number[]> = {}
  const runs: string[] = []
  for (const [i, x] of stages.slice(0, at + 1).entries()) {
    if (x.tab && x.task !== undefined) {
      if (i === at) current[x.tab] = x.task
      else (done[x.tab] ??= []).push(x.task)
    }
    if (x.run && i < at) runs.push(x.run)
  }
  return { current, done, runs, run: stages[at].run }
}
