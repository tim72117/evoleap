// 章節列。
import type { PointerEvent as RPointerEvent } from 'react'
import type { ChapterMark } from '../contract'
import { editorStore } from '../editorStore'
import { formatTime, msToPx } from '../timelineOps'
import styles from '../Timeline.module.css'
import { H_CHAPTER, H_RULER, LABEL_W } from './constants'

export function ChapterTrack({ chapters, pps, contentW, onLaneSeek }: { chapters: ChapterMark[]; pps: number; contentW: number; onLaneSeek: (e: RPointerEvent) => void }) {
  return (
    <div className={`${styles.row} ${styles.stickyRow}`} style={{ top: H_RULER, height: H_CHAPTER }}>
      <div className={`${styles.head} ${styles.corner}`} style={{ width: LABEL_W, height: H_CHAPTER }}>
        <span className={styles.headFixed}>章節</span>
      </div>
      <div className={`${styles.lane} ${styles.chapterLane}`} style={{ width: contentW, height: H_CHAPTER }} onPointerDown={onLaneSeek}>
        {chapters.map((c, i) => (
          <div key={i} data-t={c.at} data-t-end={c.at} className={styles.chapter} style={{ left: msToPx(c.at, pps) }} title={`${c.label} · ${formatTime(c.at)}`} onPointerDown={(e) => e.stopPropagation()} onClick={() => editorStore.seek(c.at)}>
            ⚑ {c.label}
          </div>
        ))}
      </div>
    </div>
  )
}
