import type { LessonCover as Cover } from '../cover'
import { COVER_ART } from './CoverArt'
import styles from './LessonCover.module.css'

// 課前封面:整塊是一顆按鈕,按下去拿掉封面並開始播放。畫面載入完成前不能按(aria-disabled,按了沒反應)。
// 播放要在按下的當下呼叫(手機瀏覽器只讓使用者的點擊啟動聲音),所以由外層在 onStart 裡直接 play()。

export function LessonCover({ cover, title, ready, playLabel, loadingLabel, onStart }: { cover: Cover; title: string; ready: boolean; playLabel: string; loadingLabel: string; onStart: () => void }) {
  const Art = COVER_ART[cover.art]
  return (
    <button type="button" className={styles.cover} aria-disabled={!ready} data-ready={ready || undefined} onClick={() => ready && onStart()}>
      <span className={styles.art}>{Art && <Art />}</span>
      <span className={styles.text}>
        {cover.label && <span className={styles.label}>{cover.label}</span>}
        <span className={styles.title}>{cover.title ?? title}</span>
        {cover.subtitle && <span className={styles.subtitle}>{cover.subtitle}</span>}
        <span className={styles.play}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8.5 5.6v12.8a1 1 0 0 0 1.5.86l10.6-6.4a1 1 0 0 0 0-1.72L10 4.74a1 1 0 0 0-1.5.86z" />
          </svg>
          {ready ? (cover.play ?? playLabel) : loadingLabel}
        </span>
      </span>
    </button>
  )
}
