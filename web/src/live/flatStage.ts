// flatStage.ts — 乾淨無縮放的舞台(flat stage)的共用判斷與量測。設計見 FLAT-STAGE-DESIGN.md。
//
// 腳本頂層寫 "stage": "flat" 走這條路;沒寫時,展示操作畫面的互動腳本(有互動點、cue 或自帶互動)也一律走 flat,影片式腳本和明寫 "scaled" 的維持縮放舞台:
//   { "stage": "flat", "safeArea": { "maxWidth": 1200, "inset": { "top": 0, "right": 0, "bottom": 0, "left": 0 } } }
// 播放頁(studio/interactive/InteractiveScenePage)在 flat 時:
//   - 外殼(shell)的畫布不縮放,影片舞台與互動時的靜態演員層共用同一個「安全區」矩形(.fs-safe,flatStage.css);
//   - 標題列、進度列、字幕、控制列、手機工具列、瀏海都由頁面統一讓開,演員拿到的就是這個矩形;
//   - 演員不讀視窗大小:用 container query(@container fs …),或這裡的 safeSize / isNarrowSafe / isWideSafe。
import { isAiActor } from './aiActors'
import './flatStage.css'
import { baseOverlay, computeSlots, type Slots } from './stageLayout'
import { avoidShift, poseStyle, type UnitPose } from './stageUnits'
import { ACTORS } from './actors'
import type { SafeAreaSpec, StageScript } from './types'

/** flat 舞台的基準值 */
export const FLAT = {
  /** 基準字級(px) */
  fontPx: 16,
  /** 內容最大寬(px),置中;腳本的 safeArea.maxWidth 可以覆寫 */
  maxWidthPx: 1200,
  /** 安全區寬度小於這個值算窄畫面(手機):演員改用手機版面、面板變底部抽屜 */
  narrowPx: 640,
  /** 安全區寬度到這個值以上算寬版(claude-desktop 的 wide) */
  widePx: 900,
} as const

// ---------- 腳本判斷(播放頁與課程頁共用,不各寫一份) ----------

/** 腳本裡有沒有當一般網頁操作的演員(page);演員要先由 loadScript 載好才認得 */
export const hasPageActor = (script: Pick<StageScript, 'cast'>): boolean => Object.values(script.cast ?? {}).some((c) => ACTORS[c.actor]?.page)
/** 整課都是網頁大小呈現(look: card):和有網頁演員的課一樣是自帶互動 */
export const isAllCard = (script: Pick<StageScript, 'cast'>): boolean => Object.values(script.cast ?? {}).every((c) => c.props?.look === 'card')
/** 自帶互動:學員直接操作演員(靜態互動),不用在前端加互動點 */
export const isSelfContained = (script: Pick<StageScript, 'cast'>): boolean => hasPageActor(script) || isAllCard(script)

/** 腳本是不是「展示操作畫面」的互動腳本:有互動點(checkpoint 帶 live / demo / interact)、demo 項目有 cue,或是自帶互動(網頁演員、整課 look: card) */
export function isInteractiveDemo(script: Pick<StageScript, 'cast' | 'steps'>): boolean {
  const hit = (o: unknown): boolean => {
    if (!o || typeof o !== 'object') return false
    const r = o as Record<string, unknown>
    if ('checkpoint' in r && (r.live === true || Array.isArray(r.demo) || 'interact' in r)) return true
    return Array.isArray(r.demo) && r.demo.some((d) => !!d && typeof d === 'object' && 'cue' in d)
  }
  return (script.steps ?? []).some(hit) || isSelfContained(script)
}

/**
 * 這份腳本要不要用乾淨無縮放的舞台。明寫 "stage": "flat" 一定走;明寫 "scaled" 一定不走;
 * 沒寫的話,用 ai-assistant 的腳本、展示操作畫面的互動腳本(isInteractiveDemo)一律走 flat,影片式腳本維持縮放舞台。
 */
export function usesFlatStage(script: Pick<StageScript, 'stage' | 'cast' | 'steps'> | null | undefined): boolean {
  if (!script) return false
  if (script.stage === 'flat') return true
  if (script.stage === 'scaled') return false
  // 浮動 AI(ai-assistant)是為乾淨舞台設計的(安全區、右側工具列、面板大小都以真實像素排版):用它的腳本一律走 flat
  if (Object.values(script.cast ?? {}).some((c) => isAiActor(c.actor))) return true
  return isInteractiveDemo(script)
}

const PX_KEYS = ['top', 'right', 'bottom', 'left'] as const

