// 演員之間的訊息:轉發(listens)與結果派送(dispatch)。兩者都由舞台負責,演員不再用冒泡的 CustomEvent 互相喊話。純函式:同樣的輸入一定同樣的結果(seek 到哪一格都一樣)。
//
// ① 訊息轉發(listens):腳本在 cast 宣告「這位演員聽誰」
//      "ws": { "actor": "env-tabs", "listens": "ads" }            聽 ads 一位
//      "as": { "actor": "ai-assistant", "listens": ["ads", "ws"] } 聽好幾位
//    來源演員用 ActorInstance.signals() 回報「現在對外的訊號」(代號 → 值,由它自己的狀態推導,不是一次性事件);
//    舞台每格畫完、與來源演員發出 DOM 事件 'actor:signal'(只是叫舞台現在去問,不帶資料)時,問來源的 signals(),
//    有變就呼叫聽的演員的 hear(來源代號, 整份 signals)。訊號是「準位」不是「邊緣」:拖進度條到哪一格,聽的演員收到的都是那一格的訊號。
// ② 結果派送(dispatch):演員的某個動作要「把結果送給別的演員演」(例如 AI 面板套用建議):
//      Actor.dispatch(kind, step, props, state) 回傳 [{ to, action }],舞台補上 from 後等同在那一步之後多演一步 { ...action, on: to }。
//    載入腳本時就展開成時間軸上的步驟(拖進度條自然正確);互動期間 react() 同樣展開;外面也能直接呼叫 stage.dispatch({ from, to, action })。

/** 派送:from 是來源演員代號(舞台填),to 是目標演員代號,action 是目標演員自己的動作(不寫 on,舞台補) */
export interface Dispatch {
  from: string
  to: string
  action: Record<string, unknown>
}
/** 演員的 dispatch 回傳的一筆(來源由舞台補) */
export type DispatchOut = Omit<Dispatch, 'from'>

/** 一次載入(或一次 react)最多展開幾筆派送:擋下 A 派給 B、B 又派回 A 的無窮迴圈 */
export const MAX_DISPATCH = 50

/** 檢查 cast.<代號>.listens:代號字串或字串陣列,每個都要是 cast 裡別的演員;回傳去掉重複的清單 */
export function checkListens(id: string, spec: unknown, ids: readonly string[]): string[] {
  const list = typeof spec === 'string' ? [spec] : spec
  if (!Array.isArray(list) || !list.length || !list.every((x) => typeof x === 'string' && x)) throw new Error(`cast「${id}」的 listens 要寫來源演員的代號(字串),或代號的字串陣列`)
  const out: string[] = []
  for (const from of list as string[]) {
    if (from === id) throw new Error(`cast「${id}」的 listens 不能聽自己`)
    if (!ids.includes(from)) throw new Error(`cast「${id}」的 listens 指到「${from}」,演員表裡沒有這位`)
    if (!out.includes(from)) out.push(from)
  }
  return out
}

/** 演員表 → 轉發路線(順序 = cast 順序,同一位內照 listens 寫的順序) */
export function routesOf(order: readonly string[], entries: Record<string, { listens?: unknown }>): { from: string; to: string }[] {
  return order.flatMap((to) => (entries[to]?.listens === undefined ? [] : checkListens(to, entries[to].listens, order).map((from) => ({ from, to }))))
}

/** 一份訊號的比對用字串(鍵排序,同樣的內容一定同樣的字串);沒有訊號是 "" */
export function signalKey(signals: Record<string, unknown> | null | undefined): string {
  if (!signals) return ''
  const keys = Object.keys(signals).filter((k) => signals[k] !== undefined && signals[k] !== null)
  return keys.length ? JSON.stringify(keys.sort().map((k) => [k, signals[k]])) : ''
}

/** 拿掉值是 undefined 的訊號(聽的演員收到的樣子) */
export function cleanSignals(signals: Record<string, unknown> | null | undefined): Record<string, unknown> {
  return Object.fromEntries(Object.entries(signals ?? {}).filter(([, v]) => v !== undefined))
}

/**
 * 派送 → 要演的步驟 { ...action, on: to }。檢查:目標在演員表裡、不是自己、action 是物件且是目標演員會的動作(不是舞台的步驟)。
 * kindsOf(id):演員會的動作名稱(沒有這位演員回 undefined);isStageStep:這一步是不是舞台自己的動作
 */
export function dispatchStep(d: Dispatch, kindsOf: (id: string) => readonly string[] | undefined, isStageStep: (s: Record<string, unknown>) => boolean): Record<string, unknown> {
  const where = `派送 ${d.from} → ${d.to}`
  const kinds = kindsOf(d.to)
  if (!kinds) throw new Error(`${where}:演員表裡沒有「${d.to}」`)
  if (d.to === d.from) throw new Error(`${where}:不能派給自己(自己的動作直接演)`)
  if (!d.action || typeof d.action !== 'object' || Array.isArray(d.action)) throw new Error(`${where}:action 要是目標演員的動作(物件)`)
  if (isStageStep(d.action)) throw new Error(`${where}:action 只能是目標演員的動作,不能是舞台的步驟`)
  if (!kinds.some((k) => k in d.action)) throw new Error(`${where}:「${d.to}」沒有這個動作:${JSON.stringify(d.action).slice(0, 80)}`)
  return { ...d.action, on: d.to }
}

/**
 * 這一格要轉發什麼:每條路線(src 有給就只看來源是 src 的)問來源演員現在的訊號,和這條路線上次送出的比,有變才送。
 * heard 是上次送出的記錄(路線 → 訊號比對字串);回傳要送的清單與更新後的記錄,不改傳進來的 heard。
 * 訊號是演員由狀態推導的「準位」:拖進度條回溯,聽的演員收到的是那一格的訊號(同一個狀態重複畫不會重複送)
 */
export function forwardPlan(
  routes: readonly { from: string; to: string }[],
  src: string | undefined,
  heard: Readonly<Record<string, string>>,
  signalsOf: (id: string) => Record<string, unknown> | null | undefined,
  exists: (id: string) => boolean,
): { deliveries: { from: string; to: string; signals: Record<string, unknown> }[]; heard: Record<string, string> } {
  const next = { ...heard }
  const deliveries: { from: string; to: string; signals: Record<string, unknown> }[] = []
  for (const r of routes) {
    if (src && r.from !== src) continue
    if (!exists(r.from) || !exists(r.to)) continue // 來源或聽的演員不在(已拆掉)
    const signals = cleanSignals(signalsOf(r.from))
    const key = signalKey(signals)
    const route = `${r.from}>${r.to}`
    if (next[route] === key) continue
    next[route] = key
    deliveries.push({ from: r.from, to: r.to, signals })
  }
  return { deliveries, heard: next }
}

// ---------- 回應步驟的起始時間(react) ----------
/** 一步回應從什麼時候開始(ms):每位演員各自接著自己的上一步(所以不同演員同時演);步驟寫 afterPrev: true 時,等排在它前面的步驟(任何演員)都演完。
 *  offset = 每位演員目前排到的結束時間 */
export function startAt(offset: Readonly<Record<string, number>>, actor: string, afterPrev: unknown): number {
  if (afterPrev !== undefined && typeof afterPrev !== 'boolean') throw new Error('afterPrev 要寫 true 或 false')
  return afterPrev ? Math.max(0, ...Object.values(offset)) : (offset[actor] ?? 0)
}
