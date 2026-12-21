import { describe, expect, it } from 'vitest'
import { keepsTaken, takesPress } from './pressHands'
import page from './StaticActor.tsx?raw'

describe('takesPress(示範中學員的點擊交不交給演員)', () => {
  const has = () => true
  const none = () => false
  it('宣告 selfPress 的演員:和原本一樣', () => {
    expect(takesPress('ws', true, undefined, none)).toBe(true)
  })
  it('沒有 selfPress:列在 operable 而且有 press 才算', () => {
    expect(takesPress('term', undefined, ['term', 'as'], has)).toBe(true)
    expect(takesPress('term', undefined, ['term'], none)).toBe(false)
    expect(takesPress('term', undefined, ['as'], has)).toBe(false)
    expect(takesPress('term', undefined, undefined, has)).toBe(false)
  })
  it('StaticActor 用這個判斷', () => {
    expect(page).toContain('!takesPress(owner,')
  })
})

describe('keepsTaken(學員接手的畫面收不收回)', () => {
  const base = { playing: true, time: 12, heldAt: 5, free: false, away: false, interacting: false }
  it('互動階段旁白照播、時間在走也留著(software 3.1、3.2 的 ai.try、指令列挑指令)', () => {
    expect(keepsTaken({ ...base, interacting: true })).toBe(true)
  })
  it('示範接手、保留中的段落:留著', () => {
    expect(keepsTaken({ ...base, free: true })).toBe(true)
    expect(keepsTaken({ ...base, away: true })).toBe(true)
  })
  it('自動播放:停在原時間才留,按播放或換位置就收回', () => {
    expect(keepsTaken({ ...base, playing: false, time: 5 })).toBe(true)
    expect(keepsTaken(base)).toBe(false)
    expect(keepsTaken({ ...base, playing: false })).toBe(false)
  })
  it('StaticActor 的 watch 用這個判斷,互動階段看 frozen', () => {
    expect(page).toContain('keepsTaken({')
    expect(page).toContain('interacting: frozenRef.current')
  })
})
