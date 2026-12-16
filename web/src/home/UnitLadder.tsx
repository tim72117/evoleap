// 主題卡片上的單元清單:照課程地圖列出主題底下各課的單元;管理員連先不公開的單元也列(虛線框)。
import { useAuth } from '../auth/AuthContext'
import { useCourseList } from '../content/courseList'
import { useCourseMapStates, type MapUnit } from '../content/courseMap'
import { useT } from '../i18n/I18nProvider'
import styles from './HomePage.module.css'

export function UnitLadder({ units }: { units: MapUnit[] }) {
  const admin = !!useAuth().user?.isAdmin
  const t = useT()
  const shown = units.filter((u) => admin || !u.hidden)
  if (shown.length === 0) return null
  return (
    <ol className={styles.ladder} aria-label={t.home.home.ladderLabel}>
      {shown.map((u, i) => {
        const open = u.lessons.some((l) => l.status === 'open')
        // 不同單元的名稱可能一樣,不能單獨當 key
        return (
          <li key={`${i}:${u.id}`} className={[open && styles.ladderOpen, u.hidden && styles.ladderHidden].filter(Boolean).join(' ') || undefined}>
            {t.home.levelName(u.label || u.title)}
          </li>
        )
      })}
    </ol>
  )
}

export function TopicUnits({ topic }: { topic: string }) {
  const list = useCourseList()
  const ids = list.status === 'ready' ? list.courses.filter((c) => c.topicId === topic).map((c) => c.id) : []
  const maps = useCourseMapStates(ids)
  return <UnitLadder units={ids.flatMap((id) => (maps[id]?.status === 'ready' ? maps[id].map.units : []))} />
}
