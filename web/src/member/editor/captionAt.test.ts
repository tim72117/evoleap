import { describe, expect, it } from 'vitest'
import { captionAt } from './captionAt'

const spans = [
  { from: 400, to: 1000, text: '第一句' },
  { from: 1000, to: 1800, text: '第二句' },
  { from: 3000, to: 4000, text: '第三句' },
]

describe('captionAt', () => {
  it('區間內回該句,起點含、終點不含', () => {
    expect(captionAt(spans, 400)).toBe('第一句')
    expect(captionAt(spans, 999)).toBe('第一句')
    expect(captionAt(spans, 1000)).toBe('第二句')
    expect(captionAt(spans, 3500)).toBe('第三句')
  })
  it('沒有旁白的時刻為空', () => {
    expect(captionAt(spans, 0)).toBe('')
    expect(captionAt(spans, 1800)).toBe('')
    expect(captionAt(spans, 2500)).toBe('')
    expect(captionAt(spans, 4000)).toBe('')
    expect(captionAt([], 100)).toBe('')
  })
  it('拖動到任意時刻(含倒退)結果只和時間有關', () => {
    expect(captionAt(spans, 3500)).toBe('第三句')
    expect(captionAt(spans, 500)).toBe('第一句')
  })
})
