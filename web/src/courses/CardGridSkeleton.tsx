import { useT } from '../i18n/I18nProvider'
import styles from './CourseList.module.css'

// 全部課程讀取中的佔位畫面:和實際版面同樣的側欄、標籤列、圖卡格(封面 + 圓形圖示 + 兩行字),讀到之後不會跳版。
// 不用 li(讀取中清單裡不該有「卡片」);整塊標成 role=status、aria-busy。
export function CardGridSkeleton({ count = 9 }: { count?: number }) {
  const c = useT().courses.overview
  return (
    <div className={styles.layout} role="status" aria-busy="true" aria-label={c.listLoading} data-testid="lesson-list-loading">
      <div className={styles.side} aria-hidden="true">
        {Array.from({ length: 8 }, (_, i) => (
          <span key={i} className={`${styles.skeleton} ${styles.skeletonSide}`} />
        ))}
      </div>
      <div className={styles.main} aria-hidden="true">
        <div className={styles.pills}>
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} className={`${styles.skeleton} ${styles.skeletonPill}`} />
          ))}
        </div>
        <div className={styles.grid}>
          {Array.from({ length: count }, (_, i) => (
            <div key={i} className={styles.card}>
              <span className={`${styles.skeleton} ${styles.skeletonCover}`} />
              <div className={styles.info}>
                <span className={`${styles.skeleton} ${styles.skeletonAvatar}`} />
                <span className={styles.skeletonText}>
                  <span className={styles.skeleton} />
                  <span className={styles.skeleton} />
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
