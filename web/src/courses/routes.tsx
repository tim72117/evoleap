import type { JSX } from 'react'
import { Navigate, useLocation, useParams } from 'react-router-dom'
import { LEGACY_ADMIN_PATH } from '../admin/paths'
import { useAuth } from '../auth/AuthContext'
import { COURSES, coursePath, courseMapId, lessonUrl, plannedChapterPath, plannedLabel, plannedSlug, type Course, type PlannedChapter } from '../content/catalog'
import { useCourseMap, useCourseName, useLessonSeoTitle, useLessonTitle } from '../content/courseMap'
import { lessonDocTitle, lessonHeading, lessonKicker, lessonLabelOf } from '../content/lessonDisplay'
import { CourseListPage } from './CourseListPage'
import { CourseOverviewPage } from './CourseOverviewPage'
import { OnagentOverviewPage } from './OnagentOverviewPage'
import { REDIRECT_RULES, resolveRedirect } from '../content/redirects'
import { COURSE_LIST } from '../content/topics'
import { useKidsMode } from '../kidsMode/KidsModeContext'
import { KidsSchedulePanel } from '../kidsMode/KidsSchedulePanel'
import { useT } from '../i18n/I18nProvider'
import { lazyPage } from '../site/lazyPage'
import { isInternalPath } from '../site/internalPaths'
import { TableRedirect } from '../site/TableRedirect'
import { NotFoundPage } from '../site/NotFoundPage'
import { CourseGate, TopicGate } from '../site/PublishGate'
import { TopicPage } from '../home/TopicPage'
import { SiteLayout } from '../site/SiteLayout'
import { LessonListStatus } from './LessonGroup'
import { LessonLoading } from './LessonLoading'
import { PageView } from './guestActivity'
import { LessonGate } from './LessonGate'
import { PlannedChapterPage } from './PlannedPages'
import { LessonRoute } from './LessonRoute'

const LessonProjectPage = lazyPage(() => import('./lessonPage/LessonProjectPage').then((m) => m.LessonProjectPage))

// 上課頁(播放器、舞台引擎與演員)用到才下載,不放進課程總覽、課程地圖就要下載的主程式
const InteractiveLessonPage = lazyPage(() => import('./InteractiveLessonPage').then((m) => m.InteractiveLessonPage))

/** 課程地圖還在讀、讀不到時的單課頁:一張佔位卡或「無法讀取」(不用前端寫死的課程資料頂替) */
function LessonInfoStatus({ state }: { state: 'loading' | 'error' }) {
  return (
    <SiteLayout title={null}>
      {state === 'loading' ? (
        <LessonLoading />
      ) : (
        <div style={{ maxWidth: 720, margin: '0 auto', padding: '48px 20px', minHeight: '60vh' }}>
          <LessonListStatus state={state} />
        </div>
      )}
    </SiteLayout>
  )
}

/**
 * 還沒開放的單課:規劃中的章節頁(不載入播放器);同一個單元的規劃中章節互為上一章、下一章。
 * 課名、一句話與哪些課還在規劃中都照課程地圖 API(LessonGate 擋下時地圖已讀好);地圖裡沒有這一課時只顯示課號
 */
function PlannedLesson({ course, id }: { course: Course; id: string }) {
  const state = useCourseMap(courseMapId(course))
  const unit = state.status === 'ready' ? state.map.units.find((u) => u.lessons.some((l) => l.id === id)) : undefined
  // 麵包屑的階段名稱:這一課在地圖上的單元(階段)
  const level = unit?.label || unit?.title
  const chapters: PlannedChapter[] = (unit?.lessons ?? []).map((l) => ({ slug: lessonUrl(course.slug, l.id).split('/').pop()!, label: l.id, id: l.id, level, title: l.title, seoTitle: l.seoTitle, summary: l.summary }))
  const chapter = chapters.find((c) => c.id === id) ?? { slug: lessonUrl(course.slug, id).split('/').pop()!, label: id, id, title: id, summary: '' }
  // 規劃中章節與 chapters 是同一批物件(PlannedChapterPage 用它在清單裡的位置找上一章、下一章)
  const planned = chapters.filter((_, i) => unit!.lessons[i].status === 'planned')
  return <PlannedChapterPage course={course} chapter={chapter} siblings={planned} />
}

