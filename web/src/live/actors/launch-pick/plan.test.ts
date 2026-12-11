import { describe, expect, it } from 'vitest'
import { applyStep, flowOf, initState, pressSteps, resultOf, solved } from './plan'

describe('launch-pick', () => {
  it('part 要寫對', () => expect(() => initState({ part: 'x' })).toThrow())
  it('網址:兩個都通,流程不同', () => {
    let st = applyStep(initState({ part: 'domain' }), 'pick', { pick: 'free' })
    expect(flowOf(st).map((h) => h.label)).toContain('bakery.github.io/shop')
    st = applyStep(applyStep(st, 'pick', { pick: 'own' }), 'visit', { visit: true })
    expect(resultOf(st)?.tone).toBe('ok')
    expect(solved(st)).toBe(true)
  })
  it('金鑰:寫在畫面是叉,放伺服器才對', () => {
    let st = applyStep(initState({ part: 'secret' }), 'pick', { pick: 'front' })
    st = applyStep(st, 'visit', { visit: true })
    expect(resultOf(st)?.tone).toBe('bad')
    expect(solved(st)).toBe(false)
    st = applyStep(applyStep(st, 'pick', { pick: 'server' }), 'visit', { visit: true })
    expect(solved(st)).toBe(true)
  })
  it('沒選不能 visit,選項不對報錯', () => {
    const st = initState({ part: 'secret' })
    expect(() => applyStep(st, 'visit', { visit: true })).toThrow()
    expect(() => applyStep(st, 'pick', { pick: 'free' })).toThrow()
    expect(pressSteps(st, 'visit')).toBeNull()
    expect(pressSteps(st, 'pick:server')).toEqual([{ pick: 'server' }])
  })
})
