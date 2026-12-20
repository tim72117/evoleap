import { describe, expect, it } from 'vitest'
import actor, { tapState } from './actor'

const st = actor.init!({})

describe('player', () => {
  it('init 預設三個章節、進度 0', () => {
    expect(st.pos).toBe(0)
    expect(st.chapters).toHaveLength(3)
  })
  it('seek / jump / tap next 改進度', () => {
    expect(actor.apply!(st, 'seek', { seek: { to: 0.5 } }).pos).toBe(0.5)
    expect(actor.apply!(st, 'jump', { jump: 2 }).pos).toBe(0.72)
    expect(tapState(st, 'next').pos).toBe(0.38)
    expect(tapState({ ...st, pos: 0.72 }, 'next').pos).toBe(1)
  })
  it('play 切換,壞參數丟錯', () => {
    expect(tapState(st, 'play').playing).toBe(true)
    expect(() => tapState(st, 'volume')).toThrow('沒有按鈕')
    expect(() => actor.apply!(st, 'jump', { jump: 9 })).toThrow('沒有第 9')
    expect(() => actor.apply!(st, 'seek', { seek: { to: 2 } })).toThrow('0 到 1')
  })
})
