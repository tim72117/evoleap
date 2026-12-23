// 舞台的「浮動工具退避」(layout.yield):浮動工具(AI 面板、工具面板)開著蓋住場景時,讓浮動工具自己半透明、往右退,底下的場景才看得到;基底場景完全不動。
// 純函式,seek 到哪一格都由輸入決定(不用 CSS transition):同一個腳本參數,依裝置分級(桌機/平板/手機)呈現不同。
//   退避(on)只管位置:手機面板左緣移到基底寬度一半、平板右移 7%、桌機不動;透明度全歸「淡化」(fade)開關:{ yield: { fade: true } } 才半透明(手機 0.70、平板 0.85、桌機 0.90)。
//   退避有起有訖:true 開始、false 結束(並清除淡化),所屬 checkpoint 場景結束時自動結束。
// 沒寫 layout.yield(或一直是 false)時進度恆為 0,舞台不寫任何樣式,行為與沒有這個功能時逐像素相同。
import { kit } from './kit'
import { ENTER_MS } from './stageUnits'

/** 裝置分級:phone = 窄畫面(FLAT.narrowPx 以內,與 awayOf、底部抽屜同一個門檻)、tablet = 比窄畫面寬、不到寬版(FLAT.widePx)、desktop = 寬版 */
export type YieldTier = 'desktop' | 'tablet' | 'phone'

/**
 * 各裝置的退避終點(全部的數字都在這裡):退避本身只管「位置」,透明度全部歸「淡化」(fade)開關。
 *   shiftPct:往右位移(面板自己寬度的百分比,平板用);edgeFrac:手機的退避位置 = 面板左緣對齊基底寬度的這個比例(不是以面板寬度算);
 *   fadeOpacity:淡化開著時的不透明度(退避中、淡化關閉時一律 1)。
 */
export interface YieldLook { shiftPct: number; edgeFrac: number | null; fadeOpacity: number }
export const YIELD_LOOK: Readonly<Record<YieldTier, YieldLook>> = {
  desktop: { shiftPct: 0, edgeFrac: null, fadeOpacity: 0.9 },
  tablet: { shiftPct: 7, edgeFrac: null, fadeOpacity: 0.85 },
  phone: { shiftPct: 0, edgeFrac: 0.5, fadeOpacity: 0.7 },
}

/** layout.yield 的寫法:true 開始退避(沒有淡化)、false 結束退避並清除淡化、{ fade: true|false } 開關淡化(不結束退避) */
export type YieldValue = boolean | { fade: boolean; /** 只在 mergeSpec 合併兩步時內部使用(true + { fade } → on: true, fade);腳本不能寫(checkYield 只認 fade) */ on?: boolean }
/** 退避的狀態:on 退避中、fade 淡化中(只有 on 時才有意義) */
export interface YieldState { on: boolean; fade: boolean }
export const YIELD_OFF: YieldState = { on: false, fade: false }

/** 一個 layout.yield 步驟之後的狀態:布林重設(true = 退避、沒淡化;false = 結束並清除淡化);{ fade } 只改淡化、不結束退避 */
export function yieldStep(state: YieldState, v: YieldValue): YieldState {
  return typeof v === 'boolean' ? { on: v, fade: false } : { on: v.on ?? state.on, fade: v.fade }
}

/** 檢查 layout.yield 的值(布林或 { fade: 布林 };物件只認 fade);壞了丟出說明 */
export function checkYield(v: unknown): YieldValue {
  if (typeof v === 'boolean') return v
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    for (const k of Object.keys(v)) if (k !== 'fade') throw new Error(`layout.yield 不認得「${k}」(物件只有 fade)`)
    const f = (v as Record<string, unknown>).fade
    if (typeof f !== 'boolean') throw new Error('layout.yield.fade 要寫 true(淡化:手機/平板/桌機依裝置半透明)或 false(關閉淡化)')
    return { fade: f }
  }
  throw new Error('layout.yield 要寫 true(浮動工具開始退避)、false(結束退避)或 { "fade": true|false }(退避中開關淡化)')
}

/** 退避與還原的動畫長度(毫秒):沿用面板淡入 ENTER_MS,inOutCubic */
export const YIELD_MS = ENTER_MS

/** 安全區(完整)寬度 → 裝置分級。窄畫面門檻與寬版門檻由呼叫端傳入(flatStage 的 FLAT.narrowPx、FLAT.widePx),這裡不讀版面 */
export function yieldTier(width: number, narrowPx: number, widePx: number): YieldTier {
  if (!Number.isFinite(width) || width <= 0) return 'desktop' // 版面還沒排好:不當成手機
  return width <= narrowPx ? 'phone' : width < widePx ? 'tablet' : 'desktop'
}

