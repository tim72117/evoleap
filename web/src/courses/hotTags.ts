// 熱門主題標籤:從已開放的課(標題 + 簡介)裡數候選詞出現在幾堂課,課數多的排前面。
// 候選詞是人工挑的工具與技術名(想增減直接改這裡);「AI、網頁、瀏覽器、需求」這類幾乎每課都沾得上、沒有辨識性的詞不放;少於 2 堂課的不列,免得點下去只剩一張。
export const TAG_CANDIDATES = ['Claude Code', 'Agent Skill', 'Git', 'GitHub', 'GitHub Pages', 'DNS', 'HTTPS', '終端機', 'Node.js', '開發者工具', 'HTML', 'CSS', 'JavaScript', 'DOM', '3D 列印'] as const

/** 意圖標籤(「我想做什麼」):課名或簡介出現任一關鍵字就算;有一堂課就列,排在工具標籤前面 */
export const INTENT_TAGS: Record<string, readonly string[]> = {
  自動化發文: ['粉絲專頁', '貼文'],
  投放廣告: ['廣告'],
  讓網站上線: ['部署', '上線'],
  換成自己的網址: ['網域'],
  做一頁網站: ['一頁式網站', '個人介紹頁'],
  收訂單: ['訂購單', '訂單'],
  避免金鑰外洩: ['.gitignore', '金鑰'],
}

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
  const text = `${card.title} ${card.summary ?? ''}`
  return (INTENT_TAGS[tag] ?? [tag]).some((word) => matcher(word).test(text))
}

export function hotTags(cards: { title: string; summary?: string }[], limit = 12, min = 2): HotTag[] {
  const count = (tag: string): HotTag => ({ tag, count: cards.filter((c) => cardHasTag(c, tag)).length })
  const byCount = (a: HotTag, b: HotTag): number => b.count - a.count
  const intents = Object.keys(INTENT_TAGS).map(count).filter((x) => x.count >= 1).sort(byCount)
  const tools = TAG_CANDIDATES.map(count).filter((x) => x.count >= min).sort(byCount)
  return [...intents, ...tools].slice(0, limit)
}
