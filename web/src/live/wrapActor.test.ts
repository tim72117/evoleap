import { beforeAll, describe, expect, it } from 'vitest'
import { defineActor, type ActorEvent, type ActorFrame } from './types'
import { ACTORS } from './actors/index'
import { mountWrapped } from './wrapActor'

const got: ActorEvent[][] = []
const views: (ActorEvent | null)[] = []
beforeAll(() => {
  ACTORS['stub-wrap'] = defineActor<'bump', { bump: number }, object, { n: number }>({
    name: 'stub-wrap', kinds: ['bump'], init: () => ({ n: 0 }), apply: (st, _k, s) => ({ n: st.n + s.bump }), duration: () => 100,
    mount: () => ({ render(f: ActorFrame<{ n: number }>) { got.push(f.events); views.push(f.view?.ev ?? null) }, target: () => null }),
  }) as never
})

describe('mountWrapped 轉送事件', () => {
  const st = { actor: 'stub-wrap', inner: { n: 0 } }
  const ev = (kind: string, step: Record<string, unknown>): ActorEvent => ({ kind, step, start: 0, dur: 100, local: 50, p: 0.5 })
  it('inner 事件轉給內層(換成內層的 kind/step);show/hide 不轉,view.ev 也不帶', () => {
    got.length = 0
    views.length = 0
    const inst = mountWrapped('device', {} as HTMLElement, { actor: 'stub-wrap' }, () => null)
    const inner = ev('inner', { inner: { bump: 2 } })
    inst.render({ events: [inner, ev('show', { show: 'x' }), ev('hide', { hide: 'x' })], view: { state: st, prev: st, ev: ev('show', { show: 'x' }) } } as never, 0)
    expect(got[0]).toHaveLength(1)
    expect(got[0][0].kind).toBe('bump')
    expect(views[0]).toBeNull()
    inst.render({ events: [], view: { state: st, prev: st, ev: inner } } as never, 0)
    expect(views[1]?.kind).toBe('bump')
  })
})
