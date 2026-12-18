import { useEffect, useMemo } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { loginHref } from '../auth/paths'
import { lessonUrl } from '../content/catalog'
import { lessonDocTitle, lessonHeading, lessonKicker, lessonLabelOf } from '../content/lessonDisplay'
import { useCourseName, useLessonSeoTitle, useLessonTitle, type MapLesson } from '../content/courseMap'
import { TOPIC_PATHS } from '../content/topics'
import { WEB_STATIC_LESSONS } from '../content/webCourse'
import { LessonGate } from '../courses/LessonGate'
import { clearGuestProgress, memberProgress } from '../courses/progress'
import { useLocale, useT } from '../i18n/I18nProvider'
import { documentTitle } from '../site/siteInfo'
import { InteractiveScenePage } from '../studio/interactive/InteractiveScenePage'
import styles from '../studio/interactive/InteractiveScenePage.module.css'
import { TopicBlocked } from './TopicBlocked'

// 「網頁怎麼運作」「從做好到上線」「3D 列印」「在產品裡放進 AI 功能」的一課:整個視窗都是互動舞台(InteractiveScenePage,和 L0 的互動課同一個外殼)。
// 這幾門課共用這一頁,差別只在 TOPIC_SCENES 的設定。路由是 /courses/<課程>/:lesson(home/routes.tsx、courses/LessonRoute.tsx),資料庫裡的每一課都打得開;
// 能不能上、播哪個腳本、要不要登入、課名都照資料庫(LessonGate)。網頁課要用靜態版面的課列在 WEB_STATIC_LESSONS。播放進度只有登入的會員才記。
// 追蹤:打開課程頁由 InteractiveScenePage 記 live:<腳本>;看到提示頁的訪客記 page:<網址>(PageView)。

type SceneConfig = {
  topic: { path: string }
  interaction: (id: string) => 'stage' | 'static' | undefined
  /** 草稿的課在標題前標示 */
  markDraft: boolean
  /** 打開就播,不出現開始播放(InteractiveScenePage 的 autoStart) */
  autoStart?: (id: string) => boolean
  /** 直式舞台鋪滿兩側(InteractiveScenePage 的 fillWidth) */
  fillWidth?: (id: string) => boolean
  /** 這一課的 git 練習面板接上後端的哪個練習場(server/internal/api/gitsandbox.go 的場景) */
  sandbox?: (id: string) => string | undefined
}

type SceneCourse = 'web' | 'launch' | 'print3d' | 'onagent' | 'profit' | 'claude-code'

const TOPIC_SCENES: Record<SceneCourse, SceneConfig> = {
  // Claude Code 工作術:直接進播放器(以前有標題區的課程頁,已移除)
  'claude-code': {
    topic: { path: TOPIC_PATHS.claudeCode },
    interaction: () => 'static',
    markDraft: true,
  },
  // 3D 列印:操作點直接在演員上做(靜態互動)
  print3d: {
    topic: { path: TOPIC_PATHS.print3d },
    interaction: () => 'static',
    markDraft: true,
    // 單元 2 的課(畫繪圖軟體):一打開就是互動畫面、旁白同步
    autoStart: (id) => id.startsWith('2.'),
    fillWidth: (id) => id.startsWith('2.'),
  },
  // 在產品裡放進 AI 功能:模擬畫面直接在演員上操作(靜態互動);「課程地圖」回這門課的總覽頁
  onagent: {
    topic: { path: '/courses/onagent' },
    interaction: () => 'static',
    markDraft: true,
    autoStart: () => true,
  },
  // 如何獲利(還沒上正式站,不收錄):模擬畫面直接在演員上操作
  profit: {
    topic: { path: TOPIC_PATHS.profit },
    interaction: () => 'static',
    markDraft: true,
  },
  web: {
    topic: { path: TOPIC_PATHS.web },
    interaction: (id) => (WEB_STATIC_LESSONS.has(id) ? 'static' : undefined),
    markDraft: false,
  },
  launch: {
    topic: { path: TOPIC_PATHS.launch },
    interaction: () => 'static',
    markDraft: true,
    // 0.3 開場就是 git 練習面板,1.1 是「AI／公開網址」分頁
    autoStart: (id) => id === '0.3' || id === '1.1',
    sandbox: (id) => (id === '0.3' ? 'launch-0.3' : undefined),
  },
}

