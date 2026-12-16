// 首頁課程清單:什麼時候畫清單、側欄列哪些主題。

/** 等課程地圖的上限(毫秒):超過就先畫讀到的卡片 */
export const MAP_WAIT_MS = 4000

/** 全部地圖讀完才畫;等夠久或之前畫過的,有卡片就畫(不再整頁換回佔位) */
export const gridVisible = (s: { loading: boolean; cards: number; waited: boolean; shownBefore: boolean }): boolean =>
  !s.loading || (s.cards > 0 && (s.waited || s.shownBefore))

/** 側欄的主題 [id, 名稱]:照課程清單的順序,只扣掉確定看不到的課 */
export function sidebarTopics(courses: { id: string; topicId: string; topic: string }[], skipped: Set<string>, unassigned: string): [string, string][] {
  return [...new Map(courses.filter((c) => !skipped.has(c.id)).map((c) => [c.topicId || unassigned, c.topic] as const))]
}
