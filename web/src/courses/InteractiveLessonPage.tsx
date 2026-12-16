import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { loginHref } from '../auth/paths'
import { courseMapId, coursePath, lessonUrl, type Course } from '../content/catalog'
import type { MapLesson } from '../content/courseMap'
import { useCourseName } from '../content/courseMap'
import { lessonDocTitle, lessonHeading, lessonLabelOf } from '../content/lessonDisplay'
import { useSoftwareMapLink } from '../content/useSoftwareMapLink'
import { ACTORS } from '../live/actors'
import { loadScript } from '../live/scripts'
import type { StageScript } from '../live/stage'
import { useLocale, useT } from '../i18n/I18nProvider'
import { documentTitle } from '../site/siteInfo'
import { InteractiveScenePage } from '../studio/interactive/InteractiveScenePage'
import { withL0Moments } from '../studio/interactive/l0-0.0'
import { withL01Moments } from '../studio/interactive/l0-0.1'
import { withL02Moments } from '../studio/interactive/l0-0.2'
import { withL0IntroMoments } from '../studio/interactive/l0-intro'
import styles from '../studio/interactive/InteractiveScenePage.module.css'
import { LessonAd } from './LessonAd'
import { clearGuestProgress, memberProgress } from './progress'

// 互動版的單課頁:整個視窗都是舞台,學員直接操作演員(見 InteractiveScenePage)。
// 有即時教學影片的課用互動版(routes.tsx 決定),有互動點的課在這裡把互動點加進腳本(INTERACTIVE_LESSONS)。播放進度和一般課程頁一樣,只有登入的會員才記,也沿用同一份紀錄。

/** 有互動點的課:腳本路徑(課號會重排,認腳本) → 把互動點加進課程腳本的函式。放在這裡(不在 routes.tsx),才會跟著上課頁用到才下載 */
const INTERACTIVE_LESSONS: Record<string, (script: StageScript) => StageScript> = {
  'l0/0.0-tools.json': withL0Moments,
  'l0/0.1-project.json': withL01Moments,
  'l0/0.2-site.json': withL02Moments,
  'l0/0.intro.json': withL0IntroMoments,
}
const asIs = (script: StageScript) => script

/** live 的課不推近鏡頭:拿掉 camera 與每一步的 focus(整個畫面都能操作,放大會讓學員點不到旁邊的東西) */
const noZoom = (script: StageScript): StageScript => {
  // 演員自己有叫 focus 的動作時,那一步的 focus 是演員的動作,不是鏡頭,要留著
  const own = (step: Record<string, unknown>): boolean =>
    (typeof step.on === 'string' ? [script.cast?.[step.on]] : Object.values(script.cast ?? {})).some((c) => (ACTORS[c?.actor ?? '']?.kinds as readonly string[] | undefined)?.includes('focus'))
  // 除了演員的設定(props)、互動點的舞台設定(stage)外,所有巢狀的步驟清單都處理
  const flat = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(flat)
    if (!v || typeof v !== 'object') return v
    const o = v as Record<string, unknown>
    const drop = 'focus' in o && !own(o)
    return Object.fromEntries(Object.entries(o).filter(([k]) => !(drop && k === 'focus')).map(([k, x]) => [k, k === 'props' || k === 'stage' ? x : flat(x)]))
  }
  return { ...script, camera: undefined, steps: flat(script.steps) as StageScript['steps'] }
}
/** 每一課固定的函式(播放器拿它當重建的依據):先加互動點,是 live 的課再拿掉放大 */
const PREPARED = new Map<string, (script: StageScript) => StageScript>()
const prepareOf = (path: string): ((script: StageScript) => StageScript) => {
  let fn = PREPARED.get(path)
  if (!fn) {
    const base = PREPARE[path] ?? asIs
    fn = (script: StageScript) => {
      const out = base(script)
      return isSelfContained(out) ? noZoom(out) : out
    }
    PREPARED.set(path, fn)
  }
  return fn
}

/** 腳本裡有沒有當一般網頁操作的演員(序章的新版);演員要先由 loadScript 載好 */
const hasPageActor = (script: StageScript): boolean => Object.values(script.cast ?? {}).some((c) => ACTORS[c.actor]?.page)
/** 整課都是網頁大小呈現(look: card):和有網頁演員的課一樣是自帶互動,才接得到自由操作(切頁籤、點畫面),也不會被縮成舞台大小 */
const isLive = (script: StageScript): boolean => Object.values(script.cast ?? {}).every((c) => c.props?.look === 'card')
const isSelfContained = (script: StageScript): boolean => hasPageActor(script) || isLive(script)

