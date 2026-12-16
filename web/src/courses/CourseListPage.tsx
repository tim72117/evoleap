import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useCourseList, type CourseListItem } from '../content/courseList'
import { useCourseMapStates, type CourseAccess, type CourseArtKind } from '../content/courseMap'
import { lessonLink } from './overviewModel'
import { ACCESS_LABEL } from '../content/levels'
import { COURSE_LIST } from '../content/topics'
import { useT } from '../i18n/I18nProvider'
import { SiteLayout } from '../site/SiteLayout'
import styles from './CourseList.module.css'
import { PosterCover } from './PosterCover'
import { LessonListStatus } from './LessonGroup'


type Card = {
  key: string
  seed: string
  art?: CourseArtKind
  title: string
  summary?: string
  course: string
  topicId: string
  /** 單元簡稱(起步、基礎…) */
  unit?: string
  to: string | null
  status: 'open' | 'draft' | 'planned'
  access: CourseAccess | null
  minutes?: number
  /** 大字底紋(課號) */
  mark?: string
}

// 全部課程清單以「一堂課」為單位:每門課照課程地圖展開成一堂一堂的卡片(只列已開放的課;管理員多列草稿)。
// 整門課還沒有任何開放的課時,用一張「規劃中」的課程卡頂替,連到課程頁。
function useLessonCards(courses: CourseListItem[]): { cards: Card[]; loading: boolean } {
  const admin = !!useAuth().user?.isAdmin
  const states = useCourseMapStates(courses.map((c) => c.id))
  const cards: Card[] = []
  let loading = false
  for (const course of courses) {
    const st = states[course.id]
    if (!st || st.status === 'loading') {
      loading = true
      continue
    }
    const map = st.status === 'ready' ? st.map : undefined
    const units = (admin ? map?.units : map?.units.filter((u) => !u.hidden)) ?? []
    if (!admin && map && map.units.length > 0 && map.units.every((u) => u.hidden)) continue
    const lessons = units.flatMap((u) => u.lessons.map((l) => ({ l, u }))).filter(({ l }) => l.status === 'open' || (admin && l.status === 'draft'))
    for (const { l, u } of lessons) {
      const to = lessonLink(course.id, l)
      cards.push({
        key: `${course.id}/${l.id}`,
        seed: `${course.id}/${l.id}`,
        art: course.art,
        title: l.title,
        summary: l.summary,
        course: course.title,
        topicId: course.topicId,
        unit: u.label,
        to: to && (l.status === 'draft' ? `${to}?draft=1` : to),
        status: l.status,
        access: l.access,
        minutes: l.minutes,
        mark: l.id,
      })
    }
    if (lessons.length === 0) {
      cards.push({
        key: course.id,
        seed: course.id,
        art: course.art,
        title: course.title,
        summary: course.summary,
        course: course.title,
        topicId: course.topicId,
        to: course.overview === false && course.topicPath ? course.topicPath : `/courses/${course.id}`,
        status: 'planned',
        access: null,
      })
    }
  }
  return { cards, loading }
}

function LessonCard({ card }: { card: Card }) {
  const t = useT()
  const tags = (
    <span className={styles.tags}>
      {card.status === 'draft' && <span className={styles.tag}>{t.home.map.draft}</span>}
      {card.status === 'planned' && <span className={styles.tag}><span aria-hidden="true">🌱 </span>{t.courses.planned}</span>}
      {card.status !== 'planned' && card.access && ACCESS_LABEL[card.access] && <span className={styles.tag}>{t.courses.accessName(ACCESS_LABEL[card.access]!)}</span>}
      {!!card.minutes && <span className={styles.tag}>{t.courses.minutes(card.minutes)}</span>}
    </span>
  )
  return (
    <li className={`${styles.card} cardHover`}>
      <PosterCover id={card.seed} title={card.title} summary={card.summary} mark={card.mark}>
        {tags}
        <h3 className={styles.titleSr}>{card.to ? <Link to={card.to}>{card.title}</Link> : card.title}</h3>
      </PosterCover>
      <div className={styles.info}>
        <p className={styles.level}>{[card.course, card.unit && t.courses.levelName(card.unit)].filter(Boolean).join(' · ')}</p>
        {card.summary && <p className={styles.summary}>{card.summary}</p>}
      </div>
    </li>
  )
}

function LessonGrid({ courses }: { courses: CourseListItem[] }) {
  const t = useT()
  const { cards, loading } = useLessonCards(courses)
  const [topic, setTopic] = useState('')
  if (cards.length === 0) return <LessonListStatus state={loading ? 'loading' : 'error'} />
  // 主題膠囊:照課程清單的順序列出有卡片的主題
  const topics = [...new Map(courses.filter((c) => cards.some((k) => k.topicId === c.topicId)).map((c) => [c.topicId, c.topic])).entries()]
  const shown = topic ? cards.filter((c) => c.topicId === topic) : cards
  return (
    <>
      {topics.length > 1 && (
        <div className={styles.pills} role="group" aria-label={t.home.home.filterLabel}>
          {[['', t.home.home.categories.all], ...topics].map(([id, name]) => (
            <button key={id || 'all'} type="button" className={styles.pill} aria-pressed={topic === id} onClick={() => setTopic(id)}>
              {name}
            </button>
          ))}
        </div>
      )}
      <ul className={styles.grid}>
        {shown.map((c) => (
          <LessonCard key={c.key} card={c} />
        ))}
      </ul>
    </>
  )
}

export function CourseListPage() {
  const t = useT()
  const list = useCourseList()
  return (
    <SiteLayout title={t.courses.list.seoTitle}>
      <div className={styles.container}>
        <h1 className={styles.srOnly}>{COURSE_LIST.name}</h1>
        {list.status !== 'ready' ? (
          <LessonListStatus state={list.status} />
        ) : (
          <LessonGrid courses={list.courses} />
        )}
      </div>
    </SiteLayout>
  )
}