export const ClaudeCodeLessonPage = ({ id }: { id: string }) => <TopicScenePage course="claude-code" id={id} />
export const WebLessonPage = ({ id }: { id: string }) => <TopicScenePage course="web" id={id} />
export const LaunchLessonPage = ({ id }: { id: string }) => <TopicScenePage course="launch" id={id} />
export const Print3dLessonPage = ({ id }: { id: string }) => <TopicScenePage course="print3d" id={id} />
export const OnagentLessonPage = ({ id }: { id: string }) => <TopicScenePage course="onagent" id={id} />
export const ProfitLessonPage = ({ id }: { id: string }) => <TopicScenePage course="profit" id={id} />

function TopicScenePage({ course, id }: { course: SceneCourse; id: string }) {
  const title = useLessonTitle(course)(id)
  const t = useT()
  const cfg = TOPIC_SCENES[course]
  // 課程名稱讀資料庫(和 server 的 <title> 一致)
  const courseTitle = useCourseName(course)
  const seoTitle = useLessonSeoTitle(course, id)
  const docTitle = lessonDocTitle(title, courseTitle, seoTitle)
  return (
    <LessonGate
      course={course}
      id={id}
      requireScript
      login={{ kicker: lessonKicker(courseTitle, lessonLabelOf(course, id)), title: lessonHeading(title, seoTitle), docTitle, back: { to: cfg.topic.path, label: t.home.gate.backToMap }, note: t.courses.lesson.loginNote }}
      blocked={(reason) => <TopicBlocked reason={reason} course={course} topic={cfg.topic} id={id} title={title} />}
    >
      {(lesson, prev, next) => <Player course={course} cfg={cfg} lesson={lesson} title={title} docTitle={docTitle} prev={prev} next={next} />}
    </LessonGate>
  )
}

function Player({ course, cfg, lesson, title, docTitle, prev, next }: { course: SceneCourse; cfg: SceneConfig; lesson: MapLesson; title: string; docTitle: string; prev?: MapLesson; next?: MapLesson }) {
  const script = lesson.script!
  const { status, user } = useAuth()
  const memberId = user?.id ?? null
  const { pathname } = useLocation()
  const t = useT()
  const { locale } = useLocale()
  const progress = useMemo(() => (memberId ? memberProgress(`live:${script}`, locale) : undefined), [memberId, script, locale])
  useEffect(() => {
    if (status !== 'loading' && !memberId) clearGuestProgress()
  }, [status, memberId])
  const mark = (s: string) => (cfg.markDraft && lesson.status === 'draft' ? t.courses.lesson.draft(s) : s)
  return (
    <InteractiveScenePage
      key={`${lesson.id}:${memberId ?? 'guest'}`}
      script={script}
      pageTitle={mark(title)}
      interaction={cfg.interaction(lesson.id)}
      autoStart={cfg.autoStart?.(lesson.id)}
      fillWidth={cfg.fillWidth?.(lesson.id)}
      sandbox={cfg.sandbox?.(lesson.id)}
      course={{
        docTitle: documentTitle(docTitle),
        heading: mark(lessonHeading(title, lesson.seoTitle)),
        back: { to: `${cfg.topic.path}#lesson-${lesson.id}`, label: t.courses.lesson.backToCourseMap }, // 回課程地圖時捲到這一課
        progress,
        ready: status !== 'loading',
        pager: {
          prev: prev && { to: lessonUrl(course, prev.id), label: t.courses.lesson.prev(lessonLabelOf(course, prev.id)) },
          next: next ? { to: lessonUrl(course, next.id), label: t.courses.lesson.next(lessonLabelOf(course, next.id)) } : { to: `${cfg.topic.path}#map`, label: t.courses.lesson.courseMapNext },
        },
        footer: (
          <>
            {status === 'guest' && (
              <p className={styles.panelLogin}>
                <Link to={loginHref(pathname)}>{t.common.signIn}</Link>
                {t.courses.lesson.resumeAfterSignIn}
              </p>
            )}
            <nav className={styles.panelFooter} aria-label={t.courses.lesson.pager}>
              {prev ? <Link to={lessonUrl(course, prev.id)}>{t.courses.lesson.prev(lessonLabelOf(course, prev.id))}</Link> : <span />}
              {next ? <Link to={lessonUrl(course, next.id)}>{t.courses.lesson.next(lessonLabelOf(course, next.id))}</Link> : <Link to={`${cfg.topic.path}#map`}>{t.courses.lesson.courseMapNext}</Link>}
            </nav>
          </>
        ),
      }}
    />
  )
}
