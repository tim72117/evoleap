// webSize.ts — 舞台演員的「網頁大小」呈現(props.look: 'card'):舞台整個縮放到畫面上,字級反過來除掉縮放倍率,
// 螢幕上才是一般網頁的 16px;頂端讓開播放頁的標題列與裝置瀏海。
// 倍率只看舞台畫布(.live-stage),不含鏡頭,運鏡時字才不會跟著重排。演員在每次 render 呼叫回傳的函式。
// 腳本是 "stage": "flat" 時(舞台在 [data-fs-safe] 裡)沒有縮放:字級固定 FLAT.fontPx、不加頂端內距。
import { FLAT } from './flatStage'

/** 面板頂端和畫面上緣至少隔多少螢幕 px(播放頁標題列高約 48) */
const SAFE_TOP = 64
/** 有切換頁籤的演員,頂端再讓出的高度(頁籤加間距,螢幕 px) */
const TABS_SPACE = 60

/** 這個畫面寬度下網頁大小的字級(螢幕 px) */
export const webFontPx = (): number => Math.min(18, Math.max(16, 13 + window.innerWidth * 0.004))

/** 裝置上緣的安全區(瀏海、狀態列)高度,螢幕 px;沒有就是 0。播放頁會整個往下讓開它,所以量播放器上緣時要先扣掉 */
let safeCache: number | null = null
if (typeof window !== 'undefined') {
  const reset = (): void => void (safeCache = null)
  window.addEventListener('resize', reset)
  window.addEventListener('orientationchange', reset)
  window.visualViewport?.addEventListener('resize', reset)
}
function safeTop(): number {
  if (safeCache !== null) return safeCache
  if (!document.body) return 0
  const probe = document.createElement('div')
  probe.style.cssText = 'position:fixed;top:0;left:0;width:0;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top, 0px)'
  document.body.appendChild(probe)
  const px = probe.offsetHeight
  probe.remove()
  return (safeCache = px)
}

/** 內容頂端至少要在螢幕的哪個 y:取「估的安全區+標題列」和「實際量到的返回鈕下緣+間距」較大者(真機的偏移量不靠猜) */
function floorY(): number {
  const back = document.querySelector('[data-page-back]')?.getBoundingClientRect()
  const real = back && back.bottom > 0 && back.bottom < 220 ? back.bottom + 12 : 0
  return Math.max(safeTop() + SAFE_TOP, real)
}

/** 網頁元件的字級上限(螢幕 px):寬螢幕上瀏覽器外框、後台、浮動工具列、終端機、Claude 畫面都不超過它 */
const MAX_PX = 16

export function webSize(root: HTMLElement): () => void {
  let watched: Element | null = null
  const fit = (): void => {
    const canvas = root.closest<HTMLElement>('.live-stage')
    if (!canvas?.offsetWidth) return
    // 乾淨無縮放的舞台(flat stage,flatStage.ts):沒有縮放倍率,字級固定、頂端不用讓開(安全區已經讓開標題列與進度列),不讀視窗大小
    if (root.closest('[data-fs-safe]')) {
      const flat = `${FLAT.fontPx}px`
      if (root.style.fontSize !== flat) root.style.fontSize = flat
      if (root.dataset.pad !== '0px') root.style.paddingTop = root.dataset.pad = '0px'
      return
    }
    const scale = canvas.getBoundingClientRect().width / canvas.offsetWidth
    if (!scale) return
    const size = `${(Math.min(webFontPx(), MAX_PX) / scale).toFixed(2)}px`
    if (root.style.fontSize !== size) root.style.fontSize = size
    // 只有播放器鋪滿視窗上緣時才讓開標題列與瀏海;嵌在可捲動頁面裡的播放器不留(不然留白會跟著捲動位置變)。
    // 演員的位置用版面座標(offsetTop),不含鏡頭與出場動畫的位移
    const player = canvas.closest<HTMLElement>('.vp')
    const box = player?.getBoundingClientRect()
    // 嵌在當一般網頁排版的演員裡(data-flow,例如 env-tabs):位置由 CSS 排,不另外算讓開的距離
    const flow = !!root.closest('[data-flow]')
    const full = !flow && (box ? box.top > -2 && box.top < safeTop() + 8 && box.height >= window.innerHeight * 0.6 - safeTop() : window.scrollY < 2)
    const top = canvas.getBoundingClientRect().top + root.offsetTop * scale
    const pad = full ? `${(Math.max(0, floorY() - top) / scale).toFixed(2)}px` : '0px'
    // 有切換頁籤(演員表的 tab,舞台標 data-tabbed):頁籤放在讓開的位置下面,演員再往下讓
    const tabs = root.dataset.tabbed === undefined ? null : canvas.querySelector<HTMLElement>('.st-tabs')
    if (tabs) {
      const at = `calc(${root.offsetTop}px + ${pad})`
      if (tabs.dataset.at !== at) tabs.style.top = tabs.dataset.at = at
      if (tabs.style.fontSize !== size) tabs.style.fontSize = size
    }
    const all = tabs ? `calc(${pad} + ${(TABS_SPACE / scale).toFixed(2)}px)` : pad
    if (root.dataset.pad !== all) root.style.paddingTop = root.dataset.pad = all
    // 暫停時改視窗大小不會重畫:自己盯著畫布外層
    if (!watched && canvas.parentElement && typeof ResizeObserver !== 'undefined') {
      watched = canvas.parentElement
      new ResizeObserver(fit).observe(watched)
    }
  }
  return fit
}
