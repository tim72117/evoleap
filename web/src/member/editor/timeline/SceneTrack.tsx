// 場景列(互動點 demo 的 scenes;沒有場景時不顯示)。
import type { PointerEvent as RPointerEvent } from 'react'
import type { SceneBlock } from '../contract'
import { editorStore } from '../editorStore'
import { formatTime, msToPx } from '../timelineOps'
import styles from '../Timeline.module.css'
import { H_SCENE, LABEL_W } from './constants'

export function SceneTrack({ scenes, pps, contentW, selStep, pulse, onLaneSeek }: { scenes: SceneBlock[]; pps: number; contentW: number; selStep: number | null; pulse: (sc: SceneBlock) => boolean; onLaneSeek: (e: RPointerEvent) => void }) {
  if (scenes.length === 0) return null
  return (
    <div className={styles.row} style={{ height: H_SCENE }}>
      <div className={styles.head} style={{ width: LABEL_W, height: H_SCENE }}>
        <span className={styles.headFixed}>場景</span>
      </div>
      <div className={`${styles.lane} ${styles.sceneLane}`} style={{ width: contentW, height: H_SCENE }} onPointerDown={onLaneSeek}>
        {scenes.map((sc) => (
          <div
            key={`${sc.checkpoint}/${sc.step}/${sc.id}`}
            className={`${styles.scene} ${sc.interact ? styles.sceneInteract : ''} ${selStep === sc.step - 1 ? styles.sceneSel : ''} ${pulse(sc) ? styles.scenePulse : ''}`}
            style={{ left: msToPx(sc.start, pps), width: Math.max(8, msToPx(sc.end - sc.start, pps)) }}
            title={`${sc.title ?? sc.id}${sc.interact ? '(互動)' : ''}\n${sc.checkpoint || `第 ${sc.step} 步`} › ${sc.id}\n${formatTime(sc.start)} – ${formatTime(sc.end)}`}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              editorStore.seek(sc.start)
              editorStore.select({ step: sc.step - 1 })
            }}
          >
            {sc.title || sc.id}
          </div>
        ))}
      </div>
    </div>
  )
}
