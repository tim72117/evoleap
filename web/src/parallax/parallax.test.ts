import { describe, expect, it } from 'vitest'
import { followX, HOME, layerMatrix, mountParallax, repeatOffsets, visibleX } from './parallax.ts'

describe('parallax', () => {
  it('遠的層移得少、前景移得多', () => {
    const cam = { x: 1160, y: 540, zoom: 1 }
    const shift = (depth: number) => -layerMatrix(cam, depth)[4]
    expect(shift(0)).toBeCloseTo(200)
    expect(shift(1000)).toBeCloseTo(100)
    expect(shift(-500)).toBeCloseTo(400)
  })
  it('循環捲動:鏡頭走多遠都蓋得滿', () => {
    for (const x of [960, 5000, 123456, -9000]) {
      const m = layerMatrix({ ...HOME, x }, 300)
      const offsets = repeatOffsets(m, 500)
      const [left, right] = visibleX(m)
      expect(offsets[0]).toBeLessThanOrEqual(left)
      expect(offsets.at(-1)! + 500).toBeGreaterThanOrEqual(right)
      expect(offsets.length).toBeLessThan(8)
    }
  })
  it('跟隨慢半拍;DOM 輔助依元素種類寫 transform', () => {
    expect(followX((t) => t, 1000)).toBeCloseTo(700)
    const svg = { attrs: {} as Record<string, string>, ownerSVGElement: {}, getAttribute: () => '1000', setAttribute(k: string, v: string) { this.attrs[k] = v } }
    const div = { style: { transform: '' }, getAttribute: () => '0' }
    mountParallax({ querySelectorAll: () => [svg, div] } as unknown as ParentNode)({ x: 1160, y: 540, zoom: 1 })
    expect(svg.attrs.transform).toBe('matrix(1 0 0 1 -100 0)')
    expect(div.style.transform).toBe('matrix(1, 0, 0, 1, -200, 0)')
  })
})
