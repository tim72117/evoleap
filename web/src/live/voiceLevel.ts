// voiceLevel.ts — 由時間軸時間算出「目前語音的音量(0..1)」,給演員做跟著聲音跳的效果(例如 meet-call 說話者的呼吸燈)。
// 只用 旁白/台詞的開始時間 + 語音長度 + .voice.json 的 levels(每 50ms 一個 0..9 字元)算,不看 <audio> 的 currentTime:
// 同一個時間永遠得到同一個值,播放、拖曳、錄影(音軌事後混音、頁面沒有可用的 audio)結果一樣。

/** levels 的取樣間隔(毫秒),同 scripts/voice.mjs 寫進 .voice.json 的 */
export const LEVEL_STEP_MS = 50
// 衰減:每過一格(50ms)剩這個比例,聲音一停光暈約 0.3 秒內收掉
const DECAY = 0.62
// 最多往回看幾格(0.62^6 ≈ 5%,再早的可忽略)
const LOOKBACK = 6

export interface VoiceLine { at: number; text: string }

/** 單段語音在 local(相對這段開始的毫秒)的原始音量 0..1;超出範圍回傳 0 */
function rawAt(levels: string, local: number): number {
  const i = Math.floor(local / LEVEL_STEP_MS)
  const c = i >= 0 && i < levels.length ? levels.charCodeAt(i) - 48 : 0
  return c >= 0 && c <= 9 ? c / 9 : 0
}

/**
 * ms 這一刻的語音音量(0..1,已平滑);沒有語音(不在任何一段裡)或這段沒有 levels 時回傳 null。
 * lines 要依 at 排序(舞台的 narrations);durations/levels 的 key 是語音文字。
 * 平滑:取前幾格音量隨時間連續衰減後的最大值(起音立即、收音漸弱),畫面不會一格一格跳。
 */
export function voiceLevelAt(lines: readonly VoiceLine[], durations: Record<string, number>, levels: Record<string, string> | undefined, ms: number): number | null {
  if (!levels) return null
  let cur: VoiceLine | null = null
  for (const l of lines) {
    if (l.at > ms) break
    const d = durations[l.text]
    if (d != null && ms < l.at + d) cur = l
  }
  const lv = cur && levels[cur.text]
  if (!cur || !lv) return null
  const local = ms - cur.at
  const pos = local / LEVEL_STEP_MS
  const base = Math.floor(pos)
  const frac = pos - base
  let out = 0
  for (let j = 0; j <= LOOKBACK; j++) out = Math.max(out, rawAt(lv, (base - j) * LEVEL_STEP_MS) * DECAY ** (j + frac))
  return out
}

/** 角色台詞與額外台詞(互動示範)合併、依開始時間排好;沒有額外台詞就原陣列(舞台在 setExtraVoice 時建一次快取,每格不再重排) */
export function mergeVoiceLines<T extends VoiceLine>(base: readonly T[], extra: readonly T[]): readonly T[] {
  return extra.length ? [...base, ...extra].sort((a, b) => a.at - b.at) : base
}