/** 每一課固定的一個函式(播放器拿它當重建的依據);自帶互動的腳本不套前端的互動點 */
const PREPARE: Record<string, (script: StageScript) => StageScript> = Object.fromEntries(
  Object.entries(INTERACTIVE_LESSONS).map(([id, add]) => [id, (script: StageScript) => (isSelfContained(script) ? script : add(script))]),
)

/** 判斷用的那次讀取失敗時,隔多久再試(毫秒);試完還是不行才當成一般腳本 */
const RETRY_MS = [600, 1800]

/**
 * 腳本是不是自己帶互動點、演員在靜態舞台上自己操作(序章的新版):不用在前端加互動點,用靜態互動。
 * 看腳本內容(有沒有當一般網頁操作的演員),不看檔名:腳本改名、換回舊版都不用改程式。
 * 還沒讀到時是 null;讀取失敗先重試(網路瞬斷時才不會把新版當舊版),仍讀不到(例如要登入)當成不是,錯誤由播放器顯示。
 */
function useSelfContained(script: string, ready: boolean): boolean | null {
  const [result, setResult] = useState<{ script: string; value: boolean } | null>(null)
  useEffect(() => {
    if (!ready) return
    let cancelled = false
    let timer = 0
    const attempt = (n: number): void => {
      loadScript(script).then(
        (data) => !cancelled && setResult({ script, value: isSelfContained(data) }),
        () => {
          if (cancelled) return
          if (n < RETRY_MS.length) timer = window.setTimeout(() => attempt(n + 1), RETRY_MS[n])
          else setResult({ script, value: false })
        },
      )
    }
    attempt(0)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [script, ready])
  return result?.script === script ? result.value : null
}

type Props = {
  course: Course
  /** 課程地圖上的這一課(LessonGate 給的):課號、課名、腳本 */
  lesson: MapLesson
  /** 上一課、下一課(課程地圖上能上的課,已跳過先不公開單元的課) */
  prev?: MapLesson
  next?: MapLesson
}

export function InteractiveLessonPage({ course, lesson, prev, next }: Props) {
  const script = lesson.script!
  // 登入狀態確認前先不建立播放器,免得會員的進度被當成訪客略過
  const { status, user } = useAuth()
  const selfContained = useSelfContained(script, status !== 'loading')
  const prepare = prepareOf(script)
  const memberId = user?.id ?? null
  const location = useLocation()
  const t = useT()
  const mapLink = useSoftwareMapLink()
  const c = t.courses.lesson
  const courseName = useCourseName(courseMapId(course))
  const { locale } = useLocale()
  const progress = useMemo(() => (memberId ? memberProgress(`live:${script}`, locale) : undefined), [memberId, script, locale])
  useEffect(() => {
    if (status !== 'loading' && !memberId) clearGuestProgress()
  }, [status, memberId])

  const labelOf = (l: Pick<MapLesson, 'id'>) => lessonLabelOf(course.slug, l.id)

  // 還不知道用哪種互動前先不建立播放器(建好再換會整個重來)
  if (selfContained === null) return null

  return (
    <InteractiveScenePage
      key={`${lesson.id}:${status === 'loading' ? 'loading' : (memberId ?? 'guest')}`}
      script={script}
      pageTitle={lesson.title}
      interaction={selfContained ? 'static' : 'stage'}
      sandbox={course.slug === 'software' && lesson.id === '2.5' ? 'software-2.5' : undefined}
      prepare={prepare}
      course={{
        docTitle: documentTitle(lessonDocTitle(lesson.title, courseName, lesson.seoTitle)),
        heading: lessonHeading(lesson.title, lesson.seoTitle),
        back: { to: `${coursePath(course)}#lesson-${lesson.id}`, label: c.back }, // 回課程地圖時捲到這一課
        progress,
        ready: status !== 'loading',
        pager: {
          prev: prev && { to: lessonUrl(course.slug, prev.id), label: c.prev(labelOf(prev)) },
          next: next ? { to: lessonUrl(course.slug, next.id), label: c.next(labelOf(next)) } : { to: mapLink, label: c.courseMapNext },
        },
        footer: (
          <>
            {status === 'guest' && (
              <p className={styles.panelLogin}>
                <Link to={loginHref(location.pathname)}>{t.common.signIn}</Link>
                {c.resumeAfterSignIn}
              </p>
            )}
            <LessonAd course={course.slug} lesson={lesson} />
            <nav className={styles.panelFooter} aria-label={c.pager}>
              {prev ? <Link to={lessonUrl(course.slug, prev.id)}>{c.prev(labelOf(prev))}</Link> : <span />}
              {next ? (
                <Link to={lessonUrl(course.slug, next.id)}>{c.next(labelOf(next))}</Link>
              ) : (
                <Link to={mapLink}>{c.courseMapNext}</Link>
              )}
            </nav>
          </>
        ),
      }}
    />
  )
}
