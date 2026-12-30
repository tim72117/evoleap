// 影片編輯器(會員空間 /member/editor)的共用型別。各區塊(預覽播放器、時間軸、角色預覽、側邊面板)只透過
// editorStore 溝通,不互相引用。設計說明見 README.md。
import type { Stage, StageScript } from '../../live/stage'
import type { Shell } from '../../live/shell'

/** 腳本的一步(舞台只讀共通欄位,其餘依動作種類) */
export type Step = Record<string, unknown>

export type Conn = 'connecting' | 'open' | 'retrying'
export type Aspect = 'landscape' | 'portrait'

/** 時間軸上的一個區塊 = 舞台排好時間的一步 */
export interface TimelineBlock {
  /** 穩定代號:`${index}:${kind}` */
  id: string
  /** 對應 script.steps 的索引;對應不到(舞台自己展開出來的)是 -1,不能編輯 */
  index: number
  /** 動作種類(舞台的 show、card…,或演員的 draw、tween…) */
  kind: string
  /** 誰演;舞台自己的動作是 null */
  actor: string | null
  /** 開始時間與長度(毫秒) */
  start: number
  dur: number
  /** 區塊上顯示的短標籤 */
  label: string
  step: Step
}

export interface NarrationBlock {
  start: number
  text: string
}
export interface ChapterMark {
  at: number
  label: string
}
/** 場景軌上的一個場景(腳本頂層 scenes 或互動點底下的 scenes,起訖是影片時間) */
export interface SceneBlock {
  /** 互動點代號(沒有 id 是空字串) */
  checkpoint: string
  /** 互動點是原腳本第幾步(1 起算) */
  step: number
  id: string
  title?: string
  start: number
  end: number
  interact?: boolean
  /** 原本寫在腳本頂層 scenes(沒寫是互動點底下) */
  top?: boolean
}

/** 時間軸的整體資料(預覽播放器載入成功後由 deriveTimeline 算出) */
export interface TimelineData {
  blocks: TimelineBlock[]
  narrations: NarrationBlock[]
  chapters: ChapterMark[]
  /** 場景軌(頂層 scenes 與互動點底下的 scenes;腳本沒有場景就是空) */
  scenes: SceneBlock[]
  /** 演員表順序 = 圖層順序(下面的在上面疊):代號 → 演員種類 */
  cast: { id: string; actor: string; place?: unknown; hidden?: boolean }[]
}

export interface Selection {
  /** 選中的腳本步驟(script.steps 索引) */
  step: number | null
  /** 章節格式腳本裡選中的場景 id */
  scene?: string | null
  /** 選中的演員(圖層) */
  actor: string | null
}

/** 後端推給頁面的指令(不是腳本內容,不改版本) */
export interface LiveControl {
  id: string
  op: 'seek' | 'play' | 'pause' | 'select' | 'styles'
  /** seek:影片時間(毫秒) */
  at?: number
  /** select:腳本步驟索引(0 起算) */
  step?: number
  /** styles:只列出這些風格 id(省略 = 全部) */
  ids?: string[]
}
export interface LiveCaptureReq {
  id: string
  at?: number
  /** 截哪裡:stage = 整個舞台(含 HTML 演員)、svg = 只截 svg 演員(預設,不需要瀏覽器渲染 foreignObject);actor:<代號> = 只截那位演員 */
  scope?: string
  /** scope = scenery:畫這組場景組的對照圖(MCP 的 scenery_preview),at 是動畫時間 */
  scenery?: { ref: string; moods?: string[]; aspects?: ('landscape' | 'portrait')[] }
}

export interface LoadedInfo {
  version: number
  duration?: number
  error?: string
}

/** 播放器掛上來之後提供的操控把手(PreviewPlayer 在掛載時 bindPlayer) */
export interface PlayerHandle {
  stage: Stage
  shell: Shell
  /** 舞台的 DOM(截圖、量位置用) */
  stageEl: HTMLElement
}

/** 一次場景異動(sceneDiff.diffScenes 算出) */
export interface SceneChange {
  /** 互動點代號(沒有 id 是空字串) */
  checkpoint: string
  /** 互動點是第幾步(1 起算) */
  step: number
  scene: string
  kind: 'added' | 'changed' | 'removed'
  /** 場景存放位置:top = 腳本頂層 scenes;checkpoint = 互動點底下(沒寫視為互動點底下) */
  location?: 'top' | 'checkpoint'
  /** changed 時:人看得懂的差異描述(欄位名稱、demo 內容、demo 項目數 3→4…) */
  fields: string[]
  /** 場景標題(顯示用) */
  title?: string
}
export interface SceneChangeEntry {
  at: number
  version: number
  /** editor = 本機編輯器送出;mcp = 其他來源(MCP 或別的分頁) */
  source: 'editor' | 'mcp'
  changes: SceneChange[]
}

