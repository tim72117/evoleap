// 舞台的「版位」(slots)與腳本的 { "layout": { "rail": true|false } } 步驟(純函式,同一個時間一定同一個結果;拖進度條回溯自動正確)。
// 職責:空間與位置由舞台配置,演員只拿到容器、矩形與變數,不自己量視窗、不改舞台的版面變數(見 FLAT-STAGE-DESIGN.md「版位」)。
// 舞台提供:版位(含 full:整個播放頁)、layout 步驟(rail 開關與保留空間、基底 inset 縮放位移、過渡 ms)、spotlight 步驟(舞台層級聚光)。

/**
 * 版位名稱:base 內容區、panel 浮動面板區、rail 右側工具列、dock 停靠展示區、overlay 整個安全區(聚光等疊層)、
 * full 整個播放頁(含安全區之外:標題列、下緣的控制列與字幕、右緣;座標以安全區左上角為原點,安全區外是負數)——
 * 要貼著真實播放器位置畫東西(進度條、控制列、膠囊)的演員用它,不被安全區限制
 */
export const SLOT_NAMES = ['base', 'panel', 'rail', 'dock', 'overlay', 'full'] as const
export type SlotName = (typeof SLOT_NAMES)[number]

import { dockRect } from './stageUnits'
import { checkYield, yieldStep, type YieldValue } from './stageYield'

/** 矩形(px),座標以「安全區加右側保留條」這一整塊的左上角起算 */
export interface SlotRect { x: number; y: number; w: number; h: number }

export interface SlotInput {
  /** 安全區(base)大小 px:flat 舞台的 .fs-safe,已經扣掉右側保留條 */
  safe: { w: number; h: number }
  /** 右側保留條寬(px,含間隙);沒有工具列或腳本關閉時為 0 */
  rail: number
  /** 窄畫面(手機):rail 不保留,浮在 base 上面;panel 是底部抽屜 */
  narrow: boolean
  /**
   * 基底保留區:工具列沒有佔用右側保留條、又壓在安全區右緣內(腳本 safeArea.reserve.tools 為 "none"、寬畫面、工具列看得到)時,
   * 它蓋住的寬度(px);base、panel、dock 版位讓開這一條。沒有(工具列藏起來、關 rail、保留條已經讓過、窄畫面浮在 base 上)為 0
   */
  overlay?: number
  /** 整個播放頁(.fs-root)相對安全區左上角的矩形(px);沒量到(單元測試、不在頁面裡)就用 overlay */
  full?: SlotRect
}

export interface Slots {
  rects: Record<SlotName, SlotRect>
  /** panel 是不是底部抽屜(窄畫面) */
  drawer: boolean
}

const PANEL_MAX_W = 608
const PANEL_FRAC = 0.62
const PANEL_PAD = 16

/**
 * 各版位的矩形。safe 是安全區(已不含 rail);rail 是安全區右邊的保留條。
 * 窄畫面:rail 浮在 base 右緣上面(寬度照給,但不佔位),panel 與 dock 都是整個 base;寬畫面 panel 是靠右的浮動面板區。
 */
export function computeSlots({ safe, rail, narrow, full, overlay }: SlotInput): Slots {
  const w = Math.max(0, safe.w)
  const h = Math.max(0, safe.h)
  const r = Math.max(0, rail)
  // 基底保留區:工具列壓在安全區右緣內時,內容版位讓開它;窄畫面浮在 base 上,不讓
  const o = narrow ? 0 : Math.min(w, Math.max(0, overlay ?? 0))
  const cw = w - o
  const base: SlotRect = { x: 0, y: 0, w: cw, h }
  const railRect: SlotRect = narrow ? { x: Math.max(0, w - r), y: 0, w: Math.min(r, w), h } : o > 0 ? { x: cw, y: 0, w: o, h } : { x: w, y: 0, w: r, h }
  const total = narrow ? w : w + r
  // panel:寬畫面是靠右的浮動面板區(寬 min(38em、62%),上下留 1em,和 AI 面板、工具面板的預設位置一樣);窄畫面是整個 base(抽屜)
  const pw = Math.min(PANEL_MAX_W, cw * PANEL_FRAC)
  const panel: SlotRect = narrow ? { ...base } : { x: Math.max(0, cw - pw - PANEL_PAD), y: Math.min(PANEL_PAD, h / 2), w: pw, h: Math.max(0, h - 2 * Math.min(PANEL_PAD, h / 2)) }
  // dock:停靠展示區 = base 夾在整個安全區裡(dockRect),工具列壓著的那一條已經從 base 扣掉
  const dock: SlotRect = narrow || !cw ? { ...base } : dockRect({ x: 0, y: 0, w, h }, base, 0)
  return {
    rects: { base, panel, rail: railRect, dock, overlay: { x: 0, y: 0, w: total, h }, full: full ? { ...full } : { x: 0, y: 0, w: total, h } },
    drawer: narrow,
  }
}

