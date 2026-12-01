import { describe, expect, it } from 'vitest'
import { buildMesh, measure, toStl, type ShapeParams, type Tri } from '../../../shapes/mesh'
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

describe('檔名', () => {
  it('拿掉不能當檔名的字', () => {
    expect(safeName('作品-a/b:c', 'stl')).toBe('作品-abc.stl')
  })
})
