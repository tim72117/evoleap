import { Link, useLocation } from 'react-router-dom'
import { useCourseList } from '../content/courseList'
import { TopicIcon } from './TopicIcon'
import { DraftTag } from './DraftTag'
import styles from './TopicPill.module.css'

// 單課觀看頁右上角的課程主題膠囊(圖示 + 主題名),樣式與左上角的返回膠囊一致,點了到主題頁。
// 課程 id 取自網址 /courses/<課程>/<課>;讀不到清單或這門課沒有主題時不顯示。
export function TopicPill({ className }: { className?: string }) {
  const { pathname } = useLocation()
  const list = useCourseList()
  const id = /^\/courses\/([^/]+)\//.exec(pathname)?.[1]
  const course = list.status === 'ready' ? list.courses.find((c) => c.id === id) : undefined
  if (!course?.topicId) return null
  return (
    <Link className={className ? `${styles.pill} ${className}` : styles.pill} to={course.topicPath || `/courses/${course.id}`} title={course.topic}>
      <TopicIcon topicId={course.topicId} />
      <span className={styles.name}>{course.topic}</span>
      {course.draft && <DraftTag />}
    </Link>
  )
}