/**
 * 基底保留區(computeSlots 的 overlay):工具列壓在安全區右緣內時,內容版位要讓開的寬(px)。
 * 只有「寬畫面、保留條沒讓出來(腳本 reserve.tools 為 "none")、layout.rail 開著、工具列看得到(有按鈕、layout.toolbar 沒藏)」才有;
 * 窄畫面工具列浮在 base 上、保留條已經讓過、工具列藏起來或 rail 關閉(淡出了)都是 0:基底拿到整個空間
 */
export function baseOverlay(o: { narrow: boolean; reserved: boolean; railOn: boolean; barShown: boolean; railW: number }): number {
  return !o.narrow && !o.reserved && o.railOn && o.barShown ? Math.max(0, o.railW) : 0
}

// ---------- layout 步驟 ----------
//   { "layout": { "rail": false } }                          右側工具列開關(含保留空間)
//   { "layout": { "beside": true } }                         AI 與主畫面並排(duet.ts);只用在兩邊都重要、要同時看的段落,看完寫 false。預設 false = AI 浮在上面
//   { "layout": { "toolbar": false } }                       工具列先藏起來(位置照留,出現時畫面不縮窄);true 顯示;"used" 用過(打開過任一工具、AI 聊過)才出現
//   { "layout": { "inset": { "bottom": 120 }, "ms": 500 } }  縮小基底(安全區)往內讓出空間(px,四邊各自可寫;沒寫的邊沿用前一個狀態),ms 是過渡時間
//   { "layout": { "place": { "player": { "slot": "full", "z": 10 } } } }  排位:演員(代號)或演員內的一層(演員:層)放哪個版位或矩形、前後順序 z、顯示與否(見下面「排位」)
// 欄位都是「這一步之後的狀態」,沒寫的沿用前一個;預設 rail 開、toolbar 顯示、inset 全 0、沒有排位。互動(學員操作)期間頁面一律回預設(flatStage.css 的 data-static;排位由 stage.ts 清掉)。

export const INSET_SIDES = ['top', 'right', 'bottom', 'left'] as const
export type InsetSide = (typeof INSET_SIDES)[number]
export type Inset = Record<InsetSide, number>

/** 工具列顯示:true 顯示、false 藏起來(位置照留)、"used" 用過才出現 */
export type ToolbarMode = boolean | 'used'
/** msSet:腳本明寫過 ms(沒寫過時 dock 的過渡用 DOCK_MS) */
export type LayoutState = { beside: boolean; yield: boolean; yieldFade: boolean; rail: boolean; toolbar: ToolbarMode; inset: Inset; ms: number; msSet?: true; place: Record<string, Placement> }
/** 腳本寫的 layout 內容(每個欄位都可以不寫) */
export type LayoutSpec = { beside?: boolean; yield?: YieldValue; rail?: boolean; toolbar?: ToolbarMode; inset?: Partial<Inset>; ms?: number; place?: Record<string, Placement | null> }
export const LAYOUT_KEYS: readonly string[] = ['rail', 'toolbar', 'inset', 'ms', 'place', 'beside', 'yield']
export const ZERO_INSET: Inset = { top: 0, right: 0, bottom: 0, left: 0 }
/** 沒寫 ms 時的過渡時間 */
export const DEFAULT_LAYOUT_MS = 400
export const MAX_INSET_PX = 2000
export const MAX_LAYOUT_MS = 5000
export const DEFAULT_LAYOUT: LayoutState = { beside: false, yield: false, yieldFade: false, rail: true, toolbar: true, inset: ZERO_INSET, ms: DEFAULT_LAYOUT_MS, place: {} }

