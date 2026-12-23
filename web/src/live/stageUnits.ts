// 舞台的「可顯示單位」(版位 panel、dock 裡的浮動面板、rail、base)的顯示規則:純函式,只看狀態與這一步的進度(seek 到哪一格都一樣)。
// 職責:演員只說「這個面板現在要開/要停靠」(狀態),怎麼淡入、往哪滑出、停靠怎麼飛、窄畫面怎麼排,都由舞台決定(這個檔案 + flatStage.ts/css)。
import { kit } from './kit'

export interface Rect { x: number; y: number; w: number; h: number }

/** 面板打開的淡入(毫秒):桌機、手機同一套 */
export const ENTER_MS = 260
/** 面板收起往右側滑出並淡出的時間(毫秒):桌機、手機同一套,不讀版面 */
export const EXIT_MS = 280

/** 一個單位的開關姿態:shown 不透明度(0 = 已 hidden)、lift 往下位移(em)、slide 往右滑出(0–1,1 = 單位寬的 110%) */
export interface UnitPose { shown: number; lift: number; slide: number }

/**
 * 面板的開關姿態(純函式,seek 到哪一格都由 local 決定,不用 CSS transition)。
 * 桌機(narrow = false):淡入、淡出,同時 translateY 2em(ENTER_MS、inOutCubic)。
 * 手機窄版(narrow = true):打開同上;收起改為 easeIn 往右滑出並淡出(EXIT_MS)。
 * local 是這一步已經過的毫秒;null(或這一步沒有開關)就是目前狀態的終點
 */
export function panelPose(open: boolean, wasOpen: boolean, local: number | null, narrow = false): UnitPose {
  if (local === null || open === wasOpen) return { shown: open ? 1 : 0, lift: 0, slide: 0 }
  if (!open && narrow) {
    const p = kit.ease.inCubic(kit.clamp(local / EXIT_MS))
    return { shown: 1 - p, lift: 0, slide: p }
  }
  const t = kit.ease.inOutCubic(kit.clamp(local / ENTER_MS))
  return open ? { shown: t, lift: (1 - t) * 2, slide: 0 } : { shown: 1 - t, lift: t * 2, slide: 0 }
}

/**
 * 窄畫面:面板開著時退到右側(away = 1)或回到前面(0)的進度。away:這一步之後是不是退開;wasAway:這一步之前是不是退開;
 * 兩者相同或沒有進度(local 為 null)就是終點值;不同時動畫在該步的開頭,長度 min(EXIT_MS 或 ENTER_MS, 步驟長度),退開 easeIn、滑回 easeOut。
 * 不讀版面:呼叫端決定要不要用(窄畫面)與 away 的語意(演員自己的內容分類),時間表完全不看它
 */
export function slideAway(away: boolean, wasAway: boolean, local: number | null, dur: number): number {
  if (local === null || away === wasAway) return away ? 1 : 0
  const t = kit.clamp(local / Math.max(1, Math.min(away ? EXIT_MS : ENTER_MS, dur)))
  return away ? kit.ease.inCubic(t) : 1 - kit.ease.outCubic(t)
}

/** 量 offsetLeft 用的最小介面(HTMLElement 符合) */
export interface OffsetNode { offsetLeft: number; offsetParent: OffsetNode | null }

/**
 * el 的左緣離 host 左緣多遠(沿 offsetParent 累加 offsetLeft,不受進場縮放、位移動畫影響)。
 * 鏈上遇不到 host(el 不在 host 的 offsetParent 鏈上、host 為 null)回 null,呼叫端當作不延伸,不會把整條鏈加起來
 */
export function leftWithin(el: OffsetNode, host: OffsetNode | null): number | null {
  if (!host) return null
  let x = 0
  for (let e: OffsetNode | null = el; e; e = e.offsetParent) {
    if (e === host) return x
    x += e.offsetLeft
  }
  return null
}

/** 窄版面板左緣離基底左緣留的小間隙(px,與原安全區左右留白 --fs-pad 同值);頁面可用 CSS 變數 --st-ext-gap(px)覆寫 */
export const PANEL_EXT_GAP = 12

/**
 * 窄畫面浮動面板(底部抽屜)左緣往左延伸到「基底左緣 + 間隙」:面板的外框(frame)若離基底左緣比間隙還遠(腳本把 AI 排在矩形上),
 * 回傳要往左多伸的距離(px,= 外框左緣離基底左緣 − 間隙);外框已在間隙內(≤ 間隙)、寬畫面一律 0(不延伸,不會比原本窄)。右緣、上下不變。
 * 不讀版面,frameLeft 由呼叫端量(offsetLeft,不受進場位移影響);瀏海已經在基底(安全區)之外,不必再處理。
 */
export function panelLeftExtend(narrow: boolean, frameLeft: number, gap = PANEL_EXT_GAP): number {
  const ext = frameLeft - Math.max(0, gap)
  return narrow && Number.isFinite(ext) && ext > 0 ? Math.round(ext * 100) / 100 : 0
}

