// 場景組縮圖:直接用舞台的佈景畫法畫一張(不淡化、不模糊、停在第 0 毫秒)。內容還沒載入就先載。
import { useEffect, useRef, useState } from 'react'
import { ensureSets } from '../../../live/sceneryRegistry'
import { prepareScenery } from '../../../live/stageScenery'
import s from './scenery.module.css'

const VIEW = { w: 160, h: 90 }

export function SetThumb({ set, mood, onReady }: { set: string; mood?: string; onReady?: () => void }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [failed, setFailed] = useState(false)
  const ready = useRef(onReady)
  useEffect(() => void (ready.current = onReady))
  useEffect(() => {
    let off = false
    setFailed(false)
    ensureSets([set]).then(
      () => {
        const box = ref.current
        if (off || !box) return
        let pane
        try {
          pane = prepareScenery({ set, mood, fade: 0, blur: 0 })(box)
        } catch {
          // 這個場景組沒有這個色調
          pane = prepareScenery({ set, fade: 0, blur: 0 })(box)
        }
        pane.draw({ x: 0, y: 0, zoom: 1 }, VIEW, 0, 1)
        ready.current?.()
      },
      () => !off && setFailed(true),
    )
    const box = ref.current
    return () => {
      off = true
      box?.querySelector('svg')?.remove()
    }
  }, [set, mood])
  return (
    <span ref={ref} className={s.thumb} aria-hidden="true">
      {failed && <span className={s.thumbError}>縮圖載入失敗</span>}
    </span>
  )
}