/** 一個 layout 步驟開始的時間與它設的值(沒寫的欄位沿用前一個狀態) */
export type LayoutEvent = { start: number; set: LayoutSpec }

/** 把 spec 疊在 state 上(inset 逐邊疊,不是整個換掉) */
export function mergeLayout(state: LayoutState, spec: LayoutSpec | null | undefined): LayoutState {
  if (!spec) return state
  return {
    beside: spec.beside ?? state.beside,
    ...(spec.yield === undefined ? { yield: state.yield, yieldFade: state.yieldFade } : (({ on, fade }) => ({ yield: on, yieldFade: fade }))(yieldStep({ on: state.yield, fade: state.yieldFade }, spec.yield))),
    rail: spec.rail ?? state.rail,
    toolbar: spec.toolbar ?? state.toolbar,
    inset: spec.inset ? { ...state.inset, ...spec.inset } : state.inset,
    ms: spec.ms ?? state.ms,
    ...(spec.ms !== undefined || state.msSet ? { msSet: true as const } : {}),
    place: spec.place ? mergePlace(state.place, spec.place) : state.place,
  }
}
/** 兩個 spec 合成一個(後者蓋前者,inset 逐邊疊);互動頁的觸發式回應用 */
export function mergeSpec(a: LayoutSpec | null | undefined, b: LayoutSpec): LayoutSpec {
  // yield 是狀態步驟(true 之後的 { fade } 要接在後面),不是覆蓋值:合併結果的 yield 只是「最後一步」,需要完整狀態的呼叫端自己按步驟走 yieldStep(stage.ts 的 reactYieldState、demoEngine.stageCarry)
  return { ...a, ...b, ...(a?.inset || b.inset ? { inset: { ...a?.inset, ...b.inset } } : {}), ...(a?.place || b.place ? { place: mergePlaceSpec(a?.place, b.place) } : {}) }
}

/** 檢查 layout 步驟的內容;壞了就丟出說明(載入時補上是第幾步) */
export function checkLayout(spec: unknown): LayoutSpec {
  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) throw new Error('layout 要寫成物件,例如 { "rail": false }、{ "inset": { "bottom": 120 } } 或 { "place": { "ws:player": { "slot": "base", "z": 10 } } }')
  const set: LayoutSpec = {}
  for (const [k, v] of Object.entries(spec as Record<string, unknown>)) {
    if (!LAYOUT_KEYS.includes(k)) throw new Error(`layout 不認得「${k}」(只有 ${LAYOUT_KEYS.join('、')})`)
    if (k === 'rail') {
      if (typeof v !== 'boolean') throw new Error('layout.rail 要寫 true(顯示右側工具列、保留位置)或 false(關閉)')
      set.rail = v
    } else if (k === 'beside') {
      if (typeof v !== 'boolean') throw new Error('layout.beside 要寫 true(AI 與主畫面並排,兩邊都重要且要同時看的段落)或 false(AI 浮在上面,預設)')
      set.beside = v
    } else if (k === 'yield') {
      set.yield = checkYield(v)
    } else if (k === 'toolbar') {
      if (typeof v !== 'boolean' && v !== 'used') throw new Error('layout.toolbar 要寫 true(顯示)、false(先藏起來,位置照留)或 "used"(用過才出現)')
      set.toolbar = v
    } else if (k === 'inset') {
      if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('layout.inset 要寫成物件,例如 { "bottom": 120 }(top、right、bottom、left,單位 px)')
      const inset: Partial<Inset> = {}
      for (const [side, n] of Object.entries(v as Record<string, unknown>)) {
        if (!(INSET_SIDES as readonly string[]).includes(side)) throw new Error(`layout.inset 不認得「${side}」(只有 ${INSET_SIDES.join('、')})`)
        if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > MAX_INSET_PX) throw new Error(`layout.inset.${side} 要寫 0 到 ${MAX_INSET_PX} 的數字(px)`)
        inset[side as InsetSide] = n
      }
      set.inset = inset
    } else if (k === 'place') {
      set.place = checkPlace(v)
    } else if (k === 'ms') {
      if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > MAX_LAYOUT_MS) throw new Error(`layout.ms 要寫 0 到 ${MAX_LAYOUT_MS} 的毫秒數`)
      set.ms = v
    }
  }
  return set
}