/** 檢查腳本頂層 stage / safeArea 的寫法;不對就丟錯(訊息帶欄位名稱) */
export function checkFlatSpec(script: Pick<StageScript, 'stage' | 'safeArea'>): void {
  const { stage, safeArea } = script
  if (stage !== undefined && stage !== 'flat' && stage !== 'scaled') throw new Error(`stage 只能寫 "flat" 或 "scaled",不是 ${JSON.stringify(stage)}`)
  if (safeArea === undefined) return
  if (stage !== 'flat') throw new Error('safeArea 只有 "stage": "flat" 才用得到')
  if (!safeArea || typeof safeArea !== 'object' || Array.isArray(safeArea)) throw new Error('safeArea 要寫成物件 { maxWidth?, inset?, reserve? }')
  const a = safeArea as Record<string, unknown>
  for (const k of Object.keys(a)) if (k !== 'maxWidth' && k !== 'inset' && k !== 'reserve') throw new Error(`safeArea 不認得欄位「${k}」(只有 maxWidth、inset、reserve)`)
  if (a.reserve !== undefined) {
    if (!a.reserve || typeof a.reserve !== 'object' || Array.isArray(a.reserve)) throw new Error('safeArea.reserve 要寫成 { tools?: "auto" | "none" }')
    for (const [k, v] of Object.entries(a.reserve as Record<string, unknown>)) {
      if (k !== 'tools') throw new Error(`safeArea.reserve 不認得「${k}」(只有 tools)`)
      if (v !== 'auto' && v !== 'none') throw new Error(`safeArea.reserve.tools 只能寫 "auto" 或 "none",不是 ${JSON.stringify(v)}`)
    }
  }
  if (a.maxWidth !== undefined && a.maxWidth !== 'none' && !(typeof a.maxWidth === 'number' && a.maxWidth > 0)) throw new Error('safeArea.maxWidth 要是正數(px)或 "none"')
  if (a.inset !== undefined) {
    if (!a.inset || typeof a.inset !== 'object' || Array.isArray(a.inset)) throw new Error('safeArea.inset 要寫成 { top?, right?, bottom?, left? }(px)')
    for (const [k, v] of Object.entries(a.inset as Record<string, unknown>)) {
      if (!(PX_KEYS as readonly string[]).includes(k)) throw new Error(`safeArea.inset 不認得「${k}」(只有 top、right、bottom、left)`)
      if (typeof v !== 'number' || v < 0) throw new Error(`safeArea.inset.${k} 要是 0 以上的數字(px)`)
    }
  }
}

/** 腳本的 safeArea → 頁面根節點要設的 CSS 變數(沒寫的用 flatStage.css 的預設) */
export function flatVars(spec: SafeAreaSpec | undefined): Record<string, string> {
  const vars: Record<string, string> = {}
  if (spec?.maxWidth !== undefined) vars['--fs-max-w'] = spec.maxWidth === 'none' ? '100000px' : `${spec.maxWidth}px`
  for (const k of PX_KEYS) {
    const v = spec?.inset?.[k]
    if (v !== undefined) vars[`--fs-inset-${k}`] = `${v}px`
  }
  // 右側浮動工具列的保留:預設 auto(有 ai-assistant 且工具列顯示就讓出);"none" 不讓出(--fs-tools 變 0)
  if (spec?.reserve?.tools === 'none') vars['--fs-tools-on'] = '0'
  return vars
}

/** 這個頁面根節點(.fs-root)有沒有替右側浮動工具列保留空間(腳本 safeArea.reserve.tools 不是 "none") */
export function toolsReserved(fsRoot: Element): boolean {
  return getComputedStyle(fsRoot).getPropertyValue('--fs-tools-on').trim() !== '0'
}

// ---------- 演員讀安全區(取代 window.innerWidth 等) ----------

const safeOf = (el: Element): HTMLElement | null => el.closest<HTMLElement>('[data-fs-safe]')

/** 演員所在安全區的大小(px)。不在 flat 舞台裡(flat 為 false)就是視窗大小,和原本演員自己讀 window 一樣 */
export function safeSize(el: Element): { w: number; h: number; flat: boolean } {
  const safe = safeOf(el)
  return safe ? { w: safe.clientWidth, h: safe.clientHeight, flat: true } : { w: window.innerWidth, h: window.innerHeight, flat: false }
}
/** 窄畫面的唯一判斷(安全區寬度 w px 算不算窄):演員、版位、data-fs-narrow 都用它,不各自寫數字 */
export const isNarrowWidth = (w: number): boolean => w < FLAT.narrowPx

