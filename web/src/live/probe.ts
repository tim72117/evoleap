// 「畫面測試」的框與游標:疊在網頁預覽上,只在操作的元素穿透遮罩。then-now 內嵌預覽時自己畫;預覽是獨立的 browser 演員時由 browser 依訊號畫。
import { kit } from './kit'
import './probe.css'

/** 畫面上正在測哪裡:游標移到 at(網頁裡 data-v 的名稱,或 "bar" = 網址列),state 是移動中、通過、失敗 */
export type Probe = { at: string; state: 'move' | 'pass' | 'fail'; part: number; /** agent:發光的游標,掛名牌;script:自動腳本,沒有游標只框住目標 */ who?: 'agent' | 'script' }

/** 預覽交給獨立 browser 演員時的訊號(editor、then-now 回報,browser 接收):要顯示的網頁版本 {site}、測試游標(Probe 或 null) */
export const PAGE_SIGNAL = 'preview:page'
export const PROBE_SIGNAL = 'preview:probe'

/** 一輪畫面測試:依序在網頁上點 items(at 是 data-v 名稱;沒寫 at 的項目網頁上沒有東西可框),每項 each 毫秒 */
export interface ProbeRun {
  items: readonly { at?: string; ok: boolean }[]
  each: number
  /** true:停在第一個失敗那一項 */
  stopOnFail?: boolean
}

/** 跑一輪測試、從開始過了 t 毫秒時的游標;跑完停在失敗的地方(全過就收掉) */
export function probeAt(run: ProbeRun, t: number): Probe | null {
  if (t < 0) return null
  const failed = run.items.findIndex((x) => !x.ok)
  const last = run.stopOnFail && failed >= 0 ? failed : run.items.length - 1
  const i = Math.floor(t / run.each)
  if (i > last) return failed >= 0 && run.items[failed].at ? { at: run.items[failed].at!, state: 'fail', part: 1 } : null
  const part = (t - i * run.each) / run.each
  const at = run.items[i].at
  return at ? { at, state: part < 0.6 ? 'move' : run.items[i].ok ? 'pass' : 'fail', part } : null
}

export interface ProbeLayerOptions {
  /** 目標元素(要在 host 裡、是 host 的 offsetParent 後代);找不到回 null */
  find(at: string): HTMLElement | null | undefined
  /** 瀏覽器視窗:遮罩只蓋在它上面(視窗外的留白、陰影不蓋) */
  window(): HTMLElement | null
}

/** host 要是定位元素(框與遮罩以它的左上角為原點) */
export function createProbeLayer(host: HTMLElement, opts: ProbeLayerOptions): (probe: Probe | null) => void {
  const box = document.createElement('div')
  box.className = 'lp-probe'
  box.hidden = true
  box.innerHTML = '<span class="lp-pointer"><i class="lp-ring"></i><i class="lp-arrow"></i></span><span class="lp-verdict"></span>'
  // AI Agent 測試:遮罩蓋住預覽,只在正在操作的地方穿透(共通的 kit.spotlightLayer);放在游標框之前,游標在遮罩上面
  const spot = kit.spotlightLayer(host)
  host.appendChild(box)
  // 用 offset 量在預覽框裡的位置(舞台整張縮放時也正確;不含捲動)
  const offsetIn = (el: HTMLElement): { x: number; y: number } => {
    let x = 0
    let y = 0
    for (let e: HTMLElement | null = el; e && e !== host; e = e.offsetParent as HTMLElement | null) {
      x += e.offsetLeft
      y += e.offsetTop
    }
    return { x, y }
  }
  return (probe) => {
    const el = probe ? (opts.find(probe.at) ?? null) : null
    box.hidden = !el
    if (!el || !probe) {
      spot.show(null)
      return
    }
    const { x, y } = offsetIn(el)
    const win = opts.window()
    const wp = win ? offsetIn(win) : null
    spot.show(probe.who === 'agent' ? { x, y, w: el.offsetWidth, h: el.offsetHeight } : null, win && wp ? { x: wp.x, y: wp.y, w: win.offsetWidth, h: win.offsetHeight, radius: parseFloat(getComputedStyle(win).borderTopLeftRadius) || 0 } : undefined)
    Object.assign(box.style, { left: `${x}px`, top: `${y}px`, width: `${el.offsetWidth}px`, height: `${el.offsetHeight}px` })
    box.dataset.s = probe.state
    box.dataset.who = probe.who ?? 'you'
    box.querySelector('.lp-verdict')!.textContent = probe.state === 'fail' ? '✗' : probe.state === 'pass' ? '✓' : ''
    // 游標從框外滑進來,到了點一下
    const p = kit.ease.outCubic(Math.min(1, probe.part / 0.5))
    const pointer = box.querySelector<HTMLElement>('.lp-pointer')!
    pointer.style.transform = `translate(${((1 - p) * 60).toFixed(1)}px, ${((1 - p) * 40).toFixed(1)}px) scale(${probe.part > 0.5 && probe.part < 0.65 ? 0.8 : 1})`
    // 點下去的光圈:依時間算(不用 CSS 動畫)
    const ripple = Math.min(1, Math.max(0, (probe.part - 0.5) / 0.4))
    const ring = box.querySelector<HTMLElement>('.lp-ring')!
    ring.style.transform = `scale(${(0.4 + ripple * 1.8).toFixed(2)})`
    ring.style.opacity = ripple > 0 && ripple < 1 ? (1 - ripple).toFixed(2) : '0'
  }
}
