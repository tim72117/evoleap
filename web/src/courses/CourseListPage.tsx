import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useCourseList, type CourseListItem } from '../content/courseList'
import { useCourseMapStates, type CourseArtKind } from '../content/courseMap'
import { lessonLink } from './overviewModel'
import { COURSE_LIST, TOPIC_PATHS } from '../content/topics'
import { useT } from '../i18n/I18nProvider'
import { SiteLayout } from '../site/SiteLayout'
import styles from './CourseList.module.css'
import { useLessonViews } from '../home/useTopicViews'
import { CardGridSkeleton } from './CardGridSkeleton'
import { PosterCover } from './PosterCover'
import { TopicIcon } from './TopicIcon'
import { coverFor } from './covers'
import { cardHasTag, hotTags } from './hotTags'
import { clearListReturn, readListReturn, saveListReturn } from './listReturn'
import { LessonListStatus } from './LessonGroup'


// 沒有主題的課(只有管理員看得到)server 給空的 topicId,不能和側欄「全部」的空字串混在一起
const UNASSIGNED = '_unassigned'

type Card = {
  key: string
  seed: string
  art?: CourseArtKind
  title: string
  summary?: string
  course: string
  topicId: string
  topic: string
  /** 單元簡稱(起步、基礎…) */
  unit?: string
  to: string | null
  status: 'open' | 'draft' | 'planned'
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
        topicId: course.topicId || UNASSIGNED,
        topic: course.topic,
        unit: u.label,
        to: to && (l.status === 'draft' ? `${to}?draft=1` : to),
        status: l.status,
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
        topicId: course.topicId || UNASSIGNED,
        topic: course.topic,
        to: course.overview === false && course.topicPath ? course.topicPath : `/courses/${course.id}`,
        status: 'planned',
      })
    }
  }
  return { cards, loading }
}

function LessonCard({ card, views, onOpen }: { card: Card; views: number | null; onOpen: () => void }) {
  const t = useT()
  const tags = (
    <span className={styles.tags}>
      {card.status === 'draft' && <span className={styles.tag}>{t.home.map.draft}</span>}
      {card.status === 'planned' && <span className={styles.tag}><span aria-hidden="true">🌱 </span>{t.courses.planned}</span>}
    </span>
  )
  // covers/ 目錄裡有這堂課專屬的封面元件就用它,沒有才用自動產生的海報
  const Custom = coverFor(card.seed)
  return (
    <li className={`${styles.card} cardHover`}>
      {Custom ? (
        <Custom id={card.seed} title={card.title} summary={card.summary} mark={card.mark}>{tags}</Custom>
      ) : (
        <PosterCover id={card.seed} title={card.title} summary={card.summary} mark={card.mark}>{tags}</PosterCover>
      )}
      {/* 下方:第一行課名、第二行主題(彩色圖示)。課名給畫面看,讀屏用下面蓋滿整張卡的 h3 連結 */}
      <div className={styles.info}>
        <span className={styles.avatar}>
          <TopicIcon topicId={card.topicId} />
        </span>
        <div className={styles.meta}>
          <p className={styles.lessonTitle} aria-hidden="true">{card.title}</p>
          <p className={styles.topicLine}>
            {card.topic}
            {views !== null && (
              // 只畫眼睛加數字;文字版放在 aria-label(給螢幕閱讀器)與 title
              <span className={styles.views} role="img" aria-label={t.courses.views(views)}>
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
                {views.toLocaleString()}
              </span>
            )}
          </p>
        </div>
      </div>
      {/* 放在卡片最外層:連結的點擊範圍鋪滿整張卡(封面與下面的說明都能點) */}
      <h3 className={styles.titleSr}>{card.to ? <Link
        to={card.to}
        // 只記一般左鍵點擊:開新分頁(Ctrl/⌘/中鍵)時這一頁沒有離開
        onClick={(e) => !(e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) && onOpen()}
      >{card.title}</Link> : card.title}</h3>
    </li>
  )
}

