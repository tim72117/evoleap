import { beforeAll, describe, expect, it } from 'vitest'
import { defineActor } from '../../types'
import { ACTORS } from '../index'
import actor, { wrappedNames, type PhoneFrameState, type PhoneFrameStep } from './actor'

// 被包覆的假演員:有狀態(計數)、有時長與虛擬滑鼠
const stub = defineActor<'bump' | 'noop', { bump?: number; noop?: true; ms?: number }, { start?: number }, { n: number }>({
  name: 'stub-inner',
  kinds: ['bump', 'noop'],
  init: (p) => ({ n: p.start ?? 0 }),
  apply: (st, k, s) => (k === 'bump' ? { n: st.n + (s as { bump: number }).bump } : st),
  duration: (k) => (k === 'bump' ? 300 : 100),
  cursor: (k, _s, prev) => (k === 'bump' ? { moves: [{ at: 0, target: `n${prev?.n}` }], clickAt: 50 } : null),
  mount: () => ({ render() {}, target: () => null }),
})

beforeAll(() => {
  ACTORS['stub-inner'] = stub as never
})

const props = { actor: 'stub-inner', props: { start: 2 } }
const step = (inner: Record<string, unknown>): PhoneFrameStep => ({ inner }) as PhoneFrameStep

describe('phone-frame', () => {
  it('init 要有 actor,找不到被包覆的演員會丟錯', () => {
    expect(() => actor.init!({} as never)).toThrow(/actor/)
    expect(() => actor.init!({ actor: 'nope' })).toThrow(/找不到/)
    expect(() => actor.init!({ actor: 'stub-inner', props: [] as never })).toThrow(/props/)
    expect(actor.init!(props)).toEqual({ actor: 'stub-inner', inner: { n: 2 } })
  })
  it('apply、duration、cursor 都轉給被包覆的演員', () => {
    const st0 = actor.init!(props) as PhoneFrameState
    const st1 = actor.apply!(st0, 'inner', step({ bump: 3 })) as PhoneFrameState
    expect(st1.inner).toEqual({ n: 5 })
    expect(actor.duration('inner', step({ bump: 1 }), props, st0)).toBe(300)
    expect(actor.duration('inner', step({ bump: 1, ms: 900 }), props, st0)).toBe(900)
    expect(actor.cursor!('inner', step({ bump: 1 }), st1)).toEqual({ moves: [{ at: 0, target: 'n5' }], clickAt: 50 })
    expect(actor.cursor!('inner', step({ noop: true }), st1)).toBeNull()
  })
  it('被包覆的演員沒有這個動作會丟錯', () => {
    const st0 = actor.init!(props) as PhoneFrameState
    expect(() => actor.apply!(st0, 'inner', step({ zzz: 1 }))).toThrow(/沒有這個動作/)
    expect(() => actor.apply!(st0, 'inner', { inner: 1 } as never)).toThrow(/inner/)
  })
  it('wrappedNames 在腳本任何地方找 phone-frame 包覆的演員(含其他演員 props 裡內嵌的)', () => {
    const script = {
      cast: { p: { actor: 'phone-frame', props: { actor: 'browser' } }, a: { actor: 'ai-assistant', props: { x: { actor: 'phone-frame', props: { actor: 'chat' } } } } },
    }
    expect(wrappedNames(script).sort()).toEqual(['browser', 'chat'])
    expect(wrappedNames({ cast: { x: { actor: 'browser' } } })).toEqual([])
  })
})
