import { describe, expect, it } from 'vitest'
import { FLOAT, floatOf } from './float'

describe('skill-agent 文件的漂浮', () => {
  it('同樣的時間算出同樣的結果;amount 是 0 時完全不動', () => {
    expect(floatOf(2, 4321)).toEqual(floatOf(2, 4321))
    for (const ms of [0, 999, 123456]) expect(floatOf(1, ms, 0)).toEqual({ dx: 0, dy: 0, rot: 0, scale: 1, shadow: 0 })
    expect(floatOf(1, NaN, NaN)).toEqual({ dx: 0, dy: 0, rot: 0, scale: 1, shadow: 0 })
  })

  it('不超過振幅;一段時間內真的有在動;amount 等比例縮小', () => {
    let lo = Infinity
    let hi = -Infinity
    for (let ms = 0; ms < 20000; ms += 50) {
      const f = floatOf(0, ms)
      expect(Math.abs(f.dx)).toBeLessThanOrEqual(FLOAT.dx + 1e-9)
      expect(Math.abs(f.dy)).toBeLessThanOrEqual(FLOAT.dy + 1e-9)
      expect(Math.abs(f.rot)).toBeLessThanOrEqual(FLOAT.rot + 1e-9)
      expect(Math.abs(f.scale - 1)).toBeLessThanOrEqual(FLOAT.scale + 1e-9)
      expect(f.shadow).toBeGreaterThanOrEqual(0)
      expect(f.shadow).toBeLessThanOrEqual(1)
      lo = Math.min(lo, f.dy)
      hi = Math.max(hi, f.dy)
    }
    expect(hi - lo).toBeGreaterThan(FLOAT.dy * 1.9)
    expect(floatOf(3, 700, 0.5).dy).toBeCloseTo(floatOf(3, 700).dy / 2)
    expect(floatOf(3, 700, 9)).toEqual(floatOf(3, 700, 1))
  })

  it('各份文件相位錯開;浮得越高(dy 越負)影子的 shadow 越大', () => {
    expect(floatOf(0, 1000).dy).not.toBeCloseTo(floatOf(1, 1000).dy, 1)
    const up = floatOf(0, FLOAT.dyMs / 4)
    const down = floatOf(0, (FLOAT.dyMs * 3) / 4)
    expect(up.dy).toBeCloseTo(-FLOAT.dy)
    expect(up.shadow).toBeCloseTo(1)
    expect(down.dy).toBeCloseTo(FLOAT.dy)
    expect(down.shadow).toBeCloseTo(0)
  })
})
