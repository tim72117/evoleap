// 未發布主題的網址把關:管理員以外的人(含模擬訪客、會員)打開主題頁、課程頁是找不到頁面。
// 只在 API 明確回答時擋;清單或地圖讀取中、讀不到(API 不可用)照原本的頁面畫。
import type { ReactNode } from 'react'
import { useAuth } from '../auth/AuthContext'
import { useCourseList, type CourseListState } from '../content/courseList'
import { useCourseMap, type CourseMapState } from '../content/courseMap'
import { findTopic, useTopics, type TopicsState } from '../content/topics'
import { NotFoundPage } from './NotFoundPage'

/**
 * 不是管理員的人看不看得到這門課。課程清單本來就不列「單元全部先不公開」「沒有主題」但網址打得開的課,
 * 所以清單裡沒有不代表擋掉:要再加上它的主題也不在主題清單裡,或地圖回 404。
 */
export function courseBlocked(id: string, list: CourseListState, map: CourseMapState, topics: TopicsState): boolean {
  if (map.status === 'error') return !!map.missing
  if (list.status !== 'ready') return false
  if (list.hidden?.includes(id)) return true
  if (list.courses.some((c) => c.id === id)) return false
  const topicId = map.status === 'ready' ? map.map.topicId : undefined
  return !!topicId && topics.status === 'ready' && !findTopic(topics, topicId)
}

export function CourseGate({ course, children }: { course: string; children: ReactNode }) {
  const { status, user } = useAuth()
  const list = useCourseList()
  const map = useCourseMap(course)
  const topics = useTopics()
  // 登入狀態確定前不擋,免得管理員先閃過找不到頁面
  const blocked = status !== 'loading' && !user?.isAdmin && courseBlocked(course, list, map, topics)
  return blocked ? <NotFoundPage /> : <>{children}</>
}

export function TopicGate({ topic, children }: { topic: string; children: ReactNode }) {
  const { status, user } = useAuth()
  const topics = useTopics()
  const blocked = status !== 'loading' && !user?.isAdmin && topics.status === 'ready' && !findTopic(topics, topic)
  return blocked ? <NotFoundPage /> : <>{children}</>
}
