// flatStage.ts — 乾淨無縮放的舞台(flat stage)的共用判斷與量測。設計見 FLAT-STAGE-DESIGN.md。
//
// 腳本頂層寫 "stage": "flat" 才走這條路(沒寫、或寫 "scaled" 都是原本的縮放舞台,行為完全不變):
//   { "stage": "flat", "safeArea": { "maxWidth": 1200, "inset": { "top": 0, "right": 0, "bottom": 0, "left": 0 } } }
// 播放頁(studio/interactive/InteractiveScenePage)在 flat 時:
//   - 外殼(shell)的畫布不縮放,影片舞台與互動時的靜態演員層共用同一個「安全區」矩形(.fs-safe,flatStage.css);
//   - 標題列、進度列、字幕、控制列、手機工具列、瀏海都由頁面統一讓開,演員拿到的就是這個矩形;
//   - 演員不讀視窗大小:用 container query(@container fs …),或這裡的 safeSize / isNarrowSafe / isWideSafe。
import './flatStage.css'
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

/**
 * 這份腳本要不要用乾淨無縮放的舞台。目前只認腳本明寫 "stage": "flat"(明寫 "scaled" 或沒寫都是縮放舞台)。
 * 設計稿(§3.6)預計之後加「自動判斷」(有互動點的腳本自動走 flat),等使用者決定後再開;開之前其他腳本都不受影響。
 */
export function usesFlatStage(script: Pick<StageScript, 'stage'> | null | undefined): boolean {
  return script?.stage === 'flat'
}

const PX_KEYS = ['top', 'right', 'bottom', 'left'] as const

/** 檢查腳本頂層 stage / safeArea 的寫法;不對就丟錯(訊息帶欄位名稱) */
export function checkFlatSpec(script: Pick<StageScript, 'stage' | 'safeArea'>): void {
  const { stage, safeArea } = script
  if (stage !== undefined && stage !== 'flat' && stage !== 'scaled') throw new Error(`stage 只能寫 "flat" 或 "scaled",不是 ${JSON.stringify(stage)}`)
  if (safeArea === undefined) return
  if (stage !== 'flat') throw new Error('safeArea 只有 "stage": "flat" 才用得到')
  if (!safeArea || typeof safeArea !== 'object' || Array.isArray(safeArea)) throw new Error('safeArea 要寫成物件 { maxWidth?, inset? }')
  const a = safeArea as Record<string, unknown>
  for (const k of Object.keys(a)) if (k !== 'maxWidth' && k !== 'inset') throw new Error(`safeArea 不認得欄位「${k}」(只有 maxWidth、inset)`)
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
  return vars
}

// ---------- 演員讀安全區(取代 window.innerWidth 等) ----------

const safeOf = (el: Element): HTMLElement | null => el.closest<HTMLElement>('[data-fs-safe]')

/** 演員所在安全區的大小(px)。不在 flat 舞台裡(flat 為 false)就是視窗大小,和原本演員自己讀 window 一樣 */
export function safeSize(el: Element): { w: number; h: number; flat: boolean } {
  const safe = safeOf(el)
  return safe ? { w: safe.clientWidth, h: safe.clientHeight, flat: true } : { w: window.innerWidth, h: window.innerHeight, flat: false }
}
/** 窄畫面(手機):flat 看安全區寬度(< FLAT.narrowPx);不在 flat 舞台裡沿用原本的判斷(視窗短邊 < 600) */
export function isNarrowSafe(el: Element): boolean {
  const safe = safeOf(el)
  return safe ? safe.clientWidth < FLAT.narrowPx : Math.min(window.innerWidth, window.innerHeight) < 600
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
    if (w < FLAT.narrowPx) root.dataset.fsNarrow = ''
    else delete root.dataset.fsNarrow
    onChange?.()
  }
  const ro = new ResizeObserver(apply)
  ro.observe(safe)
  apply()
  return () => ro.disconnect()
}
