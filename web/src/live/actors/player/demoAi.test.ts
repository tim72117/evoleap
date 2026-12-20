import { describe, expect, it } from 'vitest'
import actor from './actor'
import { applyDemo, demoDuration, demoView, initDemoAi } from './demoAi'

const start = () => actor.init!({})

describe('player 的示範用 AI 面板', () => {
  it('init 面板收著、沒有對話', () => {
    expect(start().ai).toEqual({ open: false, chat: [], suggest: null })
  })

  it('demoOpen / demoClose 開關,其他狀態原封不動', () => {
    const open = actor.apply!(start(), 'demoOpen', { demoOpen: true })
    expect(open.ai.open).toBe(true)
    expect(open.pos).toBe(0)
    expect(actor.apply!(open, 'demoClose', { demoClose: true }).ai.open).toBe(false)
  })

  it('demoAi 加一則對話並打開面板;使用者送出會收掉建議句', () => {
    let st = actor.apply!(start(), 'demoOpen', { demoOpen: true })
    st = actor.apply!(st, 'demoSuggest', { demoSuggest: ['整理待辦'] })
    expect(st.ai.suggest).toEqual(['整理待辦'])
    st = actor.apply!(st, 'demoAi', { demoAi: { thinking: true } })
    expect(st.ai.suggest).toEqual(['整理待辦'])
    st = actor.apply!(st, 'demoAi', { demoAi: { user: '整理待辦' } })
    expect(st.ai.suggest).toBeNull()
    expect(st.ai.chat).toHaveLength(2)
    expect(actor.apply!(start(), 'demoAi', { demoAi: { say: '好' } }).ai.open).toBe(true)
  })

  it('壞參數丟錯', () => {
    expect(() => actor.apply!(start(), 'demoAi', { demoAi: { 亂寫: 1 } as never })).toThrow('demoAi')
    expect(() => actor.apply!(start(), 'demoSuggest', { demoSuggest: [] })).toThrow('demoSuggest')
    expect(() => actor.apply!(start(), 'demoSuggest', { demoSuggest: [1] as never })).toThrow('demoSuggest')
  })

  it('時長:開關 400、建議句 1、對話照展示員的長度', () => {
    expect(actor.duration('demoOpen', { demoOpen: true }, {}, undefined)).toBe(400)
    expect(actor.duration('demoSuggest', { demoSuggest: ['a'] }, {}, undefined)).toBe(1)
    expect(actor.duration('demoAi', { demoAi: { say: '好' } }, {}, undefined)).toBe(demoDuration('demoAi', { demoAi: { say: '好' } }))
    expect(actor.duration('seek', { seek: { to: 0.5 } }, {}, undefined)).toBe(900)
  })

  it('游標:開面板點右側 AI 鈕;送出建議句先點建議句再按送出', () => {
    expect(actor.cursor!('demoOpen', { demoOpen: true }, undefined)?.moves[0].target).toBe('btn:ai')
    const withChip = actor.apply!(start(), 'demoSuggest', { demoSuggest: ['x'] })
    const plan = actor.cursor!('demoAi', { demoAi: { user: 'x' } }, withChip)!
    expect(plan.moves.map((m) => m.target)).toEqual(['aiChip', 'aiSend'])
    expect(actor.cursor!('demoAi', { demoAi: { say: 'x' } }, withChip)).toBeNull()
  })
})

describe('demoView(畫面是狀態與時間的純函式)', () => {
  const closed = initDemoAi()
  const open = applyDemo(closed, 'demoOpen', {})

  it('開面板:淡入並往上抬,結束後完全顯示', () => {
    const mid = demoView(open, closed, { kind: 'demoOpen', p: 0.5, local: 200 })
    expect(mid.shown).toBeGreaterThan(0)
    expect(mid.shown).toBeLessThan(1)
    expect(mid.lift).toBeGreaterThan(0)
    expect(demoView(open, closed, null)).toMatchObject({ shown: 1, lift: 0 })
  })

  it('收起後看不到;沒開過也看不到', () => {
    expect(demoView(closed, closed, null).shown).toBe(0)
    const after = applyDemo(open, 'demoClose', {})
    expect(demoView(after, open, { kind: 'demoClose', p: 1, local: 400 }).shown).toBe(0)
  })

  it('對話:進行中的那一則帶進度,其餘都是 1(同一格從頭算與從中間 seek 過來結果相同)', () => {
    const talked = applyDemo(open, 'demoAi', { demoAi: { say: '好' } })
    expect(demoView(talked, open, { kind: 'demoAi', p: 0.3, local: 100 }).p).toBe(0.3)
    expect(demoView(talked, open, null).p).toBe(1)
    expect(demoView(talked, open, { kind: 'seek', p: 0.3, local: 100 }).p).toBe(1)
  })

  it('建議句:使用者送出那一步,點選的瞬間還看得到,之後收掉', () => {
    const withChip = applyDemo(open, 'demoSuggest', { demoSuggest: ['整理'] })
    const sent = applyDemo(withChip, 'demoAi', { demoAi: { user: '整理' } })
    expect(demoView(withChip, open, null).suggest).toEqual(['整理'])
    expect(demoView(sent, withChip, { kind: 'demoAi', p: 0.1, local: 100 }).suggest).toEqual(['整理'])
    expect(demoView(sent, withChip, { kind: 'demoAi', p: 0.6, local: 900 }).suggest).toBeNull()
    expect(demoView(sent, withChip, null).suggest).toBeNull()
  })

  it('seek 回溯:同一組動作從頭算兩次得到同樣的狀態', () => {
    const run = () => ['demoOpen', 'demoSuggest', 'demoAi'].reduce((st, k) => actor.apply!(st, k as never, { demoOpen: true, demoSuggest: ['a'], demoAi: { user: 'a' } }), start())
    expect(run()).toEqual(run())
  })
})