/**
 * 「緊湊」判斷(含門檻):容器寬度 ≤ FLAT.narrowPx,語意同 CSS 的 `@container (max-width: 640px)`。
 * 右側工具列要不要保留位置(用不含 rail 的完整寬度,見 fullWidthOf)與 ai-assistant 的底部抽屜(容器寬)都用它;數字只有 FLAT.narrowPx 一個。
 */
export const isCompactWidth = (w: number): boolean => w <= FLAT.narrowPx

/** 目前已經讓出給 rail 的寬(px):窄畫面不保留、關 rail、腳本 reserve.tools 為 none 時為 0 */
export function railApplied(fsRoot: HTMLElement): number {
  if ('fsNarrow' in fsRoot.dataset) return 0
  const cs = getComputedStyle(fsRoot)
  const n = (k: string): number => parseFloat(cs.getPropertyValue(k)) || 0
  return n('--fs-rail-w') * n('--fs-tools-on') * n('--fs-rail-on')
}
/** 不含 rail 保留的完整寬度:安全區寬度加上已讓給 rail 的寬;窄畫面的判斷用它(才不會因為保留了 rail 而自己變窄、來回跳) */
export const fullWidthOf = (fsRoot: HTMLElement, safe: HTMLElement): number => safe.clientWidth + railApplied(fsRoot)

/** 窄畫面(手機):flat 看安全區寬度(isNarrowWidth);不在 flat 舞台裡沿用原本的判斷(視窗短邊 < 600) */
export function isNarrowSafe(el: Element): boolean {
  const safe = safeOf(el)
  return safe ? isNarrowWidth(safe.clientWidth) : Math.min(window.innerWidth, window.innerHeight) < 600
}
/** 寬版:flat 看安全區寬度;不在 flat 舞台裡沿用原本的判斷(視窗寬 >= 900) */
export function isWideSafe(el: Element): boolean {
  const safe = safeOf(el)
  return (safe ? safe.clientWidth : window.innerWidth) >= FLAT.widePx
}

/** 盯著安全區的大小:寫進頁面根節點的 --fs-w / --fs-h(px)與 data-fs-narrow,改變時通知 onChange(例如重畫影片舞台)。回傳停止函式 */
export function watchSafeArea(root: HTMLElement, safe: HTMLElement, onChange?: () => void): () => void {
  let last = ''
  const apply = (): void => {
    const w = safe.clientWidth
    const h = safe.clientHeight
    const key = `${w}x${h}`
    if (key === last) return
    last = key
    root.style.setProperty('--fs-w', `${w}px`)
    root.style.setProperty('--fs-h', `${h}px`)
    if (isCompactWidth(fullWidthOf(root, safe))) root.dataset.fsNarrow = ''
    else delete root.dataset.fsNarrow
    onChange?.()
  }
  const ro = new ResizeObserver(apply)
  ro.observe(safe)
  apply()
  return () => ro.disconnect()
}

// ---------- 版位(舞台配置,演員只讀) ----------

/**
 * 演員所在舞台的版位矩形(舞台提供)。不在 flat 舞台裡回 null。
 * 座標以「安全區加右側保留條」的左上角起算(見 stageLayout.ts);rail 寬讀 --fs-rail-w、--fs-tools-on 與 --fs-rail-on(layout 步驟;互動期間 data-static 一律開)。
 */
export function slotsOf(el: Element): Slots | null {
  const safe = safeOf(el)
  const fs = el.closest('.fs-root')
  if (!safe || !fs) return null
  // --fs-tools 是 calc(),自訂屬性讀回來不會算好:用 rail 寬與兩個開關自己乘(safeArea.reserve 與 layout 步驟;互動期間 data-static 讓 layout 一律開)
  const cs = getComputedStyle(fs)
  const narrow = isCompactWidth(fullWidthOf(fs as HTMLElement, safe))
  const railW = parseFloat(cs.getPropertyValue('--fs-rail-w')) || 0
  const railOn = cs.getPropertyValue('--fs-rail-on').trim() !== '0'
  const reserved = !narrow && toolsReserved(fs) && railOn
  const rail = reserved ? railW : 0
  // 基底保留區:工具列沒佔用保留條(reserve.tools: "none")卻壓在安全區右緣內、看得到時,內容版位讓開它(見 stageLayout.baseOverlay)
  const bar = fs.querySelector<HTMLElement>('[data-slot="rail"]')
  const overlay = baseOverlay({ narrow, reserved, railOn, barShown: !!bar && !bar.hidden && bar.dataset.slotHidden !== 'true', railW })
  // full:整個播放頁(.fs-root)相對安全區左上角的矩形(安全區外是負數);貼著真實播放器位置畫東西的演員用
  const fr = (fs as HTMLElement).getBoundingClientRect()
  const sr = safe.getBoundingClientRect()
  const full = { x: fr.left - sr.left, y: fr.top - sr.top, w: fr.width, h: fr.height }
  return computeSlots({ safe: { w: safe.clientWidth, h: safe.clientHeight }, rail, narrow, full, overlay })
}

