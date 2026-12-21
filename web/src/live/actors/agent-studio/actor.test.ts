import { describe, expect, it } from 'vitest'
import type { Hotspot } from '../../types'
import actor, { can, type StudioState } from './actor'
import { runChecks, type Card } from './model'

// agent-studio:指令卡、版本與上線、可點區(孩子自己玩靠它,任何時候照著點都不能出錯)
const CARDS: Card[] = [
  {
    id: 'make',
    text: '做一個恐龍網頁',
    ops: [
      { add: { id: 'h1', kind: 'title', text: '恐龍小站' } },
      { add: { id: 'pic', kind: 'image', emoji: '🦕' } },
      { add: { id: 'list', kind: 'list', items: ['腕龍'], wide: true } },
      { add: { id: 'btn', kind: 'button', text: '抽一隻' } },
    ],
  },
  { id: 'button', needs: 'btn', text: '按鈕要有反應', ops: [{ set: 'btn', does: '三角龍' }] },
  { id: 'name', needs: 'pic', text: '圖片寫上名字', ops: [{ set: 'pic', alt: '腕龍' }] },
  { id: 'phone', needs: 'list', text: '手機看得完整', ops: [{ set: 'list', wide: false }] },
  { id: 'sky', needs: 'h1', text: '背景換藍色', ops: [{ set: 'page', bg: '#dff1ff' }] },
]

const run = (...steps: Record<string, unknown>[]): StudioState =>
  steps.reduce<StudioState>(
    (st, s) => actor.apply!(st, actor.kinds.find((k) => k in s)!, s),
    actor.init!({ look: 'kids', cards: CARDS }),
  )
const spots = (st: StudioState) => actor.hotspots!(st, {}) as Hotspot[]
const targets = (st: StudioState) => spots(st).map((h) => h.target)

describe('agent-studio', () => {
  it('一開始只有「做網頁」那張卡片能點,檢查、存、分享都不能', () => {
    const st = run()
    expect(targets(st).filter((t) => t.startsWith('card:'))).toEqual(['card:make'])
    expect(can(st)).toEqual({ undo: false, versions: false, check: false, save: false, publish: false })
  })

  it('做完網頁後出現修改卡片,用過的卡片收起來', () => {
    expect(targets(run({ ask: 'make' }))).toEqual(expect.arrayContaining(['card:button', 'card:name', 'card:phone', 'part:btn', 'check', 'save']))
    expect(targets(run({ ask: 'make' }, { ask: 'button' }))).not.toContain('card:button')
  })

  it('檢查結果依網頁內容推算,修完全部通過', () => {
    expect(run({ ask: 'make' }, { check: true }).checks!.filter((c) => !c.ok).map((c) => c.id)).toEqual(['button', 'alt', 'phone'])
    const fixed = run({ ask: 'make' }, { ask: 'button' }, { ask: 'name' }, { ask: 'phone' }, { check: true })
    expect(fixed.checks!.every((c) => c.ok)).toBe(true)
    expect(fixed.passed).toBe(true)
    expect(runChecks('kids', { bg: '#fff', blocks: [] }).filter((c) => !c.ok).map((c) => c.id)).toEqual(['title'])
  })

  it('版本與上線:還原只改草稿,線上版本不變', () => {
    const st = run({ ask: 'make' }, { save: 'a' }, { publish: true }, { ask: 'sky' }, { save: 'b' }, { publish: true }, { versions: true }, { restore: 1 })
    expect(st.published).toBe(2)
    expect(st.base).toBe(1)
    expect(st.page.bg).toBe('#ffffff')
    expect(can(st).publish).toBe(false)
  })

  it('undo 回到上一步,並清掉舊的檢查結果', () => {
    const st = run({ ask: 'make' }, { ask: 'sky' }, { check: true }, { undo: true })
    expect(st.page.bg).toBe('#ffffff')
    expect(st.checks).toBeNull()
  })

  it('打字版:指著區塊說話會帶上區塊名稱,送出後取消指著', () => {
    const st = run({ ask: 'make' }, { pick: 'h1' }, { need: '大一點' })
    expect(st.chat.at(-1)).toEqual({ who: 'user', text: '大一點', about: '大標題' })
    expect(st.temp.picked).toBeUndefined()
  })

  it('操作對不上狀態時報錯', () => {
    expect(() => run({ ask: 'nope' })).toThrow('沒有')
    expect(() => run({ ask: 'button' })).toThrow('不會改變')
    expect(() => run({ check: true })).toThrow('空的')
    expect(() => run({ ask: 'make' }, { publish: true })).toThrow('先存版本')
    expect(() => run({ ask: 'make' }, { save: 'a' }, { save: 'b' })).toThrow('沒有新的修改')
    expect(() => run({ ask: 'make' }, { save: 'a' }, { restore: 1 })).toThrow('先打開版本紀錄')
    expect(() => run({ undo: true })).toThrow('復原')
    expect(() => run({ ask: 'make' }, { press: 'h1' })).toThrow('不是按鈕')
  })

  it('照可點區亂點,任何一步都套得上,而且永遠有下一步可點', () => {
    // 固定順序的假亂數,走很多條路
    let seed = 7
    const pick = (n: number) => (seed = (seed * 48271) % 2147483647) % n
    for (let round = 0; round < 60; round++) {
      let st = run()
      for (let i = 0; i < 40; i++) {
        const hs = spots(st)
        expect(hs.length).toBeGreaterThan(0)
        const step = hs[pick(hs.length)].step as Record<string, unknown>
        st = actor.apply!(st, actor.kinds.find((k) => k in step)!, step)
      }
    }
  })
})
