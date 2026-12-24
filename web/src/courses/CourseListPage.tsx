import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useCourseList, type CourseListItem } from '../content/courseList'
import { useCourseMapStates, type CourseArtKind } from '../content/courseMap'
import { lessonLink } from './overviewModel'
import { COURSE_LIST, TOPIC_PATHS, useTopicListed } from '../content/topics'
import { contentKey } from '../content/cacheEpoch'
import { langQuery } from '../i18n/current'
import { gridVisible, MAP_WAIT_MS, sidebarTopics } from './gridState'
import { useT } from '../i18n/I18nProvider'
import { SiteLayout } from '../site/SiteLayout'
import styles from './CourseList.module.css'
import { useLessonViews } from '../home/useTopicViews'
import { CardGridSkeleton } from './CardGridSkeleton'
import { DraftTag } from './DraftTag'
import { PosterCover } from './PosterCover'
import { TopicIcon } from './TopicIcon'
import { coverFor } from './covers'
import { StageBadges } from './StageBadges'
import { lessonDraft, useScriptDrafts } from './scriptDraft'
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
  /** 管理員:已發布的課另外有還沒發布的腳本草稿(含旁白、音軌清單) */
  hasDraft?: boolean
  /** 單課的搜尋標題(動機寫法);有填時封面大標用它 */
  seoTitle?: string
  /** 主題還沒發布(只有管理員拿得到) */
  unpublished?: boolean
  /** 大字底紋(課號) */
  mark?: string
  /** 第一次開放的時間(毫秒);沒有紀錄的課沒有 */
  openedAt?: number
  /** 這一課的腳本路徑(管理者模式的舞台標籤用) */
  script?: string
}

// 全部課程清單以「一堂課」為單位:每門課照課程地圖展開成一堂一堂的卡片(只列已開放的課;管理員多列草稿與規劃中)。
// 整門課還沒有任何開放的課時,用一張「規劃中」的課程卡頂替,連到課程頁。看不到的課(地圖 404、單元全部先不公開)記在 skipped。
function useLessonCards(courses: CourseListItem[]): { cards: Card[]; loading: boolean; skipped: Set<string> } {
  const admin = !!useAuth().user?.isAdmin
  const states = useCourseMapStates(courses.map((c) => c.id))
  const scriptDrafts = useScriptDrafts(admin) ?? []
  const cards: Card[] = []
  const skipped = new Set<string>()
  let loading = false
  for (const course of courses) {
    const st = states[course.id]
    if (!st || st.status === 'loading') {
      loading = true
      continue
    }
    // 404:這門課不存在或看的人看不到,不能當成規劃中
    if (st.status === 'error' && st.missing) {
      skipped.add(course.id)
      continue
    }
    const map = st.status === 'ready' ? st.map : undefined
    const units = (admin ? map?.units : map?.units.filter((u) => !u.hidden)) ?? []
    if (!admin && map && map.units.length > 0 && map.units.every((u) => u.hidden)) {
      skipped.add(course.id)
      continue
    }
    const lessons = units.flatMap((u) => u.lessons.map((l) => ({ l, u }))).filter(({ l }) => l.status === 'open' || (admin && (l.status === 'draft' || l.status === 'planned')))
    for (const { l, u } of lessons) {
      // 規劃中的課(只有管理員列得到)沒有單課頁,連到課程頁
      const to = lessonLink(course.id, l) ?? (course.overview === false && course.topicPath ? course.topicPath : `/courses/${course.id}`)
      cards.push({
        key: `${course.id}/${l.id}`,
        seed: `${course.id}/${l.id}`,
        art: course.art,
        title: l.title,
        summary: l.summary,
        seoTitle: l.seoTitle,
        course: course.title,
        topicId: course.topicId || UNASSIGNED,
        topic: course.topic,
        unit: u.label,
        to: l.status === 'draft' && l.script ? `${to}?draft=1` : to,
        status: l.status,
        unpublished: course.draft,
        mark: l.id,
        openedAt: l.openedAt ? Date.parse(l.openedAt) : undefined,
        script: l.script,
        hasDraft: admin && l.status === 'open' && lessonDraft(scriptDrafts, course.id, l.id, l.script) !== null,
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
        unpublished: course.draft,
      })
    }
  }
  // 已發布的排最前,其次草稿(含主題還沒發布的),規劃中的排最後;同一組內維持原本的課程與單元順序(sort 是穩定排序)
  // 其中近一週才開放的課排在最前面,新的在前(依開放時間);其餘維持原本順序
  const weekAgo = Date.now() - 7 * 24 * 3600 * 1000
  const recent = (c: Card): boolean => c.status === 'open' && !c.unpublished && c.openedAt !== undefined && c.openedAt >= weekAgo
  const rank = (c: Card): number => (c.status === 'planned' ? 3 : c.status === 'open' && !c.unpublished ? (recent(c) ? 0 : 1) : 2)
  cards.sort((a, b) => rank(a) - rank(b) || (recent(a) && recent(b) ? (b.openedAt ?? 0) - (a.openedAt ?? 0) : 0))
  return { cards, loading, skipped }
}

