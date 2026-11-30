// 沒在播放、也不在互動點時,直接在影片舞台上操作宣告 selfPress 的演員(例如開播前、暫停時切面板分頁)。
// 從畫面目前的狀態演起;一播放或拖時間軸就清掉,回到腳本的畫面。
import { useEffect } from 'react'
import { ACTORS } from '../../live/actors'
import type { Shell } from '../../live/shell'
import type { Stage, StageScript } from '../../live/stage'

export function useIdlePress(host: { stage: Stage; root: HTMLElement } | null, script: StageScript | null, shell: () => Shell | undefined, enabled: boolean) {
  useEffect(() => {
    if (!enabled || !host || !script) return
    const actor = Object.keys(script.cast).find((id) => ACTORS[script.cast[id].actor]?.selfPress)
    if (!actor) return
    const { stage, root } = host
    let raf = 0
    /** 開始自己操作時影片停在哪裡;null 表示畫面就是腳本的畫面 */
    let heldAt: number | null = null
    const release = () => {
      const s = shell()
      if (heldAt === null || !s) return
      heldAt = null
      stage.unreact()
      stage.renderAt(s.time)
    }
    const onClick = (e: MouseEvent) => {
      const name = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-t]')?.dataset.t : undefined
      const s = shell()
      if (!name || !s) return
      const steps = stage.press(actor, name)
      if (!steps) return
      e.stopPropagation()
      if (s.playing) s.pause()
      cancelAnimationFrame(raf)
      heldAt = s.time
      const run = stage.react(steps, { fromFrame: true })
      const began = performance.now()
      const tick = (now: number) => {
        if (s.playing || s.time !== heldAt) return release()
        const ms = Math.min(run.duration, now - began)
        stage.reactAt(run.id, ms)
        // 演完後繼續看著:一播放或換位置就還原
        raf = requestAnimationFrame(ms < run.duration ? tick : watch)
      }
      const watch = () => {
        if (s.playing || s.time !== heldAt) return release()
        raf = requestAnimationFrame(watch)
      }
      raf = requestAnimationFrame(tick)
    }
    root.addEventListener('click', onClick, true)
    return () => {
      root.removeEventListener('click', onClick, true)
      cancelAnimationFrame(raf)
      release()
    }
  }, [host, script, shell, enabled])
}
