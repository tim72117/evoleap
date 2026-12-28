// 舞台列 + 各演員圖層列。
import type { MouseEvent as RMouseEvent, PointerEvent as RPointerEvent } from 'react'
import type { TimelineBlock } from '../contract'
import { editorStore } from '../editorStore'
import styles from '../Timeline.module.css'
import { BlockList, type BlockCtx } from './Block'
import { H_ROW, LABEL_W } from './constants'

type Common = { contentW: number; ctx: BlockCtx; onLaneSeek: (e: RPointerEvent) => void; onLaneMenu: (e: RMouseEvent) => void }

export function StageRow({ blocks, contentW, ctx, onLaneSeek, onLaneMenu }: Common & { blocks: TimelineBlock[] }) {
  return (
    <div className={styles.row} style={{ height: H_ROW }}>
      <div className={styles.head} style={{ width: LABEL_W, height: H_ROW }}>
        <span className={`${styles.headTitle} ${styles.headFixed}`} onClick={() => editorStore.select({ actor: null })}>
          舞台<small>stage</small>
        </span>
      </div>
      <div className={styles.lane} style={{ width: contentW, height: H_ROW }} onPointerDown={onLaneSeek} onContextMenu={onLaneMenu}>
        <BlockList blocks={blocks} ctx={ctx} />
      </div>
    </div>
  )
}

/** 上面的圖層顯示在最前面 → 演員表由後往前排 */
export function ActorRows({ actorIds, muted, selActor, kindOf, blocksOf, contentW, ctx, onLaneSeek, onLaneMenu, pulse }: Common & { pulse: (id: string) => boolean; actorIds: string[]; muted: string[]; selActor: string | null; kindOf: Map<string, string>; blocksOf: Map<string | null, TimelineBlock[]> }) {
  return (
    <>
      {[...actorIds].reverse().map((id, i) => {
        const isMuted = muted.includes(id)
        const on = selActor === id
        return (
          <div key={id} className={styles.row} style={{ height: H_ROW }}>
            <div className={`${styles.head} ${on ? styles.headOn : ''} ${pulse(id) ? styles.actorPulse : ''}`} style={{ width: LABEL_W, height: H_ROW }}>
              <button className={`${styles.eye} ${isMuted ? styles.eyeOff : ''}`} title={isMuted ? '在預覽顯示' : '在預覽隱藏'} onClick={() => editorStore.toggleMuted(id)}>
                👁
              </button>
              <span className={styles.headTitle} onClick={() => editorStore.select({ actor: id })} title={id}>
                {id}
                <small>{kindOf.get(id) ?? '?'}</small>
              </span>
            </div>
            <div className={`${styles.lane} ${i % 2 ? styles.laneAlt : ''} ${on ? styles.laneOn : ''} ${isMuted ? styles.laneMuted : ''}`} style={{ width: contentW, height: H_ROW }} onPointerDown={onLaneSeek} onContextMenu={onLaneMenu}>
              <BlockList blocks={blocksOf.get(id) ?? []} ctx={ctx} />
            </div>
          </div>
        )
      })}
    </>
  )
}