function LessonGrid({ courses }: { courses: CourseListItem[] }) {
  const t = useT()
  const { cards, loading } = useLessonCards(courses)
  // 從課程返回首頁時還原篩選條件與捲動位置(listReturn.ts)
  const [saved] = useState(readListReturn)
  const [topic, setTopic] = useState(saved?.topic ?? '')
  const [tag, setTag] = useState(saved?.tag ?? '')
  const restored = useRef(false)
  useLayoutEffect(() => {
    if (!saved || loading || restored.current) return
    // 晚一格:ScrollToTop 換頁時會先捲回最上方
    const frame = requestAnimationFrame(() => {
      restored.current = true
      window.scrollTo(0, saved.y)
      clearListReturn()
    })
    return () => cancelAnimationFrame(frame)
  }, [saved, loading])
  const views = useLessonViews()
  const pillsRef = useRef<HTMLDivElement>(null)
  // 標籤只排一層:換到第二行的被 CSS 藏起來,這裡同步把它們從 Tab 順序與無障礙樹拿掉
  useEffect(() => {
    const box = pillsRef.current
    if (!box) return
    const mark = () => {
      const kids = [...box.children] as HTMLElement[]
      const top = kids[0]?.offsetTop ?? 0
      for (const el of kids) {
        const hidden = el.offsetTop > top + 2
        el.tabIndex = hidden ? -1 : 0
        // aria-hidden 要寫成 "true",空字串不算隱藏
        if (hidden) el.setAttribute('aria-hidden', 'true')
        else el.removeAttribute('aria-hidden')
      }
    }
    mark()
    const ro = new ResizeObserver(mark)
    ro.observe(box)
    return () => ro.disconnect()
  })
  if (cards.length === 0) return loading ? <CardGridSkeleton /> : <LessonListStatus state="error" />
  // 課程主題(側欄):照課程清單的順序列出有卡片的主題
  const topics = [...new Map(courses.map((c) => [c.topicId || UNASSIGNED, c.topic] as const).filter(([id]) => cards.some((k) => k.topicId === id))).entries()]
  const inTopic = topic ? cards.filter((c) => c.topicId === topic) : cards
  const tags = hotTags(inTopic)
  const activeTag = tags.some((x) => x.tag === tag) ? tag : ''
  const shown = activeTag ? inTopic.filter((c) => cardHasTag(c, activeTag)) : inTopic
  const countOf = (id: string) => (id ? cards.filter((c) => c.topicId === id).length : cards.length)
  return (
    <div className={styles.layout}>
      {topics.length > 1 && (
        <nav className={styles.side} aria-label={t.courses.list.topicsLabel}>
          <p className={styles.sideTitle}>{t.courses.list.topicsLabel}</p>
          <div className={styles.sideList} role="group" aria-label={t.home.home.filterLabel}>
            {[['', t.home.home.categories.all], ...topics].map(([id, name]) => (
              <button key={id || 'all'} type="button" className={styles.sideItem} aria-pressed={topic === id} onClick={() => setTopic(id)}>
                <span className={styles.sideName}>
                  {id && <TopicIcon topicId={id} />}
                  {name}
                </span>
                <span className={styles.sideCount}>{countOf(id)}</span>
              </button>
            ))}
          </div>
        </nav>
      )}
      <div className={styles.main}>
        {/* 標籤列固定佔一層高度:沒有標籤的主題也留著,下面的卡片不會上移 */}
        <div ref={pillsRef} className={styles.pills} role="group" aria-label={t.courses.list.hotTagsLabel}>
          {/* 選中的排最前面:視窗變窄時不會被擠到藏起來的第二行 */}
          {[...tags].sort((a, b) => Number(b.tag === activeTag) - Number(a.tag === activeTag)).map(({ tag: name, count }) => (
            <button key={name} type="button" className={styles.pill} aria-pressed={activeTag === name} onClick={() => setTag(activeTag === name ? '' : name)}>
              # {name} <span className={styles.pillCount}>{count}</span>
            </button>
          ))}
        </div>
        <ul className={styles.grid}>
          {shown.map((c) => (
            <LessonCard key={c.key} card={c} views={c.status !== 'open' || !views ? null : (views[c.key] ?? 0)} onOpen={() => saveListReturn({ y: window.scrollY, topic, tag, to: (c.to ?? '').split(/[?#]/)[0] })} />
          ))}
        </ul>
      </div>
    </div>
  )
}

export function CourseListPage() {
  const t = useT()
  const list = useCourseList()
  // 課程地圖以前在首頁:舊連結(/#map、/#level-tools)導到主題頁的同一個位置
  const { hash, pathname } = useLocation()
  if (/^#(map|level-)/.test(hash)) return <Navigate replace to={{ pathname: TOPIC_PATHS.software, hash }} />
  // 首頁 / 用站台標題(和 server 回的 <title> 一致);/en/courses(basename 後是 /courses)用清單標題
  return (
    <SiteLayout title={pathname === COURSE_LIST.path ? undefined : t.courses.list.seoTitle} wide>
      <div className={styles.container}>
        <h1 className={styles.srOnly}>{COURSE_LIST.name}</h1>
        {list.status === 'loading' ? (
          <CardGridSkeleton />
        ) : list.status === 'error' ? (
          <LessonListStatus state="error" />
        ) : (
          <LessonGrid courses={list.courses} />
        )}
      </div>
    </SiteLayout>
  )
}