/**
 * 窄畫面浮動面板(抽屜)右緣對齊基底右緣 − 間隙:distRight 是外框右緣離基底右緣的距離(px,呼叫端量,量不到傳 NaN)。
 * 回傳抽屜規則 right 要用的值(px,可為負:面板右緣在外框之外);窄版預設的 right 是讓出右側工具列的 --fs-gap-panel,這裡改成直接對齊基底右緣,
 * 工具列(rail)浮在面板上面。寬畫面、量不到回 null(照原本的 right,逐像素不變);距離為負(外框超出基底)當 0。
 */
export function panelRightExtend(narrow: boolean, distRight: number, gap = PANEL_EXT_GAP): number | null {
  if (!narrow || !Number.isFinite(distRight)) return null
  return Math.round((Math.max(0, gap) - Math.max(0, distRight)) * 100) / 100
}

/** 單位的 inline 樣式(舞台每格寫):顯示、不透明度、位移 */
export function poseStyle(pose: UnitPose, away = 0): { visibility: 'visible' | 'hidden'; opacity: string; transform: string } {
  const slide = pose.slide > 0 ? pose.slide : away
  const shown = pose.shown * (1 - away)
  return {
    visibility: shown > 0 ? 'visible' : 'hidden',
    opacity: shown.toFixed(3),
    transform: slide > 0 ? `translateX(${(slide * 110).toFixed(2)}%)` : pose.lift > 0 ? `translateY(${pose.lift.toFixed(3)}em)` : 'none',
  }
}

// ---------- 停靠(dock):浮動面板飛到 dock 版位、長成那個大小,放開時再飛回來 ----------

/** 停靠、放開的過渡預設時間(毫秒):layout 步驟沒寫 ms 時,排進或離開 dock 版位用這個(寫了 ms 就照它);位置、大小與字級一起過渡 */
export const DOCK_MS = 700

/**
 * 展示區矩形(座標都是外框 wrap 的左上角起算的版面像素)。
 * area:展示區原本的範圍(flat 舞台是 .fs-safe,含 maxWidth、inset、右側工具列預留;窄畫面是整個基底區);
 * reserveRight:右側還要讓給工具列的寬(flat 的安全區已經讓過就給 0)。結果夾在 wrap 裡面,至少 1px。
 */
export function dockRect(wrap: Rect, area: Rect, reserveRight = 0): Rect {
  const x = Math.max(wrap.x, area.x)
  const y = Math.max(wrap.y, area.y)
  const right = Math.min(wrap.x + wrap.w, area.x + area.w - Math.max(0, reserveRight))
  const bottom = Math.min(wrap.y + wrap.h, area.y + area.h)
  return { x, y, w: Math.max(1, right - x), h: Math.max(1, bottom - y) }
}

/** 面板內字級的倍數:停靠後面板變大,字跟著放大(寬高各自的比例取小的,版面才不會爆);d 是停靠的程度(0 = 浮動、1 = 停靠) */
export function dockFontScale(from: Rect, to: Rect, d: number): number {
  const k = Math.min(to.w / Math.max(1, from.w), to.h / Math.max(1, from.h))
  return 1 + (k - 1) * d
}

/** 停靠後字級最多放大的倍數(面板放到整個展示區,字不跟著無限放大) */
export const DOCK_FONT_MAX = 1.5

/** 排進 dock 版位的面板的字級倍數(百分比字串,寫在面板外框的 font-size):照面板版位到 dock 版位的大小比例,夾在 1 到 DOCK_FONT_MAX */
export function dockFontPct(panel: Rect, dock: Rect): string {
  return `${Math.round(Math.min(DOCK_FONT_MAX, Math.max(1, dockFontScale(panel, dock, 1))) * 100)}%`
}

// ---------- 窄畫面:右側工具列避開基底上的按鈕 ----------

/** 避開時往上或往下挪的距離(frame 高度的比例) */
export const AVOID_STEP = 0.27

const overlaps = (a: Rect, b: Rect): boolean => b.x + b.w > a.x && b.x < a.x + a.w && b.y + b.h > a.y && b.y < a.y + a.h

/**
 * 窄畫面工具列浮在基底上,垂直置中會蓋到基底的按鈕就往上或往下挪(frame 高度的 AVOID_STEP):回傳要挪的 px(0 = 不挪、負 = 往上)。
 * bar 是工具列沒挪時的矩形,obstacles 是要避開的按鈕矩形(同一個座標系)。先看不挪,蓋到才試往上、再往下,蓋到的按鈕比較少才換;一樣多就不動
 */
export function avoidShift(bar: Rect, frameH: number, obstacles: readonly Rect[]): number {
  const covered = (dy: number): number => obstacles.filter((o) => overlaps({ ...bar, y: bar.y + dy }, o)).length
  let best = { n: covered(0), dy: 0 }
  for (const k of [-AVOID_STEP, AVOID_STEP]) {
    if (!best.n) break
    const dy = Math.round(frameH * k)
    const n = covered(dy)
    if (n < best.n) best = { n, dy }
  }
  return best.dy
}