/** 進階課的規劃中章節:名稱讀資料庫的單元;讀取中顯示佔位卡,讀不到或資料庫沒有這個單元顯示「無法讀取」 */
function PlannedUnit({ course, unitId }: { course: Course; unitId: string }) {
  const state = useCourseMap(courseMapId(course))
  const t = useT()
  if (state.status !== 'ready') return <LessonInfoStatus state={state.status} />
  const chapters: PlannedChapter[] = course.planned.flatMap((id) => {
    const unit = state.map.units.find((u) => u.id === id)
    // 先不公開的單元不列進前後章(直接打開自己的網址仍看得到)
    if (!unit || (unit.hidden && id !== unitId)) return []
    return [{ slug: plannedSlug(id), label: plannedLabel(id), title: unit.title, summary: t.courses.plannedPages.unitSummary(state.map.title, unit.title) }]
  })
  const chapter = chapters.find((c) => c.slug === plannedSlug(unitId))
  // 地圖讀到了但沒有這個單元(刪掉了):和 server 的 404 一致
  if (!chapter) return <NotFoundPage />
  const hidden = state.map.units.find((u) => u.id === unitId)?.hidden
  return <PlannedChapterPage course={course} chapter={chapter} siblings={hidden ? [chapter] : chapters} />
}

/**
 * 軟體課單課頁的把關(LessonGate,和主題課同一份規則,照課程地圖 API):open 或 draft(草稿只有管理員拿得到)而且有腳本才給看,
 * free 直接給看,其他要登入;讀取中顯示佔位卡、讀不到顯示「無法讀取」;地圖沒有這一課、還沒開放或還沒有腳本顯示規劃中的章節頁。
 * 路由是參數化的(LessonRoute),CLI 新增課、改狀態都不用重新 build;課名也讀 API。文字在渲染時取目前語言(路由表是模組層級建好的)。
 */
export function CourseLessonGate({ course, id }: { course: Course; id: string }) {
  const t = useT().courses
  const title = useLessonTitle(courseMapId(course))(id)
  const label = lessonLabelOf(course.slug, id)
  const seoTitle = useLessonSeoTitle(courseMapId(course), id)
  const courseName = useCourseName(courseMapId(course))
  return (
    <LessonGate
      course={courseMapId(course)}
      id={id}
      requireScript
      login={{ kicker: lessonKicker(courseName, label), title: lessonHeading(title, seoTitle), docTitle: lessonDocTitle(title, courseName, seoTitle), back: { to: coursePath(course), label: t.backToOverview }, note: t.gate.note }}
      blocked={(reason) => (reason === 'closed' ? <PlannedLesson course={course} id={id} /> : <LessonInfoStatus state={reason} />)}
    >
      {(mapLesson) => <InteractiveLessonPage key={mapLesson.id} course={course} lesson={mapLesson} />}
    </LessonGate>
  )
}

/** 分階段的軟體課的單課路由:/courses/software/:lesson,網址規則見 lessonUrl */
function softwareLessonRoute(course: Course): { path: string; element: JSX.Element } {
  return { path: `${coursePath(course)}/:lesson`, element: <LessonRoute course={course} render={(id) => <CourseLessonGate course={course} id={id} />} /> }
}

/** 課程總覽頁上的舊錨點(例如 #remote、#fork,轉址表的 hash 規則;伺服器轉址後瀏覽器保留錨點)轉到現在的位置;沒有對到規則就是一般的總覽頁 */
function OverviewWithAnchors({ course }: { course: Course }) {
  const { pathname, search, hash } = useLocation()
  const to = resolveRedirect(pathname, hash)
  if (to) return <Navigate replace to={{ pathname: to.pathname, search, hash: to.hash }} />
  return <CourseOverviewPage course={course} />
}

/** 兒童模式:/courses/kids 只有家長安排好的這週的課(不介紹課程、不放課程地圖);其他人看共用的課程總覽 */
function KidsOverview({ course }: { course: Course }) {
  const { mode } = useKidsMode()
  const state = useCourseMap(courseMapId(course))
  if (mode?.active) {
    return (
      <SiteLayout title={state.status === 'ready' ? state.map.seoTitle || state.map.title : null}>
        <KidsSchedulePanel mode={mode} />
      </SiteLayout>
    )
  }
  return <CourseOverviewPage course={course} />
}

// 這些舊網址不掛在這裡:/courses 是課程清單(/en/courses);/admin、/base… 由 admin/routes.tsx、studio/proposal/routes.tsx 掛;
// 現有課程的單課網址形式(/courses/software/1-0)那個網址可能有課,地圖裡找不到時才由 LessonRoute 轉
const ownRoute = (from: string) =>
  from === COURSE_LIST.legacyPath || from === LEGACY_ADMIN_PATH || isInternalPath(from) || COURSES.some((c) => from.startsWith(`${coursePath(c)}/`))

/** 舊網址的轉址路由(照 content/redirects.json):不是頁面(沒有 SEO 資料、不進 sitemap),所以不放進 courseRoutes(App.tsx 另外掛上) */
export const legacyCourseRoutes: { path: string; element: JSX.Element }[] = REDIRECT_RULES.filter(
  (r) => (r.kind === 'exact' || r.kind === 'prefix') && !ownRoute(r.from),
).map((r) => ({ path: r.kind === 'prefix' ? `${r.from}/*` : r.from, element: <TableRedirect /> }))


