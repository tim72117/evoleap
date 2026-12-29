// parallax:共用的視差捲動。不依賴任何其他模組:給每一層一個深度值,鏡頭移動時自然遠慢近快。
// 深度 0 = 主體層(跟著鏡頭 1:1),越大越遠,負值是前景。比例 k = FOCAL / (FOCAL + depth)。座標預設 1920×1080。

export const FOCAL = 1000
export const HORIZON = 560
export const MIN_DEPTH = -500

/** SVG / CSS matrix(a b c d e f) */
export type Matrix = [number, number, number, number, number, number]
export interface Camera {
  x: number
  y: number
  zoom: number
}
export interface View {
  w: number
  h: number
  horizon: number
}
export const VIEW: View = { w: 1920, h: 1080, horizon: HORIZON }
export const HOME: Camera = { x: VIEW.w / 2, y: VIEW.h / 2, zoom: 1 }

export const factor = (depth: number): number => FOCAL / (FOCAL + Math.max(depth, MIN_DEPTH))
/** 鏡頭推近時,遠的層放大得比較少 */
export const layerZoom = (cam: Camera, k: number): number => 1 + (cam.zoom - 1) * k

/** 背景層:圖照「鏡頭在原位時看到的樣子」畫 */
export function layerMatrix(cam: Camera, depth: number, view: View = VIEW): Matrix {
  const k = factor(depth)
  const z = layerZoom(cam, k)
  const [cx, cy] = [view.w / 2, view.h / 2]
  return [z, 0, 0, z, cx - z * (cx + (cam.x - cx) * k), cy - z * (cy + (cam.y - cy) * k)]
}

/** 立在地上的東西:座標照深度 0 的地面寫,大小與腳底高度隨深度縮放 */
export function project(cam: Camera, depth: number, view: View = VIEW): Matrix {
  const k = factor(depth)
  const z = layerZoom(cam, k)
  const [cx, cy] = [view.w / 2, view.h / 2]
  const tx = cx - z * cam.x * k
  const ty = cy + z * (view.horizon * (1 - k) - (cam.y - cy) * k - cy)
  return [z * k, 0, 0, z * k, tx, ty]
}

/** 經過矩陣 m 之後,畫面左右緣對應到原座標的哪裡 */
export const visibleX = (m: Matrix, view: View = VIEW): [number, number] => [-m[4] / m[0], (view.w - m[4]) / m[0]]

/** 循環捲動:寬 period 的圖要畫哪幾個水平位移,才能蓋滿看得到的範圍(margin = 圖超出格子的寬度) */
export function repeatOffsets(m: Matrix, period: number, margin = 0, view: View = VIEW): number[] {
  if (!(period > 0)) return [0]
  const [left, right] = visibleX(m, view)
  const first = Math.floor((left - margin) / period)
  const count = Math.min(200, Math.ceil((right + margin) / period) - first + 1)
  return Array.from({ length: Math.max(1, count) }, (_, i) => (first + i) * period)
}

/** 鏡頭跟隨:取目標最近一小段時間位置的平均,慢半拍、不頓。positionAt 要是時間的純函式 */
export function followX(positionAt: (ms: number) => number, ms: number, lag = 600): number {
  let sum = 0
  for (let i = 0; i <= 6; i++) sum += positionAt(ms - (i * lag) / 6)
  return sum / 7
}

/**
 * 給網頁或舞台演員用:root 裡帶 data-depth 的元素,呼叫回傳的函式就依鏡頭移動。
 * SVG 元素寫 transform 屬性;HTML 元素寫 style.transform(元素要疊在同一個原點、transform-origin: 0 0)。
 */
export function mountParallax(root: ParentNode, view: View = VIEW): (cam: Camera) => void {
  const layers = [...root.querySelectorAll<HTMLElement | SVGElement>('[data-depth]')]
  return (cam) => {
    for (const el of layers) {
      const m = `matrix(${layerMatrix(cam, Number(el.getAttribute('data-depth')), view).map((n) => Math.round(n * 1000) / 1000).join(', ')})`
      if ('ownerSVGElement' in el) el.setAttribute('transform', m.replace(/,/g, ''))
      else el.style.transform = m
    }
  }
}
