// 捲動容器的座標換算、縮放(含 Ctrl+滾輪)、自動跟隨與拖曳播放頭。
import { useCallback, useEffect, useLayoutEffect, useRef, type PointerEvent as RPointerEvent } from 'react'
import { editorStore } from '../editorStore'
import { fitPxPerSec, msToPx, pxToMs } from '../timelineOps'
import { LABEL_W } from './constants'

export function useTimelineView(pps: number, total: number, closeMenu: () => void) {
  const scroller = useRef<HTMLDivElement | null>(null)
  const follow = useRef({ until: 0, ignore: 0, dragging: false })
  const zoomAnchor = useRef<{ ms: number; offset: number } | null>(null)

  const msFromClient = useCallback((clientX: number): number => {
    const el = scroller.current
    if (!el) return 0
    const x = clientX - el.getBoundingClientRect().left + el.scrollLeft - LABEL_W
    return Math.max(0, pxToMs(x, editorStore.get().pxPerSec))
  }, [])

  const setZoom = useCallback((next: number, anchorMs?: number, offset?: number) => {
    const el = scroller.current
    const clamped = Math.min(400, Math.max(8, next))
    // 已在上下限、縮放不會改變 pps:不設錨點(否則殘留到下次縮放)
    if (clamped === editorStore.get().pxPerSec) {
      zoomAnchor.current = null
      return
    }
    if (el && anchorMs !== undefined && offset !== undefined) zoomAnchor.current = { ms: anchorMs, offset }
    editorStore.setPxPerSec(clamped)
  }, [])
  useLayoutEffect(() => {
    const a = zoomAnchor.current
    const el = scroller.current
    if (!a || !el) return
    zoomAnchor.current = null
    follow.current.ignore = Date.now() + 80
    el.scrollLeft = Math.max(0, msToPx(a.ms, pps) - a.offset)
  }, [pps])
  const fit = () => {
    const el = scroller.current
    if (!el) return
    el.scrollLeft = 0
    editorStore.setPxPerSec(fitPxPerSec(total, el.clientWidth - LABEL_W))
  }
  // Ctrl + 滾輪縮放(需 non-passive 才能擋掉瀏覽器縮放)
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return
      e.preventDefault()
      const cur = editorStore.get().pxPerSec
      const offset = e.clientX - el.getBoundingClientRect().left - LABEL_W
      const anchor = pxToMs(el.scrollLeft + offset, cur)
      setZoom(cur * (e.deltaY < 0 ? 1.15 : 1 / 1.15), anchor, offset)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [setZoom])

  // 手動捲動時暫停自動跟隨
  const onScroll = () => {
    if (Date.now() > follow.current.ignore) follow.current.until = Date.now() + 3000
  }

  // 拖曳播放頭
  const seekCleanup = useRef<(() => void) | null>(null)
  useEffect(() => () => seekCleanup.current?.(), [])
  const startSeek = (e: RPointerEvent) => {
    if (e.button !== 0) return
    closeMenu()
    seekCleanup.current?.()
    const f = follow.current
    f.dragging = true
    editorStore.seek(msFromClient(e.clientX))
    const move = (ev: PointerEvent) => editorStore.seek(msFromClient(ev.clientX))
    const up = () => {
      f.dragging = false
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      seekCleanup.current = null
    }
    seekCleanup.current = up
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }
  /** 只在點到軌道空白處(不是區塊/標記)才當作拖播放頭 */
  const laneSeek = (e: RPointerEvent) => {
    if (e.target === e.currentTarget) startSeek(e)
  }

  return { scroller, follow, fit, onScroll, startSeek, laneSeek }
}
