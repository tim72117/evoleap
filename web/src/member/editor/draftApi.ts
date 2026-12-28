// 腳本草稿 ↔ 編輯器專案:從草稿載入、寫回草稿的 API 包裝。元件只呼叫這裡,不直接 fetch。
// 後端契約:POST /api/live-projects/from-draft、POST /api/live-projects/{id}/save-draft、GET /api/admin/script-drafts。

/** 專案的來源(載入時記下,寫回時當預設目標) */
export interface DraftSource {
  path: string
  scriptId?: string
  kind: 'draft' | 'published'
  baseHash?: string
}

/** 草稿清單的一筆(欄位見 server/internal/store/scriptdrafts.go ScriptDraft) */
export interface DraftItem {
  scriptId: string
  title?: string
  path: string
  courseId?: string
  lessonId?: string
  bytes: number
  updatedBy: string
  updatedAt: string
  new: boolean
  stale?: boolean
}

export interface FromDraftRequest {
  path?: string
  id?: string
  source?: 'draft' | 'published'
  name?: string
}

/** from-draft 的回應:專案清單(同 GET /api/live-projects)加上新專案的 source;新專案內容另行 GET /api/live-projects/{current} 或靠 SSE */
export interface FromDraftResult {
  current: string
  items: Array<{ id: string; name: string; source?: DraftSource }>
  source?: DraftSource
}

export interface SaveDraftRequest {
  path?: string
  force?: boolean
}

export interface SaveDraftResult {
  path: string
  draft: unknown
  hash: string
}

/** 後端回的錯誤:status = HTTP 狀態,code = 後端 error 欄位(如 draft_conflict),message 可直接顯示給使用者 */
export class DraftApiError extends Error {
  readonly status: number
  readonly code: string
  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'DraftApiError'
    this.status = status
    this.code = code
  }
  /** 草稿在載入後被別人改過 */
  get isConflict(): boolean {
    return this.status === 409 && this.code === 'draft_conflict'
  }
  /** 沒有來源也沒給路徑:要讓使用者輸入路徑 */
  get needsPath(): boolean {
    return this.status === 400 && !this.isConflict && /path|路徑/i.test(this.message) && this.code !== 'invalid_script'
  }
}

async function fail(res: Response, fallback: string): Promise<never> {
  let code = ''
  let msg = ''
  try {
    const j = (await res.json()) as { error?: string; message?: string }
    code = j.error ?? ''
    msg = j.message ?? ''
  } catch {
    // 保持預設訊息
  }
  if (!msg) msg = res.status === 413 ? '內容太大,無法處理' : `${fallback}(${res.status})`
  throw new DraftApiError(res.status, code, msg)
}

async function post<T>(url: string, body: unknown, fallback: string): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) return fail(res, fallback)
  return (await res.json()) as T
}

/** 草稿清單 */
export async function listDrafts(): Promise<DraftItem[]> {
  const res = await fetch('/api/admin/script-drafts', {
    credentials: 'same-origin',
  })
  if (!res.ok) return fail(res, '讀取草稿清單失敗')
  const j = (await res.json()) as { drafts?: DraftItem[] | null }
  return Array.isArray(j.drafts) ? j.drafts : []
}

/** 從草稿(或已發布版本的複本)建立並開啟新專案;回傳的 snapshot 含 source。專案切換靠 SSE 驅動。 */
export function loadFromDraft(req: FromDraftRequest): Promise<FromDraftResult> {
  return post('/api/live-projects/from-draft', req, '從草稿載入失敗')
}

/** 把專案寫回草稿。409 draft_conflict 會丟 DraftApiError(isConflict),帶 force:true 重送即覆寫 */
export function saveDraft(projectId: string, req: SaveDraftRequest = {}): Promise<SaveDraftResult> {
  return post(`/api/live-projects/${encodeURIComponent(projectId)}/save-draft`, req, '寫入草稿失敗')
}

/** 來源標籤:「草稿:路徑」「已發布複本:路徑」;沒來源回空字串 */
export function sourceLabel(source?: DraftSource | null): string {
  if (!source?.path) return ''
  return `${source.kind === 'published' ? '已發布複本' : '草稿'}:${source.path}`
}

/** 依路徑或標題篩選草稿(不分大小寫,空白分詞全部要符合) */
export function filterDrafts(items: DraftItem[], query: string): DraftItem[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return items
  return items.filter((d) => {
    const hay = `${d.path} ${d.title ?? ''}`.toLowerCase()
    return words.every((w) => hay.includes(w))
  })
}
