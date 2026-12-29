import { describe, expect, it } from 'vitest'
import actor from './actor'

const draw = (shape: Record<string, unknown>) => actor.init!({ shapes: [{ id: 's', ...shape }] }) as { shapes: Record<string, { attrs: Record<string, unknown> }> }
const attrs = (shape: Record<string, unknown>) => draw(shape).shapes.s.attrs

describe('svg 演員:標準 SVG 屬性名稱', () => {
  it('rect 的 width、height 等同 w、h', () => {
    const a = attrs({ type: 'rect', x: 1, y: 2, width: 30, height: 40 })
    expect(a.w).toBe(30)
    expect(a.h).toBe(40)
  })
  it('舊簡寫仍可用', () => {
    const a = attrs({ type: 'rect', x: 1, y: 2, w: 30, h: 40, strokeWidth: 2, dash: '4 2' })
    expect(a.w).toBe(30)
    expect(a.strokeWidth).toBe(2)
    expect(a.dash).toBe('4 2')
  })
  it('連字號的標準名稱', () => {
    const a = attrs({ type: 'line', x1: 0, y1: 0, x2: 9, y2: 9, 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-dasharray': '8 6', class: 'a b' })
    expect(a.strokeWidth).toBe(3)
    expect(a.linecap).toBe('round')
    expect(a.dash).toBe('8 6')
    expect(a.cls).toBe('a b')
  })
  it('text 的 font-size、font-weight(bold、normal、數字)、text-anchor', () => {
    const a = attrs({ type: 'text', x: 0, y: 0, text: 'hi', 'font-size': 32, 'font-weight': 'bold', 'text-anchor': 'middle' })
    expect(a.size).toBe(32)
    expect(a.weight).toBe(700)
    expect(a.anchor).toBe('middle')
    expect(attrs({ type: 'text', x: 0, y: 0, text: 'hi', 'font-weight': 'normal' }).weight).toBe(400)
    expect(attrs({ type: 'text', x: 0, y: 0, text: 'hi', weight: '600' }).weight).toBe(600)
  })
  it('同一屬性兩種寫法同時出現會報錯', () => {
    expect(() => draw({ type: 'rect', x: 0, y: 0, width: 1, w: 2, h: 3 })).toThrow(/同一個屬性/)
  })
  it('width 只對 rect 有效;別的形狀仍報沒有這個屬性', () => {
    expect(() => draw({ type: 'circle', cx: 0, cy: 0, r: 1, width: 3 })).toThrow(/沒有屬性「width」/)
    expect(() => draw({ type: 'text', x: 0, y: 0, text: 'a', cy: 3 })).toThrow(/沒有屬性「cy」/)
  })
  it('錯誤訊息的可用清單用標準名稱', () => {
    expect(() => draw({ type: 'rect', x: 0, y: 0, w: 1, h: 1, nope: 1 })).toThrow(/stroke-width.*stroke-dasharray/)
  })
  it('tween 也吃標準名稱', () => {
    const st = actor.init!({ shapes: [{ id: 'r', type: 'rect', x: 0, y: 0, width: 10, height: 10 }] })
    const next = actor.apply!(st, 'tween', { tween: { r: { width: 50, 'stroke-width': 4 } } }) as { shapes: Record<string, { attrs: Record<string, unknown> }> }
    expect(next.shapes.r.attrs.w).toBe(50)
    expect(next.shapes.r.attrs.strokeWidth).toBe(4)
  })
})
