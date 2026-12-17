import { describe, expect, it } from 'vitest'
import { validMaxWidth } from './actor'
import { contentOf } from '../then-now/content'
import { fixProps } from '../then-now/fixtures'

describe('browser props.maxWidth', () => {
  it('只收大於 0 的有限數字', () => {
    expect(validMaxWidth(960)).toBe(true)
    for (const v of [0, -1, NaN, Infinity, '960', null]) expect(validMaxWidth(v)).toBe(false)
  })
})

describe('then-now preview.maxWidth', () => {
  const withMax = (maxWidth: unknown) => { const p = fixProps(); p.fix!.page.maxWidth = maxWidth as number; return p }
  it('可選填;填了要 > 0,並原樣放進 preview', () => {
    expect(contentOf(fixProps()).preview.maxWidth).toBeUndefined()
    expect(contentOf(withMax(960)).preview.maxWidth).toBe(960)
    expect(() => contentOf(withMax(0))).toThrow(/maxWidth/)
    expect(() => contentOf(withMax('960'))).toThrow(/maxWidth/)
  })
})
