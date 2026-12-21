import { describe, expect, it } from 'vitest'
import { fadesAt } from './fade'
import { checkLayout } from './stageLayout'

const events = [
  { start: 0, set: checkLayout({ place: { fin: { slot: 'base', show: false } } }) },
  { start: 1000, set: checkLayout({ place: { ws: { slot: 'base', show: false }, fin: { slot: 'base', show: true } } }) },
]
const shown = { ws: true, fin: false }

const at = (list: typeof events, ms: number) => fadesAt(list.filter((e) => e.start <= ms).map((e) => ({ set: e.set, age: ms - e.start, first: e.start === 0 })), shown)

describe('fadesAt', () => {
  it('換基底:舊的淡出、新的淡入,300ms;之前與之後沒有', () => {
    expect(at(events, 500)).toEqual({})
    expect(at(events, 1000)).toEqual({ ws: { dir: 'out', p: 1 }, fin: { dir: 'in', p: 0 } })
    expect(at(events, 1150)).toEqual({ ws: { dir: 'out', p: 0.5 }, fin: { dir: 'in', p: 0.5 } })
    expect(at(events, 1300)).toEqual({})
  })
  it('只改位置、開場第一格的設定都不淡', () => {
    expect(at([{ start: 0, set: checkLayout({ place: { ws: { show: false } } }) }], 100)).toEqual({})
    expect(at([{ start: 500, set: checkLayout({ place: { ws: { slot: 'panel' } } }) }], 600)).toEqual({})
  })
})

describe('舞台把 show／hide 步驟的結果交給淡出', () => {
  const off = { set: { place: { a: { slot: 'base' as const, show: false } } }, age: 100 }
  it('已被 hide 藏掉的,排位再藏不會閃出再淡掉', () => {
    expect(fadesAt([off], { a: false })).toEqual({})
  })
  it('show 叫出來的,排位藏掉時照樣淡出', () => {
    expect(fadesAt([off], { a: true }).a.dir).toBe('out')
  })
})