/** 退避時間表上的一點:start 是開始時間(毫秒)、on/fade 是這一步之後的狀態 */
export interface YieldEvent { start: number; on: boolean; fade?: boolean }

/**
 * layout.yield 步驟 → 時間表。steps 是帶開始時間的步驟(依時間排,內部會排);boundaries 是自動結束的時間點(所屬 checkpoint 場景的邊界):
 * 到邊界一律結束退避並清除淡化(同一時間邊界先於步驟),退避就不會忘了關而洩漏到後面的場景。
 */
export function yieldEvents(steps: readonly { start: number; yield: YieldValue }[], boundaries: readonly number[] = []): YieldEvent[] {
  const all = [...boundaries.map((start) => ({ start, v: false as YieldValue })), ...steps.map((s) => ({ start: s.start, v: s.yield }))].sort((a, b) => a.start - b.start)
  let st = YIELD_OFF
  return all.map((e) => {
    st = yieldStep(st, e.v)
    return { start: e.start, on: st.on, fade: st.fade }
  })
}

/**
 * 退避的進度(0–1)。events 依時間排(不必排序,內部排);ms 之後才開始的不算。
 * key = 'on'(預設)是「退避」的進度(位置);key = 'fade' 是「淡化」的進度(on 且 fade 才是目標 1)。
 * 每次切換從「當下的進度」往新目標走 YIELD_MS(動畫中途反向不會跳),inOutCubic;reduced = true(prefers-reduced-motion)直接到終點。
 */
export function yieldProgress(events: readonly YieldEvent[], ms: number, reduced = false, key: 'on' | 'fade' = 'on'): number {
  let from = 0
  let to = 0
  let start = -Infinity
  const at = (t: number): number => (reduced || t - start >= YIELD_MS ? to : kit.lerp(from, to, kit.ease.inOutCubic(kit.clamp((t - start) / YIELD_MS))))
  for (const e of [...events].sort((a, b) => a.start - b.start)) {
    if (e.start > ms) break
    from = start === -Infinity ? 0 : at(e.start)
    to = (key === 'on' ? e.on : e.on && !!e.fade) ? 1 : 0
    start = e.start
  }
  return at(ms)
}

/** 某個進度下的樣子:opacity = 淡化進度內插到 fadeOpacity;shiftPct = 平板的右移(%,面板寬度);edgeFrac = 手機退避位置(左緣對齊基底寬度的比例,進度 0 時不位移) */
export interface YieldPose { opacity: number; shiftPct: number; edgeFrac: number | null }
export function yieldLook(tier: YieldTier, move: number, fade: number): YieldPose {
  const end = YIELD_LOOK[tier]
  return { opacity: 1 - (1 - end.fadeOpacity) * kit.clamp(fade), shiftPct: end.shiftPct * kit.clamp(move), edgeFrac: end.edgeFrac }
}

/**
 * 面板要往右位移的距離(px):手機 = 從現在的左緣移到基底寬度的 edgeFrac 處(往右才移,已經在右邊不動),乘退避進度;
 * 平板 = shiftPct% × 面板寬度;桌機 0。panelLeft 是面板左緣離基底左緣(未位移的版面位置)
 */
export function yieldShiftPx(tier: YieldTier, move: number, panelLeft: number, panelWidth: number, baseWidth: number): number {
  const end = YIELD_LOOK[tier]
  const k = kit.clamp(move)
  if (end.edgeFrac !== null) return Math.max(0, end.edgeFrac * baseWidth - panelLeft) * k
  return (end.shiftPct / 100) * Math.max(0, panelWidth) * k
}

/** 窄畫面 AI 面板的滑開(awayOf)在退避時讓位:退避的姿態(剩一半、更透明)取代整個滑出,兩個位移不疊加。p = 0 原值不變 */
export const awayWhileYield = (away: number, p: number): number => away * (1 - kit.clamp(p))

/** 有效退避進度 = 旗標進度(yieldProgress)× 基底/工具在演的份量(workShare):旗標關一律 0(舊行為);面板自己演出時復原到前面,別人演時退避。兩個進度各自平滑,seek 任一格由輸入決定 */
export const effectiveYield = (flag: number, work: number): number => kit.clamp(flag) * kit.clamp(work)
