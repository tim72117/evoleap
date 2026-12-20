// 舞台的面板規則(純函式,seek 到哪一格都由輸入決定):面板互斥、手機窄版的滑開/還原。
// 舊 ai-float 的規則搬到舞台:AI 面板與浮動工具面板同時間只開一個(停靠中的例外);窄畫面 AI 面板開著時,基底或工具在演就往右滑開、AI 自己的聊天動作再滑回來。
import { slideAway } from './stageUnits'

// ---------- 面板互斥 ----------

/** 一個面板候選:open 現在開著;docked 停靠在 dock 版位(不受互斥);at 最近一次「打開/動作」的時間(越大越新:時間軸毫秒,學員互動期間用接在時間軸之後的序號) */
export interface PanelCand { id: string; open: boolean; docked: boolean; at: number }

/**
 * 同時開著的浮動面板只留最新的一個,其餘算被擠掉(losers):淡出、按鈕不亮。at 一樣大時 cands 排在後面的贏。
 * 停靠中的(docked)與沒開的不參與。回傳 winner(null = 沒有浮動面板開著)與 losers。
 */
export function exclusivePanels(cands: readonly PanelCand[]): { winner: string | null; losers: Set<string> } {
  const open = cands.filter((c) => c.open && !c.docked)
  let winner: PanelCand | null = null
  for (const c of open) if (!winner || c.at >= winner.at) winner = c
  return { winner: winner?.id ?? null, losers: new Set(open.filter((c) => c !== winner).map((c) => c.id)) }
}

/**
 * 一顆按鈕「最近一次被碰」的時間(map 是 演員代號 或 演員代號#pane 對應的時間)。
 * 一位演員有好幾顆 pane 按鈕時以按鈕為單位:自己的 key 有記錄就用;沒有而同一位演員的別顆有記錄,算沒碰過(undefined),
 * 不能拿演員整體的時間頂替,否則兩顆時間一樣、排在後面的永遠贏;兄弟都沒記錄才退回演員整體的時間。沒有 pane 的按鈕就是演員整體。
 */
export function touchOf(map: Readonly<Record<string, number>>, key: string, id: string, siblingKeys: readonly string[]): number | undefined {
  if (key === id) return map[id]
  if (map[key] !== undefined) return map[key]
  return siblingKeys.some((k) => map[k] !== undefined) ? undefined : map[id]
}

/** 學員互動期間(react)的「時間」:接在時間軸之後(1e9 起),序號越大越新;和時間軸毫秒放在同一條比較軸上 */
export const LEARNER_AT_BASE = 1e9
export const learnerAt = (seq: number): number => LEARNER_AT_BASE + seq

// ---------- 窄畫面:AI 面板滑開與還原 ----------

/** 一步的種類:chat = 面板演員自己的動作(聊天)、work = 基底或工具內容在演 */
export type StepCat = 'chat' | 'work'
/** 排時間表上的一步:panel 是不是面板演員(回報工具狀態的演員)的動作;local 是這一步已經過的毫秒、dur 是長度 */
export interface CatEvent { panel: boolean; local: number; dur: number }

/**
 * 窄畫面面板開著時退到右側(1)或回到前面(0)的進度。events 是已經開始的演員動作(依開始順序,舞台自己的步驟 layout/show/card… 不算);
 * 最近一步是 chat(AI 自己的聊天)→ 在前;是 work(基底、工具在演)→ 退開。連續同類的步驟之間不重複動畫:只有種類換的那一步演滑出/滑回
 * (動畫在那一步的開頭,長度 min(EXIT_MS/ENTER_MS, 步驟長度),見 stageUnits.slideAway)。寬畫面、面板沒開(或被擠掉)一律 0。
 */
export function awayOf(narrow: boolean, open: boolean, events: readonly CatEvent[]): number {
  if (!narrow || !open || !events.length) return 0
  const last = events[events.length - 1]
  const prev = events.length > 1 ? events[events.length - 2] : null
  const away = !last.panel
  const wasAway = !!prev && !prev.panel
  return slideAway(away, wasAway, last.local, last.dur)
}
