// 場景列(腳本頂層 scenes 與互動點底下的 scenes;沒有場景時不顯示)。
import type { PointerEvent as RPointerEvent } from 'react'
import type { SceneBlock } from '../contract'
import { chaptersOf } from '../chaptersModel'
import { editorStore, useEditor } from '../editorStore'
import { sceneBlockKey } from '../insertAnim'
import { formatTime, msToPx } from '../timelineOps'
import styles from '../Timeline.module.css'
import { H_SCENE, LABEL_W } from './constants'

export function SceneTrack({ scenes, pps, contentW, selStep, pulse, onLaneSeek }: { scenes: SceneBlock[]; pps: number; contentW: number; selStep: number | null; pulse: (sc: SceneBlock) => boolean; onLaneSeek: (e: RPointerEvent) => void }) {
  const selScene = useEditor((s) => s.selection.scene)
  const chaptered = useEditor((s) => chaptersOf(s.script) !== null)
  if (scenes.length === 0) return null
  return (
    <div className={styles.row} style={{ height: H_SCENE }}>
      <div className={styles.head} style={{ width: LABEL_W, height: H_SCENE }}>
        <span className={styles.headFixed}>場景</span>
      </div>
      <div className={`${styles.lane} ${styles.sceneLane}`} style={{ width: contentW, height: H_SCENE }} onPointerDown={onLaneSeek}>
        {scenes.map((sc) => (
          <div
            key={sceneBlockKey(sc)}
            data-t={sc.start}
            data-t-end={sc.end}
            data-scene-key={sceneBlockKey(sc)}
            className={`${styles.scene} ${sc.interact ? styles.sceneInteract : ''} ${(chaptered ? selScene === sc.id : selStep === sc.step - 1) ? styles.sceneSel : ''} ${pulse(sc) ? styles.scenePulse : ''}`}
            style={{ left: msToPx(sc.start, pps), width: Math.max(8, msToPx(sc.end - sc.start, pps)) }}
            title={`${sc.title ?? sc.id}${sc.interact ? '(互動)' : ''}\n${sc.top ? '腳本頂層' : sc.checkpoint || `第 ${sc.step} 步`} › ${sc.id}\n${formatTime(sc.start)} – ${formatTime(sc.end)}`}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              editorStore.seek(sc.start)
              if (chaptered) {
                editorStore.select({ scene: sc.id, step: null, actor: null })
                editorStore.setUi({ rightTab: 'inspector' })
              } else editorStore.select({ step: sc.step - 1 })
            }}
          >
            {sc.title || sc.id}
          </div>
        ))}
      </div>
    </div>
  )
}
