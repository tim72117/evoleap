import { describe, expect, it } from 'vitest'
import { cardAcross } from './actor'

describe('browser props.fullWidth(card 版面寬度)', () => {
  it('沒開:封頂在裝置寬', () => {
    expect(cardAcross(1500, 1280, false, 'desktop')).toBe(1280)
    expect(cardAcross(1000, 1280, false, 'desktop')).toBe(1000)
  })
  it('開了且 desktop:寬視窗撐滿,窄視窗照視窗寬', () => {
    expect(cardAcross(1500, 1280, true, 'desktop')).toBe(1500)
    expect(cardAcross(1000, 1280, true, 'desktop')).toBe(1000)
  })
  it('phone、tablet 不受影響', () => {
    expect(cardAcross(1500, 390, true, 'phone')).toBe(390)
    expect(cardAcross(1500, 768, true, 'tablet')).toBe(768)
  })
  it('寬度轉場:前後各自算再插值(phone → desktop 第一幀不跳全寬)', () => {
    const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
    const at = (t: number): number => lerp(cardAcross(1500, 390, true, 'phone'), cardAcross(1500, 1280, true, 'desktop'), t)
    expect(at(0)).toBe(390)
    expect(at(0.5)).toBe(lerp(390, 1500, 0.5))
    expect(at(1)).toBe(1500)
  })
})
