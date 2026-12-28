// 新增場景的「撐開塞入」動畫:MCP 新增場景後,新場景的色塊從寬度 0 長出來,插入點之後的內容(場景、旁白、章節、各列區塊)從左邊滑到新位置。
// FLIP 的簡化版:新場景之後的東西位移量都等於 shift 的像素寬,不必逐一記舊位置。用 Web Animations API,結束後自動還原、不影響操作。
import { useLayoutEffect, useRef, type RefObject } from 'react'
import type { TimelineData } from '../contract'
import { useEditor } from '../editorStore'
import { crossesInsert, decideInsertAnim, planInsertAnim } from '../insertAnim'
import { msToPx } from '../timelineOps'

export const INSERT_ANIM_MS = 700
const EASE = 'cubic-bezier(0.22, 0.8, 0.3, 1)'

export function useInsertAnim(root: RefObject<HTMLElement | null>, timeline: TimelineData, pps: number): void {
  const entries = useEditor((s) => s.sceneChanges)
  const prevTl = useRef<TimelineData>(timeline)
  const handled = useRef<number>(entries[0]?.at ?? 0)

  useLayoutEffect(() => {
    const prev = prevTl.current
    prevTl.current = timeline
    if (prev === timeline) return
    const d = decideInsertAnim(entries, handled.current, true)
    handled.current = d.handledAt
    const latest = d.entry
    if (!latest) return
    const plan = planInsertAnim(prev, timeline, latest.changes)
    const el = root.current
    if (!plan || !el || typeof el.animate !== 'function') return
    if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const shiftPx = msToPx(plan.shift, pps)
    const opt: KeyframeAnimationOptions = { duration: INSERT_ANIM_MS, easing: EASE }
    for (const n of el.querySelectorAll<HTMLElement>('[data-t]')) {
      const t = Number(n.dataset.t)
      if (!Number.isFinite(t)) continue
      // 起點在插入點之前、但長度跨過插入點:寬度從舊寬度長到新寬度(前端不動)
      if (t < plan.at) {
        if (shiftPx > 0 && n.dataset.tEnd !== undefined && crossesInsert(t, Number(n.dataset.tEnd), plan.at)) {
          const w = n.offsetWidth
          if (w > shiftPx) n.animate({ width: [`${w - shiftPx}px`, `${w}px`] }, opt)
        }
        continue
      }
      const isNewScene = n.dataset.sceneKey !== undefined && plan.sceneKeys.includes(n.dataset.sceneKey)
      if (isNewScene) {
        const w = n.getBoundingClientRect().width
        n.animate({ width: ['0px', `${w}px`], opacity: [0, 1] }, opt)
      } else if (t >= plan.at + plan.shift && shiftPx > 0) {
        n.animate({ transform: [`translateX(${-shiftPx}px)`, 'translateX(0)'] }, opt)
      } else {
        // 落在新場景時間範圍內的其他東西(新場景帶進來的步驟、旁白):淡入
        n.animate({ opacity: [0, 1] }, opt)
      }
    }
  }, [timeline, entries, pps, root])
}