/** 封面大標只取搜尋標題的前半(第一個問號為止):完整動機標題太長,海報放不下 */
const coverHead = (seoTitle?: string): string | undefined => seoTitle?.match(/^.+?[？?]/)?.[0]

function LessonCard({ card, views, onOpen }: { card: Card; views: number | null; onOpen: () => void }) {
  const t = useT()
  const admin = !!useAuth().user?.isAdmin
  const tags = (
    <span className={styles.tags}>
      {(card.status === 'draft' || card.unpublished || card.hasDraft) && <span className={styles.tag}>{t.home.map.draft}</span>}
      {card.status === 'planned' && <span className={styles.tag}><span aria-hidden="true">🌱 </span>{t.courses.planned}</span>}
    </span>
  )
  // covers/ 目錄裡有這堂課專屬的封面元件就用它,沒有才用自動產生的海報
  const Custom = coverFor(card.seed)
  return (
    <li className={`${styles.card} cardHover`}>
      {Custom ? (
        <Custom id={card.seed} title={card.title} seoTitle={card.seoTitle} summary={card.summary} mark={card.mark}>{tags}</Custom>
      ) : (
        <PosterCover id={card.seed} title={card.title} head={coverHead(card.seoTitle)} summary={card.summary} mark={card.mark}>{tags}</PosterCover>
      )}
      {/* 下方:第一行描述(沒有描述才用課名)、第二行「課名 · 主題」(彩色圖示)。課名給畫面看,讀屏用下面蓋滿整張卡的 h3 連結 */}
      <div className={styles.info}>
        <span className={styles.avatar}>
          <TopicIcon topicId={card.topicId} />
        </span>
        <div className={styles.meta}>
          <p className={styles.lessonTitle} aria-hidden="true">{card.summary || card.title}</p>
          <p className={styles.topicLine}>
            {card.summary ? `${card.title} · ${card.topic}` : card.topic}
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
      {admin && card.status !== 'planned' && <StageBadges script={card.script} draft={card.status === 'draft'} />}
      {/* 放在卡片最外層:連結的點擊範圍鋪滿整張卡(封面與下面的說明都能點) */}
      <h3 className={styles.titleSr}>{card.to ? <Link
        to={card.to}
        // 只記一般左鍵點擊:開新分頁(Ctrl/⌘/中鍵)時這一頁沒有離開
        onClick={(e) => !(e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) && onOpen()}
      >{card.title}</Link> : card.title}</h3>
    </li>
  )
}

// 本次開頁已經畫過清單的(語言、身分):之後回到首頁不再整頁換回佔位
const shownGrids = new Set<string>()

