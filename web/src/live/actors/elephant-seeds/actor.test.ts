import { describe, expect, it } from 'vitest'
import { applyStep, initState, pressSteps, reach, farSeeds } from './seeds'

describe('大象搬運種子', () => {
  it('吃果子→走遠→排便:種子落在遠方的空地,發芽後算帶得遠', () => {
    let st = initState()
    st = applyStep(st, 'eat', { eat: 'a' })
    st = applyStep(st, 'walk', { walk: 0.85 })
    st = applyStep(st, 'dung', { dung: true })
    expect(st.gut).toEqual([])
    expect(farSeeds(st)).toHaveLength(1)
    expect(reach(st)).toBeGreaterThan(0.4)
    expect(applyStep(st, 'grow', { grow: true }).seeds[0].sprout).toBe(true)
  })

  it('不走遠就排便,種子落在母樹旁邊', () => {
    let st = applyStep(initState(), 'eat', { eat: 'a' })
    st = applyStep(st, 'dung', { dung: true })
    expect(farSeeds(st)).toHaveLength(0)
    expect(reach(st)).toBeLessThan(0.1)
  })

  it('肚子最多裝 6 顆、空肚子排便只提醒、沒有種子不能發芽', () => {
    let st = initState()
    for (let i = 0; i < 8; i++) st = applyStep(st, 'eat', { eat: 'b' })
    expect(st.gut).toHaveLength(6)
    expect(st.note).toBe('full')
    expect(applyStep(initState(), 'dung', { dung: true }).note).toBe('none')
    expect(() => applyStep(initState(), 'grow', { grow: true })).toThrow('還沒有種子')
    expect(() => applyStep(initState(), 'eat', { eat: 'z' })).toThrow('沒有叫')
  })

  it('學員的點選對應到步驟', () => {
    const st = initState()
    expect(pressSteps(st, 'tree:c')).toEqual([{ eat: 'c' }])
    expect(pressSteps(st, 'ground:80')).toEqual([{ walk: 0.8 }])
    expect(pressSteps(st, 'grow')).toBeNull()
    expect(pressSteps(st, 'tree:z')).toBeNull()
  })
})
