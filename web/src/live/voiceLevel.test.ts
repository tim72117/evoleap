import { describe, expect, it } from 'vitest'
import { mergeVoiceLines, voiceLevelAt } from './voiceLevel'

describe('mergeVoiceLines', () => {
  const base = [{ at: 0, text: 'a' }, { at: 5000, text: 'c' }]
  const extra = [{ at: 2000, text: 'b' }]
  it('依開始時間合併;沒有額外台詞回原陣列', () => {
    expect(mergeVoiceLines(base, extra).map((l) => l.text)).toEqual(['a', 'b', 'c'])
    expect(mergeVoiceLines(base, [])).toBe(base)
  })
  it('預先合併的結果和每格現算的 voiceLevelAt 一致', () => {
    const dur = { a: 1000, b: 1000, c: 1000 }
    const merged = mergeVoiceLines(base, extra)
    for (const ms of [0, 500, 2300, 5400, 9000]) {
      expect(voiceLevelAt(merged, dur, undefined, ms)).toEqual(voiceLevelAt([...base, ...extra].sort((x, y) => x.at - y.at), dur, undefined, ms))
    }
  })
})
