import { describe, expect, it } from 'vitest'
import { WALK_SPEED, faceToward, legTo, sampleTrip } from './walk'

const HOME = { x: 500, y: 330 }

describe('skill-agent 的走位', () => {
  it('固定速度:到站時間往回推起步時間;來不及就加快,仍準時到', () => {
    const a = legTo(HOME, { x: 660, y: 330 }, 2000, 0)
    expect(a.end).toBe(2000)
    expect(a.end - a.start).toBeCloseTo((160 / WALK_SPEED) * 1000)
    const b = legTo(HOME, { x: 900, y: 330 }, 1000, 600)
    expect(b.start).toBe(600)
    expect(b.end).toBe(1000)
  })

  it('起步前站在起點、到站後站在終點、中間等速前進,累計距離跟著位置走', () => {
    const to = { x: 660, y: 330 }
    const legs = [legTo(HOME, to, 2000, 0)]
    expect(sampleTrip(legs, HOME, 0)).toMatchObject({ x: 500, y: 330, dist: 0, moving: false })
    const mid = sampleTrip(legs, HOME, 1500)
    expect(mid.moving).toBe(true)
    expect(mid.x).toBeCloseTo(580)
    expect(mid.dist).toBeCloseTo(80)
    expect(mid.dx).toBeCloseTo(1)
    expect(sampleTrip(legs, HOME, 2000)).toMatchObject({ x: 660, y: 330, dist: 160, moving: false })
    expect(sampleTrip(legs, HOME, 9000)).toMatchObject({ x: 660, y: 330, dist: 160, moving: false })
  })

  it('連續幾段:兩段之間站在前一段的終點,距離一路累加;同一時間算出同樣的結果', () => {
    const p1 = { x: 600, y: 330 }
    const p2 = { x: 600, y: 230 }
    const legs = [legTo(HOME, p1, 1000, 0), legTo(p1, p2, 3000, 1500)]
    expect(sampleTrip(legs, HOME, 1200)).toMatchObject({ x: 600, y: 330, dist: 100, moving: false })
    const s = sampleTrip(legs, HOME, 2700)
    expect(s.x).toBeCloseTo(600)
    expect(s.dy).toBeCloseTo(-1)
    expect(s.dist).toBeGreaterThan(100)
    expect(sampleTrip(legs, HOME, 2700)).toEqual(s)
    expect(sampleTrip(legs, HOME, 5000).dist).toBeCloseTo(200)
    expect(sampleTrip([], HOME, 123)).toMatchObject({ x: 500, y: 330, dist: 0, moving: false })
  })

  it('彎曲的路:頭尾不變,中間往旁邊鼓出去,路徑比直線長一點', () => {
    const to = { x: 700, y: 330 }
    const leg = legTo(HOME, to, 3000, 0, 0.1)
    expect(leg.len).toBeGreaterThan(200)
    expect(leg.len).toBeLessThan(210)
    const mid = sampleTrip([leg], HOME, (leg.start + leg.end) / 2)
    expect(mid.x).toBeCloseTo(600)
    expect(mid.y).toBeCloseTo(310) // 往右走時左手邊是畫面上方
    expect(sampleTrip([leg], HOME, leg.end)).toMatchObject(to)
  })

  it('面向:往右是正、往左是負、正上正下是 0', () => {
    expect(faceToward(1, 0)).toBe(1)
    expect(faceToward(-3, 0)).toBe(-1)
    expect(faceToward(0, -1)).toBeCloseTo(0)
    expect(faceToward(0, 0)).toBe(0)
    expect(faceToward(1, 1)).toBe(1)
    expect(faceToward(1, 3)).toBeGreaterThan(0.4)
  })
})
