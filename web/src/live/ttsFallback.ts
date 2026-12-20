// ttsFallback.ts — 管理模式的退路朗讀:旁白沒有錄好的語音時,用瀏覽器內建的 speechSynthesis 念出來,
// 讓管理者能順著腳本聽完整流程、檢查時間與場景。學員頁永遠不啟用(見 ttsEnabled)。
//
// 時間軸為主、朗讀盡力跟隨:每個 tick 依外殼的時間決定「現在該念哪一句」,
// 時間走到下一句、暫停、拖動、靜音時就取消目前這句;暫停後再播、拖動後都從該句開頭重念。
// 這個檔案只有純函式(挑句、決定動作、速率換算),實際呼叫 speechSynthesis 的在 ttsNarrator.ts。

/** 時間軸上的一句旁白(舞台的 narrations 或示範的旁白) */
export type SpokenLine = { at: number; text: string }

/** 要朗讀的一句:end 是這句最晚念到的時間(下一句旁白開始,或全長) */
export type TtsLine = { at: number; end: number; text: string }

/**
 * 退路朗讀只在管理模式啟用:草稿預覽(?draft=1)或場景控制條(?scenes=1),
 * 與 InteractiveScenePage 的 boardOn 同一個判斷;嵌入的小播放器、學員頁一律不啟用。
 */
export function ttsEnabled(opts: { embed: boolean; search: URLSearchParams; supported: boolean }): boolean {
  if (opts.embed || !opts.supported) return false
  return opts.search.get('scenes') === '1' || opts.search.get('draft') === '1'
}

/**
 * 挑出沒有語音的句子:已有音檔(clips)涵蓋的不念。
 * 單句音檔以 at 對應;章節音軌的一段範圍涵蓋 [at, at+ms) 內所有句子。
 */
export function uncoveredLines(spoken: SpokenLine[], clips: { at: number; ms: number }[], duration: number): TtsLine[] {
  const sorted = [...spoken].sort((a, b) => a.at - b.at)
  const out: TtsLine[] = []
  sorted.forEach((n, i) => {
    if (!n.text.trim()) return
    const covered = clips.some((c) => c.at <= n.at && n.at < c.at + Math.max(c.ms, 1))
    if (covered) return
    const next = sorted.slice(i + 1).find((x) => x.at > n.at)
    out.push({ at: n.at, end: next ? next.at : Math.max(duration, n.at + 1), text: n.text })
  })
  return out
}

/** 時間 t 落在哪一句(第幾個索引);不在任何一句裡回傳 -1 */
export function lineIndexAt(lines: TtsLine[], t: number): number {
  for (let i = lines.length - 1; i >= 0; i--) if (lines[i].at <= t) return t < lines[i].end ? i : -1
  return -1
}

/** 中文 TTS 自然語速約每秒 4.5 字(rate 1);依這句可用的時間與外殼倍速換算 rate,限制在聽得懂的範圍 */
export const NATURAL_MS_PER_CHAR = 220
export function ttsRate(line: TtsLine, shellRate: number): number {
  const span = Math.max(line.end - line.at, 1)
  const need = (line.text.length * NATURAL_MS_PER_CHAR * shellRate) / span
  return Math.min(2, Math.max(0.8, Math.max(need, Math.min(shellRate, 1.5) * 0.9)))
}

export type TtsState = {
  /** 目前(或剛念完)的是第幾句;-1 = 沒有 */
  idx: number
  /** 這句念完了(不要因為暫停再播又重念) */
  done: boolean
  /** 正在出聲 */
  speaking: boolean
  /** 上一個 tick 的時間(偵測跳轉) */
  lastT: number
}

export const TTS_IDLE: TtsState = { idx: -1, done: false, speaking: false, lastT: 0 }

export type TtsInput = {
  t: number
  playing: boolean
  scrubbing: boolean
  muted: boolean
  /** 互動模式暫時不出旁白聲音(shell.setSilent) */
  silent: boolean
}

export type TtsCmd = { kind: 'none' } | { kind: 'cancel' } | { kind: 'speak'; idx: number }

/** 時間跳這麼多以上(毫秒)就當成拖動/換段,重新從該句開頭念;每 tick 約 100ms,倍速最多 2× */
export const JUMP_MS = 800

/**
 * 每個 tick 呼叫一次:依外殼狀態算出下一個狀態與要做的動作。
 * - 不是播放中(暫停、拖動、靜音、互動模式靜音):取消正在念的;被打斷的句子之後再播會從頭重念
 * - 時間跳了(拖動、下一段):取消並從新位置那一句重念
 * - 時間走出這句(到了下一句,或超過這句可用的時間):取消(截斷),換下一句
 */
export function ttsStep(st: TtsState, lines: TtsLine[], input: TtsInput): { st: TtsState; cmd: TtsCmd } {
  const jumped = Math.abs(input.t - st.lastT) > JUMP_MS || input.scrubbing
  let cur: TtsState = { ...st, lastT: input.t }
  if (jumped) cur = { ...cur, idx: -1, done: false }
  const active = input.playing && !input.scrubbing && !input.muted && !input.silent
  const at = lineIndexAt(lines, input.t)
  const stop = (next: TtsState): { st: TtsState; cmd: TtsCmd } => ({ st: { ...next, speaking: false }, cmd: st.speaking ? { kind: 'cancel' } : { kind: 'none' } })
  // 被打斷(還沒念完)的句子,繼續播時要重念
  if (!active) return stop({ ...cur, done: st.speaking ? false : cur.done })
  if (at < 0) return stop({ ...cur, idx: -1, done: false })
  if (at !== cur.idx) return { st: { ...cur, idx: at, done: false, speaking: true }, cmd: { kind: 'speak', idx: at } }
  if (!cur.done && !cur.speaking) return { st: { ...cur, speaking: true }, cmd: { kind: 'speak', idx: at } }
  return { st: cur, cmd: { kind: 'none' } }
}

/** 挑 zh 聲音:優先 zh-TW,其次 zh-HK/zh-CN/任何 zh;沒有 zh 聲音回傳 null(瀏覽器用預設,語言標 zh-TW) */
export function pickVoice<T extends { lang: string; localService?: boolean }>(voices: T[]): T | null {
  const zh = voices.filter((v) => /^zh/i.test(v.lang.replace('_', '-')))
  const norm = (v: T): string => v.lang.replace('_', '-').toLowerCase()
  return zh.find((v) => norm(v) === 'zh-tw') ?? zh.find((v) => norm(v) === 'zh-hk') ?? zh.find((v) => v.localService) ?? zh[0] ?? null
}
