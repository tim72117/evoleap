import { describe, expect, it } from 'vitest'
import actor from './actor'
import { CRABS, MAX, crabsOf, pressSteps, type Kind, type MudState, type Step } from './mud'

const run = (st: MudState, kind: Kind, step: Step) => actor.apply!(st, kind, step) as MudState
const start = (seeds = 0) => actor.init!({ seeds }) as MudState

describe('mangrove-mudflat', () => {
  it('長密了招潮蟹不見,拔掉就回來', () => {
    const open = start()
    expect(crabsOf(open.seeds.length)).toBe(CRABS)
    const dense = run(run(open, 'drop', { drop: 3 }), 'grow', { grow: 15 })
    expect(dense.seeds).toHaveLength(18)
    expect(crabsOf(dense.seeds.length)).toBe(0)
    const cleared = run(dense, 'clear', { clear: 10 })
    expect([cleared.seeds.length, cleared.pulled]).toEqual([8, 10])
    expect(crabsOf(8)).toBeGreaterThan(0)
  })

  it('拔指定的一株;沒有小苗就報錯;漲潮最多到上限', () => {
    const st = start(3)
    const id = st.seeds[1]
    const next = run(st, 'pull', { pull: id })
    expect(next.seeds).not.toContain(id)
    expect(next.holes).toEqual([id])
    expect(() => run(next, 'pull', { pull: id })).toThrow()
    expect(() => run(start(), 'pull', { pull: true })).toThrow()
    expect(run(start(MAX - 1), 'tide', { tide: true }).seeds).toHaveLength(MAX)
  })

  it('學員的操作:保留區只提醒,不拔任何一株', () => {
    const st = start(5)
    expect(pressSteps(st, `pull:${st.seeds[0]}`)).toEqual([{ pull: st.seeds[0] }])
    expect(pressSteps(st, 'pull:23')).toBeNull()
    const kept = run(st, 'keep', { keep: true })
    expect([kept.seeds.length, kept.note]).toEqual([5, 'keep'])
    expect(run(run(st, 'tug', { tug: st.seeds[0] }), 'again', { again: true }).seeds).toHaveLength(5)
  })
})