function LessonGrid({ courses }: { courses: CourseListItem[] }) {
  const t = useT()
  const { cards, loading, skipped } = useLessonCards(courses)
  const scope = contentKey(langQuery(), useAuth().user?.id ?? 'guest')
  // 有地圖遲遲讀不回來:等一段時間後先畫讀到的
  const [waited, setWaited] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setWaited(true), MAP_WAIT_MS)
    return () => clearTimeout(timer)
  }, [])
  const visible = gridVisible({ loading, cards: cards.length, waited, shownBefore: shownGrids.has(scope) })
  useEffect(() => {
    if (visible && cards.length > 0) shownGrids.add(scope)
  })
  // 從課程返回首頁時還原篩選條件與捲動位置(listReturn.ts)
  const [saved] = useState(readListReturn)
  // 選到的主題與標籤放在網址(?topic=&tag=):重新整理不會掉、可以分享、上一頁會回到上一個篩選
  const seeded = useRef(false)
  const [params, setParams] = useSearchParams()
  const hasFilter = params.has('topic') || params.has('tag')
  const fromSaved = !seeded.current && !hasFilter ? saved : null
  const topicParam = params.get('topic') ?? fromSaved?.topic ?? ''
  const tag = params.get('tag') ?? fromSaved?.tag ?? ''
  const setFilter = (next: { topic?: string; tag?: string }) =>
    setParams((prev) => {
      const q = new URLSearchParams(prev)
      for (const [k, v] of Object.entries(next)) {
        if (v) q.set(k, v)
        else q.delete(k)
      }
      return q
    }, { preventScrollReset: true })
  const setTopic = (id: string) => setFilter({ topic: id, tag: '' })
  const setTag = (v: string) => setFilter({ tag: v })
  // 從課程返回(網址沒帶篩選)時,把存下的篩選寫回網址一次,之後都只看網址
  useEffect(() => {
    if (seeded.current) return
    seeded.current = true
    if (saved && !hasFilter && (saved.topic || saved.tag)) {
      setParams((prev) => {
        const q = new URLSearchParams(prev)
        if (saved.topic) q.set('topic', saved.topic)
        if (saved.tag) q.set('tag', saved.tag)
        return q
      }, { replace: true, preventScrollReset: true })
    }
  }, [])
  const restored = useRef(false)
  useLayoutEffect(() => {
    if (!saved || !visible || restored.current) return
    // 晚一格:ScrollToTop 換頁時會先捲回最上方
    const frame = requestAnimationFrame(() => {
      restored.current = true
      window.scrollTo(0, saved.y)
      clearListReturn()
    })
    return () => cancelAnimationFrame(frame)
  }, [saved, visible])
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
  // 每門課的地圖陸續回來:全部讀完(或等夠久、之前畫過)才換掉佔位畫面
  if (!visible) return <CardGridSkeleton />
  if (cards.length === 0) return <LessonListStatus state="empty" />
  // 課程主題(側欄):照課程清單列,不看卡片到了沒(還在讀的課之後補上,側欄不會消失再出現)
  const topics = sidebarTopics(courses, skipped, UNASSIGNED)
  // 網址帶了不存在的主題:當成全部
  const topic = topics.some(([id]) => id === topicParam) ? topicParam : ''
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
                  <span className={styles.sideText} title={name}>{name}</span>
                  {courses.some((c) => c.draft && c.topicId === id) && <DraftTag />}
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
  const listed = useTopicListed()
  // 課程地圖以前在首頁:舊連結(/#map、/#level-tools)導到主題頁的同一個位置
  const { hash, pathname } = useLocation()
  if (/^#(map|level-)/.test(hash) && listed('software')) return <Navigate replace to={{ pathname: TOPIC_PATHS.software, hash }} />
  // 首頁 / 用站台標題(和 server 回的 <title> 一致);/en/courses(basename 後是 /courses)用清單標題
  return (
    <SiteLayout title={pathname === COURSE_LIST.path ? undefined : t.courses.list.seoTitle} wide>
      <div className={styles.container}>
        <h1 className={styles.srOnly}>{t.courses.list.heading}</h1>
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
