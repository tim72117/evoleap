import { describe, expect, it } from 'vitest'
import { applyStep, flowOf, initState, pressSteps, ready, results, solved, type PlanState } from './plan'

const run = (st: PlanState, ...steps: Parameters<typeof applyStep>[2][]): PlanState => steps.reduce((s, step) => applyStep(s, (Object.keys(step).find((k) => ['put', 'save', 'visit', 'restart'].includes(k)) as 'put') , step), st)

describe('launch-plan', () => {
  it('訂購單放靜態託管:客人按送出,訂單不見', () => {
    const st = run(initState(), { put: 'menu', to: 'static' }, { put: 'order', to: 'static' }, { visit: true })
    expect(results(st).find((r) => r.part === 'order')?.tone).toBe('bad')
    expect(solved(st)).toBe(false)
  })
  it('訂購單在伺服器,資料選了才能試用;存雲端才算分工正確', () => {
    let st = run(initState(), { put: 'menu', to: 'static' }, { put: 'order', to: 'server' })
    expect(ready(st)).toBe(false)
    expect(() => applyStep(st, 'visit', { visit: true })).toThrow()
    st = run(st, { save: 'local' }, { visit: true })
    expect(results(st).find((r) => r.part === 'order')?.tone).toBe('bad')
    st = run(st, { save: 'cloud' }, { visit: true })
    expect(solved(st)).toBe(true)
  })
  it('訂購單搬離伺服器,資料存哪就清掉;重複的點擊不產生動作', () => {
    let st = run(initState(), { put: 'order', to: 'server' }, { save: 'cloud' }, { put: 'order', to: 'static' })
    expect(st.store).toBeNull()
    expect(pressSteps(st, 'put:order:static')).toBeNull()
    expect(pressSteps(st, 'save:cloud')).toBeNull()
    st = run(st, { restart: true })
    expect(st).toEqual(initState())
  })
})

describe('launch-plan 分頁(part)', () => {
  it('menu 頁只管菜單頁:放好就能試用,放靜態才算對', () => {
    let st = initState({ part: 'menu' })
    expect(ready(st)).toBe(false)
    expect(() => applyStep(st, 'put', { put: 'order', to: 'server' })).toThrow()
    st = applyStep(st, 'put', { put: 'menu', to: 'static' })
    expect(ready(st)).toBe(true)
    st = applyStep(st, 'visit', { visit: true })
    expect(solved(st)).toBe(true)
    expect(results(st)).toHaveLength(1)
  })
  it('order 頁只管訂購單:要選到資料存哪才能試用,重來會保留 part', () => {
    let st = initState({ part: 'order' })
    st = applyStep(st, 'put', { put: 'order', to: 'server' })
    expect(ready(st)).toBe(false)
    st = applyStep(applyStep(st, 'save', { save: 'cloud' }), 'visit', { visit: true })
    expect(solved(st)).toBe(true)
    expect(applyStep(st, 'restart', { restart: true }).part).toBe('order')
    expect(pressSteps(initState({ part: 'order' }), 'put:menu:static')).toBeNull()
  })
})

describe('launch-plan 流程', () => {
  it('不同的放法,請求走過的站不一樣', () => {
    const o = (s: PlanState) => flowOf(s, 'order')
    expect(flowOf(initState(), 'menu')).toEqual(['phone'])
    expect(flowOf({ ...initState(), menu: 'static' }, 'menu')).toEqual(['phone', 'static'])
    expect(o({ ...initState(), order: 'static' })).toEqual(['phone', 'static'])
    expect(o({ ...initState(), order: 'server', store: 'local' })).toEqual(['phone', 'server', 'local'])
    expect(o({ ...initState(), order: 'server', store: 'cloud' })).toEqual(['phone', 'server', 'cloud'])
  })
})
