import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { lessonUrl } from '../../content/catalog'
import { useCourseMap } from '../../content/courseMap'
import type { LessonPage } from '../../live/types'
import { CourseGate } from '../../site/PublishGate'
import { NotFoundPage } from '../../site/NotFoundPage'
import { SiteLayout } from '../../site/SiteLayout'
import { draftHref, lessonDraft, useScriptDrafts } from '../scriptDraft'
import { Discussion } from './Discussion'
import styles from './LessonProjectPage.module.css'

// 課程專頁(/courses/<課>/<單課>/project):單課腳本寫了 page 欄位才有(server/internal/api/lessonpage.go)。
// 影片就是課程本身:框住單課頁(同一個播放器、草稿與登入規則)。

interface PageData {
  key: string
  lessonTitle: string
  title: string
  page: LessonPage
  download?: { label: string; url: string }
}

function usePageData(course: string, id: string | undefined, draft: boolean) {
  const { user } = useAuth()
  const [result, setResult] = useState<{ key: string; data: PageData | 'none' | 'error' } | null>(null)
  const key = `${course}/${id}/${draft}/${user?.id ?? ''}`
  useEffect(() => {
    if (!id) return
    let cancelled = false
    const done = (data: PageData | 'none' | 'error') => !cancelled && setResult({ key, data })
    fetch(`/api/lesson-page/${encodeURIComponent(course)}/${encodeURIComponent(id)}${draft ? '?draft=1' : ''}`, { credentials: 'same-origin' }).then(
      async (res) => done(res.ok ? ((await res.json()) as PageData) : res.status === 404 ? 'none' : 'error'),
      () => done('error'),
    )
    return () => {
      cancelled = true
    }
  }, [course, id, draft, key])
  return result?.key === key ? result.data : null
}

function Note({ text }: { text: string }) {
  return (
    <SiteLayout title={null}>
      <div className={styles.page}>{text}</div>
    </SiteLayout>
  )
}

function Project({ course, slug }: { course: string; slug: string }) {
  const { status: auth, user } = useAuth()
  const admin = !!user?.isAdmin
  const draftParam = useSearchParams()[0].get('draft')
  const map = useCourseMap(course)
  const drafts = useScriptDrafts(admin)
  const lessonPath = `/courses/${course}/${slug}`
  const lesson = map.status === 'ready' ? map.map.units.flatMap((u) => u.lessons).find((l) => lessonUrl(course, l.id) === lessonPath) : undefined
  // 和單課頁(LessonGate)一樣:只有草稿的課、或開發站有草稿時,管理員轉到 ?draft=1,播放器才讀草稿
  const draft = admin && drafts && lesson ? lessonDraft(drafts, course, lesson.id, lesson.script) : null
  const toDraft = !!draft && draftParam !== '1' && (draft.onlyDraft || (import.meta.env.DEV && draftParam === null))
  useEffect(() => {
    if (toDraft) window.location.replace(draftHref(window.location.href, true))
  }, [toDraft])
  const data = usePageData(course, lesson?.id, draftParam === '1')

  if (map.status === 'error' || data === 'error') return <Note text="課程讀取失敗,請稍後再試。" />
  if (map.status === 'loading' || auth === 'loading' || toDraft) return <Note text="載入中…" />
  if (!lesson || data === 'none') return <NotFoundPage />
  if (!data) return <Note text="載入中…" />

  const { page, download } = data
  const videos = page.videos?.filter((v) => v.url?.startsWith('https://')) ?? []
  const courseLink = draftParam === null ? lessonPath : `${lessonPath}?draft=${encodeURIComponent(draftParam)}`
  return (
    <SiteLayout title={page.title} wide>
      <div className={styles.page}>
        {/* 寬螢幕:影片與說明在左、版本時間軸在右;窄螢幕上下排 */}
        <div className={page.stages?.length || page.upcoming?.length || videos.length ? styles.split : styles.single}>
          <div className={styles.media}>
          {/* 直接框住單課頁:嵌入用的小播放器會略過示範段落,整堂示範的課只剩一秒 */}
          <iframe className={styles.player} src={courseLink} title={data.lessonTitle} allow="autoplay; fullscreen" allowFullScreen />
          <header className={styles.hero}>
            <div className={styles.titleRow}>
              <h1>{page.title}</h1>
              {/* 下載鈕(版本取歷程最後一版),下載需求寫在鈕下面 */}
              <div className={styles.download}>
                {download?.url.startsWith('https://') && (
                  <a className={styles.secondary} href={download.url} download>
                    {download.label}
                    {page.stages?.length ? <span className={styles.downloadVersion}>{page.stages[page.stages.length - 1].v}</span> : null}
                  </a>
                )}
                {page.note && <small>{page.note}</small>}
              </div>
            </div>
            <p>{page.intro}</p>
          </header>
          {page.discussion && <div className={styles.talk}><Discussion board={data.key} /></div>}
          </div>
        {/* 右欄:版本歷程,下面另外一區更多影片 */}
        <div className={styles.aside}>
        {(page.stages?.length || page.upcoming?.length) ? (
          <div className={styles.side}>
          <ol className={styles.stages}>
            {/* 由新到舊:製作中的在最上面 */}
            {[...(page.upcoming ?? [])].reverse().map((t) => (
              <li className={`${styles.stage} ${styles.soon}`} key={t}>
                <span className={styles.version}>製作中</span>
                <h2>{t}</h2>
                <p>後續進度完成後會放在這裡。</p>
              </li>
            ))}
            {[...(page.stages ?? [])].reverse().map((s) => (
              <li className={styles.stage} key={s.v}>
                <span className={styles.version}>{s.v}</span>
                <h2>{s.title}</h2>
                <p>{s.text}</p>
                {s.changes?.length ? (
                  <details className={styles.promptBox}>
                    <summary>功能說明</summary>
                    <ul className={styles.changes}>
                      {s.changes?.map((c) => (
                        <li key={c}>{c}</li>
                      ))}
                    </ul>
                  </details>
                ) : null}
                {s.prompts && (
                  <details className={styles.promptBox}>
                    <summary>開發時的提示詞</summary>
                    {s.promptNote && <small>{s.promptNote}</small>}
                    {s.prompts.map((t) => (
                      <blockquote key={t}>{t}</blockquote>
                    ))}
                  </details>
                )}
              </li>
            ))}
          </ol>
          </div>
        ) : null}
        {/* 只列已上架(有網址)的影片;一支都沒有就整區不出現 */}
        {videos.length ? (
          <>
            <h2 className={styles.heading}>更多影片</h2>
            <ul className={styles.videos}>
              {videos.map((v) => (
                <li className={styles.video} key={v.title}>
                  <a href={v.url} target="_blank" rel="noreferrer">
                    <div className={styles.thumb}>▶ 觀看</div>
                    <h3>{v.title}</h3>
                  </a>
                </li>
              ))}
            </ul>
          </>
        ) : null}
        </div>
        </div>
      </div>
    </SiteLayout>
  )
}

export function LessonProjectPage() {
  const { course = '', lesson = '' } = useParams()
  return (
    <CourseGate course={course}>
      <Project key={`${course}/${lesson}`} course={course} slug={lesson} />
    </CourseGate>
  )
}
