import { describe, expect, it } from 'vitest'
import { probeAt } from '../../probe'
import actor from './actor'

const items = [{ at: 'a', ok: true }, { at: 'b', ok: false }]
const apply = (st: unknown, kind: string, step: Record<string, unknown>) => actor.apply!(st as never, kind as never, step as never) as { probe?: unknown }

describe('browser:probe', () => {
  it('依時間移到每一項,跑完停在失敗那一項;全過就收掉', () => {
    const run = { items, each: 1000 }
    expect(probeAt(run, -1)).toBeNull()
    expect(probeAt(run, 100)).toMatchObject({ at: 'a', state: 'move' })
    expect(probeAt(run, 1700)).toMatchObject({ at: 'b', state: 'fail' })
    expect(probeAt(run, Infinity)).toEqual({ at: 'b', state: 'fail', part: 1 })
    expect(probeAt({ items: [items[0]], each: 1000 }, 5000)).toBeNull()
  })

  it('動作:存進狀態、長度 = wait + 項數 × each;換頁收掉;寫錯丟錯', () => {
    const st = { site: 'x', width: 'desktop', scroll: 'top', clicks: [], loads: 0 }
    const on = apply(st, 'probe', { probe: { items, each: 500, wait: 100 } })
    expect(on.probe).toEqual({ items, each: 500, wait: 100 })
    expect(actor.duration('probe' as never, { probe: { items, each: 500, wait: 100 } } as never, {} as never, undefined as never)).toBe(1100)
    expect(apply(on, 'reload', { reload: true }).probe).toBeUndefined()
    expect(apply(on, 'probe', { probe: false }).probe).toBeUndefined()
    expect(() => apply(st, 'probe', { probe: { items: [] } })).toThrow('probe')
  })
})
