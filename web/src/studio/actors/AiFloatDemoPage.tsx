import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { Shell } from '../../live/shell'
import { createStage } from '../../live/stage'
import { attachFreePress } from '../interactive/freePress'
import { AI_FLOAT_DEMOS } from './aiFloatDemos'
import styles from './AiFloatDemoPage.module.css'

// 浮動 AI(演員 ai-float)的試看頁:舞台不縮放、鋪滿畫面;自己點走正式播放器同一支自由操作(freePress),
// 「播放腳本」照示範腳本的動作演一次。?base=diagram 換架構圖。
export function AiFloatDemoPage() {
  const [params, setParams] = useSearchParams()
  const demo = AI_FLOAT_DEMOS.find((d) => d.id === params.get('base')) ?? AI_FLOAT_DEMOS[0]
  const hostRef = useRef<HTMLDivElement>(null)
  const play = useRef<(() => void) | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [run, setRun] = useState(0)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const el = document.createElement('div')
    el.dataset.pressable = '1'
    host.append(el)
    const stage = createStage(el, { aspect: host.clientHeight > host.clientWidth ? 'portrait' : 'landscape' })
    let time = 0
    let playing = false
    let raf = 0
    const shell = {
      get playing() {
        return playing
      },
      get time() {
        return time
      },
      pause() {
        playing = false
        cancelAnimationFrame(raf)
      },
    } as unknown as Shell
    let detach = (): void => {}
    let observer: ResizeObserver | null = null
    let cancelled = false
    stage
      .load(demo.script, { cursor: false })
      .then(() => {
        if (cancelled) return
        stage.renderAt(0)
        detach = attachFreePress(stage, el, () => shell, () => {})
        observer = new ResizeObserver(() => stage.renderAt(time))
        observer.observe(host)
        play.current = () => {
          cancelAnimationFrame(raf)
          stage.unreact()
          playing = true
          const began = performance.now()
          const tick = (now: number): void => {
            time = Math.min(stage.duration, now - began)
            stage.renderAt(time)
            if (time < stage.duration) raf = requestAnimationFrame(tick)
            else playing = false
          }
          raf = requestAnimationFrame(tick)
        }
      })
      .catch((e: unknown) => setError(String(e instanceof Error ? e.message : e)))
    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      observer?.disconnect()
      detach()
      play.current = null
      el.remove()
    }
  }, [demo, run])

  return (
    <div className={styles.page}>
      <header className={styles.bar}>
        <div className={styles.group} role="group" aria-label="基底">
          {AI_FLOAT_DEMOS.map((d) => (
            <button key={d.id} type="button" aria-pressed={d.id === demo.id} onClick={() => setParams({ base: d.id })}>
              {d.label}
            </button>
          ))}
        </div>
        <div className={styles.group}>
          <button type="button" onClick={() => play.current?.()}>播放腳本</button>
          <button type="button" onClick={() => setRun((n) => n + 1)}>重來</button>
        </div>
        <p>{error ?? demo.hint}</p>
      </header>
      <div ref={hostRef} className={styles.stage} />
    </div>
  )
}
