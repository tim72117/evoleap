import { courseListPath } from '../courses/listReturn'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchCourseMap, MissingCourseError, type CourseMap } from '../content/courseMap'
import { ApiError } from '../auth/api'
import { useAuth } from '../auth/AuthContext'
import { formatDate, useLocale, useT } from '../i18n/I18nProvider'
import type { Locale } from '../i18n/locale'
import { progressApi } from '../courses/progress'
import { buildLessonIndex, MAPPED_COURSES, type MappedCourse } from './lessonIndex'
import { startedCourses, type StartedCourse } from './memberCourses'
import styles from './member.module.css'

// 會員空間「課程」分頁:上過的課程與進度(來自播放進度 GET /api/progress,課號照課程地圖 GET /api/courses/{id}/map 對回課),一門課一張卡片,點進去接著上最近看的那一課。

type State = { status: 'loading' } | { status: 'error' } | { status: 'ready'; courses: StartedCourse[] }

function dateText(iso: string, locale: Locale): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : formatDate(d, locale, { month: 'long', day: 'numeric' })
}

export function CoursesSection() {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const { sessionExpired } = useAuth()
  const t = useT()
  const c = t.member.courses

  useEffect(() => {
    let cancelled = false
    setState({ status: 'loading' })
    // 課程地圖讀不到就是讀取失敗(不用前端寫死的腳本路徑頂替);登入過期(401)由進度的請求處理
    const maps = Promise.all(MAPPED_COURSES.map((id) => fetchCourseMap(id).then(
      (m) => [id, m] as const,
      // 看不到的課(404:主題還沒發布)只是不列,不算整頁讀取失敗
      (err) => {
        if (err instanceof MissingCourseError) return [id, undefined] as const
        throw err
      },
    ))).then(
      (list) => Object.fromEntries(list) as Partial<Record<MappedCourse, CourseMap>>,
    )
    Promise.all([progressApi.list(), maps])
      .then(([list, m]) => {
        if (!cancelled) setState({ status: 'ready', courses: startedCourses(list, buildLessonIndex(m)) })
      })
      .catch((err) => {
        if (cancelled) return
        // 登入過期或在別處登出:回到訪客狀態,會員空間會導去登入頁,登入後回到這裡
        if (err instanceof ApiError && err.status === 401) sessionExpired()
        else setState({ status: 'error' })
      })
    return () => {
      cancelled = true
    }
  }, [attempt, sessionExpired])

  return (
    <section className={styles.panel} aria-labelledby="member-courses-title" aria-busy={state.status === 'loading'}>
      <h2 id="member-courses-title" className={styles.panelTitle}>
        {c.title}
      </h2>

      {state.status === 'loading' ? (
        <p className={styles.muted}>{c.loading}</p>
      ) : state.status === 'error' ? (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>{c.errorTitle}</p>
          <p className={styles.muted}>{c.errorText}</p>
          <button type="button" className={styles.secondary} onClick={() => setAttempt((n) => n + 1)}>
            {c.reload}
          </button>
        </div>
      ) : state.courses.length > 0 ? (
        <ul className={styles.courseList}>
          {state.courses.map((c) => (
            <li key={c.course}>
              <CourseCard course={c} />
            </li>
          ))}
        </ul>
      ) : (
        <>
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>{c.emptyTitle}</p>
            <p className={styles.muted}>{c.emptyText}</p>
          </div>
          <Link className={styles.rowCard} to={courseListPath()}>
            <span className={styles.rowCardText}>
              <strong>{t.site.nav.courses}</strong>
              <span>{c.browse}</span>
            </span>
            <Arrow />
          </Link>
        </>
      )}
    </section>
  )
}

function CourseCard({ course }: { course: StartedCourse }) {
  const { last } = course
  const percent = Math.round(last.ratio * 100)
  const started = course.lessons.length
  const c = useT().member.courses
  const { locale } = useLocale()
  const date = dateText(last.updatedAt, locale)
  return (
    <Link className={styles.courseCard} to={last.path}>
      <span className={styles.courseBody}>
        <span className={styles.courseName}>{course.courseName}</span>
        <strong className={styles.courseLesson}>{last.title}</strong>
        <span className={styles.progressRow}>
          <span
            className={styles.progressBar}
            role="progressbar"
            aria-label={c.progressOf(last.title)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={last.finished ? 100 : percent}
          >
            <span style={{ width: `${last.finished ? 100 : percent}%` }} />
          </span>
          <span className={styles.progressText}>{last.finished ? c.finished : c.watched(percent)}</span>
        </span>
        <span className={styles.courseMeta}>
          {c.started(started)}
          {course.finishedCount > 0 ? c.finishedCount(course.finishedCount) : ''}
          {date ? c.lastTime(date) : ''}
        </span>
      </span>
      <span className={styles.courseAction}>
        {last.finished ? c.rewatch : c.resume}
        <Arrow />
      </span>
    </Link>
  )
}

function Arrow() {
  return (
    <svg className={styles.rowCardArrow} width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path d="M7 4l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
