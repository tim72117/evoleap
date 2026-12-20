import { describe, expect, it } from 'vitest'
import { lineIndexAt, pickVoice, ttsEnabled, ttsRate, ttsStep, TTS_IDLE, uncoveredLines, type TtsInput, type TtsLine } from './ttsFallback'

const lines: TtsLine[] = [
  { at: 0, end: 4000, text: '第一句旁白在這裡' },
  { at: 4000, end: 9000, text: '第二句旁白也在這裡' },
]
const on: TtsInput = { t: 100, playing: true, scrubbing: false, muted: false, silent: false }

describe('ttsEnabled', () => {
  const q = (s: string) => new URLSearchParams(s)
  it('只有管理模式(?draft=1 / ?scenes=1)啟用', () => {
    expect(ttsEnabled({ embed: false, search: q('draft=1'), supported: true })).toBe(true)
    expect(ttsEnabled({ embed: false, search: q('scenes=1'), supported: true })).toBe(true)
  })
  it('學員頁、嵌入、瀏覽器不支援都不啟用', () => {
    expect(ttsEnabled({ embed: false, search: q(''), supported: true })).toBe(false)
    expect(ttsEnabled({ embed: false, search: q('aspect=landscape'), supported: true })).toBe(false)
    expect(ttsEnabled({ embed: true, search: q('draft=1'), supported: true })).toBe(false)
    expect(ttsEnabled({ embed: false, search: q('draft=1'), supported: false })).toBe(false)
  })
})

describe('uncoveredLines', () => {
  const spoken = [
    { at: 0, text: 'A' },
    { at: 3000, text: 'B' },
    { at: 7000, text: 'C' },
  ]
  it('沒有任何音檔:全部都念,end 是下一句的開始或全長', () => {
    expect(uncoveredLines(spoken, [], 10000)).toEqual([
      { at: 0, end: 3000, text: 'A' },
      { at: 3000, end: 7000, text: 'B' },
      { at: 7000, end: 10000, text: 'C' },
    ])
  })
  it('有音檔涵蓋的句子不念,缺的才念', () => {
    const r = uncoveredLines(spoken, [{ at: 0, ms: 2500 }, { at: 7000, ms: 2000 }], 10000)
    expect(r.map((x) => x.text)).toEqual(['B'])
    expect(r[0].end).toBe(7000) // end 看全部旁白,不只看沒語音的
  })
  it('章節音軌的一段範圍涵蓋範圍內所有句子', () => {
    expect(uncoveredLines(spoken, [{ at: 0, ms: 5000 }], 10000).map((x) => x.text)).toEqual(['C'])
  })
  it('空白旁白不念', () => {
    expect(uncoveredLines([{ at: 0, text: '  ' }], [], 1000)).toEqual([])
  })
})

describe('lineIndexAt', () => {
  it('依時間找句子,超過這句可用時間就是 -1', () => {
    expect(lineIndexAt(lines, 0)).toBe(0)
    expect(lineIndexAt(lines, 4000)).toBe(1)
    expect(lineIndexAt(lines, 9000)).toBe(-1)
    expect(lineIndexAt([{ at: 500, end: 900, text: 'x' }], 100)).toBe(-1)
  })
})

describe('ttsRate', () => {
  it('倍速跟著外殼,限制在 0.8~2', () => {
    const l = { at: 0, end: 10000, text: '一二三四五' }
    expect(ttsRate(l, 1)).toBeGreaterThanOrEqual(0.8)
    expect(ttsRate(l, 2)).toBeGreaterThan(ttsRate(l, 1) - 0.0001)
    expect(ttsRate({ at: 0, end: 100, text: '很長很長很長很長很長很長很長很長' }, 1)).toBe(2)
  })
})

describe('ttsStep', () => {
  it('播放中進入一句:念那一句', () => {
    const r = ttsStep(TTS_IDLE, lines, on)
    expect(r.cmd).toEqual({ kind: 'speak', idx: 0 })
    expect(r.st.speaking).toBe(true)
  })
  it('念完(done)後不重複念', () => {
    const a = ttsStep(TTS_IDLE, lines, on)
    const done = { ...a.st, speaking: false, done: true }
    expect(ttsStep(done, lines, { ...on, t: 200 }).cmd).toEqual({ kind: 'none' })
  })
  it('時間走到下一句:換念下一句(同一個 tick 內由念者先 cancel 舊的)', () => {
    const a = ttsStep(TTS_IDLE, lines, on)
    const r = ttsStep(a.st, lines, { ...on, t: 4050 })
    expect(r.cmd).toEqual({ kind: 'speak', idx: 1 })
  })
  it('超過這句可用時間:截斷', () => {
    const a = ttsStep(TTS_IDLE, lines, { ...on, t: 8900 })
    const r = ttsStep(a.st, lines, { ...on, t: 9000 })
    expect(r.cmd).toEqual({ kind: 'cancel' })
    expect(r.st.speaking).toBe(false)
  })
  it('暫停:取消;繼續播:從該句開頭重念', () => {
    const a = ttsStep(TTS_IDLE, lines, on)
    const p = ttsStep(a.st, lines, { ...on, t: 200, playing: false })
    expect(p.cmd).toEqual({ kind: 'cancel' })
    const r = ttsStep(p.st, lines, { ...on, t: 200 })
    expect(r.cmd).toEqual({ kind: 'speak', idx: 0 })
  })
  it('已念完的句子暫停再播不重念', () => {
    const done = { idx: 0, done: true, speaking: false, lastT: 3000 }
    const p = ttsStep(done, lines, { ...on, t: 3000, playing: false })
    expect(p.cmd).toEqual({ kind: 'none' })
    expect(ttsStep(p.st, lines, { ...on, t: 3000 }).cmd).toEqual({ kind: 'none' })
  })
  it('拖動:取消;拖完從那一句重念', () => {
    const a = ttsStep(TTS_IDLE, lines, on)
    const s = ttsStep(a.st, lines, { ...on, t: 5000, scrubbing: true })
    expect(s.cmd).toEqual({ kind: 'cancel' })
    expect(ttsStep(s.st, lines, { ...on, t: 5000 }).cmd).toEqual({ kind: 'speak', idx: 1 })
  })
  it('時間跳轉(下一段、點進度條)沒有拖動旗標也重念', () => {
    const done = { idx: 1, done: true, speaking: false, lastT: 6000 }
    expect(ttsStep(done, lines, { ...on, t: 500 }).cmd).toEqual({ kind: 'speak', idx: 0 })
  })
  it('靜音或互動模式靜音:不念', () => {
    expect(ttsStep(TTS_IDLE, lines, { ...on, muted: true }).cmd).toEqual({ kind: 'none' })
    expect(ttsStep(TTS_IDLE, lines, { ...on, silent: true }).cmd).toEqual({ kind: 'none' })
  })
})

describe('pickVoice', () => {
  it('優先 zh-TW,其次 zh-HK、本機的 zh,沒有 zh 回傳 null', () => {
    const v = (lang: string, localService = false) => ({ lang, localService })
    expect(pickVoice([v('en-US'), v('zh-CN'), v('zh_TW')])?.lang).toBe('zh_TW')
    expect(pickVoice([v('zh-CN'), v('zh-HK')])?.lang).toBe('zh-HK')
    expect(pickVoice([v('zh-CN'), v('cmn-CN'), v('zh-SG', true)])?.lang).toBe('zh-SG')
    expect(pickVoice([v('en-US')])).toBeNull()
  })
})