/** ms 時的版面狀態:依開始時間排序,已經開始(start ≤ ms)的逐個疊上去 */
export function layoutAt(events: readonly LayoutEvent[], ms: number): LayoutState {
  let state: LayoutState = { ...DEFAULT_LAYOUT }
  for (const e of [...events].sort((a, b) => a.start - b.start)) {
    if (e.start > ms) break
    state = mergeLayout(state, e.set)
  }
  return state
}

// ---------- 排位(placement) ----------
// 舞台排位的單位有兩種,規則完全一樣:① 演員本身(代號,例如 "player"、"editor",cast 裡每位頂層演員都是);
// ② 演員內部標了 data-layer="層" 的一層(代號「演員:層」)。
// 舞台決定它的位置與大小、前後順序(z,大的在前面)、顯示與否;基底不是特例。
// 腳本:{ "layout": { "place": { "<演員代號>": 排位 | null, "<演員代號>:<層>": 排位 | null } } }  null = 回到預設;沒寫的不動。
// 演員本身的 show:不寫 = 照出場/退場(show/hide 步驟、cast.hidden);寫 true/false = 強制顯示/隱藏。互動(學員操作)期間一律回預設。
// 排位:{ "slot": 版位名 } 或 { "x","y","w","h" }(px 或 "50%";座標以安全區左上角起算,% 是安全區寬(x、w)或高(y、h)),
//       "z": 整數 -50~50(預設 1)、"show": false 先藏著(預設 true)。slot 與矩形二選一;同一層下一次寫的幾何會整組換掉,z、show 逐項沿用。
// 窄畫面(640):版位名照 computeSlots 的窄版規則(rail 浮在 base 上、panel/dock 是整個 base);矩形照寫的值,不自動換算。

export const MAX_Z = 50
export type PlaceLen = number | string
/** initial:內部欄位,互動點 stage.place(初始排版)產生的,腳本不用寫(介面檢查會擋);互動模式(effectivePlace)回到它 */
export type Placement = { slot?: SlotName; x?: PlaceLen; y?: PlaceLen; w?: PlaceLen; h?: PlaceLen; z?: number; show?: boolean; /** 學員接手操作(data-static)時照舊,不回預設;場景走位展開出來的排位帶這個 */ hold?: boolean; initial?: Placement }
const PLACE_KEYS = ['slot', 'x', 'y', 'w', 'h', 'z', 'show', 'hold']
const GEOMETRY = ['slot', 'x', 'y', 'w', 'h'] as const
/** 排位對象:「演員代號」(演員本身的容器,舞台直接排位)或「演員代號:層」(演員內部標了 data-layer 的一層) */
const PLACE_REF = /^[A-Za-z0-9_-]+(:[A-Za-z0-9_-]+)?$/
const PCT = /^-?\d+(\.\d+)?%$/

