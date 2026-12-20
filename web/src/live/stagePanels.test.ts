import { describe, expect, it } from 'vitest'
import { awayOf, exclusivePanels, learnerAt, touchOf } from './stagePanels'
import { ENTER_MS, EXIT_MS } from './stageUnits'

describe('exclusivePanels:同時只開一個', () => {
  it('最新打開的贏,其餘被擠掉', () => {
    const r = exclusivePanels([
      { id: 'as', open: true, docked: false, at: 1000 },
      { id: 'ed', open: true, docked: false, at: 2000 },
    ])
    expect(r.winner).toBe('ed')
    expect([...r.losers]).toEqual(['as'])
  })
  it('沒開的、停靠中的不參與;at 一樣排後面的贏', () => {
    const r = exclusivePanels([
      { id: 'as', open: true, docked: false, at: 5 },
      { id: 'pl', open: true, docked: true, at: 99 },
      { id: 'ed', open: false, docked: false, at: 50 },
      { id: 'tm', open: true, docked: false, at: 5 },
    ])
    expect(r.winner).toBe('tm')
    expect([...r.losers]).toEqual(['as'])
    expect(exclusivePanels([]).winner).toBeNull()
  })
  it('學員互動的序號一律比時間軸新', () => {
    const r = exclusivePanels([
      { id: 'as', open: true, docked: false, at: 600000 },
      { id: 'ed', open: true, docked: false, at: learnerAt(1) },
    ])
    expect(r.winner).toBe('ed')
  })
  it('同樣的輸入同樣的結果(與順序無關的 at)', () => {
    const a = [{ id: 'a', open: true, docked: false, at: 1 }, { id: 'b', open: true, docked: false, at: 2 }]
    expect(exclusivePanels(a)).toEqual(exclusivePanels([...a]))
  })
})

describe('awayOf:窄畫面滑開/還原', () => {
  const chat = (local: number, dur = 1000) => ({ panel: true, local, dur })
  const work = (local: number, dur = 1000) => ({ panel: false, local, dur })
  it('寬畫面、沒開、沒有動作:0', () => {
    expect(awayOf(false, true, [work(2000)])).toBe(0)
    expect(awayOf(true, false, [work(2000)])).toBe(0)
    expect(awayOf(true, true, [])).toBe(0)
  })
  it('最近一步是 work:退開;chat:在前', () => {
    expect(awayOf(true, true, [work(5000)])).toBe(1)
    expect(awayOf(true, true, [chat(5000)])).toBe(0)
  })
  it('連續同類不重複動畫', () => {
    expect(awayOf(true, true, [work(0), work(0)])).toBe(1)
    expect(awayOf(true, true, [chat(0), chat(10)])).toBe(0)
  })
  it('種類換的那一步:滑出(chat→work)從 0 到 1、滑回(work→chat)從 1 到 0,動畫在步驟開頭', () => {
    expect(awayOf(true, true, [chat(9000), work(0)])).toBe(0)
    const mid = awayOf(true, true, [chat(9000), work(EXIT_MS / 2)])
    expect(mid).toBeGreaterThan(0)
    expect(mid).toBeLessThan(1)
    expect(awayOf(true, true, [chat(9000), work(EXIT_MS)])).toBe(1)
    expect(awayOf(true, true, [work(9000), chat(0)])).toBe(1)
    expect(awayOf(true, true, [work(9000), chat(ENTER_MS)])).toBe(0)
  })
  it('步驟比動畫短:動畫縮短到步驟長度', () => {
    expect(awayOf(true, true, [chat(9000), work(100, 100)])).toBe(1)
  })
})

describe('touchOf:同一位演員多顆 pane 按鈕以按鈕為單位記時間', () => {
  const term = 'ws#term'
  const files = 'ws#files'
  it('單顆演員(key 就是 id):用演員整體時間', () => {
    expect(touchOf({ ed: 5 }, 'ed', 'ed', [])).toBe(5)
    expect(touchOf({}, 'ed', 'ed', [])).toBeUndefined()
  })
  it('自己的 key 有記錄就用自己的', () => {
    expect(touchOf({ ws: 9, [term]: 3, [files]: 9 }, term, 'ws', [files])).toBe(3)
  })
  it('兄弟有記錄、自己沒有:算沒碰過,不拿演員整體時間頂替', () => {
    expect(touchOf({ ws: 9, [files]: 9 }, term, 'ws', [files])).toBeUndefined()
  })
  it('兄弟都沒記錄才退回演員整體時間', () => {
    expect(touchOf({ ws: 7 }, term, 'ws', [files])).toBe(7)
  })
  it('兩顆都開:後打開的留下、先開的被收(搭配 exclusivePanels)', () => {
    const map = { ws: 9, [term]: 3, [files]: 9 }
    const sib = (k: string) => (k === term ? [files] : [term])
    const at = (k: string) => touchOf(map, k, 'ws', sib(k)) ?? 0
    const { winner, losers } = exclusivePanels([
      { id: term, open: true, docked: false, at: at(term) },
      { id: files, open: true, docked: false, at: at(files) },
    ])
    expect(winner).toBe(files)
    expect([...losers]).toEqual([term])
  })
  it('再按被擠掉的:它變最新,把另一顆擠掉', () => {
    const map = { ws: 12, [term]: 12, [files]: 9 }
    const sib = (k: string) => (k === term ? [files] : [term])
    const at = (k: string) => touchOf(map, k, 'ws', sib(k)) ?? 0
    const { winner, losers } = exclusivePanels([
      { id: term, open: true, docked: false, at: at(term) },
      { id: files, open: true, docked: false, at: at(files) },
    ])
    expect(winner).toBe(term)
    expect([...losers]).toEqual([files])
  })
})
