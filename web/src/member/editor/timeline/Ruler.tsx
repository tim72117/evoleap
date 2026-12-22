// 刻度尺列。
import type { PointerEvent as RPointerEvent } from 'react'
import { formatTime, msToPx } from '../timelineOps'
import styles from '../Timeline.module.css'
import { H_RULER, LABEL_W } from './constants'

export function Ruler({ pps, contentW, ticks, onSeek }: { pps: number; contentW: number; ticks: { step: number; list: number[] }; onSeek: (e: RPointerEvent) => void }) {
  const minorPx = (ticks.step * pps) / 5
  return (
    <div className={`${styles.row} ${styles.stickyRow}`} style={{ top: 0, height: H_RULER }}>
      <div className={`${styles.head} ${styles.corner}`} style={{ width: LABEL_W, height: H_RULER }}>
        <span className={styles.headFixed}>時間</span>
      </div>
      <div
        className={`${styles.lane} ${styles.ruler}`}
        style={{ width: contentW, height: H_RULER, backgroundImage: `repeating-linear-gradient(90deg, #3a3d47 0 1px, transparent 1px ${minorPx}px)`, backgroundSize: `100% 6px`, backgroundPosition: 'bottom', backgroundRepeat: 'repeat-x' }}
        onPointerDown={onSeek}
      >
        {ticks.list.map((t) => (
          <span key={t} className={styles.tick} style={{ left: msToPx(t, pps) }}>
            {formatTime(t, ticks.step < 1)}
          </span>
        ))}
      </div>
    </div>
  )
}
