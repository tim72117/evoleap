// 舞台的「浮動工具退避」(layout.yield):浮動工具(AI 面板、工具面板)開著蓋住場景時,讓浮動工具自己半透明、往右退,底下的場景才看得到;基底場景完全不動。
// 純函式,seek 到哪一格都由輸入決定(不用 CSS transition):同一個腳本參數,依裝置分級(桌機/平板/手機)呈現不同。
//   桌機:工具微透明、位置不動;平板:工具稍右移、微透明;手機:工具右移一半、更透明。
// 沒寫 layout.yield(或一直是 false)時進度恆為 0,舞台不寫任何樣式,行為與沒有這個功能時逐像素相同。
import { kit } from './kit'
import { ENTER_MS } from './stageUnits'

/** 裝置分級:phone = 窄畫面(FLAT.narrowPx 以內,與 awayOf、底部抽屜同一個門檻)、tablet = 比窄畫面寬、不到寬版(FLAT.widePx)、desktop = 寬版 */
export type YieldTier = 'desktop' | 'tablet' | 'phone'

/** 退避的終點:opacity 浮動工具的不透明度(1 = 不透明)、shiftPct 往右位移(工具自己寬度的百分比) */
export interface YieldLook { opacity: number; shiftPct: number }

/** 各裝置分級的退避終點(全部的數字都在這裡) */
export const YIELD_LOOK: Readonly<Record<YieldTier, YieldLook>> = {
  desktop: { opacity: 0.85, shiftPct: 0 },
  tablet: { opacity: 0.8, shiftPct: 7 },
  phone: { opacity: 0.55, shiftPct: 50 },
}

/** 退避與還原的動畫長度(毫秒):沿用面板淡入 ENTER_MS,inOutCubic */
export const YIELD_MS = ENTER_MS

/** 安全區(完整)寬度 → 裝置分級。窄畫面門檻與寬版門檻由呼叫端傳入(flatStage 的 FLAT.narrowPx、FLAT.widePx),這裡不讀版面 */
export function yieldTier(width: number, narrowPx: number, widePx: number): YieldTier {
  if (!Number.isFinite(width) || width <= 0) return 'desktop' // 版面還沒排好:不當成手機
  return width <= narrowPx ? 'phone' : width < widePx ? 'tablet' : 'desktop'
}

/** 一個 layout 步驟對退避的設定:start 是步驟開始的時間(毫秒)、on 是這一步之後退不退避 */
export interface YieldEvent { start: number; on: boolean }

/**
 * 退避的進度(0 = 沒退避、1 = 完全退避)。events 依時間排(不必排序,內部排);ms 之後才開始的不算。
 * 每次切換從「當下的進度」往新目標走 YIELD_MS(動畫中途反向不會跳),inOutCubic;reduced = true(prefers-reduced-motion)直接到終點。
 */
export function yieldProgress(events: readonly YieldEvent[], ms: number, reduced = false): number {
  let from = 0
  let to = 0
  let start = -Infinity
  const at = (t: number): number => (reduced || t - start >= YIELD_MS ? to : kit.lerp(from, to, kit.ease.inOutCubic(kit.clamp((t - start) / YIELD_MS))))
  for (const e of [...events].sort((a, b) => a.start - b.start)) {
    if (e.start > ms) break
    from = start === -Infinity ? 0 : at(e.start)
    to = e.on ? 1 : 0
    start = e.start
  }
  return at(ms)
}

/** 某個進度下的樣子(tier 的終點內插):進度 0 一律是 { opacity: 1, shiftPct: 0 } */
export function yieldLook(tier: YieldTier, p: number): YieldLook {
  const end = YIELD_LOOK[tier]
  const k = kit.clamp(p)
  return { opacity: 1 - (1 - end.opacity) * k, shiftPct: end.shiftPct * k }
}

/** 窄畫面 AI 面板的滑開(awayOf)在退避時讓位:退避的姿態(剩一半、更透明)取代整個滑出,兩個位移不疊加。p = 0 原值不變 */
export const awayWhileYield = (away: number, p: number): number => away * (1 - kit.clamp(p))
