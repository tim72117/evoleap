import { describe, expect, it } from 'vitest'
import actor, { runPhase } from './actor'

const props = { docs: [{ id: 'meeting', label: '會議待辦', icon: 'list' }, { id: 'marketing', label: '行銷文案', icon: 'megaphone' }] }

describe('skill-agent run', () => {
  it('run 一次演完:長度是 task+think+read+done,狀態停在完成並記住任務與成果', () => {
    expect(actor.duration('run', { run: { pick: 'meeting' } }, props, undefined)).toBe(1400 + 2200 + 3800 + 2200)
    const st0 = actor.init!(props)
    const st = actor.apply!(st0, 'run', { run: { pick: 'marketing', task: '寫文案', result: { label: '行銷文案', icon: 'megaphone' } } })
    expect(st).toMatchObject({ phase: 5, pick: 'marketing', task: '寫文案', result: { label: '行銷文案' } })
  })

  it('做完可以再 run 另一個任務;沒寫 task/result 沿用上一次;reset 清掉', () => {
    let st = actor.apply!(actor.init!(props), 'run', { run: { pick: 'marketing', task: 'A', result: { label: 'R' } } })
    st = actor.apply!(st, 'run', { run: { pick: 'meeting' } })
    expect(st).toMatchObject({ phase: 5, pick: 'meeting', task: 'A', result: { label: 'R' } })
    st = actor.apply!(st, 'reset', { reset: true })
    expect(st).toEqual({ ids: ['meeting', 'marketing'], phase: 0, pick: null })
  })

  it('run 要寫存在的文件', () => {
    expect(() => actor.apply!(actor.init!(props), 'run', { run: { pick: 'nope' } })).toThrow(/沒有文件/)
  })

  it('runPhase 依各段比例換算,只看動作內的毫秒', () => {
    expect(runPhase(0, 9600)).toEqual({ kind: 'task', phase: 2, local: 0, dur: 1400 })
    expect(runPhase(1500, 9600)).toMatchObject({ kind: 'think', phase: 3, local: 100 })
    expect(runPhase(3600, 9600)).toMatchObject({ kind: 'read', phase: 4, local: 0, dur: 3800 })
    expect(runPhase(9600, 9600)).toMatchObject({ kind: 'done', phase: 5, local: 2200 })
    // 縮成一半:各段也一半
    expect(runPhase(700, 4800)).toMatchObject({ kind: 'think', local: 0, dur: 1100 })
  })
})
