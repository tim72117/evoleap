// 全部課程清單(有哪些課、怎麼分組、課名、簡介、主題名稱與標語):從資料庫讀(GET /api/courses,公開不用登入)。
import { langQuery } from '../i18n/current'
import { useLocale } from '../i18n/I18nProvider'
import { useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { contentKey } from './cacheEpoch'
import type { CourseAccess, CourseArtKind } from './courseMap'

export type CourseListItem = {
  id: string
  title: string
  summary?: string
  access: CourseAccess
  art?: CourseArtKind
  /** 這門課所屬主題的名稱與標語;同一個主題的課在清單裡是連續的 */
  topicId: string
  topic: string
  topicSlogan: string
  /** 主題頁網址(伺服器一律有給);省略表示主題頁就是課程總覽 /courses/<id> */
  topicPath?: string
  /** false 表示這門課沒有自己的總覽頁 /courses/<id>(卡片連到主題頁);省略視為 true */
  overview?: boolean
  /** true:所屬主題還沒發布(伺服器只把這種課給管理員) */
  draft?: boolean
}

export type CourseTopicGroup = { topicId: string; topic: string; topicSlogan: string; topicPath: string; courses: CourseListItem[] }

export async function fetchCourseList(): Promise<CourseListItem[]> {
  const res = await fetch(`/api/courses${langQuery()}`, { credentials: 'same-origin' })
  if (!res.ok) throw new Error(`課程清單讀取失敗(${res.status})`)
  return ((await res.json()) as { courses: CourseListItem[] }).courses
}

/** 連續同 topic 的課分成一組;主題頁網址沒給就是這組第一門課的總覽頁 */
export function groupByTopic(courses: CourseListItem[]): CourseTopicGroup[] {
  const groups: CourseTopicGroup[] = []
  for (const c of courses) {
    const last = groups[groups.length - 1]
    if (last && last.topic === c.topic) last.courses.push(c)
    else groups.push({ topicId: c.topicId, topic: c.topic, topicSlogan: c.topicSlogan, topicPath: c.topicPath || `/courses/${c.id}`, courses: [c] })
  }
  return groups
}

export type CourseListState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; courses: CourseListItem[]; /** 目前身分看不到的未發布課程 id(管理員模擬訪客或會員時) */ hidden?: string[] }

// 讀過的清單記在記憶體(回到上一頁先用記住的,背景再讀一次更新);同時間只打一個請求
const listCache = new Map<string, CourseListItem[]>()
const inflight = new Map<string, Promise<CourseListItem[]>>()
function loadCourseList(key: string): Promise<CourseListItem[]> {
  let p = inflight.get(key)
  if (!p) {
    p = fetchCourseList()
      .then((list) => {
        listCache.set(key, list)
        return list
      })
      .finally(() => inflight.delete(key))
    inflight.set(key, p)
  }
  return p
}

export function useCourseList(): CourseListState {
  // 快取依語言分開:切換語言(頁面不重載時)要重讀,課程名稱才會換
  const { locale } = useLocale()
  // 登入的人也是 key 的一部分:管理員的清單多了整門課都先不公開的課,登入、登出後要重讀
  const user = useAuth().user
  const who = user?.id ?? 'guest'
  const admin = !!user?.isAdmin
  const key = contentKey(locale, who)
  const [res, setRes] = useState<{ key: string; state: CourseListState } | null>(null)
  const hit = listCache.get(key)
  const state: CourseListState = res?.key === key ? res.state : hit ? { status: 'ready', courses: hit } : { status: 'loading' }
  useEffect(() => {
    let cancelled = false
    loadCourseList(key).then(
      (courses) => !cancelled && setRes({ key, state: { status: 'ready', courses } }),
      // 已經有記住的就繼續用,沒有才是讀不到
      () => !cancelled && setRes((r) => (r?.key === key && r.state.status === 'ready') || listCache.has(key) ? r : { key, state: { status: 'error' } }),
    )
    return () => {
      cancelled = true
    }
  }, [key])
  // 管理員模擬訪客或會員時,server 仍回管理員的清單(cookie 沒變):沒有主題的課(「尚未分類」,只有管理員能看)在前端拿掉
  // 未發布主題的課(draft)同樣拿掉,並記下 id 讓單課網址也擋得住(site/PublishGate.tsx)
  if (!admin && state.status === 'ready') {
    return { status: 'ready', courses: state.courses.filter((c) => c.topicId && !c.draft), hidden: state.courses.filter((c) => c.draft).map((c) => c.id) }
  }
  return state
}
