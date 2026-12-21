// 雙主角排版(並排):腳本在該段寫 layout.beside: true 才啟用(兩邊演出都重要、要同時看),舞台自動讓出位置,不用寫座標。
// 沒寫的段落 AI 照舊浮在上面;先後輪流演出用 aiOpen／aiClose。
// 沒寫 beside 時(所有 flat 課的寬畫面):右側有浮動面板就把基底往左平移讓位(只平移不縮放,移到左邊界為止,放不下就蓋住一部分;
// 同一章節內保持左移,換章節才回中;窄畫面不移)。見 slideDx／holdSlide。
// - 寬畫面:AI 在右側一欄(欄寬放不下面板的設計寬就整個縮放);基底維持原本大小,只在會被 AI 欄蓋住時往左移,移了還放不下才縮到剛好不重疊。
// - 窄畫面:基底上緣往下讓出段落膠囊、下緣往上收;AI 在左下,放不下就整個縮放。
// - AI 收起就回原本大小;腳本明寫了排位(矩形、panel、dock)的照腳本。
// 這裡只有純函式(判斷與幾何),套到畫面上在 stage.ts。單位一律是舞台演員容器的 px。
import type { Placement } from './stageLayout'

export interface Box { x: number; y: number; w: number; h: number }
/** ai 的 w/h 是畫面上實際佔的大小;面板用 (w / k)×(h / k) 排版再整個縮放 k */
export interface DuetLayout { base: Box; ai: Box & { k: number } }

export const DUET = {
  gap: 12,
  /** 上方讓給段落膠囊的高度 */
  top: 40,
  wideShare: 0.34,
  wideMin: 300,
  wideMax: 480,
  /** AI 面板的設計寬(寬畫面)/設計高(窄畫面):小於它就縮放 */
  designW: 384,
  designH: 320,
  narrowAiShare: 0.42,
  narrowAiMaxW: 360,
  narrowAiWidth: 0.82,
}

export function duetLayout(w: number, h: number, narrow: boolean): DuetLayout {
  const g = DUET.gap
  if (narrow) {
    const aiH = Math.round(h * DUET.narrowAiShare)
    const aiW = Math.round(Math.min(w * DUET.narrowAiWidth, DUET.narrowAiMaxW))
    return { base: { x: 0, y: DUET.top, w, h: h - DUET.top - aiH - g }, ai: { x: g / 2, y: h - aiH, w: aiW, h: aiH - g / 2, k: Math.min(1, aiH / DUET.designH) } }
  }
  const aiW = Math.round(Math.min(DUET.wideMax, Math.max(DUET.wideMin, w * DUET.wideShare)))
  // base 是基底可用的區域(AI 欄左邊);實際要不要動由 fitBase 看基底畫面的內容決定
  return { base: { x: 0, y: 0, w: w - aiW - g, h }, ai: { x: w - aiW, y: DUET.top, w: aiW - g, h: h - DUET.top - g, k: Math.min(1, aiW / DUET.designW) } }
}

/**
 * 寬畫面的基底:span 是基底畫面內容(不含四周留白)在原本大小時的左右緣,free 是 AI 欄左邊可用的寬,w 是演員容器寬。
 * 回傳整個基底區域要放的位置與寬(高不變):沒蓋到 → 不動;放得下 → 原大小往左移到剛好不重疊;
 * 放不下 → 內容縮到剛好佔 [gap, free](四周原本的留白照原寬放在區域外,不再吃掉內容)。
 */
export function fitBase(span: { l: number; r: number } | null, free: number, w: number): { x: number; w: number } {
  if (!span || span.r <= free) return { x: 0, w }
  if (span.r - span.l <= free) return { x: free - span.r, w }
  // 內容有 maxWidth 時一邊會多出很多空白;兩邊較小的那個才是真正的內距,照它算才縮得到
  const pad = Math.max(0, Math.min(span.l, w - span.r))
  const left = Math.min(pad, DUET.gap)
  return { x: left - pad, w: free - left + 2 * pad }
}

/**
 * 浮動(預設)時的基底平移:右側浮動面板出現就往左讓,只平移不縮放;最多移到左邊界,移到底還蓋到就讓它蓋。
 * span 是基底內容原本的左右緣,panelLeft 是右側面板的左緣(沒有 = null)。回傳要往左移幾 px。
 */
export function slideDx(span: { l: number; r: number } | null, panelLeft: number | null): number {
  if (!span || panelLeft === null) return 0
  return Math.max(0, Math.min(span.r - (panelLeft - DUET.gap), span.l - DUET.gap))
}

/** 面板算不算在右側:中心在舞台右半(置中、滿版、左下角的都不算) */
export const onRight = (left: number, width: number, w: number): boolean => left + width / 2 > w * 0.55

/** 同一段(章節)內移過就停在那裡,面板短暫開合不來回晃;換段、舞台大小或基底換了、或倒回移動之前就重算 */
export interface SlideHold { key: string; since: number; dx: number }
export function holdSlide(prev: SlideHold | null, key: string, ms: number, dx: number): SlideHold | null {
  const kept = prev && prev.key === key && ms >= prev.since ? prev : null
  if (dx <= (kept?.dx ?? 0)) return kept
  return { key, since: kept?.since ?? ms, dx }
}

/** 一位演員在這一格的樣子:ai = AI 助手;open = 它的面板開著且沒被擠掉;shown = 外框看得到;place = 實際生效的排位 */
export interface DuetActor { id: string; ai: boolean; open: boolean; shown: boolean; place?: Placement }

/** 腳本沒有指定位置(沒排位,或只排在基底版位) */
export const onBase = (p: Placement | undefined): boolean => !p || (p.x === undefined && (p.slot === undefined || p.slot === 'base'))

/**
 * 要不要排雙主角:AI 面板開著、AI 本身沒被腳本指定位置,且有基底或工具面板看得到。
 * 回傳要讓位的基底(base)與工具面板(panel,例如 Finder)代號;不排就回 null。
 * 畫面上有用百分比矩形擺的演員時基底不動(它是對著基底的某個位置擺的,基底一縮就對不準),工具面板照樣讓位。
 */
export function duetGroups(actors: readonly DuetActor[]): { base: string[]; panel: string[] } | null {
  const ai = actors.find((a) => a.ai && a.open && a.shown)
  if (!ai || !onBase(ai.place)) return null
  const rects = actors.some((a) => !a.ai && a.shown && a.place?.x !== undefined)
  const bases = rects ? [] : actors.filter((a) => !a.ai && onBase(a.place))
  // 只列看得到的:換基底(瀏覽器 → Finder)時決定跟著變,內容寬重新量
  const base = bases.filter((a) => a.shown).map((a) => a.id)
  const panel = actors.filter((a) => !a.ai && a.shown && a.place?.slot === 'panel').map((a) => a.id)
  return base.length || panel.length ? { base, panel } : null
}

/** 工具面板讓出 AI 欄:寬放得下就只往左移,放不下才縮(left/width 是面板原本的位置) */
export function fitPanel(left: number, width: number, free: number): { left: number; width: number } {
  const w = Math.min(width, free - DUET.gap)
  return { left: Math.max(0, Math.min(left, free - w)), width: w }
}

/** 把演員原本的位置(px 或 %,相對演員容器)映射進基底的區域;'auto' 保持 'auto' */
export function mapInto(value: string, full: number, start: number, size: number, isLength: boolean): string {
  const n = parseFloat(value)
  if (Number.isNaN(n)) return value
  const frac = value.trim().endsWith('%') ? n / 100 : n / full
  return `${((isLength ? 0 : start) + frac * size).toFixed(2)}px`
}
