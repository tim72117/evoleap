import { describe, expect, it } from 'vitest'
import { siteFade } from './actor'

describe('siteFade', () => {
  it('card 一律不透明', () => expect(siteFade('site', 13, true)).toBe(1))
  it('非 card 換網頁淡入', () => {
    expect(siteFade('site', 0, false)).toBeCloseTo(0.15)
    expect(siteFade('site', 250, false)).toBe(1)
  })
  it('其他動作不透明', () => expect(siteFade('click', 0, false)).toBe(1))
})
