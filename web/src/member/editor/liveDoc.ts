// 編輯器和後端即時腳本的連線:SSE 訂閱(收新版本、截圖、操控指令)+ 存檔(PUT 整份腳本)。
// 和 /base/live-script、MCP 共用同一份文件,API 見 server/internal/api/livescript.go。
import type { StageScript } from '../../live/stage'
import { liveApi, liveEventsUrl } from '../../live/liveScript'
import type { DocItem, DocRef, LiveCaptureReq, LiveControl, ProjectFile } from './contract'
import type { EditorStore } from './editorStore'

type Incoming = {
  version: number
  script: StageScript
  assets?: Record<string, { title?: string; html: string; css?: string; js?: string }>
  capture?: LiveCaptureReq
  control?: LiveControl
  project?: ProjectFile
  projectVersion?: number
  docId?: string
  docName?: string
  docs?: DocRef[]
}

/** 授權請求(後端 SSE `auth_request`):AI(MCP)要改一個不是畫面上顯示的專案,等頁面允許或拒絕 */
export interface AuthRequest {
  requestId: string
  project: string
  projectName: string
  summary: string
  /** 這條 SSE 連線的代號(回答時帶回,後端用來辨識是哪個頁面回答;授權本身記在使用者層級,頁面期間有效) */
  connId?: string
}

function parseJson<T>(ev: Event): T | null {
  try {
    return JSON.parse((ev as MessageEvent<string>).data) as T
  } catch {
    return null
  }
}

/** docs 事件的內容:容許 [...]、{items:[...]}、{docs:[...]} 三種形狀 */
function parseDocList(v: unknown): DocItem[] | null {
  const arr = Array.isArray(v) ? v : v && typeof v === 'object' ? ((v as { items?: unknown; docs?: unknown }).items ?? (v as { docs?: unknown }).docs) : null
  if (!Array.isArray(arr)) return null
  return arr.filter((d): d is DocItem => !!d && typeof (d as DocItem).id === 'string').map((d) => ({ ...d, name: typeof d.name === 'string' ? d.name : '' }))
}

/** 開始訂閱;回傳取消函式。
 *  連線依「頁面顯示的專案」(store.docId):空 = 選擇專案畫面,SSE 不帶 project,只收專案清單與授權請求;
 *  docId 變了 = 關掉舊連線、用新的 ?project= 重連。分頁隱藏時斷線,回來再連(後端看有沒有人連著,決定 MCP 讀不讀得到)。 */
export function connectLiveDoc(store: EditorStore): () => void {
  let es: EventSource | null = null
  let connectedFor = ''
  const close = () => {
    es?.close()
    es = null
  }
  let retry: ReturnType<typeof setTimeout> | null = null
  const recover = async () => {
    try {
      const list = await listProjects()
      store.receiveDocs(list.items) // 顯示中的專案不在清單裡 = 回選擇畫面(docId 變了會由訂閱重連)
    } catch {
      // 清單也抓不到:下面照常稍後重連
    }
    if (retry) clearTimeout(retry)
    retry = setTimeout(connect, 3000)
  }
  const connect = () => {
    if (es || document.visibilityState === 'hidden') return
    const project = store.get().docId
    connectedFor = project
    store.set({ conn: 'connecting' })
    const src = new EventSource(liveEventsUrl(project))
    es = src
    src.onopen = () => store.set({ conn: 'open' })
    src.onerror = () => {
      store.set({ conn: 'retrying' })
      // 伺服器回非 200(例如顯示中的專案在分頁隱藏期間被刪了,?project= 回 404)時 EventSource 不會自動重試:
      // 重抓專案清單,專案不在了就回選擇畫面,還在就稍後重連
      if (src.readyState === EventSource.CLOSED && es === src) {
        close()
        void recover()
      }
    }
    src.addEventListener('auth_resolved', (ev) => {
      const r = parseJson<{ requestId?: string }>(ev)
      if (r && typeof r.requestId === 'string') store.resolveAuthRequest(r.requestId)
    })
    src.addEventListener('docs', (ev) => {
      const list = parseDocList(parseJson<unknown>(ev))
      if (list) store.receiveDocs(list)
    })
    src.addEventListener('auth_request', (ev) => {
      const r = parseJson<Partial<AuthRequest>>(ev)
      if (r && typeof r.requestId === 'string') store.receiveAuthRequest({ requestId: r.requestId, project: r.project ?? '', projectName: r.projectName ?? '', summary: r.summary ?? '', connId: typeof r.connId === 'string' ? r.connId : undefined })
    })
    src.addEventListener('script', (ev) => {
      const s = parseJson<Incoming>(ev)
      if (!s) return
      if (project === '') return // 選擇專案畫面不顯示任何專案內容
      if (s.capture) return void store.handlers.capture?.(s.capture)
      if (s.control) {
        if (s.control.op === 'styles') {
          store.markMcp(['style'])
          return store.openStylePicker(Array.isArray(s.control.ids) ? s.control.ids : undefined)
        }
        return store.handlers.control?.(s.control)
      }
      // 專案清單與名稱(專案本身不會被後端換掉,只更新名稱)
      if (Array.isArray(s.docs)) store.receiveDocs(s.docs)
      if (typeof s.docId === 'string' && s.docId === project) store.receiveDoc(s.docId, s.docName ?? '')
      // 專案檔和腳本分開版本:腳本沒變、只有專案檔變時,不重新載入腳本
      if (typeof s.projectVersion === 'number' && s.project && typeof s.project === 'object') store.receiveProject(s.project, s.projectVersion)
      if (typeof s.version !== 'number' || !s.script) return
      const cur = store.get()
      if (cur.version === s.version && JSON.stringify(cur.script) === JSON.stringify(s.script)) return
      store.receiveScript(s.version, s.script, s.assets ?? {})
    })
  }
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') close()
    else connect()
  }
  // 頁面換顯示的專案 = 重連
  const unsubscribe = store.subscribe(() => {
    if (store.get().docId !== connectedFor) {
      close()
      connect()
    }
  })
  document.addEventListener('visibilitychange', onVisibility)
  connect()
  return () => {
    document.removeEventListener('visibilitychange', onVisibility)
    unsubscribe()
    if (retry) clearTimeout(retry)
    close()
  }
}

