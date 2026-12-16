// 熱門主題標籤:從已開放的課(標題 + 簡介)裡數候選詞出現在幾堂課,課數多的排前面。
// 候選詞是人工挑的主題詞(想增減直接改這裡);少於 2 堂課的不列,免得點下去只剩一張。
export const TAG_CANDIDATES = ['AI', 'Claude', '網頁', 'HTML', 'CSS', 'JavaScript', 'DOM', '瀏覽器', 'Git', 'GitHub', '部署', '網域', 'DNS', 'HTTPS', '終端機', '檔案', '需求', '3D 列印'] as const

export type HotTag = { tag: string; count: number }

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// 英文詞用「單字邊界」比對(AI 不會命中 email、detail;Git 不會命中 GitHub);中文詞直接找子字串
const matcherCache = new Map<string, RegExp>()
function matcher(tag: string): RegExp {
  let re = matcherCache.get(tag)
  if (!re) {
    re = /^[\x20-\x7e]+$/.test(tag) ? new RegExp(`(?<![A-Za-z0-9])${esc(tag)}(?![A-Za-z0-9])`, 'i') : new RegExp(esc(tag))
    matcherCache.set(tag, re)
  }
  return re
}

export function cardHasTag(card: { title: string; summary?: string }, tag: string): boolean {
  return matcher(tag).test(`${card.title} ${card.summary ?? ''}`)
}

export function hotTags(cards: { title: string; summary?: string }[], limit = 10, min = 2): HotTag[] {
  return TAG_CANDIDATES.map((tag) => ({ tag: tag as string, count: cards.filter((c) => cardHasTag(c, tag)).length }))
    .filter((x) => x.count >= min)
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
}
