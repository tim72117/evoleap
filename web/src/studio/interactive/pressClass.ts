// 播放狀態時,學員在演員上的操作分兩類(live/README.md「操作分類」):
//   view     切換觀看的項目(顯示/隱藏演員、演員內分頁):不影響腳本播放,腳本的其他動作照常繼續、照常改畫面,
//            只有腳本裡「切換畫面的事件」不再蓋掉學員的選擇。播放中可以做,不暫停、不進互動。
//   advance  觸發腳本進行的操作(送出提示詞、套用、確認):腳本在跑的時候不能做,只有暫停或互動中(舞台凍結)才可以。
// 分類由演員宣告(Actor.pressClass),沒宣告的一律是 advance(最安全)。純函式,不依賴 React/DOM,見 pressClass.test.ts。

export type PressClass = 'view' | 'advance'
export type PressClassOf = (name: string) => PressClass

/** 演員宣告的分類;沒宣告或宣告丟錯,都當 advance */
export function classifyPress(declared: PressClassOf | undefined, name: string): PressClass {
  if (!declared) return 'advance'
  try {
    return declared(name) === 'view' ? 'view' : 'advance'
  } catch {
    return 'advance'
  }
}

/** 這個 data-t 元素該用哪位演員的分類:舞台工具列按鈕包在 .slot[data-cast=該演員]裡,算那位演員的(例如 AI 鈕 af:open 是 view),不是靜態層自己的演員;其他元素用靜態層演員 */
export function pressActorOf(el: { closest(sel: string): { getAttribute(n: string): string | null } | null }, own: string): string {
  return el.closest('[data-cast]')?.getAttribute('data-cast') || own
}

/** 腳本正在跑 = 播放中而且舞台沒有凍結(互動中舞台不跑腳本,旁白可以在播) */
export function scriptRunning(s: { playing: boolean; phase?: string; frozen?: boolean }): boolean {
  return s.playing && !s.frozen && s.phase !== 'interacting'
}

/** 這一下操作現在能不能做:view 隨時可以;advance 要等腳本沒在跑,而且播放模式(mode 'auto')下一律不能做(播放模式只能看、只有觀看類操作可按) */
export function allowPress(kind: PressClass, s: { playing: boolean; phase?: string; frozen?: boolean; mode?: string }): boolean {
  if (kind === 'view') return true
  if (s.mode === 'auto') return false
  return !scriptRunning(s)
}

/** 綠點:腳本現在(沒有學員覆蓋時)是開/選取、但學員這邊實際沒開的切換元素(提醒「腳本在這裡,你沒看」)。其他情況都不標 */
export function scriptHereMarks(script: Record<string, boolean>, actual: Record<string, boolean>): string[] {
  return Object.keys(script).filter((k) => script[k] && actual[k] === false)
}

/** 學員做了觸發類(advance)操作且被允許:播放頁收到這個事件才把 takeover 送進狀態機(view 類永遠不送) */
export const ADVANCE_EVENT = 'evoleap:advance'

/** 觀看覆蓋(學員切的 view)只在「同一個腳本狀態」期間有效:腳本走到新的一步(畫面 key 變了)就失效,讓腳本的設定生效。
 *  viewKey = 學員做覆蓋時腳本畫面的 key(還沒記到時 null,視為有效) */
export function overlayStillValid(viewKey: string | null, screenKey: string): boolean {
  return viewKey === null || viewKey === screenKey
}

/** 舞台游標要不要跳過這一下:腳本要「打開」某個 view,而它現在已經是開著(學員先開了)就不演、不把它點關。
 *  isOpen:目標的 aria-expanded/selected/pressed;讀不到(null)就照演 */
export function shouldSkipPointer(wantOpen: boolean | undefined, isOpen: boolean | null): boolean {
  return !!wantOpen && isOpen === true
}