/** 把整份腳本存回後端(失敗丟出後端的錯誤訊息) */
export async function commitScript(script: StageScript, project: string): Promise<void> {
  if (!project) throw new Error('沒有選擇專案')
  const res = await fetch(liveApi('/api/live-script', project), {
    method: 'PUT',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ script }),
  })
  if (!res.ok) {
    throw new Error(await failMessage(res, '存檔失敗'))
  }
}

const ERROR_TEXT: Record<string, string> = {
  project_required: '沒有選擇專案',
  project_not_found: '找不到這個專案(可能已被刪除)',
  page_not_open: '編輯器頁面沒有開著',
  not_authorized: '沒有取得授權(已拒絕或逾時)',
  project_not_displayed: '請先在編輯器打開這個專案',
}

async function failMessage(res: Response, fallback: string): Promise<string> {
  try {
    const j = (await res.json()) as { message?: string; error?: string }
    if (j.message) return j.message
    if (j.error && ERROR_TEXT[j.error]) return ERROR_TEXT[j.error]
  } catch {
    // 保持預設訊息
  }
  return `${fallback}(${res.status})`
}

/** 專案檔 PATCH:頂層欄位淺合併,值 null 刪除該欄位;回傳後端的 {version, project} */
export async function patchProject(set: Record<string, unknown>, project: string): Promise<{ version: number; project: ProjectFile }> {
  if (!project) throw new Error('沒有選擇專案')
  const res = await fetch(liveApi('/api/live-project', project), {
    method: 'PATCH',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ set }),
  })
  if (!res.ok) throw new Error(await failMessage(res, '專案設定存檔失敗'))
  return (await res.json()) as { version: number; project: ProjectFile }
}

/** 專案(一支影片)清單的回應;建立專案時 id = 新專案(不切換,由呼叫端決定要不要顯示) */
export interface ProjectList {
  id?: string
  items: DocItem[]
}

async function projectsCall(method: string, path: string, body?: unknown): Promise<ProjectList> {
  const res = await fetch(`/api/live-projects${path}`, {
    method,
    credentials: 'same-origin',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!res.ok) throw new Error(await failMessage(res, '專案操作失敗'))
  return (await res.json()) as ProjectList
}
export const listProjects = (): Promise<ProjectList> => projectsCall('GET', '')
/** 唯讀取得一個專案的腳本與素材 */
export async function readProject(id: string): Promise<{ script: StageScript; assets?: Incoming['assets'] }> {
  const res = await fetch(`/api/live-projects/${encodeURIComponent(id)}`, { credentials: 'same-origin' })
  if (!res.ok) throw new Error(await failMessage(res, '讀取影片失敗'))
  return (await res.json()) as { script: StageScript; assets?: Incoming['assets'] }
}
/** 建立專案(後端不切換);回傳含新專案的 id */
/** inherit=true 時 from 是要沿用風格的來源專案 id(沒有就不沿用) */
export const createProject = (name?: string, inherit?: boolean, from?: string): Promise<ProjectList> =>
  projectsCall('POST', '', { name, inherit: !!inherit && !!from, ...(inherit && from ? { from } : {}) })
export const renameProject = (id: string, name: string): Promise<ProjectList> => projectsCall('PATCH', `/${encodeURIComponent(id)}`, { name })
export const deleteProject = (id: string): Promise<ProjectList> => projectsCall('DELETE', `/${encodeURIComponent(id)}`)

/** 回答授權請求(此端點不需 project) */
export async function answerAuth(requestId: string, allow: boolean, connId?: string): Promise<void> {
  const res = await fetch('/api/live-script/auth', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ requestId, allow, ...(connId ? { connId } : {}) }),
  })
  if (res.status === 404) return // 請求已經結束(逾時、別處回答、專案被刪):提示會由 auth_resolved 收回,不當成錯誤
  if (!res.ok) throw new Error(await failMessage(res, '回覆授權失敗'))
}
