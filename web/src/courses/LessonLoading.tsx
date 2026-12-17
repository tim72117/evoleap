import { useT } from '../i18n/I18nProvider'
import styles from './LessonLoading.module.css'

// 單課頁讀取中的畫面:縮小版的播放器(標題列、舞台、進度列)加一層柔和的光掃過,讀到之後版面不會跳。
// 沒有圈圈轉不停:舞台中間一個呼吸的小圓點,進度列有一小段來回走,表示「正在準備」。
// 標成 role=status、aria-busy;prefers-reduced-motion 時全部靜止。
export function LessonLoading() {
  const c = useT().courses.overview
  return (
    <div className={styles.wrap} role="status" aria-busy="true" aria-label={c.listLoading} data-testid="lesson-list-loading">
      <div className={styles.player} aria-hidden="true">
        <div className={styles.top}>
          <span className={`${styles.bone} ${styles.pill}`} />
          <span className={`${styles.bone} ${styles.title}`} />
        </div>
        <div className={styles.stage}>
          <span className={styles.dots}>
            <i />
            <i />
            <i />
          </span>
          <span className={`${styles.bone} ${styles.bar}`} />
        </div>
        <div className={styles.controls}>
          <span className={`${styles.bone} ${styles.btn}`} />
          <span className={styles.track}>
            <span className={styles.run} />
          </span>
          <span className={`${styles.bone} ${styles.time}`} />
        </div>
      </div>
      <p className={styles.hint}>{c.listLoading}</p>
    </div>
  )
}
