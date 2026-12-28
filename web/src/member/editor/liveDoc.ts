// 編輯器和後端即時腳本的連線:SSE 訂閱(收新版本、截圖、操控指令)+ 存檔(PUT 整份腳本)。
// 和 /base/live-script、MCP 共用同一份文件,API 見 server/internal/api/livescript.go。
import type { StageScript } from '../../live/stage'
import { LIVE_EVENTS } from '../../live/liveScript'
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

/** 開始訂閱;回傳取消函式。分頁隱藏時斷線,回來再連(後端看有沒有人連著,決定 MCP 讀不讀得到)。 */
export function connectLiveDoc(store: EditorStore): () => void {
  let es: EventSource | null = null
  const connect = () => {
    if (es || document.visibilityState === 'hidden') return
    store.set({ conn: 'connecting' })
    es = new EventSource(LIVE_EVENTS)
    es.onopen = () => store.set({ conn: 'open' })
    es.onerror = () => store.set({ conn: 'retrying' })
    es.addEventListener('script', (ev) => {
      let s: Incoming
      try {
        s = JSON.parse((ev as MessageEvent<string>).data) as Incoming
      } catch {
        return
      }
      if (s.capture) return void store.handlers.capture?.(s.capture)
      if (s.control) {
        if (s.control.op === 'styles') {
          store.markMcp(['style'])
          return store.openStylePicker(Array.isArray(s.control.ids) ? s.control.ids : undefined)
        }
        return store.handlers.control?.(s.control)
      }
      // 多專案:先處理 docId(換專案 = 整個重置,再當第一次載入);之後的專案檔與腳本都照新專案收
      const switched = typeof s.docId === 'string' && s.docId !== '' ? store.receiveDoc(s.docId, s.docName ?? '', Array.isArray(s.docs) ? s.docs : undefined) : false
      // 專案檔和腳本分開版本:腳本沒變、只有專案檔變時,不重新載入腳本
      if (typeof s.projectVersion === 'number' && s.project && typeof s.project === 'object') store.receiveProject(s.project, s.projectVersion)
      if (typeof s.version !== 'number' || !s.script) return
      const cur = store.get()
      if (!switched && cur.version === s.version && JSON.stringify(cur.script) === JSON.stringify(s.script)) return
      store.receiveScript(s.version, s.script, s.assets ?? {})
    })
  }
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') {
      es?.close()
      es = null
    } else connect()
  }
  document.addEventListener('visibilitychange', onVisibility)
  connect()
  return () => {
    document.removeEventListener('visibilitychange', onVisibility)
    es?.close()
    es = null
  }
}

/** 把整份腳本存回後端(失敗丟出後端的錯誤訊息) */
export async function commitScript(script: StageScript): Promise<void> {
  const res = await fetch('/api/live-script', {
    method: 'PUT',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ script }),
  })
  if (!res.ok) {
    let msg = `存檔失敗(${res.status})`
    try {
      const j = (await res.json()) as { message?: string }
      if (j.message) msg = j.message
    } catch {
      // 保持預設訊息
    }
    throw new Error(msg)
  }
}

async function failMessage(res: Response, fallback: string): Promise<string> {
  try {
    const j = (await res.json()) as { message?: string }
    if (j.message) return j.message
  } catch {
    // 保持預設訊息
  }
  return `${fallback}(${res.status})`
}

/** 專案檔 PATCH:頂層欄位淺合併,值 null 刪除該欄位;回傳後端的 {version, project} */
export async function patchProject(set: Record<string, unknown>): Promise<{ version: number; project: ProjectFile }> {
  const res = await fetch('/api/live-project', {
    method: 'PATCH',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ set }),
  })
  if (!res.ok) throw new Error(await failMessage(res, '專案設定存檔失敗'))
  return (await res.json()) as { version: number; project: ProjectFile }
}

/** 專案(一支影片)清單的回應 */
export interface ProjectList {
  current: string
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
/** 唯讀取得一個專案的腳本與素材(不切換目前開啟的專案) */
export async function readProject(id: string): Promise<{ script: StageScript; assets?: Incoming['assets'] }> {
  const res = await fetch(`/api/live-projects/${encodeURIComponent(id)}`, { credentials: 'same-origin' })
  if (!res.ok) throw new Error(await failMessage(res, '讀取影片失敗'))
  return (await res.json()) as { script: StageScript; assets?: Incoming['assets'] }
}
export const createProject = (name?: string, inherit?: boolean): Promise<ProjectList> => projectsCall('POST', '', { name, inherit })
export const openProject = (id: string): Promise<ProjectList> => projectsCall('POST', `/${encodeURIComponent(id)}/open`)
export const renameProject = (id: string, name: string): Promise<ProjectList> => projectsCall('PATCH', `/${encodeURIComponent(id)}`, { name })
export const deleteProject = (id: string): Promise<ProjectList> => projectsCall('DELETE', `/${encodeURIComponent(id)}`)
