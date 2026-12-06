import { useEffect, useState } from 'react'
import type { Stage } from '../../live/stage'
import type { Shell } from '../../live/shell'
import { isForwarded, isHandled, markForwarded, TAKE } from '../../live/liveSurface'

// 自由操作(live/README.md「自由操作」):影片舞台上的互動畫面隨時可以點,播放中也一樣。
// 操作真的會讓畫面產生變化時才暫停影片(按下去、點沒作用的地方不打斷),讓演員從畫面目前的狀態演學員的操作;按播放(或「恢復播放」、拖時間軸)回到講解的畫面。
// 哪些演員適用:舞台載入時標了 data-free 的(實例有 press,而且演員宣告 selfPress、演員表寫了 "free": true,或用網頁大小呈現
// props.look: "card"),以及身上有可直接操作畫面(data-live,元件用 live/liveSurface.ts 請求接手)的。舞台可能重新載入(回答互動點、倒轉),所以都在點下去的當下才找。
// 每個播放器都接這一支,課程腳本不用另外寫互動點。

export function attachFreePress(stage: Stage, root: HTMLElement, shell: () => Shell | undefined, onHeld: (held: boolean) => void): () => void {
  /** 演員身上可以直接操作的真網頁(標 data-live,例如 look: card 的瀏覽器):不用 press,點擊、捲動照網頁自己的 */
  const lives = () => [...root.querySelectorAll<HTMLElement>('[data-live]')]
  // 播放中點擊落在外殼的手勢層上,所以掛在整個播放器上
  const player = root.closest<HTMLElement>('.vp') ?? root
  // 有接自由操作的播放器,畫面上有真網頁時手勢層才讓開(live/stage.css);點到網頁以外的地方在下面轉回手勢層
  player.dataset.freePress = ''
  // 整課 live(舞台標 data-all-live):整段播放都不蓋手勢層
  const allLive = root.dataset.allLive !== undefined
  if (allLive) player.dataset.allLive = ''
  let raf = 0
  /** 開始自己操作時影片停在哪裡;null 表示畫面就是腳本的畫面 */
  let heldAt: number | null = null
  const release = () => {
    const s = shell()
    cancelAnimationFrame(raf)
    if (heldAt === null || !s) return
    heldAt = null
    for (const el of lives()) delete el.dataset.held
    stage.unreact()
    stage.renderAt(s.time)
    onHeld(false)
  }
  /** 點到的可操作目標:直接點到,或隔著手勢層點到它下面的 */
  const targetOf = (e: MouseEvent): HTMLElement | null => {
    if (!(e.target instanceof Element)) return null
    const direct = root.contains(e.target)
    if (!direct && !e.target.classList.contains('vp-hit')) return null
    const under = direct ? [e.target] : document.elementsFromPoint(e.clientX, e.clientY).filter((x) => root.contains(x))
    return under[0]?.closest<HTMLElement>('.slot[data-free] [data-t]') ?? null
  }
  /** 可操作畫面裡、點的位置上的元素:包在 shadow DOM 的網頁問它的 shadowRoot,一般畫面(例如 claude-desktop)看疊在那一點的元素 */
  const innerAt = (page: HTMLElement, e: MouseEvent): Element | null =>
    page.shadowRoot ? page.shadowRoot.elementFromPoint(e.clientX, e.clientY) : (document.elementsFromPoint(e.clientX, e.clientY).find((x) => page.contains(x)) ?? null)
  /** 點在哪一個可直接操作的畫面上(直接點到,或隔著手勢層) */
  const liveAt = (e: MouseEvent): HTMLElement | null => {
    if (!(e.target instanceof Element)) return null
    const live = lives()
    const direct = live.find((x) => x === e.target || x.contains(e.target as Node))
    if (direct) return direct
    if (!e.target.classList.contains('vp-hit')) return null
    return document.elementsFromPoint(e.clientX, e.clientY).map((x) => live.find((l) => l === x)).find(Boolean) ?? null
  }
  /** 點到的切換頁籤(演員表的 tab):直接點到,或隔著手勢層點到 */
  const tabAt = (e: MouseEvent): HTMLElement | null => {
    if (!(e.target instanceof Element)) return null
    if (root.contains(e.target)) return e.target.closest<HTMLElement>('[data-stage-tab]')
    if (!e.target.classList.contains('vp-hit')) return null
    const under = document.elementsFromPoint(e.clientX, e.clientY).find((x) => root.contains(x))
    return under?.closest<HTMLElement>('[data-stage-tab]') ?? null
  }
  /** 停下影片改看另一個畫面;按播放或換位置就回到腳本的畫面 */
  const switchTab = (id: string) => {
    const s = shell()
    if (!s) return
    if (s.playing) s.pause()
    cancelAnimationFrame(raf)
    stage.peek(id)
    heldAt = s.time
    onHeld(true)
    const watch = () => {
      if (s.playing || s.time !== heldAt) return release()
      raf = requestAnimationFrame(watch)
    }
    raf = requestAnimationFrame(watch)
  }
  /** 畫面要變了(元件用 live/liveSurface.ts 的 takeOver 請求):停下影片,交給學員;按播放或換位置就收回 */
  const hold = (el: HTMLElement) => {
    const s = shell()
    if (!s) return
    // 先標 data-held 再暫停:暫停會馬上重畫一次,不先標的話畫面(例如學員剛捲的位置)會被時間軸蓋掉
    el.dataset.held = ''
    if (s.playing) s.pause()
    if (heldAt !== null) return
    heldAt = s.time
    onHeld(true)
    const watch = () => {
      if (s.playing || s.time !== heldAt) return release()
      raf = requestAnimationFrame(watch)
    }
    raf = requestAnimationFrame(watch)
  }
  const onTake = (e: Event) => {
    const el = (e.target as Element).closest?.<HTMLElement>('[data-live]')
    if (el && root.contains(el)) hold(el)
  }
  /** 舞台外圍(畫布與左右留白) */
  const isSurround = (el: Element): boolean => el === player || el.classList.contains('vp-canvas') || el.classList.contains('vp-stage')
  /** 轉給手勢層的點擊:自己的 onClick 不能再攔回來(同一個位置此時可能已經是剛打開的選單,會變成替學員又點一下) */
  const toHit = new WeakSet<Event>()
  /** 手勢層讓開時,點在網頁以外的地方:照原本交給手勢層(播放/暫停、叫出控制列、點兩下快轉) */
  const forward = (e: MouseEvent) => {
    const hit = player.querySelector<HTMLElement>('.vp-hit')
    if (!hit || !shell()?.playing || !(e.target instanceof Element)) return
    // 手勢層讓開時,點到舞台(整課 live 時也包括舞台外圍的畫布)的空白處
    if (!root.contains(e.target) && !(allLive && isSurround(e.target))) return
    if (!allLive && !lives().some((x) => x.checkVisibility?.({ visibilityProperty: true }) ?? true)) return
    const copy = new MouseEvent('click', { bubbles: true, clientX: e.clientX, clientY: e.clientY })
    toHit.add(copy)
    hit.dispatchEvent(copy)
  }
  const onClick = (e: MouseEvent) => {
    if (toHit.has(e)) return
    const tab = tabAt(e)
    // 點目前這一個頁籤畫面不會變:不打斷
    if (tab && tab.getAttribute('aria-selected') !== 'true') {
      e.stopPropagation()
      e.preventDefault()
      switchTab(tab.dataset.stageTab!)
      return
    }
    const page = liveAt(e)
    if (page && !page.contains(e.target as Node)) {
      // 播放中點擊落在手勢層:轉給畫面裡的元素;它沒有因此接手(畫面沒變)就照一般的點擊
      e.stopPropagation()
      const copy = markForwarded(new MouseEvent('click', { bubbles: true, composed: true, cancelable: true, clientX: e.clientX, clientY: e.clientY }))
      innerAt(page, e)?.dispatchEvent(copy)
      return isHandled(copy) ? undefined : showControls(e)
    }
    const el = targetOf(e)
    const s = shell()
    const actor = el?.closest<HTMLElement>('.slot[data-free]')?.dataset.cast
    const steps = el && s && actor ? stage.press(actor, el.dataset.t!) : null
    // 可直接操作的畫面上的點擊交給元件自己決定要不要接手(沒接手的在 afterClick 照一般點擊)
    if (!el || !s || !actor || !steps?.length) return page ? undefined : forward(e)
    e.stopPropagation()
    e.preventDefault()
    // 單純點選觀看(演員說不用停,例如切分頁、選取):影片照常播放,這一下的結果疊在畫面上
    if (!stage.interrupts(actor, steps.map((x) => ({ ...x, on: actor })))) {
      const quick = stage.react(steps.map((x) => ({ ...x, on: actor })), { fromFrame: true })
      const began = performance.now()
      const tickQuick = (now: number) => {
        const ms = Math.min(quick.duration, now - began)
        stage.reactAt(quick.id, ms)
        if (ms < quick.duration) requestAnimationFrame(tickQuick)
      }
      requestAnimationFrame(tickQuick)
      return
    }
    if (s.playing) s.pause()
    cancelAnimationFrame(raf)
    // 第一下接在畫面目前的狀態上,之後接在上一下的結果上
    const run = stage.react(steps.map((x) => ({ ...x, on: actor })), { fromFrame: true })
    heldAt = s.time
    onHeld(true)
    const began = performance.now()
    const tick = (now: number) => {
      if (s.playing || s.time !== heldAt) return release()
      const ms = Math.min(run.duration, now - began)
      stage.reactAt(run.id, ms)
      // 演完後繼續看著:一播放或換位置就還原
      raf = requestAnimationFrame(ms < run.duration ? tick : watch)
    }
    const watch = () => {
      if (s.playing || s.time !== heldAt) return release()
      raf = requestAnimationFrame(watch)
    }
    raf = requestAnimationFrame(tick)
  }
  /** 觸控裝置:點一下只是叫出控制列;滑鼠點畫面在有些播放器是播放/暫停,可操作畫面上不轉(畫面沒變就不打斷) */
  const showControls = (e: MouseEvent) => {
    if (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) forward(e)
  }
  /** 點在可操作畫面上、但沒有讓畫面變化(元件沒接手,影片還在播):照一般點擊(叫出控制列) */
  const afterClick = (e: MouseEvent) => {
    if (!isForwarded(e) && !isHandled(e) && e.target instanceof Element && lives().some((x) => x.contains(e.target as Node))) showControls(e)
  }
  /** 整課 live 沒有手勢層:雙擊畫面(不是按鈕)照樣交給它(桌機是全螢幕) */
  const onDouble = (e: MouseEvent) => {
    const hit = player.querySelector<HTMLElement>('.vp-hit')
    if (!allLive || !hit || !(e.target instanceof Element) || !(root.contains(e.target) || isSurround(e.target))) return
    if ((e.composedPath()[0] as Element).closest?.('a, button, input, select, textarea')) return
    hit.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY }))
  }
  player.addEventListener('dblclick', onDouble)
  player.addEventListener('click', onClick, true)
  player.addEventListener('click', afterClick)
  player.addEventListener(TAKE, onTake)
  return () => {
    player.removeEventListener('dblclick', onDouble)
    player.removeEventListener('click', onClick, true)
    player.removeEventListener('click', afterClick)
    player.removeEventListener(TAKE, onTake)
    delete player.dataset.freePress
    delete player.dataset.allLive
    release()
  }
}

/** 回傳學員是不是正在自己操作(影片畫面和播放進度不同步) */
export function useFreePress(host: { stage: Stage; root: HTMLElement } | null, shell: () => Shell | undefined, ready: boolean): boolean {
  const [held, setHeld] = useState(false)
  useEffect(() => {
    if (!ready || !host) return
    return attachFreePress(host.stage, host.root, shell, setHeld)
  }, [host, shell, ready])
  return held
}
