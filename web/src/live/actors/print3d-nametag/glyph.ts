// 名字的凸字:用系統字型畫到 canvas、取成格子,再把有字的格子擠出厚度(中文不用另外下載字型)。
import { advance } from './tag'

/** 一個「字的大小」分成幾格 */
export const CELLS = 64

export type Grid = { cells: Uint8Array; width: number; height: number }

/** 格子 → 三角形(每 3 個數是一個頂點):頂面與外圍的牆。x 右、y 上,單位是格;z 0–1。原點在中心 */
export function extrude({ cells, width, height }: Grid): Float32Array {
  const out: number[] = []
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && cells[y * width + x] === 1
  const X = (x: number) => x - width / 2
  const Y = (y: number) => height / 2 - y
  const quad = (a: number[], b: number[], c: number[], d: number[]) => out.push(...a, ...b, ...c, ...a, ...c, ...d)
  /** 一排裡連續符合的段 */
  const runs = (length: number, test: (i: number) => boolean, add: (from: number, to: number) => void) => {
    for (let i = 0; i < length; i++) {
      if (!test(i)) continue
      let j = i + 1
      while (j < length && test(j)) j++
      add(i, j)
      i = j
    }
  }
  for (let y = 0; y < height; y++) {
    runs(width, (x) => at(x, y), (a, b) => quad([X(a), Y(y + 1), 1], [X(b), Y(y + 1), 1], [X(b), Y(y), 1], [X(a), Y(y), 1]))
    // 上下兩側的牆
    for (const [side, line] of [[-1, y], [1, y + 1]] as const) {
      runs(width, (x) => at(x, y) && !at(x, y + side), (a, b) => quad([X(a), Y(line), 0], [X(b), Y(line), 0], [X(b), Y(line), 1], [X(a), Y(line), 1]))
    }
  }
  for (let x = 0; x < width; x++) {
    for (const [side, line] of [[-1, x], [1, x + 1]] as const) {
      runs(height, (y) => at(x, y) && !at(x + side, y), (a, b) => quad([X(line), Y(a), 0], [X(line), Y(b), 0], [X(line), Y(b), 1], [X(line), Y(a), 1]))
    }
  }
  return new Float32Array(out)
}

/** 把名字畫成格子;每個字畫在自己的寬度裡(太寬的字壓窄),和 tag.ts 算的版面一致 */
export function rasterize(name: string): Grid | null {
  const chars = [...name]
  if (!chars.length) return null
  const widths = chars.map((c) => Math.round(advance(c) * CELLS))
  const canvas = document.createElement('canvas')
  canvas.width = widths.reduce((a, b) => a + b, 0)
  canvas.height = Math.round(CELLS * 1.2)
  const g = canvas.getContext('2d', { willReadFrequently: true })
  if (!g) return null
  g.font = `800 ${CELLS * 0.96}px -apple-system, "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  let x = 0
  chars.forEach((c, i) => {
    g.fillText(c, x + widths[i] / 2, canvas.height / 2, widths[i] * 0.96)
    x += widths[i]
  })
  const { data } = g.getImageData(0, 0, canvas.width, canvas.height)
  const cells = new Uint8Array(canvas.width * canvas.height)
  for (let i = 0; i < cells.length; i++) cells[i] = data[i * 4 + 3] > 127 ? 1 : 0
  return { cells, width: canvas.width, height: canvas.height }
}
