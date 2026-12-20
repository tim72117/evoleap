// ttsNarrator.ts — 管理模式退路朗讀的執行端:每 100ms 讀外殼狀態,交給 ttsStep 決定動作,再呼叫 speechSynthesis。
// 純邏輯在 ttsFallback.ts;這裡只做 speechSynthesis 與計時,學員頁不會建立它。
import { pickVoice, ttsRate, ttsStep, TTS_IDLE, type TtsLine, type TtsState } from './ttsFallback'

/** 外殼提供的狀態(Shell 的子集) */
export type TtsShell = { readonly time: number; readonly playing: boolean; readonly scrubbing: boolean; readonly muted: boolean; readonly silent: boolean; readonly rate: number }

export interface TtsNarrator {
  /** 換旁白清單(腳本重新載入、示範清單改變) */
  setLines(lines: TtsLine[]): void
  /** 這一刻是不是在用內建朗讀出聲(給畫面上的小標示) */
  readonly speaking: boolean
  destroy(): void
}

const TICK_MS = 100

export function createTtsNarrator(shell: () => TtsShell | null, onSpeaking?: (on: boolean) => void): TtsNarrator {
  const synth = window.speechSynthesis
  let lines: TtsLine[] = []
  let st: TtsState = TTS_IDLE
  let token = 0
  let speakingNow = false
  const setSpeaking = (on: boolean): void => {
    if (on === speakingNow) return
    speakingNow = on
    onSpeaking?.(on)
  }
  const speak = (idx: number, shellRate: number): void => {
    const line = lines[idx]
    if (!line) return
    synth.cancel()
    const mine = ++token
    const u = new SpeechSynthesisUtterance(line.text)
    u.lang = 'zh-TW'
    const voice = pickVoice(synth.getVoices())
    if (voice) u.voice = voice
    u.rate = ttsRate(line, shellRate)
    u.volume = 1
    // 被我們自己 cancel 的句子(token 已換)不算念完;自然念完才標 done,暫停再播時不重念
    u.onend = () => {
      if (mine !== token) return
      st = { ...st, speaking: false, done: true }
      setSpeaking(false)
    }
    u.onerror = () => {
      if (mine !== token) return
      st = { ...st, speaking: false, done: true }
      setSpeaking(false)
    }
    setSpeaking(true)
    synth.speak(u)
  }
  const timer = window.setInterval(() => {
    const sh = shell()
    if (!sh) return
    const r = ttsStep(st, lines, { t: sh.time, playing: sh.playing, scrubbing: sh.scrubbing, muted: sh.muted, silent: sh.silent })
    st = r.st
    if (r.cmd.kind === 'cancel') {
      token++
      synth.cancel()
      setSpeaking(false)
    } else if (r.cmd.kind === 'speak') speak(r.cmd.idx, sh.rate)
  }, TICK_MS)
  return {
    setLines(next) {
      lines = next
      token++
      synth.cancel()
      st = { ...TTS_IDLE }
      setSpeaking(false)
    },
    get speaking() {
      return speakingNow
    },
    destroy() {
      window.clearInterval(timer)
      token++
      synth.cancel()
      setSpeaking(false)
    },
  }
}
