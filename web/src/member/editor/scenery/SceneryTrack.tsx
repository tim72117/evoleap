// 時間軸的佈景列:每一段是當時的佈景,開頭的斜紋是交叉淡化。點一段 → 右邊屬性面板編輯造成它的那個換景。
import type { PointerEvent as RPointerEvent } from 'react'
import { useMemo } from 'react'
import { editorStore, useEditor } from '../editorStore'
import { msToPx } from '../timelineOps'
import { H_SCENE, LABEL_W } from '../timeline/constants'
import styles from '../Timeline.module.css'
import { scenerySegments, type ScenerySegment } from './sceneryEdit'
import { stateName } from './sceneryNames'
import s from './scenery.module.css'

function open(seg: ScenerySegment): void {
  editorStore.seek(seg.start + seg.fade)
  const b = seg.block
  if (b && b.index >= 0) editorStore.select({ step: b.index, actor: null, scene: null })
  else {
    // 章節格式的換景寫在場景上;整片的佈景 = 什麼都不選
    const scene = b ? editorStore.get().timeline.scenes.filter((x) => x.start <= b.start + 1).at(-1)?.id : undefined
    editorStore.select({ step: null, actor: null, scene: scene ?? null })
  }
  editorStore.setUi({ rightTab: 'inspector' })
}

export function SceneryTrack({ total, pps, contentW, onLaneSeek }: { total: number; pps: number; contentW: number; onLaneSeek: (e: RPointerEvent) => void }) {
  const base = useEditor((x) => x.script?.scenery ?? null)
  const blocks = useEditor((x) => x.timeline.blocks)
  const selStep = useEditor((x) => x.selection.step)
  const segments = useMemo(() => scenerySegments(base, blocks, total), [base, blocks, total])
  if (!segments.length) return null
  return (
    <div className={styles.row} style={{ height: H_SCENE }} data-testid="scenery-track">
      <div className={styles.head} style={{ width: LABEL_W, height: H_SCENE }}>
        <span className={styles.headFixed}>佈景</span>
      </div>
      <div className={`${styles.lane} ${styles.sceneLane}`} style={{ width: contentW, height: H_SCENE }} onPointerDown={onLaneSeek}>
        {segments.map((seg, i) => (
          <button
            key={i}
            type="button"
            className={`${s.segment} ${seg.state ? '' : s.segmentOff} ${seg.mid ? s.segmentCut : ''} ${seg.block && seg.block.index >= 0 && seg.block.index === selStep ? styles.sceneSel : ''}`}
            style={{ left: msToPx(seg.start, pps), width: Math.max(8, msToPx(seg.end - seg.start, pps)) }}
            title={`${seg.mid ? '翻頁時換景' : seg.block ? '換景' : '整片佈景'}:${stateName(seg.state)}`}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => open(seg)}
          >
            {seg.fade > 0 && <i className={s.fade} style={{ width: msToPx(seg.fade, pps) }} />}
            <span>{stateName(seg.state)}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
