import { describe, expect, it } from 'vitest'
import { categoryOf, inCategory } from './categories'

describe('首頁分類', () => {
  it('不認得的值當全部;分類只收自己的主題', () => {
    expect([categoryOf(null), categoryOf('nope'), categoryOf('toString'), categoryOf('kids')]).toEqual([null, null, null, 'kids'])
    expect([inCategory(null, 'x'), inCategory('kids', 'print3d'), inCategory('kids', 'software'), inCategory('build', 'x')]).toEqual([true, true, false, false])
  })
})
