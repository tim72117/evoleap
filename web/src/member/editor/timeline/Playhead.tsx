// 播放頭(獨立元件:只有它訂閱 time,每格更新不會重畫整條時間軸)。
import { useEffect, type RefObject } from 'react'
import { useEditor } from '../editorStore'
import { msToPx } from '../timelineOps'
import styles from '../Timeline.module.css'
import { LABEL_W } from './constants'

export function Playhead({ scroller, follow }: { scroller: RefObject<HTMLDivElement | null>; follow: RefObject<{ until: number; ignore: number; dragging: boolean }> }) {
  const time = useEditor((s) => s.time)
  const pps = useEditor((s) => s.pxPerSec)
  const playing = useEditor((s) => s.playing)
  const x = msToPx(time, pps)
  useEffect(() => {
    const el = scroller.current
    const f = follow.current
    if (!el || !playing || !f || f.dragging || Date.now() < f.until) return
    const viewW = el.clientWidth - LABEL_W
    const rel = x - el.scrollLeft
    if (rel < 20 || rel > viewW - 40) {
      f.ignore = Date.now() + 80
      el.scrollLeft = Math.max(0, x - viewW * 0.2)
    }
  }, [x, playing, scroller, follow])
  return <div className={styles.playhead} style={{ left: LABEL_W + x }} />
}
