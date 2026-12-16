import { useT } from '../i18n/I18nProvider'
import styles from './LessonGroup.module.css'

/** 「草稿」標籤(和課程內容清單的草稿課同一個樣式):未發布的主題與它的課,只有管理員看得到 */
export function DraftTag() {
  return <span className={styles.badge}>{useT().home.map.draft}</span>
}
