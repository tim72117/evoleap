// 即時腳本的截圖(MCP 的 live_screenshot):把舞台上 svg 演員的畫板畫成 PNG,讓 AI 看得到自己畫的東西。
// 做法:把每個 .sv-board 的 SVG 序列化(CSS 的 transform 已寫在元素的 style 上,只要補上演員樣式表裡必要的幾條),
// 交給 <img> 解碼再畫進 canvas。不需要額外的函式庫;限制:只截得到 svg 演員,其他演員(HTML 畫的)不會出現在圖裡。

import { liveApi } from './liveScript'

const MAX_WIDTH = 1280

/** 序列化好、等著畫成圖的一塊畫板(位置相對於所有畫板的聯集) */
export interface BoardShot {
  x: number
  y: number
  w: number
  h: number
  svg: string
  /** 有效不透明度(0–1,淡入淡出中小於 1);沒有就是 1 */
  alpha?: number
}

const STYLE = '*{transform-box:fill-box}text{font-family:"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif}'

/** 同步序列化舞台上目前的 svg 畫板(要在舞台畫到想截的時間之後、再畫回去之前呼叫) */
export function serializeBoards(stageEl: HTMLElement): BoardShot[] {
  // 只畫看得見的畫板:未 show、已退場(visibility:hidden、opacity:0、data-place-show='off')的演員不進圖;淡入淡出中的以有效不透明度畫
  const seen = [...stageEl.querySelectorAll<SVGSVGElement>('.A-svg svg.sv-board')]
    .map((b) => ({ b, alpha: visibleAlpha(b) }))
    .filter((x) => x.alpha > 0)
  const boards = seen.map((x) => x.b)
  if (!boards.length) throw new Error('目前舞台上沒有看得見的 svg 演員可以截圖(目前只截得到 svg 演員的畫面;未登場或已退場的演員不會畫進圖裡)')
  const rects = boards.map((b) => b.getBoundingClientRect())
  const left = Math.min(...rects.map((r) => r.left))
  const top = Math.min(...rects.map((r) => r.top))
  return boards.map((b, i) => {
    const r = rects[i]
    const clone = b.cloneNode(true) as SVGSVGElement
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    clone.setAttribute('width', String(Math.round(r.width)))
    clone.setAttribute('height', String(Math.round(r.height)))
    clone.insertAdjacentHTML('afterbegin', `<style>${STYLE}</style>`)
    return { x: r.left - left, y: r.top - top, w: r.width, h: r.height, svg: new XMLSerializer().serializeToString(clone), alpha: seen[i].alpha }
  })
}

/** 畫板目前的可見程度:0 = 看不見(隱藏、透明、退場、尺寸 0),否則是 slot 以內各層不透明度的乘積 */
export function visibleAlpha(board: Element): number {
  const slot = board.closest<HTMLElement>('.slot') ?? (board as HTMLElement)
  if (slot.dataset.placeShow === 'off') return 0
  const supported = typeof board.checkVisibility === 'function'
  if (supported && !board.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return 0
  let alpha = 1
  for (let el: Element | null = board; el; el = el === slot ? null : el.parentElement) {
    const cs = getComputedStyle(el)
    if (!supported && (cs.visibility === 'hidden' || cs.display === 'none')) return 0
    const o = parseFloat(cs.opacity)
    if (Number.isFinite(o)) alpha *= o
  }
  // 不支援 checkVisibility 時,祖先(slot 以上)的 opacity/visibility 也要看
  for (let el = slot.parentElement; el && !supported; el = el.parentElement) {
    const cs = getComputedStyle(el)
    if (cs.visibility === 'hidden' || cs.display === 'none') return 0
    const o = parseFloat(cs.opacity)
    if (Number.isFinite(o)) alpha *= o
  }
  return alpha
}

const load = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('svg 畫不成圖(內容可能不合法)'))
    img.src = src
  })

/** 把序列化好的畫板疊成一張 PNG,回傳 base64(不含前綴)與尺寸 */
export async function rasterize(shots: BoardShot[]): Promise<{ image: string; width: number; height: number }> {
  const w = Math.max(...shots.map((s) => s.x + s.w))
  const h = Math.max(...shots.map((s) => s.y + s.h))
  const scale = Math.min(2, MAX_WIDTH / w)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(w * scale))
  canvas.height = Math.max(1, Math.round(h * scale))
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  for (const s of shots) {
    const img = await load(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(s.svg)}`)
    ctx.globalAlpha = s.alpha ?? 1
    ctx.drawImage(img, s.x * scale, s.y * scale, s.w * scale, s.h * scale)
  }
  ctx.globalAlpha = 1
  return { image: canvas.toDataURL('image/png').split(',')[1], width: canvas.width, height: canvas.height }
}

/** 把結果交回後端(等著的 MCP 工具會收到) */
export async function deliverCapture(id: string, body: Record<string, unknown>): Promise<void> {
  try {
    await fetch(liveApi(`/api/live-script/capture/${encodeURIComponent(id)}`), {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    // 網路錯誤:後端等到逾時會回報
  }
}
