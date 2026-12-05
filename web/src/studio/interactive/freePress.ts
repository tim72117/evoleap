import { useEffect, useState } from 'react'
import type { Stage } from '../../live/stage'
import type { Shell } from '../../live/shell'

// 自由操作(live/README.md「自由操作」):影片舞台上的互動畫面隨時可以點,播放中也一樣。
// 點了就暫停影片,讓演員從畫面目前的狀態演學員的操作;按播放(或「恢復播放」、拖時間軸)回到講解的畫面。
// 哪些演員適用:舞台載入時標了 data-free 的(實例有 press,而且演員宣告 selfPress、演員表寫了 "free": true,或用網頁大小呈現
// props.look: "card"),以及身上有真網頁(data-live)的。舞台可能重新載入(回答互動點、倒轉),所以都在點下去的當下才找。
// 每個播放器都接這一支,課程腳本不用另外寫互動點。

export function attachFreePress(stage: Stage, root: HTMLElement, shell: () => Shell | undefined, onHeld: (held: boolean) => void): () => void {
  /** 演員身上可以直接操作的真網頁(標 data-live,例如 look: card 的瀏覽器):不用 press,點擊、捲動照網頁自己的 */
  const lives = () => [...root.querySelectorAll<HTMLElement>('[data-live]')]
  // 播放中點擊落在外殼的手勢層上,所以掛在整個播放器上
  const player = root.closest<HTMLElement>('.vp') ?? root
  // 有接自由操作的播放器,畫面上有真網頁時手勢層才讓開(live/stage.css);點到網頁以外的地方在下面轉回手勢層
  player.dataset.freePress = ''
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
  /** 點到或碰到真網頁:停下影片,畫面交給學員;按播放或換位置就收回 */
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
  const hold = (el: HTMLElement) => {
    const s = shell()
    if (!s) return
    if (s.playing) s.pause()
    el.dataset.held = ''
    if (heldAt !== null) return
    heldAt = s.time
    onHeld(true)
    const watch = () => {
      if (s.playing || s.time !== heldAt) return release()
      raf = requestAnimationFrame(watch)
    }
    raf = requestAnimationFrame(watch)
  }
  const onTouch = (e: MouseEvent) => {
    const el = liveAt(e)
    if (el && el.contains(e.target as Node)) hold(el)
  }
  /** 手勢層讓開時,點在網頁以外的地方:照原本交給手勢層(播放/暫停、叫出控制列、點兩下快轉) */
  const forward = (e: MouseEvent) => {
    const hit = player.querySelector<HTMLElement>('.vp-hit')
    if (!hit || !shell()?.playing || !(e.target instanceof Element) || !root.contains(e.target)) return
    if (!lives().some((x) => x.checkVisibility?.({ visibilityProperty: true }) ?? true)) return
    hit.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: e.clientX, clientY: e.clientY }))
  }
  const onClick = (e: MouseEvent) => {
    const tab = tabAt(e)
    if (tab) {
      e.stopPropagation()
      e.preventDefault()
      switchTab(tab.dataset.stageTab!)
      return
    }
    const page = liveAt(e)
    if (page) {
      hold(page)
      // 播放中點擊落在手勢層:這一下轉給網頁裡的元素
      if (!page.contains(e.target as Node)) {
        e.stopPropagation()
        ;(page.shadowRoot?.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.click()
      }
      return
    }
    const el = targetOf(e)
    const s = shell()
    const actor = el?.closest<HTMLElement>('.slot[data-free]')?.dataset.cast
    const steps = el && s && actor ? stage.press(actor, el.dataset.t!) : null
    if (!el || !s || !actor || !steps?.length) return forward(e)
    e.stopPropagation()
    e.preventDefault()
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
  player.addEventListener('click', onClick, true)
  player.addEventListener('pointerdown', onTouch, true)
  player.addEventListener('wheel', onTouch, true)
  return () => {
    player.removeEventListener('click', onClick, true)
    player.removeEventListener('pointerdown', onTouch, true)
    player.removeEventListener('wheel', onTouch, true)
    delete player.dataset.freePress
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
