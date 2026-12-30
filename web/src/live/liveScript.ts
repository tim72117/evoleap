// 即時腳本(研發基地 /base/live-script):後端的臨時腳本由 MCP(evoleap mcp)修改,這一頁用 SSE 訂閱,
// 每次收到新版本就重新載入舞台,並把載入結果回報給後端(AI 用 live_wait_report 看)。API 見 server/internal/api/livescript.go。
import type { StageScript } from './stage'

/** 後端推來的一版 */
export type LiveSnapshot = {
  version: number
  script: StageScript
  /** MCP 要頁面截一張圖(不是腳本內容,不改版本、不重新載入):at 是影片時間(毫秒),沒有就是目前位置;scope 見 member/editor/contract.ts(沒有就是 svg) */
  capture?: { id: string; at?: number; scope?: string; scenery?: { ref: string; moods?: string[]; aspects?: ('landscape' | 'portrait')[] } }
  /** MCP 要頁面操控播放(seek、play、pause、select):不改版本、不重新載入 */
  control?: { id: string; op: 'seek' | 'play' | 'pause' | 'select' | 'styles'; at?: number; step?: number; ids?: string[] }
  /** AI 新增的網頁素材(名稱 → 內容),載入腳本前註冊成 browser 演員的網頁版本 */
  assets?: Record<string, { title?: string; html: string; css?: string; js?: string }>
  /** 專案檔(製作設定,不屬於腳本;沒內容是 {})與它的版本;只有 projectVersion 變代表專案檔被改了,腳本不用重新載入 */
  project?: Record<string, unknown>
  /** 多專案:目前專案(一支影片)id、名稱與全部專案(建立順序);舊後端沒有這三個欄位。切換專案時 docId 會變,版本號重新算 */
  docId?: string
  docName?: string
  docs?: { id: string; name: string }[]
  projectVersion?: number
  report: { version: number; error?: string; duration?: number } | null
}

export const LIVE_EVENTS = '/api/live-script/events'

// 沒有「目前專案」:凡打 /api/live-script/*、/api/live-project 的請求都要帶 ?project=<頁面現在顯示的專案 id>。
// 頁面(編輯器、即時腳本頁)選好專案時呼叫 setLiveProject;空字串 = 沒顯示任何專案。
let liveProject = ''
export function setLiveProject(id: string): void {
  liveProject = id
}
export const getLiveProject = (): string => liveProject
/** 幫路徑加上 ?project=;project 省略時用頁面顯示的專案(沒有就原樣回傳) */
export function liveApi(path: string, project: string = liveProject): string {
  if (!project) return path
  return `${path}${path.includes('?') ? '&' : '?'}project=${encodeURIComponent(project)}`
}
/** SSE 網址:不帶 project = 頁面在「選擇專案」畫面(只收專案清單與授權請求) */
export const liveEventsUrl = (project: string): string => (project ? liveApi(LIVE_EVENTS, project) : LIVE_EVENTS)

/** 解析推播的 data;格式不對回傳 null */
export function parseSnapshot(data: string): LiveSnapshot | null {
  try {
    const s = JSON.parse(data) as Partial<LiveSnapshot>
    if (typeof s.version !== 'number' || !s.script || typeof s.script !== 'object') return null
    return s as LiveSnapshot
  } catch {
    return null
  }
}

/** 新版本載入後從哪裡播:原本的位置還在新長度裡就停在原處(小改旁白、節奏時不用從頭看),超出就回到開頭 */
export const resumeAt = (prevTime: number, nextDuration: number): number => (prevTime >= 0 && prevTime < nextDuration ? prevTime : 0)

/** 載入成功時一起回報的時間表摘要(MCP 的 get_timeline 讀這個):每一步排到哪個時間、多長 */
export type ReportedTimeline = {
  blocks: { index: number; kind: string; actor: string | null; start: number; dur: number; label: string }[]
  narrations: { start: number; text: string }[]
  chapters: { at: number; label: string }[]
}

/** 回報載入結果;回報失敗(例如已經有更新的版本)不影響播放 */
export async function reportLoad(version: number, result: { duration: number; timeline?: ReportedTimeline } | { error: string }): Promise<void> {
  try {
    await fetch(liveApi('/api/live-script/report'), {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version, ...('duration' in result ? { duration: Math.round(result.duration), ...(result.timeline ? { timeline: result.timeline } : {}) } : result) }),
    })
  } catch {
    // 網路錯誤:下一版再回報
  }
}
