// liveSurface.ts — 可以直接操作的畫面(自由操作,README「自由操作」)的共通方法。
// 原則:只有操作**真的會讓畫面產生變化**時才暫停影片;按下去、點空白處、點了沒反應的地方都不打斷播放。
//
//   markLive(元素)            標成可直接操作的畫面(data-live):手勢層讓開,點擊和捲動直接到畫面上
//   takeOver(元素): boolean    元件自己知道這一下會改畫面時,改之前呼叫:請播放器暫停、把畫面交給學員。
//                             takeOver(元素, { view: true }):只是換觀看的項目(開選單),不暫停、不接手,播放照常
//                             回傳 false 表示這個播放器沒有接自由操作(畫面照舊由時間軸畫,元件不要改)
//   watchSurface(元素, 內容)   像一般網頁、元件自己不知道哪個操作有作用的畫面:使用者捲動、輸入,
//                             或點了之後內容真的變了,才自動接手
// 畫面交給學員的期間元素有 data-held:時間軸不要蓋掉學員的畫面;按播放或換位置會拿掉。

/** 元件請求接手的事件(freePress.ts 接) */
export const TAKE = 'live:take'

export function markLive(surface: HTMLElement): void {
  surface.dataset.live = ''
}

export const isHeld = (surface: HTMLElement): boolean => surface.dataset.held !== undefined

/** TAKE 事件的內容:view = 只是換觀看的項目(開選單、開關面板),不暫停、不接手;播放器收到後把 ok 設成 true 表示有接 */
export interface TakeDetail {
  view: boolean
  ok: boolean
}

export function takeOver(surface: HTMLElement, opts?: { view?: boolean }): boolean {
  const detail: TakeDetail = { view: !!opts?.view, ok: false }
  if (!isHeld(surface)) surface.dispatchEvent(new CustomEvent<TakeDetail>(TAKE, { bubbles: true, composed: true, detail }))
  return isHeld(surface) || detail.ok
}

/** 手勢層轉發給畫面的點擊(不是瀏覽器原生的,但一樣是使用者點的) */
const forwarded = new WeakSet<Event>()
export const markForwarded = (e: Event): Event => (forwarded.add(e), e)
export const isForwarded = (e: Event): boolean => forwarded.has(e)
/** 使用者做的事(腳本重播呼叫的 el.click() 不算) */
const byUser = (e: Event): boolean => e.isTrusted || forwarded.has(e)

/** 元件處理過的點擊(開關浮層、按到按鈕或連結):播放器不要再拿同一下去叫控制列 */
const handled = new WeakSet<Event>()
export const markHandled = (e: Event): void => void handled.add(e)
export const isHandled = (e: Event): boolean => handled.has(e)

/** 拖著捲動之後這麼久內的 scroll 事件算使用者捲的(腳本自己捲畫面不算) */
const SCROLL_MS = 400

type Scroller = { scrollTop: number; scrollHeight: number; clientHeight: number }
/** 這個元素在 dy 方向(正:往下,0:不分方向)還捲得動嗎 */
const room = (el: Scroller, dy: number): boolean => {
  const max = el.scrollHeight - el.clientHeight
  return max > 1 && (dy > 0 ? el.scrollTop < max - 1 : dy < 0 ? el.scrollTop > 0 : true)
}
/** 事件經過的路徑上有沒有捲得動的東西:沒有的話這一下滑動不會讓畫面變化 */
const canScroll = (e: Event, dy: number): boolean => e.composedPath().some((x) => typeof (x as Partial<Scroller>).scrollHeight === 'number' && room(x as unknown as Scroller, dy))
const KEY_DIRECTION: Record<string, number> = { ArrowUp: -1, PageUp: -1, Home: -1, ArrowDown: 1, PageDown: 1, End: 1, ' ': 1 }
const CONTROLS = 'a, button, input, select, textarea, label, summary'

/** 畫面目前的內容(元素或 shadow root) */
const markup = (content: Node): string => (content as Element | ShadowRoot).innerHTML.replace(/ class=""/g, '')

export function watchSurface(surface: HTMLElement, content: Node & EventTarget = surface, opts: { scrollOnly?: boolean } = {}): void {
  let moved = -Infinity
  let touchY: number | null = null
  const move = (e: Event, dy: number): void => {
    if (byUser(e) && canScroll(e, dy)) moved = performance.now()
  }
  const passive = { capture: true, passive: true }
  content.addEventListener('wheel', (e) => move(e, Math.sign((e as WheelEvent).deltaY || 0)), passive)
  content.addEventListener('touchstart', (e) => void (touchY = (e as TouchEvent).touches?.[0]?.clientY ?? null), passive)
  content.addEventListener(
    'touchmove',
    (e) => {
      const y = (e as TouchEvent).touches?.[0]?.clientY ?? null
      // 手指往上,內容往下捲
      const dy = y === null || touchY === null ? 0 : Math.sign(touchY - y)
      touchY = y
      move(e, dy)
    },
    passive,
  )
  content.addEventListener(
    'keydown',
    (e) => {
      const dy = KEY_DIRECTION[(e as KeyboardEvent).key]
      if (dy !== undefined) move(e, dy)
    },
    passive,
  )
  // 拖捲軸:按住拖的就是可捲的那個元素
  content.addEventListener(
    'pointermove',
    (e) => {
      const target = e.composedPath()[0] as Partial<Scroller> | undefined
      if ((e as PointerEvent).buttons && typeof target?.scrollHeight === 'number' && room(target as Scroller, 0) && byUser(e)) moved = performance.now()
    },
    passive,
  )
  content.addEventListener(
    'scroll',
    () => {
      if (performance.now() - moved < SCROLL_MS) takeOver(surface)
    },
    passive,
  )
  if (opts.scrollOnly) return
  for (const type of ['input', 'change']) content.addEventListener(type, (e) => void (byUser(e) && takeOver(surface)), true)
  /** 使用者最後一次點下去:當時的內容與時刻 */
  let before: string | null = null
  let clicked = -Infinity
  content.addEventListener(
    'click',
    (e) => {
      if (!byUser(e)) return
      clicked = performance.now()
      before = isHeld(surface) ? null : markup(content)
      const target = e.composedPath()[0] as Partial<Element> | undefined
      if (target?.closest?.(CONTROLS)) markHandled(e)
    },
    true,
  )
  // 同一次派送裡比前後的內容(頁面自己的處理已經跑完,時間軸的重畫插不進來)。不看有沒有 DOM 寫入:
  // 頁面常在每次點擊時重設同一個 class(例如關掉本來就關著的選單),那不算畫面有變
  surface.addEventListener('click', (e) => {
    if (before === null || !byUser(e)) return
    const changed = markup(content) !== before
    before = null
    if (!changed) return
    markHandled(e)
    takeOver(surface)
  })
  // <details> 在點擊派送完才展開
  content.addEventListener('toggle', () => void (performance.now() - clicked < SCROLL_MS && takeOver(surface)), true)
}