/** 檢查 place 的內容(key 是「演員代號:層」);壞了丟出說明 */
export function checkPlace(v: unknown): Record<string, Placement | null> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('layout.place 要寫成物件,例如 { "ws:player": { "slot": "base", "z": 10 } }')
  const out: Record<string, Placement | null> = {}
  for (const [ref, raw] of Object.entries(v as Record<string, unknown>)) {
    if (!PLACE_REF.test(ref)) throw new Error(`layout.place 的「${ref}」要寫「演員代號」(例如 "player")或「演員代號:層」(例如 "ws:base")`)
    if (raw === null) {
      out[ref] = null
      continue
    }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error(`layout.place.${ref} 要寫成物件(或 null 回到預設)`)
    const p: Placement = {}
    for (const [k, x] of Object.entries(raw as Record<string, unknown>)) {
      if (k === 'initial') {
        p.initial = checkPlace({ [ref]: x })[ref] ?? undefined
        continue
      }
      if (!PLACE_KEYS.includes(k)) throw new Error(`layout.place.${ref} 不認得「${k}」(只有 ${PLACE_KEYS.join('、')})`)
      if (k === 'slot') {
        if (typeof x !== 'string' || !(SLOT_NAMES as readonly string[]).includes(x)) throw new Error(`layout.place.${ref}.slot 要寫 ${SLOT_NAMES.join('、')} 其中一個`)
        p.slot = x as SlotName
      } else if (k === 'z') {
        if (typeof x !== 'number' || !Number.isInteger(x) || Math.abs(x) > MAX_Z) throw new Error(`layout.place.${ref}.z 要寫 -${MAX_Z} 到 ${MAX_Z} 的整數`)
        p.z = x
      } else if (k === 'hold') {
        if (typeof x !== 'boolean') throw new Error(`layout.place.${ref}.hold 要寫 true 或 false`)
        p.hold = x
      } else if (k === 'show') {
        if (typeof x !== 'boolean') throw new Error(`layout.place.${ref}.show 要寫 true 或 false`)
        p.show = x
      } else {
        const ok = (typeof x === 'number' && Number.isFinite(x) && Math.abs(x) <= 5000 && (k === 'x' || k === 'y' || x >= 0)) || (typeof x === 'string' && PCT.test(x) && (k === 'x' || k === 'y' || !x.startsWith('-')))
        if (!ok) throw new Error(`layout.place.${ref}.${k} 要寫 px 數字(w、h 不可為負,絕對值 ≤ 5000)或 "50%" 這種百分比`)
        p[k as 'x'] = x as PlaceLen
      }
    }
    const rect = (['x', 'y', 'w', 'h'] as const).filter((k) => p[k] !== undefined)
    if (p.slot && rect.length) throw new Error(`layout.place.${ref}:slot 與矩形(x、y、w、h)只能擇一`)
    if (rect.length && rect.length !== 4) throw new Error(`layout.place.${ref}:矩形要 x、y、w、h 四個都寫`)
    out[ref] = p
  }
  return out
}

/** 一層的排位疊上新寫的:幾何(slot 或矩形)整組換掉,z、show 逐項沿用 */
export function mergePlacement(old: Placement | undefined, add: Placement): Placement {
  const geo = GEOMETRY.some((k) => add[k] !== undefined)
  const keep: Placement = geo ? {} : Object.fromEntries(GEOMETRY.flatMap((k) => (old?.[k] !== undefined ? [[k, old[k]]] : []))) as Placement
  return { ...keep, ...(old?.z !== undefined ? { z: old.z } : {}), ...(old?.show !== undefined ? { show: old.show } : {}), ...(old?.initial ? { initial: old.initial } : {}), ...add }
}

/** 狀態疊上 place 步驟(null 移除那一層的排位;有初始排版的回到初始排版) */
export function mergePlace(state: Record<string, Placement>, spec: Record<string, Placement | null>): Record<string, Placement> {
  const out = { ...state }
  for (const [ref, p] of Object.entries(spec)) {
    const initial = out[ref]?.initial
    if (p === null && initial) out[ref] = { ...initial, initial }
    else if (p === null) delete out[ref]
    else out[ref] = mergePlacement(out[ref], p)
  }
  return out
}

/** 兩個 place 步驟合成一個(互動頁觸發式回應、大段重設的 carry 用):後者蓋前者,null 保留(之後再套到狀態上才移除) */
export function mergePlaceSpec(a: Record<string, Placement | null> | undefined, b: Record<string, Placement | null> | undefined): Record<string, Placement | null> {
  const out: Record<string, Placement | null> = { ...a }
  for (const [ref, p] of Object.entries(b ?? {})) out[ref] = p === null || out[ref] == null ? p : mergePlacement(out[ref] as Placement, p)
  return out
}

const len = (v: PlaceLen | undefined, whole: number): number => (typeof v === 'string' ? (parseFloat(v) / 100) * whole : (v ?? 0))

/** 排位 → 實際矩形(px,座標以安全區左上角起算)、z、顯示與否;沒寫 slot 也沒寫矩形就放 base 版位 */
export function resolvePlacement(p: Placement, slots: Slots, safe: { w: number; h: number }): { rect: SlotRect; z: number; show: boolean } {
  const rect: SlotRect = p.x !== undefined ? { x: len(p.x, safe.w), y: len(p.y, safe.h), w: len(p.w, safe.w), h: len(p.h, safe.h) } : { ...slots.rects[p.slot ?? 'base'] }
  return { rect, z: p.z ?? 1, show: p.show ?? true }
}