/**
 * 資料庫有、catalog 沒有的課(例如新增的 tech-news):課程總覽、單課都照資料庫的課程地圖畫(版型同 claude-code 的一般單課頁),
 * 新增一門課只要寫資料庫,不用改程式。沒有主題的課(例如隱藏課程「研發素材」dev-assets)只有管理員進得去,逐堂預覽草稿用;
 * 所屬主題未發布的課由 CourseGate 擋(和 server 的 404 一致)。固定網址的課(catalog)的路由比這裡優先。
 * 不放進 courseRoutes:SEO 資料由 server 看資料庫(courseseo.go),不需要在 seo/ 登記。
 */
function DbCoursePage({ lesson }: { lesson?: boolean }) {
  const slug = useParams().course!
  const { status, user } = useAuth()
  const state = useCourseMap(slug)
  const admin = !!user?.isAdmin
  if (status === 'loading') return <LessonInfoStatus state="loading" />
  // 地圖讀到了但沒有主題:只有管理員看得到
  if (!admin && state.status === 'ready' && !state.map.topicId) return <NotFoundPage />
  const course: Course = { slug, lessonPages: true, planned: [] }
  return (
    <CourseGate course={slug}>
      {lesson ? <LessonRoute course={course} render={(id) => <CourseLessonGate course={course} id={id} />} /> : <CourseOverviewPage course={course} />}
    </CourseGate>
  )
}

/** 資料庫有、前端沒有固定網址的主題(例如新增的 tech-news):主題頁的內容照資料庫(useTopicPage),未發布由 TopicGate 擋 */
function DbTopicPage() {
  const id = useParams().topic!
  return (
    <TopicGate topic={id}>
      <PageView>
        <TopicPage id={id} path={`/topics/${id}`} />
      </PageView>
    </TopicGate>
  )
}

export const dbCourseRoutes: { path: string; element: JSX.Element }[] = [
  // 課程專頁(腳本有 page 欄位的課);固定網址的課也走這一條
  { path: '/courses/:course/:lesson/project', element: <LessonProjectPage /> },
  { path: '/topics/:topic', element: <DbTopicPage /> },
  { path: '/courses/:course', element: <DbCoursePage /> },
  { path: '/courses/:course/:lesson', element: <DbCoursePage lesson /> },
]

/** 總覽頁原本是主題頁的課(網頁怎麼運作、從做好到上線、Claude Code 工作術):訪客打開時照樣記一筆 page:<網址> */
const PAGE_VIEW_COURSES = new Set(['web', 'launch', 'claude-code', 'kids'])

// 依 catalog.ts 產生每門課的總覽頁、規劃中章節頁的路由,和軟體課的單課路由(其他課的單課路由在 home/routes.tsx)。
const pageRoutes: { path: string; element: JSX.Element }[] = [
  // 全部課程就是首頁 /(PageView 記訪客路徑);/courses 只給 /en/courses 用(basename 去掉 /en 後是 /courses);中文的 /courses 由 server 301 到 /
  { path: COURSE_LIST.path, element: <PageView><CourseListPage /></PageView> },
  { path: COURSE_LIST.legacyPath, element: <PageView><CourseListPage /></PageView> },
  ...COURSES.flatMap((course) => [
  {
          path: coursePath(course),
          // 課頁在別處的課(網頁怎麼運作、從做好到上線、Claude Code 工作術)原本是主題頁,訪客打開時照樣記一筆 page:<網址>(後台「從首頁進來的路徑」)
          element: PAGE_VIEW_COURSES.has(course.slug) ? (
            <PageView>{course.slug === 'kids' ? <KidsOverview course={course} /> : <OverviewWithAnchors course={course} />}</PageView>
          ) : course.slug === 'onagent' ? (
            // 合作課程有自己的版面,其他課共用 CourseOverviewPage
            <OnagentOverviewPage course={course} />
          ) : (
            <OverviewWithAnchors course={course} />
          ),
  },
  ...(course.staged ? [softwareLessonRoute(course)] : []),
  ...course.planned.map((id) => ({
    path: plannedChapterPath(course, { slug: plannedSlug(id) }),
    element: <PlannedUnit key={id} course={course} unitId={id} />,
  })),
]),
]

/** 所屬主題還沒發布的課:總覽、章節與單課網址對管理員以外的人都是找不到頁面(CourseGate) */
export const courseRoutes: { path: string; element: JSX.Element }[] = pageRoutes.map((r) => {
  const slug = COURSES.find((c) => r.path === coursePath(c) || r.path.startsWith(`${coursePath(c)}/`))?.slug
  // 同一個路由表裡的 / 與 /courses(全部課程)不屬於任何一門課
  return slug ? { path: r.path, element: <CourseGate course={slug}>{r.element}</CourseGate> } : r
})
