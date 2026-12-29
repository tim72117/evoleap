// 區塊拖曳:右緣調長度(patchStep)、整塊重排(moveStep)。
import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import type { TimelineBlock } from '../contract'
import { editorStore } from '../editorStore'
import { edgeCandidates, moveTarget, nearestBoundary, pxToMs, round10, snapTo } from '../timelineOps'
import { MIN_DUR, SNAP_PX, type Drag } from './constants'

export function useBlockDrag(snapOn: boolean, closeMenu: () => void) {
  const [drag, setDrag] = useState<Drag>(null)
  const snapRef = useRef(snapOn)
  snapRef.current = snapOn
  const closeRef = useRef(closeMenu)
  closeRef.current = closeMenu
  const cleanup = useRef<(() => void) | null>(null)
  // 元件卸載時移除全域監聽
  useEffect(() => () => cleanup.current?.(), [])

  const startBlockDrag = useCallback((e: RPointerEvent, b: TimelineBlock, mode: 'move' | 'resize') => {
    if (e.button !== 0) return
    e.stopPropagation()
    closeRef.current()
    editorStore.select({ step: b.index >= 0 ? b.index : null, actor: b.actor })
    if (b.index < 0) return
    cleanup.current?.()
    const x0 = e.clientX
    const pxs = editorStore.get().pxPerSec
    let moved = false
    const calc = (ev: PointerEvent) => {
      const dx = ev.clientX - x0
      const st = editorStore.get()
      if (mode === 'resize') {
        let end = b.start + b.dur + pxToMs(dx, pxs)
        if (snapRef.current && !ev.altKey) end = snapTo(end, [st.time, ...edgeCandidates(st.timeline.blocks, b.id)], pxToMs(SNAP_PX, pxs))
        return { dur: Math.max(MIN_DUR, round10(end - b.start)), dx, slot: null as number | null, line: null as number | null }
      }
      const t = b.start + pxToMs(dx, pxs) // 以區塊左緣被拖到的時間為準
      const near = nearestBoundary(st.timeline.blocks, st.script?.steps?.length ?? 0, t)
      return { dur: b.dur, dx, slot: near ? near.index : null, line: near ? near.time : null }
    }
    const move = (ev: PointerEvent) => {
      if (!moved && Math.abs(ev.clientX - x0) < 4) return
      moved = true
      const r = calc(ev)
      setDrag(mode === 'resize' ? { type: 'resize', id: b.id, dur: r.dur } : { type: 'move', id: b.id, dx: r.dx, line: r.line })
    }
    const stop = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      cleanup.current = null
    }
    const cancel = () => {
      stop()
      setDrag(null)
    }
    const up = (ev: PointerEvent) => {
      stop()
      setDrag(null)
      if (!moved) return
      const r = calc(ev)
      if (mode === 'resize') {
        if (r.dur !== round10(b.dur)) void editorStore.patchStep(b.index, { ms: r.dur })
      } else if (r.slot !== null) {
        const mv = moveTarget(b.index, r.slot)
        if (mv) {
          void editorStore.moveStep(mv.from, mv.to).then((ok) => {
            if (ok) editorStore.select({ step: mv.to })
          })
        }
      }
    }
    cleanup.current = stop
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
  }, [])

  return { drag, startBlockDrag }
}