// ---------- 下方浮動工具列(舞台層級) ----------

/**
 * 播放頁在進度條上方的「下方浮動工具列」([data-fs-dock],一條膠囊):「恢復播放」「繼續」在裡面,演員也可以把自己的按鈕放進來
 * (例如 print3d-nametag 手機版的「收起/調整」,放在最前面),不必各自畫工具列、各自量播放列的位置。
 * 沒有按鈕時整條自動隱藏。不在有這條工具列的頁面裡回傳 null。按鈕的樣式由工具列統一(白字、深色底、按鈕之間有分隔線)。
 */
export function dockHost(el: Element): HTMLElement | null {
  return el.closest('.fs-root')?.querySelector<HTMLElement>('[data-fs-dock]') ?? null
}

// ---------- 可顯示單位(舞台統一控制演員的呈現:浮動視窗、停靠、隱藏) ----------
// 單位 = 帶 data-slot 的元素(panel:浮動面板,AI 面板與工具內容演員的面板都是它;rail:右側工具列)。
// 演員只宣告「我是哪個版位的單位」並回報狀態(開/關),位置、大小、外框、窄版抽屜(flatStage.css)、
// 開關姿態(這裡與 stageUnits.ts)、停靠(layout.place 排進 dock 版位,過渡由 layout.ms)都由舞台算。

/** 單位的開關姿態寫上去(visibility、opacity、transform):演員每格呼叫,不自己組字串;hidden = 內容現在不該顯示(例如面板的前提畫面看不到),不透明度與位移照姿態、只是不可見 */
export function applyUnitPose(el: HTMLElement, pose: UnitPose, away = 0, hidden = false): void {
  const s = poseStyle(pose, away)
  el.style.visibility = hidden ? 'hidden' : s.visibility
  el.style.opacity = s.opacity
  el.style.transform = s.transform
}

/**
 * 右側工具列(rail 單位)避開基底上的按鈕:窄畫面工具列浮在基底上,垂直置中會蓋到就往上或往下挪(量法與挪多少見 stageUnits.avoidShift)。
 * obstacles 是基底上要避開的按鈕矩形(baseButtonRects 找)。工具列貼在哪、讓出多少寬、何時淡出入由 flatStage.css 的 rail 版位決定。
 */
export function avoidObstacles(bar: HTMLElement, frame: HTMLElement, obstacles: DOMRect[]): void {
  // 工具列現在已挪的距離(marginTop);量到的矩形扣掉它才是沒挪時的位置,每格重算時不用先清掉再寫(不會來回重排)
  const cur = parseFloat(bar.style.marginTop) || 0
  const b = bar.getBoundingClientRect()
  const dy = avoidShift({ x: b.left, y: b.top - cur, w: b.width, h: b.height }, frame.offsetHeight, obstacles.map((r) => ({ x: r.left, y: r.top, w: r.width, h: r.height })))
  if (dy !== cur) bar.style.marginTop = dy ? `${dy}px` : ''
}

/** 基底上要讓工具列避開的按鈕:cast 的畫面裡看得到、能按的 button(含 shadow root 裡的);面板、工具列、停靠區自己的按鈕與假播放器(只是畫給學員看的)不算 */
export function baseButtonRects(castRoot: Element): DOMRect[] {
  const roots: ParentNode[] = [castRoot, ...[...castRoot.querySelectorAll('*')].flatMap((e) => (e.shadowRoot ? [e.shadowRoot] : []))]
  const own = '[data-slot="panel"], [data-slot="rail"], .A-player'
  const visible = (e: Element): boolean => !e.matches(':disabled, .is-off') && (e.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) ?? true)
  return roots
    .flatMap((r) => [...r.querySelectorAll('button')])
    .filter((b) => !b.closest(own) && visible(b))
    .map((b) => b.getBoundingClientRect())
    .filter((r) => r.width)
}
