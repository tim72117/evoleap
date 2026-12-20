import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTtsNarrator, type TtsShell } from './ttsNarrator'

// 沒有 DOM 環境:用假的 speechSynthesis 驗證「該念、該取消」的順序
class FakeUtterance {
  onend: (() => void) | null = null
  onerror: (() => void) | null = null
  lang = ''
  rate = 1
  volume = 1
  voice: unknown = null
  constructor(public text: string) {}
}

describe('createTtsNarrator', () => {
  let spoken: FakeUtterance[]
  let cancels: number
  let shell: { -readonly [K in keyof TtsShell]: TtsShell[K] }
  beforeEach(() => {
    vi.useFakeTimers()
    spoken = []
    cancels = 0
    const synth = { speak: (u: FakeUtterance) => spoken.push(u), cancel: () => void cancels++, getVoices: () => [{ lang: 'zh-TW', name: 'x' }] }
    vi.stubGlobal('window', { speechSynthesis: synth, setInterval, clearInterval })
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
    shell = { time: 100, playing: true, scrubbing: false, muted: false, silent: false, rate: 1 }
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
  const lines = [
    { at: 0, end: 4000, text: '第一句' },
    { at: 4000, end: 9000, text: '第二句' },
  ]

  it('播放中念目前這句,用 zh-TW;念完不重念', () => {
    const n = createTtsNarrator(() => shell)
    n.setLines(lines)
    vi.advanceTimersByTime(100)
    expect(spoken.map((u) => u.text)).toEqual(['第一句'])
    expect(spoken[0].lang).toBe('zh-TW')
    spoken[0].onend?.()
    vi.advanceTimersByTime(500)
    expect(spoken).toHaveLength(1)
    n.destroy()
  })
  it('暫停取消、繼續播從該句重念;跳到下一句換念', () => {
    const n = createTtsNarrator(() => shell)
    n.setLines(lines)
    vi.advanceTimersByTime(100)
    const before = cancels
    shell.playing = false
    vi.advanceTimersByTime(100)
    expect(cancels).toBeGreaterThan(before)
    shell.playing = true
    vi.advanceTimersByTime(100)
    expect(spoken.map((u) => u.text)).toEqual(['第一句', '第一句'])
    shell.time = 4100
    vi.advanceTimersByTime(100)
    expect(spoken.at(-1)?.text).toBe('第二句')
    n.destroy()
  })
  it('舊句子被取消後的 onend 不算念完新句', () => {
    const n = createTtsNarrator(() => shell)
    n.setLines(lines)
    vi.advanceTimersByTime(100)
    const first = spoken[0]
    shell.time = 4100
    vi.advanceTimersByTime(100)
    first.onend?.() // 舊句子的結束事件晚到
    vi.advanceTimersByTime(300)
    expect(spoken).toHaveLength(2) // 第二句仍在念,沒有被當成念完而重念
    n.destroy()
  })
  it('靜音時不念;destroy 後停止計時並取消', () => {
    const n = createTtsNarrator(() => shell)
    n.setLines(lines)
    shell.muted = true
    vi.advanceTimersByTime(300)
    expect(spoken).toHaveLength(0)
    shell.muted = false
    vi.advanceTimersByTime(100)
    expect(spoken).toHaveLength(1)
    n.destroy()
    const c = cancels
    vi.advanceTimersByTime(1000)
    expect(spoken).toHaveLength(1)
    expect(cancels).toBe(c)
  })
})
