import { describe, expect, it } from 'vitest'
import { HOME, jog } from './parts'

describe('jog', () => {
  it('移一格,超出範圍停在邊界', () => {
    expect(jog(HOME, 'x+').x).toBe(12)
    expect(jog(jog(jog(HOME, 'x+'), 'x+'), 'x+').x).toBe(24)
  })

  it('指定位置(滑桿用),同樣限制在範圍內', () => {
    expect(jog(HOME, 'x=-12').x).toBe(-12)
    expect(jog(HOME, 'y=24').bed).toBe(24)
    expect(jog(HOME, 'z=999').z).toBe(40)
  })

  it('寫錯就報錯', () => {
    expect(() => jog(HOME, 'x=')).toThrow()
    expect(() => jog(HOME, 'w=1')).toThrow()
  })
})
