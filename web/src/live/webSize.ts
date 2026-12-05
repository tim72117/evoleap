// webSize.ts — 舞台演員的「網頁大小」呈現(props.look: 'card'):舞台整個縮放到畫面上,字級反過來除掉縮放倍率,
// 螢幕上才是一般網頁的 16–18px(和 fc2-git 練習面板一樣);頂端讓開播放頁的標題列與裝置瀏海。
// 倍率只看舞台畫布(.live-stage),不含鏡頭,運鏡時字才不會跟著重排。演員在每次 render 呼叫回傳的函式。

/** 面板頂端和畫面上緣至少隔多少螢幕 px(播放頁標題列高約 48) */
const SAFE_TOP = 64
/** 有切換頁籤的演員,頂端再讓出的高度(頁籤加間距,螢幕 px) */
const TABS_SPACE = 60

/** 這個畫面寬度下網頁大小的字級(螢幕 px) */
export const webFontPx = (): number => Math.min(18, Math.max(16, 13 + window.innerWidth * 0.004))

export function webSize(root: HTMLElement): () => void {
  let watched: Element | null = null
  const fit = (): void => {
    const canvas = root.closest<HTMLElement>('.live-stage')
    if (!canvas?.offsetWidth) return
    const scale = canvas.getBoundingClientRect().width / canvas.offsetWidth
    if (!scale) return
    const size = `${(webFontPx() / scale).toFixed(2)}px`
    if (root.style.fontSize !== size) root.style.fontSize = size
    // 只有播放器鋪滿視窗上緣時才讓開標題列與瀏海;嵌在可捲動頁面裡的播放器不留(不然留白會跟著捲動位置變)。
    // 演員的位置用版面座標(offsetTop),不含鏡頭與出場動畫的位移
    const player = canvas.closest<HTMLElement>('.vp')
    const box = player?.getBoundingClientRect()
    const full = box ? Math.abs(box.top) < 2 && box.height >= window.innerHeight * 0.9 : window.scrollY < 2
    const top = canvas.getBoundingClientRect().top + root.offsetTop * scale
    const pad = full ? `max(0px, calc((env(safe-area-inset-top, 0px) + ${SAFE_TOP}px - ${top.toFixed(1)}px) / ${scale.toFixed(4)}))` : '0px'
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
