// 封面的關鍵詞:從一堂課的標題與一句話簡介切出幾個關鍵知識詞(標題各段優先,再補簡介各句);太長(>12 字)或和整個標題一樣的不要。
export function lessonKeywords(title: string, summary = '', n = 4): string[] {
  const split = (s: string) =>
    s
      .split(/[：:，,。；;、·・/|]|\s[×x]\s|並且|並|而且|以及|再|與|和|跟|讓|到/)
      .map((x) => x.replace(/^(了解|認識|學會|學習|看懂|用|做出|讓)\s*/, '').trim())
      .filter((x) => x.length >= 2 && x.length <= 12 && x !== title)
  const out: string[] = []
  for (const k of [...split(title), ...split(summary)]) if (!out.includes(k)) out.push(k)
  return out.slice(0, n)
}
