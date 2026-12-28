// 旁白列。
import type { PointerEvent as RPointerEvent } from 'react'
import { editorStore } from '../editorStore'
import { msToPx } from '../timelineOps'
import styles from '../Timeline.module.css'
import { H_NARR, LABEL_W } from './constants'

export function NarrationTrack({ segs, pps, contentW, onLaneSeek }: { segs: { start: number; end: number; text: string }[]; pps: number; contentW: number; onLaneSeek: (e: RPointerEvent) => void }) {
  return (
    <div className={styles.row} style={{ height: H_NARR }}>
      <div className={styles.head} style={{ width: LABEL_W, height: H_NARR }}>
        <span className={styles.headFixed}>旁白</span>
      </div>
      <div className={styles.lane} style={{ width: contentW, height: H_NARR }} onPointerDown={onLaneSeek}>
        {segs.map((n, i) => (
          <div key={i} data-t={n.start} data-t-end={n.end} className={styles.narr} style={{ left: msToPx(n.start, pps), width: Math.max(8, msToPx(n.end - n.start, pps)) }} title={n.text} onPointerDown={(e) => e.stopPropagation()} onClick={() => editorStore.seek(n.start)}>
            {n.text}
          </div>
        ))}
      </div>
    </div>
  )
}
