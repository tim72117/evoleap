import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { introPathOf, isPreviewLesson } from '../content/catalog'
import { useCourseMap } from '../content/courseMap'
import { findTopic, TOPIC_PATHS, useTopics } from '../content/topics'
import { LessonListStatus } from '../courses/LessonGroup'
import { KidsPlayer } from '../kids/KidsPlayer'
import { useT } from '../i18n/I18nProvider'
import { SiteLayout } from '../site/SiteLayout'
import { InteractiveScenePage } from '../studio/interactive/InteractiveScenePage'
import { ThemeCard } from './HomePage'
import styles from './HomePage.module.css'

// 展示頁(/showcase):原本放在首頁的兩支影片預覽搬到這裡,當獨立的行銷頁用。
// 站內沒有任何連結連過來(要投放或分享時直接給網址);和其他公開頁一樣列入 sitemap、可被收錄(seo/pages.ts 的 SHOWCASE_PAGE)。
// 播放器的 track="home":按下播放才記一筆展示影片的紀錄(home:…,後台標成「展示影片」),和打開課程分開算。版面沿用首頁的樣式(HomePage.module.css)。


// 展示影片一律播序章(不用登入就能看),從頭開始;「開始第一課」也從序章開始。序章的腳本與課名照課程地圖 API(讀到之前不放播放器)

export function ShowcasePage() {
  const [shrinkSlot, setShrinkSlot] = useState<HTMLElement | null>(null)
  /** 兒童主題預覽的環節選單放在卡片左欄的這個位置(窄螢幕時左欄排在預覽上面,一樣顯示) */
  const [kidsMenu, setKidsMenu] = useState<HTMLElement | null>(null)
  const t = useT()
  const softwareMap = useCourseMap('software')
  // 兩張卡片的名稱、標語、兒童課的預覽設定讀資料庫的主題
  const topics = useTopics()
  const software = findTopic(topics, 'software')
  const kids = findTopic(topics, 'kids')
  const preview = kids?.content?.preview
  const introLesson = (softwareMap.status === 'ready' ? softwareMap.map.units : []).flatMap((u) => u.lessons).find(isPreviewLesson)

  return (
    <SiteLayout title={t.home.showcase.title}>
      <section className={styles.hero}>
        <div className={styles.container}>
          <h1>{t.home.showcase.heading}</h1>
          <p>{t.home.showcase.lead}</p>
        </div>
      </section>

      <div className={styles.container}>
        {topics.status !== 'ready' && <LessonListStatus state={topics.status} />}
        {software && <article className={styles.featured} aria-labelledby="showcase-software">
          <div className={styles.featuredMain}>
            <div className={styles.featuredText}>
              <h2 id="showcase-software">{software.name}</h2>
              <p className={styles.slogan}>{software.slogan}</p>
              <p className={styles.lede}>{software.content?.lede}</p>
              <div className={styles.ctas}>
                <Link className={styles.primary} to={introPathOf(softwareMap.status === 'ready' ? softwareMap.map : undefined)}>
                  {t.home.startFirstLesson}
                </Link>
                <Link className={styles.secondary} to={TOPIC_PATHS.software}>
                  {t.home.topicCourses}
                </Link>
                <div ref={setShrinkSlot} className={styles.shrinkSlot} />
              </div>
            </div>
            <div className={styles.player}>
              {introLesson?.script && (
                <InteractiveScenePage
                  key={introLesson.id}
                  script={introLesson.script}
                  pageTitle={introLesson.title}
                  interaction="static"
                  embed
                  track="home"
                  shrinkSlot={shrinkSlot}
                />
              )}
            </div>
          </div>
        </article>}

        {kids && <section className={styles.kids} aria-label={kids.name}>
          {/* 課程預覽:第一課(0.1)的試做,用兒童版播放器直接上,放在標題右側。
              這張卡片給家長看:左欄先介紹哪些環節可互動,再列出環節(點了跳過去);播放控制留在影片下方 */}
          <ThemeCard
            t={kids}
            aside={
              preview && (
                <NearViewport placeholder={<div className={styles.kidsPlaceholder} aria-hidden="true" />}>
                  <KidsPlayer
                    script={preview.script}
                    size="compact"
                    freeJump
                    track="home"
                    chaptersSlot={kidsMenu}
                    chapterInfo={preview.sections}
                  />
                </NearViewport>
              )
            }
            below={
              preview && (
                <>
                  <h4>{t.home.showcase.sections}</h4>
                  {preview.intro && <p className={styles.kidsIntro}>{preview.intro}</p>}
                  <div ref={setKidsMenu} />
                </>
              )
            }
          />
        </section>}
        <div className={styles.showcaseEnd} />
      </div>
    </SiteLayout>
  )
}

/**
 * 捲到附近(上下 400px 內)才放上 children,之前先放 placeholder;放上之後就一直留著。
 * 兒童版播放器一掛上就會建舞台、載腳本,訪客沒捲到那裡就不用做這些事。
 * 不支援 IntersectionObserver 的瀏覽器直接放上
 */
function NearViewport({ children, placeholder }: { children: ReactNode; placeholder: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    const el = ref.current
    if (near || !el) return
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true)
          io.disconnect()
        }
      },
      { rootMargin: '400px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [near])
  return <div ref={ref}>{near ? children : placeholder}</div>
}
