// env-tabs 的純規則:分頁清單的檢查、步驟要送到哪個分頁、點分頁產生的步驟。不認得畫面與 claude-desktop。
export type TabDef = { id: string; label: string; view?: string } & Record<string, unknown>
export type TabView = 'claude-desktop' | 'browser' | 'terminal'
/** 這個分頁畫什麼:沒寫是 claude-desktop(AI 對話),也可以是 browser(網頁,學員能直接捲動、點擊) */
export function viewOf(tab: TabDef): TabView {
  const v = tab.view ?? 'claude-desktop'
  if (v !== 'claude-desktop' && v !== 'browser' && v !== 'terminal') throw new Error(`env-tabs 的分頁「${tab.id}」view 要是 claude-desktop、browser 或 terminal(收到「${String(v)}」)`)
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

/** 學員點了分頁:name 是 "et:pane:<id>" */
export function pressSteps(tabs: readonly TabDef[], name: string): { pane: string }[] | null {
  const m = /^et:pane:(.+)$/.exec(name)
  return m && tabs.some((t) => t.id === m[1]) ? [{ pane: m[1] }] : null
}
