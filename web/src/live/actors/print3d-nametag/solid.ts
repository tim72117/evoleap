// 名牌吊飾的列印網格(匯出 STL 用):單位 mm、Z 朝上、底面在 z=0,尺寸和畫面標示同一套版面(tag.ts)。
// 底板是一個封閉的實體(掛繩孔真的穿透);凸字是另外的封閉實體,往下埋進底板 SINK,切片軟體會把兩者併在一起。
import * as THREE from 'three'
import type { Tri, Vec } from '../../../shapes/mesh'
import { CELLS, type Grid } from './glyph'
import { BASE, HOLE_R, RAISE, layoutOf, type Design, type TagShape } from './tag'

const SINK = 0.2
type Point = [number, number]

/** 外框(逆時針),和畫面上的底板同樣的形狀 */
function outline(tag: TagShape, width: number, depth: number): Point[] {
  const [w, d] = [width / 2, depth / 2]
  const arc = (cx: number, cy: number, r: number, from: number, sweep: number, n: number): Point[] =>
    [...Array(n)].map((_, i) => {
      const a = from + (sweep * i) / (n - 1)
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
    })
  if (tag === 'circle') return arc(0, 0, w, 0, (Math.PI * 2 * 95) / 96, 96)
  if (tag === 'rect') return [[-w, -d], [w, -d], [w, d], [-w, d]]
  const r = Math.min(6, d)
  const q = Math.PI / 2
  const all = [...arc(w - r, -d + r, r, -q, q, 13), ...arc(w - r, d - r, r, 0, q, 13), ...arc(-w + r, d - r, r, q, q, 13), ...arc(-w + r, -d + r, r, Math.PI, q, 13)]
  // 圓角剛好佔滿整個短邊時,兩段弧的端點重疊
  return all.filter((p, i) => {
    const next = all[(i + 1) % all.length]
    return Math.hypot(p[0] - next[0], p[1] - next[1]) > 1e-4
  })
}

/** 有洞的多邊形擠成實體 */
function prism(contour: Point[], hole: Point[], height: number, tris: Tri[]) {
  const all = [...contour, ...hole]
  const vec = (list: Point[]) => list.map(([x, y]) => new THREE.Vector2(x, y))
  const at = (i: number, z: number): Vec => [all[i][0], all[i][1], z]
  for (let [a, b, c] of THREE.ShapeUtils.triangulateShape(vec(contour), [vec(hole)])) {
    const turn = (all[b][0] - all[a][0]) * (all[c][1] - all[a][1]) - (all[b][1] - all[a][1]) * (all[c][0] - all[a][0])
    if (turn < 0) [b, c] = [c, b]
    tris.push([at(a, height), at(b, height), at(c, height)], [at(a, 0), at(c, 0), at(b, 0)])
  }
  // 外框逆時針、洞順時針:同一個寫法,牆面都朝外
  for (const [start, length] of [[0, contour.length], [contour.length, hole.length]]) {
    for (let i = 0; i < length; i++) {
      const a = start + i
      const b = start + ((i + 1) % length)
      tris.push([at(a, 0), at(b, 0), at(b, height)], [at(a, 0), at(b, height), at(a, height)])
    }
  }
}

/** 只用斜角相碰的兩格會讓一條邊接到四個面:補一格讓它們真的連起來 */
export function joinDiagonals({ cells, width, height }: Grid): Grid {
  const out = cells.slice()
  for (let again = true; again; ) {
    again = false
    for (let y = 0; y + 1 < height; y++) {
      for (let x = 0; x + 1 < width; x++) {
        const i = y * width + x
        const [a, b, c, d] = [out[i], out[i + 1], out[i + width], out[i + width + 1]]
        if (a && d && !b && !c) {
          out[i + 1] = 1
          again = true
        } else if (b && c && !a && !d) {
          out[i] = 1
          again = true
        }
      }
    }
  }
  return { cells: out, width, height }
}

/** 有字的格子擠成封閉實體;一格一片面,邊和邊才接得起來。unit 是一格幾 mm,center 是格子中心要放的位置 */
function letters(grid: Grid, unit: number, center: Point, z0: number, z1: number, tris: Tri[]) {
  const { cells, width, height } = joinDiagonals(grid)
  const filled = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && cells[y * width + x] === 1
  const X = (x: number) => center[0] + (x - width / 2) * unit
  const Y = (y: number) => center[1] + (height / 2 - y) * unit
  const quad = (a: Vec, b: Vec, c: Vec, d: Vec) => tris.push([a, b, c], [a, c, d])
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!filled(x, y)) continue
      const [l, r, near, far] = [X(x), X(x + 1), Y(y + 1), Y(y)]
      quad([l, near, z1], [r, near, z1], [r, far, z1], [l, far, z1])
      quad([l, near, z0], [l, far, z0], [r, far, z0], [r, near, z0])
      if (!filled(x, y + 1)) quad([l, near, z0], [r, near, z0], [r, near, z1], [l, near, z1])
      if (!filled(x, y - 1)) quad([r, far, z0], [l, far, z0], [l, far, z1], [r, far, z1])
      if (!filled(x - 1, y)) quad([l, far, z0], [l, near, z0], [l, near, z1], [l, far, z1])
      if (!filled(x + 1, y)) quad([r, near, z0], [r, far, z0], [r, far, z1], [r, near, z1])
    }
  }
}

/** grid 是名字的字形格子(glyph.ts 的 rasterize);沒有名字傳 null */
export function tagSolid(design: Design, grid: Grid | null): Tri[] {
  const { width, depth, hole, text } = layoutOf(design)
  const tris: Tri[] = []
  const ring: Point[] = [...Array(48)].map((_, i) => {
    const a = (-Math.PI * 2 * i) / 48
    return [hole[0] + HOLE_R * Math.cos(a), hole[1] + HOLE_R * Math.sin(a)]
  })
  prism(outline(design.tag, width, depth), ring, BASE, tris)
  if (grid) letters(grid, design.size / CELLS, text, BASE - SINK, BASE + RAISE, tris)
  return tris
}
