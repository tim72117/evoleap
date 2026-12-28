// 單一步驟區塊(含右緣拖曳把手、雙擊定位、右鍵選單)。
import { memo, type MouseEvent as RMouseEvent, PointerEvent as RPointerEvent } from 'react'
import type { TimelineBlock } from '../contract'
import { editorStore } from '../editorStore'
import { formatTime, kindColor, msToPx } from '../timelineOps'
import styles from '../Timeline.module.css'
import type { Drag } from './constants'
import { useMcpGlow } from '../mcpActivity'

export type BlockCtx = {
  pps: number
  selStep: number | null
  drag: Drag
  onDrag: (e: RPointerEvent, b: TimelineBlock, mode: 'move' | 'resize') => void
  onMenu: (e: RMouseEvent, b: TimelineBlock) => void
}

export const Block = memo(function Block({ b, ctx }: { b: TimelineBlock; ctx: BlockCtx }) {
  const { pps, selStep, drag, onDrag, onMenu } = ctx
  const ro = b.index < 0
  const glow = useMcpGlow(`step:${b.index}`)
  const c = kindColor(b.kind, ro)
  const sel = !ro && selStep === b.index
  const dur = drag?.type === 'resize' && drag.id === b.id ? drag.dur : b.dur
  const moving = drag?.type === 'move' && drag.id === b.id
  const wpx = Math.max(6, msToPx(dur, pps))
  // 太窄放不下字:不顯示文字(完整內容在滑過的提示裡),極窄的當成細標記
  const tiny = wpx < 14
  const noText = wpx < 56
  const cls = [styles.block, ro ? styles.blockRO : '', sel ? styles.blockSel : '', moving ? styles.blockMoving : '', noText ? styles.blockNarrow : '', tiny ? styles.blockTiny : '', ro ? '' : glow].join(' ')
  return (
    <div
      className={cls}
      data-t={b.start}
      data-t-end={b.start + dur}
      style={{ left: msToPx(b.start, pps), width: wpx, background: c.bg, borderColor: c.border, transform: moving ? `translateX(${drag.dx}px)` : undefined }}
      title={`${b.label}\n${formatTime(b.start)} · ${(dur / 1000).toFixed(2)}s${ro ? '\n(舞台自動展開,不能編輯)' : ''}`}
      onPointerDown={(e) => onDrag(e, b, 'move')}
      onDoubleClick={(e) => {
        e.stopPropagation()
        editorStore.seek(b.start)
        editorStore.select({ step: b.index >= 0 ? b.index : null, actor: b.actor })
      }}
      onContextMenu={(e) => onMenu(e, b)}
    >
      {noText ? null : b.label}
      {!ro && <span className={styles.grip} onPointerDown={(e) => onDrag(e, b, 'resize')} />}
    </div>
  )
})

export const BlockList = memo(function BlockList({ blocks, ctx }: { blocks: TimelineBlock[]; ctx: BlockCtx }) {
  return (
    <>
      {blocks.map((b) => (
        <Block key={b.id + ':' + b.start} b={b} ctx={ctx} />
      ))}
    </>
  )
})
