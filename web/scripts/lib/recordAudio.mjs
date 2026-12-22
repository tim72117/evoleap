// recordAudio.mjs — 錄影音軌的排程(純函式,不碰 ffmpeg、網路)。
// 時間來源只有一個:舞台的 stage.narrations(window.__promo.narrations)。旁白、頂層步驟的角色台詞(開始後 LINE_DELAY)、
// demo 內的角色台詞(flattenDemos/planLines 排好的時間)都在那份清單裡,和畫面上的泡泡是同一份排程;這裡只負責
// 對到 .voice.json 的音檔、裁出錄影範圍、檢查缺音檔與重疊。
import { demoSpeakerLines } from './narrationLines.mjs'

/** 腳本裡所有角色台詞(有列在 voice.speakers 的演員):頂層步驟的 say、互動點 demo[].do 裡的 say。沒有 speakers 回傳空陣列。 */
export function speakerLines(script) {
  const speakers = script?.voice?.speakers || {}
  if (!Object.keys(speakers).length) return []
  const castKeys = Object.keys(script.cast || {})
  const out = []
  for (const s of script.steps || []) {
    if (typeof s?.say !== 'string' || s.checkpoint) continue
    const who = s.on ?? (castKeys.length === 1 ? castKeys[0] : undefined)
    if (who && speakers[who]) out.push({ text: s.say, who })
  }
  for (const l of demoSpeakerLines(script).lines) out.push({ text: l.text, who: l.who })
  return out
}

/** 有 speakers 的腳本,台詞缺音檔(.voice.json 沒有、或沒有 .voice.json)時回傳缺的台詞清單;沒有 speakers 的舊腳本一律回傳空陣列 */
export function missingSpeakerClips(script, voice) {
  return speakerLines(script).filter((l) => !voice?.clips?.[l.text]).map((l) => l.text).filter((t, i, a) => a.indexOf(t) === i)
}

/** 缺音檔的台詞依錄影範圍 [from, to) 分成會用到的(needed,開始時間落在範圍內,要中止)與範圍外的(skipped,只警告);narrations 是 stage.narrations */
export function splitMissingByRange(missing, narrations, from, to) {
  const needed = []
  const skipped = []
  for (const t of missing) (narrations.some((n) => n.text === t && n.at >= from && n.at < to) ? needed : skipped).push(t)
  return { needed, skipped }
}

/**
 * 依時間軸排出錄影音軌:範圍 [from, to) 內的片段,回傳 [{ text, file, at, ms, delay(毫秒,在輸出裡的位置), skip(範圍開頭已播過的毫秒) }],依 at 排序。
 * narrations 是 stage.narrations(含旁白與角色台詞);沒有音檔的略過。
 */
export function planAudio(narrations, clips, from, to) {
  const plan = []
  for (const n of [...narrations].sort((a, b) => a.at - b.at)) {
    const clip = clips?.[n.text]
    if (!clip) continue
    if (n.at + clip.ms <= from || n.at >= to) continue
    plan.push({ text: n.text, file: clip.file, at: n.at, ms: clip.ms, delay: Math.max(0, n.at - from), skip: Math.max(0, from - n.at) })
  }
  return plan
}

/** 相鄰兩段播放時間重疊的地方([{ a, b, ms }],ms 是重疊長度);容許 1ms 誤差 */
export function findOverlaps(plan) {
  const out = []
  const sorted = [...plan].sort((x, y) => x.at - y.at)
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1]
    const ms = prev.at + prev.ms - sorted[i].at
    if (ms > 1) out.push({ a: prev.text, b: sorted[i].text, ms: Math.round(ms) })
  }
  return out
}
