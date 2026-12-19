import { beforeAll, describe, expect, it } from 'vitest'
import { defineActor } from '../../types'
import { ACTORS } from '../index'
import actor, { wrappedNames, type IpadStep } from './actor'
import { bodyRatio } from './layout'

const stub = defineActor<'bump', { bump?: number; ms?: number }, { start?: number }, { n: number }>({
  name: 'stub-inner',
  kinds: ['bump'],
  init: (p) => ({ n: p.start ?? 0 }),
  apply: (st, _k, s) => ({ n: st.n + (s as { bump: number }).bump }),
  duration: () => 300,
  cursor: (_k, _s, prev) => ({ moves: [{ at: 0, target: `n${prev?.n}` }], clickAt: 50 }),
  mount: () => ({ render() {}, target: () => null }),
})
beforeAll(() => {
  ACTORS['stub-inner'] = stub as never
})
const step = (inner: Record<string, unknown>): IpadStep => ({ inner }) as IpadStep

describe('ipad', () => {
  it('init 驗證 props', () => {
    expect(() => actor.init!({} as never)).toThrow(/actor/)
    expect(() => actor.init!({ actor: 'nope' })).toThrow(/找不到/)
    expect(() => actor.init!({ actor: 'stub-inner', orientation: 'x' as never })).toThrow(/orientation/)
    expect(() => actor.init!({ actor: 'stub-inner', homeBar: 1 as never })).toThrow(/homeBar/)
    expect(actor.init!({ actor: 'stub-inner', props: { start: 2 }, orientation: 'portrait' })).toEqual({ actor: 'stub-inner', inner: { n: 2 } })
  })
  it('apply、duration、cursor 轉給被包覆的演員', () => {
    const props = { actor: 'stub-inner', props: { start: 1 } }
    const st = actor.apply!(actor.init!(props), 'inner', step({ bump: 4 }))
    expect(st.inner).toEqual({ n: 5 })
    expect(actor.duration('inner', step({ bump: 1 }), props, st)).toBe(300)
    expect(actor.duration('inner', step({ bump: 1, ms: 900 }), props, st)).toBe(900)
    expect(actor.cursor!('inner', step({ bump: 1 }), st)).toEqual({ moves: [{ at: 0, target: 'n5' }], clickAt: 50 })
    expect(() => actor.apply!(st, 'inner', step({ zzz: 1 }))).toThrow(/沒有這個動作/)
  })
  it('wrappedNames 找出 ipad 包覆的演員', () => {
    expect(wrappedNames({ cast: { a: { actor: 'ipad', props: { actor: 'browser' } }, b: { actor: 'x', props: { base: { actor: 'ipad', props: { actor: 'chat' } } } } } }).sort()).toEqual(['browser', 'chat'])
  })
  it('機身比例', () => {
    expect(bodyRatio('landscape')).toBeCloseTo(4 / 3)
    expect(bodyRatio('portrait')).toBeCloseTo(3 / 4)
  })
})
