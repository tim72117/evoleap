import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { SimulationBanner } from '../auth/SimulationBanner'
import { UserMenu } from '../auth/UserMenu'
import { KidsCapsule } from '../kidsMode/KidsCapsule'
import { useKidsMode } from '../kidsMode/KidsModeContext'
import { useLocale, useT } from '../i18n/I18nProvider'
import styles from './SiteLayout.module.css'
import { SITE_NAME } from './siteInfo'
import { courseListPath } from '../courses/listReturn'
import { TOPIC_HOME, TOPIC_PATHS, useTopicListed } from '../content/topics'
import { useCanSeeStudio } from '../auth/AuthContext'


type Props = {
  /** Page name for the document title ("<title> · evoleap"); omit on the home page. null: data not loaded yet, keep the current title (the server's). */
  title?: string | null
  /** Constrain main content to a readable column (docs). Home page uses full width sections. */
  narrow?: boolean
  /** 版面鋪滿整個視窗寬(頁首、內容、頁尾都不限寬) */
  wide?: boolean
  children: ReactNode
}

const THEME_KEY = 'site:theme'
const readDark = (): boolean => {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark'
  } catch {
    return false
  }
}

const SUN = 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4'
const MOON = 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z'

// 開頁時的網址(server 給的 <title> 是這一頁的)
const firstPath = typeof window === 'undefined' ? '' : window.location.pathname
let leftFirstPath = false

export function SiteLayout({ title, narrow = false, wide = false, children }: Props) {
  // 亮/暗色是全站共用的偏好:每一頁都讀同一個設定,換頁不會閃回亮色
  const [dark, setDark] = useState(readDark)
  const canSeeStudio = useCanSeeStudio()
  const kids = useKidsMode().mode
  // 頁尾的主題連結:未發布的不列,讀取中先不列(useTopicListed)
  const listed = useTopicListed()
  const t = useT()
  const { locale, setLocale } = useLocale()
  const nav = [
    { label: t.site.nav.topics, to: TOPIC_HOME.path, end: true },
  ]

  // 「<頁名> · evoleap」;首頁(不給頁名)為「evoleap：<副標>」(同 siteInfo.documentTitle,副標依語言)
  useEffect(() => {
    const here = window.location.pathname
    if (here !== firstPath) leftFirstPath = true
    // 資料還沒到:剛開頁時保留 server 給的標題;站內換頁過來的話上一頁的標題不能留著,先用站名
    if (title === null) {
      if (leftFirstPath) document.title = SITE_NAME
      return
    }
    document.title = title ? `${title} · ${SITE_NAME}` : `${SITE_NAME}：${t.site.tagline}`
  }, [title, t])

  // <html> 也跟著換底色與 color-scheme,捲過頭露出的底和捲軸才不會是亮的;離開學員頁(例如 /studio)時拿掉
  useEffect(() => {
    const root = document.documentElement
    root.dataset.siteTheme = dark ? 'dark' : 'light'
    return () => {
      delete root.dataset.siteTheme
    }
  }, [dark])

  const toggleTheme = () => {
    const next = !dark
    setDark(next)
    try {
      localStorage.setItem(THEME_KEY, next ? 'dark' : 'light')
    } catch {
      /* 私密模式等情況 */
    }
  }

  return (
    <div className={[styles.site, dark && styles.dark, wide && styles.wide].filter(Boolean).join(' ')} lang={locale}>
      <a className={styles.skip} href="#main">
        {t.site.skipToMain}
      </a>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link className={styles.brand} to={courseListPath()}>
            <img className={styles.brandLogo} src={dark ? '/brand/evoleap-logo-dark.svg' : '/brand/evoleap-logo.svg'} alt="evoleap" width="110" height="32" />
            {/* 兒童模式的標頭只放標誌,不放「從零開始的 AI 課程地圖」 */}
            {kids?.active ? null : <span className={styles.brandTagline}>{t.site.tagline}</span>}
          </Link>
          {/* 兒童模式只顯示兒童課程:不放主要導覽 */}
          {kids?.active ? null : (
            <nav className={styles.nav} aria-label={t.site.nav.main}>
              {nav.map((item) => (
                <NavLink key={item.label} to={item.to} end={item.end}>
                  {item.label}
                </NavLink>
              ))}
            </nav>
          )}
          <button
            type="button"
            className={kids?.active ? `${styles.langToggle} ${styles.pushRight}` : styles.langToggle}
            onClick={() => setLocale(locale === 'en' ? 'zh-Hant' : 'en')}
            aria-label={t.common.switchToLabel}
            title={t.common.switchToLabel}
            lang={locale === 'en' ? 'zh-Hant' : 'en'}
          >
            <span className={styles.langLong}>{t.common.switchTo}</span>
            <span className={styles.langShort}>{t.common.switchToShort}</span>
          </button>
          <button
            type="button"
            // 兒童模式沒有主要導覽(平常是導覽把右邊的按鈕推到最右),改由這個按鈕推
            className={styles.themeToggle}
            onClick={toggleTheme}
            aria-label={dark ? t.site.themeToLight : t.site.themeToDark}
            title={dark ? t.site.themeToLight : t.site.themeToDark}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={dark ? SUN : MOON} />
            </svg>
          </button>
          <div className={styles.account}>{kids?.active ? <KidsCapsule name={kids.child.name} avatar={kids.child.avatar} /> : <UserMenu />}</div>
        </div>
      </header>

      <main id="main" className={narrow ? `${styles.main} ${styles.narrow}` : styles.main}>
        {children}
      </main>

      <SimulationBanner />
      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <div>
            <strong>{SITE_NAME}</strong>{locale === 'en' ? ': ' : '：'}{t.site.tagline}
          </div>
          <nav className={styles.footerNav} aria-label={t.site.nav.footer}>
            {listed('software') && <Link to={`${TOPIC_PATHS.software}#map`}>{t.site.footer.courseMap}</Link>}
            {listed('ai-apps') && <Link to="/topics/ai-apps">{t.site.footer.aiAgent}</Link>}
          </nav>
          <div className={styles.domain}>
            <Link className={styles.devLink} to="/privacy">
              {t.site.footer.privacy}
            </Link>
            <Link className={styles.devLink} to="/terms">
              {t.site.footer.terms}
            </Link>
            <Link className={styles.devLink} to="/refund">
              {t.site.footer.refund}
            </Link>
            {canSeeStudio && (
              <Link className={styles.devLink} to="/studio">
                {t.site.footer.studio}
              </Link>
            )}
          </div>
        </div>
      </footer>
    </div>
  )
}
