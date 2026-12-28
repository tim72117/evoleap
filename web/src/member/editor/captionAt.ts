// 預覽字幕:依旁白時間表算出某一刻要顯示的句子。純函式。
// 時間表就是舞台排好的 stage.captions(旁白切成單行、按時間分配;腳本有 demo 時是展開後的腳本),
// 與時間軸「旁白」列、課程播放器用的是同一份來源。
export interface CaptionSpan {
  from: number
  to: number
  text: string
}

/** ms 落在 [from, to) 的那一句;沒有旁白的時刻回空字串 */
export function captionAt(spans: readonly CaptionSpan[], ms: number): string {
  for (const c of spans) if (ms >= c.from && ms < c.to) return c.text
  return ''
}