/** 異動紀錄的一筆(場景、角色、步驟數) */
export interface ChangeLogItem {
  kind: 'scene' | 'character' | 'steps' | 'project'
  /** added/changed/removed,顯示顏色用 */
  op: 'added' | 'changed' | 'removed'
  text: string
}
export interface ChangeLogEntry {
  at: number
  version: number
  source: 'editor' | 'mcp'
  items: ChangeLogItem[]
}

/** 專案檔(製作設定,不屬於腳本;頂層欄位白名單見後端 livestyle/project) */
export interface ProjectFile {
  schema?: 1
  style?: { id: string; name?: string; guide?: string; palette?: string[] }
  audience?: { level?: 'beginner' | 'intermediate' | 'advanced'; age?: 'kids' | 'teen' | 'adult' | 'senior'; locale?: string }
  brand?: { logoAsset?: string | null; watermark?: boolean; intro?: boolean; outro?: boolean }
  notes?: string
}

/** 介面分頁狀態(左右窗格、角色預覽子頁);角色窗格放大 = labOpen && rightTab==='lab' && labSub==='char' */
export interface UiState {
  leftTab: string
  rightTab: string
  labOpen: boolean
  labSub: 'actor' | 'char'
  /** 風格選擇視窗(MCP 的 styles 指令或手動開啟) */
  stylePicker: { open: boolean; ids?: string[] }
}

/** 專案(= 一支影片)清單的一列;docs 來自 SSE,docItems 來自 /api/live-projects */
export interface DocRef {
  id: string
  name: string
}
export interface DocItem extends DocRef {
  steps?: number
  version?: number
  createdAt?: string
  updatedAt?: string
  styleName?: string
  /** 從草稿(或已發布版本)載入的專案才有:寫回草稿的預設目標 */
  source?: import('./draftApi').DraftSource
}

export interface EditorState {
  conn: Conn
  /** 頁面顯示的專案(一支影片)id 與名稱、全部專案;docId 空字串 = 在「選擇專案」畫面(沒有「目前專案」) */
  docId: string
  docName: string
  docs: DocRef[]
  /** /api/live-projects 回來的摘要(步驟數、風格名稱);還沒抓過是 null */
  docItems: DocItem[] | null
  /** 最近一次專案(多專案)操作的錯誤 */
  projectsError: string | null
  /** 專案操作送出中 */
  projectsBusy: boolean
  /** 待回答的授權請求(AI 要改不是畫面上顯示的專案) */
  authRequests: { requestId: string; project: string; projectName: string; summary: string; connId?: string }[]
  /** 後端的版本與腳本(MCP 改了就會變) */
  version: number
  script: StageScript | null
  assets: Record<string, { title?: string; html: string; css?: string; js?: string }>
  /** 最近一次載入結果 */
  loaded: LoadedInfo | null
  duration: number
  /** 目前播放位置(毫秒)與狀態,由預覽播放器更新 */
  time: number
  playing: boolean
  timeline: TimelineData
  selection: Selection
  /** 預覽方向 */
  aspect: Aspect
  /** 時間軸縮放:每秒幾個像素 */
  pxPerSec: number
  /** 暫存在編輯器的復原/重做可用狀態 */
  canUndo: boolean
  canRedo: boolean
  /** 圖層只在預覽裡隱藏(不改腳本):演員代號集合 */
  mutedActors: string[]
  /** 最近一次存檔錯誤(顯示在頂列) */
  saveError: string | null
  /** 最近的場景異動(最多 30 筆,最新在前;只記有場景差異的更新) */
  sceneChanges: SceneChangeEntry[]
  /** 異動頁籤用:場景、角色、步驟數的異動(新的在前,最多 50 筆) */
  changeLog: ChangeLogEntry[]
  /** 場景高亮:`${checkpoint||step}/${sceneId}` → 時間戳 */
  sceneFlash: Record<string, number>
  /** 演員高亮(MCP 新增/修改的演員):演員代號 → 時間戳;時間軸圖層列閃爍用 */
  actorFlash: Record<string, number>
  /** MCP 正在製作的部位呼吸燈:key → 結束時間(見 mcpActivity.ts) */
  mcpActivity: Record<string, number>
  ui: UiState
  /** 影片設定檔(後端稱專案檔)內容與版本(版本 0 = 還沒收到);和腳本分開版本、分開推播 */
  project: ProjectFile
  projectVersion: number
  /** 最近一次存專案檔的錯誤 */
  projectError: string | null
  /** 專案檔被 MCP(或別處)改了的提示(StylePicker 的 toast 顯示) */
  projectNotice: { at: number; text: string } | null
}
