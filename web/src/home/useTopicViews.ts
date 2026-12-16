import { useEffect, useState } from 'react'

// 首頁主題卡片的觀看次數與開放時間(GET /api/topics/views:views 是每個主題底下各課的訪客打開次數加會員看過的課數,
// opened 是主題 id → 底下已開放的課最近一次開放的時間,排序時「開放不到 NEW_DAYS 天」算新課)。
// 同一份在這個分頁裡只讀一次;讀不到就不顯示(回 null),不影響卡片的其他內容。
// 讀不到的結果不記住(例如部署中的短暫 503),下次再進首頁或課程列表會重試。
export type TopicStats = { views: Record<string, number>; opened: Record<string, string>; lessons: Record<string, number> }
let cache: Promise<TopicStats | null> | undefined

function loadTopicViews(): Promise<TopicStats | null> {
  if (!cache) {
    const p: Promise<TopicStats | null> = fetch('/api/topics/views')
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { views?: Record<string, number>; opened?: Record<string, string>; lessons?: Record<string, number> } | null) => (body?.views ? { views: body.views, opened: body.opened ?? {}, lessons: body.lessons ?? {} } : null))
      .catch(() => null)
    cache = p
    void p.then((v) => {
      if (v === null && cache === p) cache = undefined
    })
  }
  return cache
}

function useTopicStats(): TopicStats | null {
  const [stats, setStats] = useState<TopicStats | null>(null)
  useEffect(() => {
    let cancelled = false
    loadTopicViews().then((v) => !cancelled && setStats(v))
    return () => {
      cancelled = true
    }
  }, [])
  return stats
}

/** 主題 id → 觀看次數;還沒讀到或讀不到是 null */
export function useTopicViews(): Record<string, number> | null {
  return useTopicStats()?.views ?? null
}

/** 「課程 id/課號」→ 觀看次數(全部課程卡片);還沒讀到或讀不到是 null */
export function useLessonViews(): Record<string, number> | null {
  return useTopicStats()?.lessons ?? null
}

/** 主題 id → 最近一次開放的時間(RFC3339);還沒讀到、讀不到或沒有紀錄時是空的(當沒有新課) */
export function useTopicOpened(): Record<string, string> {
  return useTopicStats()?.opened ?? EMPTY
}
const EMPTY: Record<string, string> = {}

/** 開放不到這麼多天的主題算新課,排在最前面 */
export const NEW_DAYS = 14

const isNewTopic = (id: string, opened: Record<string, string> | undefined, now: Date): boolean => {
  const t = Date.parse(opened?.[id] ?? '')
  return !Number.isNaN(t) && now.getTime() - t < NEW_DAYS * 86_400_000
}

/** 依觀看次數由多到少排,新課(opened 裡開放不到 NEW_DAYS 天)先排;次數一樣(或還沒讀到次數)照原本的順序 */
export function sortByViews<T>(items: T[], idOf: (item: T) => string | undefined, views: Record<string, number> | null, opened: Record<string, string> = {}, now: Date = new Date()): T[] {
  if (!views) return items
  const n = (item: T) => views[idOf(item) ?? ''] ?? 0
  const fresh = (item: T) => (isNewTopic(idOf(item) ?? '', opened, now) ? 0 : 1)
  return items
    .map((item, i) => ({ item, i }))
    .sort((a, b) => fresh(a.item) - fresh(b.item) || n(b.item) - n(a.item) || a.i - b.i)
    .map((x) => x.item)
}

/**
 * 首頁主打之後的主題順序:新課先排,接著是已開放的主題依觀看次數由多到少,最後是還沒開放的(照原本的順序)。
 * 次數一樣、或還沒讀到次數,照原本的順序。
 */
export function rankTopics<T extends { id: string; open?: boolean }>(items: T[], views: Record<string, number> | null, opened: Record<string, string> = {}, now: Date = new Date()): T[] {
  const group = (t: T) => (isNewTopic(t.id, opened, now) ? 0 : t.open ? 1 : 2)
  const n = (t: T) => (group(t) === 1 ? (views?.[t.id] ?? 0) : 0)
  return items
    .map((item, i) => ({ item, i }))
    .sort((a, b) => group(a.item) - group(b.item) || n(b.item) - n(a.item) || a.i - b.i)
    .map((x) => x.item)
}
