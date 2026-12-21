// shell.ts — browser 演員的視窗外框(紅黃綠、分頁、重新整理、網址列、內容區)。browser 演員自己畫網頁時用它,
// 別的演員要畫瀏覽器時掛載 browser 演員的外框模式(actor.ts 的 openBrowserShell),內容放進內容區。樣式在 actor.css。
import { FLAT } from '../../flatStage'
import { webFontPx } from '../../webSize'

export interface ShellSpec {
  /** 放進內容區(.bw-view)的 HTML */
  body: string
  /** 網址列裡的 HTML(文字要自己 esc);沒寫就空白 */
  url?: string
  /** 分頁標籤裡的 HTML;沒寫就沒有分頁標籤 */
  tab?: string
  /** 畫重新整理鈕(.bw-reload) */
  reload?: boolean
  /** 網址列右邊多放的 HTML(按鈕) */
  extra?: string
}

export interface Shell {
  window: HTMLElement
  bar: HTMLElement
  view: HTMLElement
  url: HTMLElement
  tab: HTMLElement | null
  reload: HTMLElement | null
  /** 每次 render 呼叫:外框列在畫面上維持一般網頁的字級(和 look: card 的瀏覽器一樣大),不跟舞台縮放 */
  fit(): void
}

const RELOAD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12a7 7 0 1 1-2.05-4.95M19 4v4h-4"/></svg>'

export const chromeHtml = (s: ShellSpec): string =>
  `<div class="bw-window"><div class="bw-screen"><div class="bw-bar"><span class="light red"></span><span class="light yellow"></span><span class="light green"></span>` +
  (s.tab === undefined ? '' : `<div class="bw-tab">${s.tab}</div>`) +
  (s.reload ? `<span class="bw-reload">${RELOAD}</span>` : '') +
  `<div class="bw-url">${s.url ?? ''}</div>${s.extra ?? ''}</div><div class="bw-view">${s.body}</div></div></div>`

/** 在 host 裡掛一個瀏覽器外框(給別的演員用;host 要是那位演員自己版面裡的一個元素) */
export function mountShell(host: HTMLElement, spec: ShellSpec): Shell {
  host.classList.add('A-browser', 'card', 'shell')
  host.innerHTML = chromeHtml(spec)
  // 只找自己這層外框(內容區裡可能再放 browser 演員)
  const window_ = host.querySelector<HTMLElement>(':scope > .bw-window')!
  const bar = window_.querySelector<HTMLElement>(':scope > .bw-screen > .bw-bar')!
  return {
    window: window_,
    bar,
    view: window_.querySelector<HTMLElement>(':scope > .bw-screen > .bw-view')!,
    url: bar.querySelector<HTMLElement>(':scope > .bw-url')!,
    tab: bar.querySelector<HTMLElement>(':scope > .bw-tab'),
    reload: bar.querySelector<HTMLElement>(':scope > .bw-reload'),
    fit() {
      const canvas = host.closest<HTMLElement>('.live-stage')
      if (!canvas?.offsetWidth) return
      const scale = host.closest('[data-fs-safe]') ? 0 : canvas.getBoundingClientRect().width / canvas.offsetWidth
      const size = scale ? `${(webFontPx() / scale).toFixed(2)}px` : `${FLAT.fontPx}px`
      if (bar.style.fontSize !== size) bar.style.fontSize = size
    },
  }
}