/**
 * 浮動工具類演員的外框 z:基底類(其他演員與它們的層)當下最大 z + 1 起算,腳本的 z 只決定浮動工具之間的順序(同 z 依演員表順序)。停靠中的(排進 base/dock/rail/overlay/full)算基底,不在結果裡。
 * effective = 實際生效的排位(互動期間已回預設);raw = 腳本原本的排位(互動期間仍用它的 z 排浮動工具之間的順序)。free = 關掉自動堆疊的演員,不在結果裡
 */
export function stackFloats(effective: LayoutState['place'], raw: LayoutState['place'], candidates: readonly string[], free: ReadonlySet<string> = new Set()): Record<string, number> {
  // 停靠中(排在 base/dock/rail/overlay/full 版位且沒藏)就是基底畫面本身,照腳本的 z,不算浮動工具
  const floats = candidates.filter((id) => !(effective[id]?.slot && effective[id].slot !== 'panel' && effective[id].show !== false))
  const isFloat = new Set(floats)
  let top = 0
  for (const [ref, p] of Object.entries(effective)) if (!isFloat.has(ref.split(':')[0])) top = Math.max(top, p.z ?? 1)
  const order = floats.filter((id) => !free.has(id)).map((id, i) => ({ id, z: (raw[id] ?? effective[id])?.z ?? 1, i })).sort((a, b) => a.z - b.z || a.i - b.i)
  return Object.fromEntries(order.map((o, k) => [o.id, top + 1 + k]))
}

// ---------- spotlight 步驟(舞台層級聚光) ----------

/** 一個 spotlight 步驟開始的時間與它設的目標(演員代號:目標名稱,或只有演員代號;null = 收起) */
export type SpotlightEvent = { start: number; target: string | null }

/** 檢查 spotlight 步驟:字串(演員代號或「演員代號:目標」)或 null */
export function checkSpotlight(v: unknown): string | null {
  if (v === null) return null
  if (typeof v !== 'string' || !v.trim()) throw new Error('spotlight 要寫「演員代號:目標」(例如 "web:send"),或 null(收起)')
  return v.trim()
}

/** ms 時要聚光的目標:已經開始(start ≤ ms)的最後一個決定;沒有步驟就是沒有 */
export function spotlightAt(events: readonly SpotlightEvent[], ms: number): string | null {
  let target: string | null = null
  for (const e of [...events].sort((a, b) => a.start - b.start)) {
    if (e.start > ms) break
    target = e.target
  }
  return target
}

/**
 * 這一格實際生效的排位:影片(isStatic=false)照時間軸;互動(學員操作,data-static)期間一律回預設,只留這幾種:
 * 排在 base 版位的基底畫面指定、互動點的初始排版(stage.place;示範中排位改過的也回到它)、腳本排進 dock 且沒藏的演員(它就是基底畫面,不是學員的操作)、
 * 學員自己用工具列開的面板(排進 panel 版位,不然按了沒反應)
 */
export function effectivePlace(place: LayoutState['place'], learnerTools: Record<string, boolean>, isStatic: boolean): LayoutState['place'] {
  if (!isStatic) return place
  const learner: LayoutState['place'] = Object.fromEntries(Object.entries(learnerTools).map(([id, open]) => [id, { slot: 'panel', show: open, z: 6 }]))
  const docked = Object.fromEntries(Object.entries(place).filter(([, p]) => p.slot === 'dock' && p.show !== false))
  // 排進 base 版位的是「這一段的基底畫面是誰」(例如瀏覽器換成 Finder),接手時照舊;互動點的初始排版蓋過它
  const bases = Object.fromEntries(Object.entries(place).filter(([, p]) => p.slot === 'base'))
  const initial = Object.fromEntries(Object.entries(place).flatMap(([ref, p]) => (p.initial ? [[ref, p.initial]] : [])))
  // 已經是主畫面的工具不能被學員先前開的面板蓋掉(它只有一個)
  const held = Object.fromEntries(Object.entries(place).filter(([, p]) => p.hold))
  const out = { ...bases, ...held, ...initial, ...docked }
  for (const [id, p] of Object.entries(learner)) if (!(out[id]?.slot === 'base' && out[id].show === true)) out[id] = p
  return out
}
