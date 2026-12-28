import { describe, expect, it } from 'vitest'
import type { StageScript } from '../../live/stage'
import { diffCast } from './castDiff'

const sc = (cast: Record<string, unknown>): StageScript => ({ cast, steps: [] }) as unknown as StageScript

describe('diffCast', () => {
  it('新增演員', () => {
    const d = diffCast(sc({ a: { actor: 'browser' } }), sc({ a: { actor: 'browser' }, b: { actor: 'chat' } }))
    expect(d).toEqual({ changed: ['b'], added: ['b'], removed: [] })
  })
  it('修改演員內容', () => {
    const d = diffCast(sc({ a: { actor: 'browser', props: { x: 1 } } }), sc({ a: { actor: 'browser', props: { x: 2 } } }))
    expect(d).toEqual({ changed: ['a'], added: [], removed: [] })
  })
  it('不變', () => {
    const c = { a: { actor: 'browser', place: { x: 0, y: 0 } } }
    expect(diffCast(sc(c), sc(JSON.parse(JSON.stringify(c))))).toEqual({ changed: [], added: [], removed: [] })
  })
  it('刪除只記在 removed,不閃', () => {
    const d = diffCast(sc({ a: { actor: 'x' }, b: { actor: 'y' } }), sc({ a: { actor: 'x' } }))
    expect(d).toEqual({ changed: [], added: [], removed: ['b'] })
  })
  it('鍵順序不同視為相同(含巢狀)', () => {
    const d = diffCast(sc({ a: { actor: 'x', place: { x: 1, y: 2 } } }), sc({ a: { place: { y: 2, x: 1 }, actor: 'x' } }))
    expect(d.changed).toEqual([])
  })
  it('沒有 cast 或腳本為空', () => {
    expect(diffCast(null, sc({ a: { actor: 'x' } })).added).toEqual(['a'])
    expect(diffCast(sc({}), null)).toEqual({ changed: [], added: [], removed: [] })
  })
})
