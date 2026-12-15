// 全環節課程清單：做出一個網站服務從準備、規劃、開發、測試、上線、營運到行銷，每個環節都交給 AI 程式助手完成。
// 以 L2「Vibe Coding 入門」（content/l2Outline.ts）為底，再補上 DNS、GCP、金流、監控、行銷等完整環節；和現有課程重疊沒關係。
// 每個環節都是兩堂課：一堂基礎知識（know），一堂用 AI 完成這個項目（ai）；完成的方式不固定，見 Mode。
// 已融入正式課的堂從清單移除(紀錄在 scripts/full-course-removed.json),其餘保留原號。
// 最後一個階段「讓 AI 順利工作」接續 AI 自動化情境清單（omixor 文件庫 DOC-35）。這是選題用的大清單，還沒排進任何課程。研發基地的清單頁已移除。
// 清單內容是研發基地的資料檔 content/live/data/full-course.json，這裡只留型別與腳本路徑的規則
// （scripts/course-inventory.py 讀下面的 FULL_SCRIPT_OVERRIDES）。

/**
 * 用 AI 完成的方式：
 * once 交代清楚後一次做完；rounds 要來回幾次（看結果、指出問題、再改）；
 * tool 先請 AI 做一個小工具或腳本來協助；manual AI 碰不到的頁面（網域商、雲端主控台、付款），請 AI 寫操作步驟、你照做並回報。
 */
export type Mode = 'once' | 'rounds' | 'tool' | 'manual'

export type FullLesson = {
  /** 環節編號「單元.第幾項」,例如 '17.2';固定不變,移除別的堂後留缺號(腳本檔名與網址都照它) */
  code: string
  title: string
  /** 基礎知識課：要先懂的概念 */
  know: string
  /** 用 AI 完成課：怎麼讓 AI 做完這個項目 */
  ai: string
  mode: Mode[]
  /** 做完時手上會有什麼 */
  result: string
  /** 一定要自己來的部分（付款、密碼、身分驗證、法律責任等） */
  human?: string
  /** 對應 L2 現有的課號（例如 '4.1'） */
  from?: string
}

export type FullUnit = {
  title: string
  lessons: FullLesson[]
}

export type FullStage = {
  id: string
  title: string
  units: FullUnit[]
}

/** 全環節課程清單的資料檔 */
export type FullCourseData = { stages: FullStage[] }

export type FullCourseKind = 'know' | 'ai'

/** 試做腳本的路徑（相對於 src/content/live/），例如 full-course/17.2-ai.json */
export const fullScriptPath = (code: string, kind: FullCourseKind): string => FULL_SCRIPT_OVERRIDES[`${code}-${kind}`] ?? `full-course/${code}-${kind}.json`
/**
 * 這一堂已經有正式的課程腳本(內容相同):直接用正式的,不在 full-course/ 留一份複本;編號不變,清單其他課的檔名與網頁素材不受影響。
 * vibe-coding/fc-<編號>-ai.json:已掛到 software 課的對應課(草稿;L2 課號重排前的編號見 from)。
 */
const FULL_SCRIPT_OVERRIDES: Record<string, string> = {
  '2.2-ai': 'vibe-coding/fc-2.2-ai.json',
  '2.3-ai': 'vibe-coding/fc-2.3-ai.json',
  '3.1-ai': 'vibe-coding/fc-3.1-ai.json',
}
