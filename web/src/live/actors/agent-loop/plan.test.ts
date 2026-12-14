import { describe, expect, it } from 'vitest'
import { applyStep, counts, initState, parseScenarios, pressSteps, stageOf } from './plan'

const scenarios = [
  { id: 'a', label: 'A', events: [{ k: 'user', text: '問' }, { k: 'think', text: '想' }, { k: 'call', tool: 't', args: {} }, { k: 'run' }, { k: 'result', data: '{}' }, { k: 'answer', text: '答' }] },
  { id: 'b', label: 'B', events: [{ k: 'user', text: '問' }, { k: 'answer', text: '答' }] },
]
describe('agent-loop', () => {
  it('情境要寫對', () => {
    expect(() => parseScenarios([])).toThrow()
    expect(() => parseScenarios([{ id: 'x', label: 'x', events: [{ k: 'bad' }] }])).toThrow()
  })
  it('一步一步演,不能超過', () => {
    let st = initState({ scenarios })
    st = applyStep(st, 'next', { next: 3 })
    expect(st.shown).toBe(3)
    expect(() => applyStep(st, 'next', { next: 4 })).toThrow()
    expect(applyStep(st, 'restart', {}).shown).toBe(0)
  })
  it('換情境從頭開始;未知情境報錯', () => {
    let st = applyStep(initState({ scenarios }), 'next', { next: 2 })
    st = applyStep(st, 'scenario', { scenario: 'b' })
    expect(st).toMatchObject({ scenario: 'b', shown: 0 })
    expect(() => applyStep(st, 'scenario', { scenario: 'z' })).toThrow()
  })
  it('亮的是誰與統計', () => {
    expect(stageOf(undefined)).toBeNull()
    expect(stageOf(scenarios[0].events[2] as never)).toBe('model')
    expect(stageOf(scenarios[0].events[3] as never)).toBe('app')
    expect(counts(scenarios[0].events as never)).toEqual({ thinks: 1, calls: 1 })
  })
  it('學員點的動作', () => {
    const st = initState({ scenarios })
    expect(pressSteps(st, 'next')).toEqual([{ next: true }])
    expect(pressSteps(st, 'restart')).toBeNull()
    expect(pressSteps(st, 'scenario:b')).toEqual([{ scenario: 'b' }])
    expect(pressSteps(st, 'scenario:a')).toBeNull()
  })
})
