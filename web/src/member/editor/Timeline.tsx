// 圖層 + 腳本控制時間軸:左邊圖層標頭、右邊刻度尺/章節/旁白/舞台/各演員的步驟區塊、紅色播放頭。
// 腳本的時間是步驟依序排出來的:「拖曳區塊」= 重排順序(moveStep),「拖右緣」= 改 ms(patchStep)。
// 只透過 editorStore 溝通;純運算在 timelineOps.ts。這裡只留骨架與組裝,細節在 ./timeline/。
import { useMemo, useRef, useState } from 'react'
import type { TimelineBlock } from './contract'
import { useEditor } from './editorStore'
import { msToPx, narrationSegments, pickTickStep } from './timelineOps'
import { SceneryTrack } from './scenery/SceneryTrack'
import styles from './Timeline.module.css'
import { useMcpGlow } from './mcpActivity'
import { ActorRows, StageRow } from './timeline/ActorRows'
import type { BlockCtx } from './timeline/Block'
import { ChapterTrack } from './timeline/ChapterTrack'
import { LABEL_W } from './timeline/constants'
import { ContextMenu } from './timeline/ContextMenu'
import { NarrationTrack } from './timeline/NarrationTrack'
import { Playhead } from './timeline/Playhead'
import { Ruler } from './timeline/Ruler'
import { SceneTrack } from './timeline/SceneTrack'
import { Toolbar } from './timeline/Toolbar'
import { useBlockDrag } from './timeline/useBlockDrag'
import { useInsertAnim } from './timeline/useInsertAnim'
import { useScenePulse } from './timeline/useScenePulse'
import { useActorPulse } from './timeline/useActorPulse'
import { useTimelineKeys } from './timeline/useTimelineKeys'
import { useTimelineMenu } from './timeline/useTimelineMenu'
import { useTimelineView } from './timeline/useTimelineView'

export function Timeline() {
  const timeline = useEditor((s) => s.timeline)
  const duration = useEditor((s) => s.duration)
  const pps = useEditor((s) => s.pxPerSec)
  const selection = useEditor((s) => s.selection)
  const muted = useEditor((s) => s.mutedActors)
  const [snapOn, setSnapOn] = useState(true)
  const glow = useMcpGlow('timeline', true)

  const { blocks, cast, narrations, chapters, scenes } = timeline
  const innerRef = useRef<HTMLDivElement>(null)
  useInsertAnim(innerRef, timeline, pps)
  const scenePulse = useScenePulse()
  const actorPulse = useActorPulse()
  const maxEnd = useMemo(() => blocks.reduce((m, b) => Math.max(m, b.start + b.dur), 0), [blocks])
  const total = Math.max(duration, maxEnd)
  const contentW = Math.max(msToPx(total, pps) + 240, 600)

  // 圖層列:演員表 + 不在演員表裡但有區塊的代號
  const actorIds = useMemo(() => {
    const ids = cast.map((c) => c.id)
    for (const b of blocks) if (b.actor !== null && !ids.includes(b.actor)) ids.push(b.actor)
    return ids
  }, [cast, blocks])
  const kindOf = useMemo(() => new Map(cast.map((c) => [c.id, c.actor])), [cast])
  const blocksOf = useMemo(() => {
    const m = new Map<string | null, TimelineBlock[]>()
    for (const b of blocks) {
      const arr = m.get(b.actor) ?? []
      arr.push(b)
      m.set(b.actor, arr)
    }
    return m
  }, [blocks])
  const segs = useMemo(() => narrationSegments(narrations, total), [narrations, total])

  const { menu, closeMenu, openMenu, blockMenu, insertItems, laneMenu } = useTimelineMenu()
  const { scroller, follow, fit, onScroll, startSeek, laneSeek } = useTimelineView(pps, total, closeMenu)
  const { drag, startBlockDrag } = useBlockDrag(snapOn, closeMenu)
  useTimelineKeys()

  const ticks = useMemo(() => {
    const step = pickTickStep(pps)
    const n = Math.ceil(contentW / (step * pps)) + 1
    return { step, list: Array.from({ length: n }, (_, i) => i * step * 1000) }
  }, [pps, contentW])

  const selStep = selection.step
  const ctx: BlockCtx = useMemo(() => ({ pps, selStep, drag, onDrag: startBlockDrag, onMenu: blockMenu }), [pps, selStep, drag, startBlockDrag, blockMenu])
  const insertLine = drag?.type === 'move' ? drag.line : null

  return (
    <div className={`${styles.root} ${glow}`}>
      <Toolbar total={total} pps={pps} snapOn={snapOn} onSnap={setSnapOn} onFit={fit} onInsert={openMenu} insertItems={insertItems} />
      <div className={styles.scroller} ref={scroller} onScroll={onScroll}>
        <div className={styles.inner} ref={innerRef} style={{ width: LABEL_W + contentW }}>
          <Ruler pps={pps} contentW={contentW} ticks={ticks} onSeek={startSeek} />
          <ChapterTrack chapters={chapters} pps={pps} contentW={contentW} onLaneSeek={laneSeek} />
          <SceneTrack scenes={scenes} pps={pps} contentW={contentW} selStep={selection.step} pulse={scenePulse} onLaneSeek={laneSeek} />
          <SceneryTrack total={total} pps={pps} contentW={contentW} onLaneSeek={laneSeek} />
          <NarrationTrack segs={segs} pps={pps} contentW={contentW} onLaneSeek={laneSeek} />
          <StageRow blocks={blocksOf.get(null) ?? []} contentW={contentW} ctx={ctx} onLaneSeek={laneSeek} onLaneMenu={laneMenu} />
          <ActorRows actorIds={actorIds} muted={muted} selActor={selection.actor} kindOf={kindOf} blocksOf={blocksOf} contentW={contentW} ctx={ctx} onLaneSeek={laneSeek} onLaneMenu={laneMenu} pulse={actorPulse} />
          {blocks.length === 0 && <div className={styles.empty}>(還沒有內容)</div>}
          {insertLine !== null && <div className={styles.insertLine} style={{ left: LABEL_W + msToPx(insertLine, pps) }} />}
          <Playhead scroller={scroller} follow={follow} />
        </div>
      </div>
      {menu && <ContextMenu menu={menu} onClose={closeMenu} />}
    </div>
  )
}
