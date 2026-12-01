import { describe, expect, it } from 'vitest'
import { buildMesh, measure, toStl, type ShapeParams, type Tri } from '../../../shapes/mesh'
import type { Grid } from '../print3d-nametag/glyph'
import { tagSolid } from '../print3d-nametag/solid'
import * as tag from '../print3d-nametag/tag'
import { safeName } from './files'
import { SHAPES, SLIDERS, initState } from './shape'
import { solidMesh } from './solid'

/** 寫成 STL 再讀回來(float32),每條邊要剛好兩個面、方向相反 */
function checkStl(tris: Tri[]) {
  const dv = new DataView(toStl(tris))
  const n = dv.getUint32(80, true)
  const edges = new Map<string, number>()
  let volume = 0
  let floor = Infinity
  for (let i = 0; i < n; i++) {
    const v = [0, 1, 2].map((j) => [0, 1, 2].map((k) => dv.getFloat32(84 + i * 50 + 12 + j * 12 + k * 4, true)))
    const [a, b, c] = v
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6
    const keys = v.map((p) => p.map((q) => q.toFixed(4)).join(','))
    for (let j = 0; j < 3; j++) {
      const key = `${keys[j]}>${keys[(j + 1) % 3]}`
      edges.set(key, (edges.get(key) ?? 0) + 1)
      floor = Math.min(floor, v[j][2])
    }
  }
  let bad = 0
  for (const [key, count] of edges) {
    const [from, to] = key.split('>')
    if (count !== 1 || edges.get(`${to}>${from}`) !== 1) bad++
  }
  return { bad, volume, floor }
}

describe('匯出 STL:造形', () => {
  it('每種形狀、最小最大值、實心與挖空都封閉,法向朝外、底面在 z=0', () => {
    for (const kind of SHAPES) {
      for (const end of ['min', 'max'] as const) {
        for (const wall of [0, 1, 5]) {
          const p = { ...initState({ shape: kind }).p, wall, scale: end === 'max' ? 2 : 0.5 } as ShapeParams
          for (const r of SLIDERS[kind]) p[r.key] = r[end]
          const { bad, volume, floor } = checkStl(solidMesh(p))
          const where = `${kind} ${end} wall ${wall}`
          expect(bad, where).toBe(0)
          expect(volume, where).toBeGreaterThan(0)
          expect(floor, where).toBe(0)
        }
      }
    }
  })

  it('外形和原本的一樣;方塊挖空的壁厚四面都是標示值', () => {
    const p = { ...initState({}).p, wall: 2 }
    const mesh = solidMesh(p)
    expect(measure(mesh).size).toEqual(measure(buildMesh(p)).size)
    // 40×25×30,壁 2、底 2
    expect(measure(mesh).volume).toBeCloseTo(40 * 25 * 30 - 36 * 21 * 28, 6)
  })
})

/** 假的字形:有斜角相碰的格子 */
const grid: Grid = { width: 4, height: 3, cells: new Uint8Array([1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1]) }

describe('匯出 STL:名牌', () => {
  it('每種外形和孔的位置都封閉;尺寸是版面的寬深、高 4.6', () => {
    for (const shape of tag.TAGS) {
      for (const side of tag.SIDES) {
        for (const inset of [0.5, 6]) {
          const design = { name: '王小明', tag: shape, side, inset, size: 8 }
          const tris = tagSolid(design, grid)
          const { bad, volume, floor } = checkStl(tris)
          expect([bad, floor], `${shape} ${side} ${inset}`).toEqual([0, 0])
          expect(volume).toBeGreaterThan(0)
          const { width, depth } = tag.layoutOf(design)
          const [w, d, h] = measure(tris).size
          expect(w).toBeCloseTo(width, 1)
          expect(d).toBeCloseTo(depth, 1)
          expect(h).toBeCloseTo(4.6, 6)
        }
      }
    }
  })

  it('掛繩孔穿透:底板體積是外框扣掉洞', () => {
    const design = { name: '', tag: 'rect' as const, side: 'left' as const, inset: 2.5, size: 8 }
    const { width, depth } = tag.layoutOf(design)
    const hole = (48 / 2) * tag.HOLE_R ** 2 * Math.sin((Math.PI * 2) / 48)
    expect(measure(tagSolid(design, null)).volume).toBeCloseTo((width * depth - hole) * 3, 4)
  })
})

describe('名牌的 STL 存檔、列印選檔', () => {
  const made = tag.initState({ name: '王小明', tag: 'circle', size: 9, side: 'top', inset: 3.5 })
  const stl = () => tag.stampStl(toStl(tagSolid(made, grid)), made)

  it('做吊牌存 STL,列印時選它,印的是檔案裡的設計', () => {
    const opened = tag.openWork(stl())
    expect(opened.message).toBe('打開了「王小明的吊牌」。')
    // 沒裝料、或只點按鈕沒選檔案:不算
    expect(tag.pressSteps(tag.initState({}), opened.press)).toBeNull()
    const loaded = tag.applyStep(tag.initState({}), 'load', {})
    expect(tag.pressSteps(loaded, 'file')).toBeNull()
    const st = tag.applyStep(loaded, 'file', tag.pressSteps(loaded, opened.press)![0] as never)
    expect([st.name, st.tag, st.size, st.side, st.inset]).toEqual(['王小明', 'circle', 9, 'top', 3.5])
    expect([st.loaded, st.filed, st.printed]).toEqual([true, true, false])
  })

  it('別的 STL、不完整的檔案:中文提示', () => {
    expect(() => tag.openWork(toStl(tagSolid(made, grid)))).toThrow('不是在這裡存的')
    expect(() => tag.openWork(new ArrayBuffer(3))).toThrow('不是在這裡存的')
    expect(() => tag.openWork(stl().slice(0, 200))).toThrow('不完整')
    const odd = tag.readDesign({ name: '很長很長的名字', size: 99, inset: 'a', tag: 'x' })
    expect(odd.clamped).toBe(true)
    expect([odd.design.name, odd.design.size, odd.design.inset, odd.design.tag]).toEqual(['很長很', 12, 2.5, 'round'])
  })

  it('檔名', () => {
    expect(safeName('名牌吊飾-a/b:c', 'stl')).toBe('名牌吊飾-abc.stl')
  })
})
