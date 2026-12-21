import { describe, expect, it } from 'vitest'
import { dispatchOf, type AiState } from '../ai-assistant/model'
import { apply, init, type ThenNowState, type ThenNowStep } from './actor'
import { writeProps } from './fixtures'

// 「現在」沒有自己的輸入畫面:學員按 AI 面板的套用鈕,由 asks.<代號>.result 把 tell、craft 派給 then-now。
describe('then-now:AI 面板的套用結果', () => {
  const press = (result: ({ on: string } & Record<string, unknown>)[]): ThenNowState => {
    const state = { from: { apply: 'agent' }, asks: { agent: { prompt: 'p', result } } } as unknown as AiState
    let st = apply(init(writeProps()), 'turn', { turn: 'now' })
    for (const { to, action } of dispatchOf('aiApply', state)) {
      expect(to).toBe('lab')
      st = apply(st, 'tell' in action ? 'tell' : 'craft', action as ThenNowStep)
    }
    return st
  }

  it('tell 帶著 want 派過來,做出那一版', () => {
    expect(press([{ on: 'lab', tell: '額滿請關閉', ms: 1, want: 'full' }, { on: 'lab', craft: true }])).toMatchObject({ told: '額滿請關閉', want: 'full', made: true })
  })

  it('result 的 tell 漏了 want:套用時報錯', () => {
    expect(() => press([{ on: 'lab', tell: '額滿請關閉', ms: 1 }, { on: 'lab', craft: true }])).toThrow(/tell 要寫 want/)
  })
})
