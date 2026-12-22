// 預覽小舞台:建立 stage、用 rAF 推進時間,並依容器寬度縮放(舞台固定 1920 寬)。
import { useEffect, useRef, useState } from 'react'
import { createStage, type Stage, type StageScript } from '../../../live/stage'
import { errMsg, type Parsed, type Row } from './helpers'

export interface PreviewCtl {
  play(): void
  pause(): void
  seek(t: number): void
  replay(): void
}

export function useStagePreview(p: { actorName: string | null; labId: string; propsText: string; rows: Row[]; soloId: number | null; parsed: Parsed }) {
  const { actorName, labId, propsText, rows, soloId, parsed } = p
  const [loadErr, setLoadErr] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const [ms, setMs] = useState(0)
  const [dur, setDur] = useState(0)
  const hostRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const ctl = useRef<PreviewCtl | null>(null)

  const previewKey = parsed.bad || !actorName ? '' : JSON.stringify([actorName, labId, propsText, rows.map((r) => r.text), soloId])
  useEffect(() => {
    const host = hostRef.current
    if (!host || !previewKey || !actorName || !parsed.props) return
    const props = parsed.props
    const stepsAll = parsed.steps
    let dead = false
    let raf = 0
    let stage: Stage | null = null
    const root = document.createElement('div')
    host.replaceChildren(root)
    const stopRaf = (): void => {
      if (raf) cancelAnimationFrame(raf)
      raf = 0
    }
    const timer = window.setTimeout(async () => {
      try {
        const st = createStage(root)
        stage = st
        const soloAt = soloId == null ? -1 : stepsAll.findIndex((s) => s.id === soloId)
        const list = (soloAt >= 0 ? stepsAll.slice(0, soloAt + 1) : stepsAll).map((s) => s.step)
        const sc = { title: '角色預覽', cast: { [labId]: { actor: actorName, props, place: 'full' } }, steps: [{ show: labId }, ...list] } as unknown as StageScript
        setLoadErr(null)
        const total = await st.load(sc)
        if (dead) return
        setDur(total)
        let start = 0
        if (soloAt >= 0) {
          const target = list[soloAt]
          const key = JSON.stringify(target)
          const e = st.steps.find((x) => x.step === target) ?? st.steps.find((x) => JSON.stringify(x.step) === key)
          start = e ? e.start : 0
        }
        const playFrom = (from: number): void => {
          stopRaf()
          const t0 = performance.now()
          setPlaying(true)
          const tick = (now: number): void => {
            if (dead) return
            const t = Math.min(from + (now - t0), total)
            st.renderAt(t)
            setMs(t)
            if (t >= total) {
              setPlaying(false)
              raf = 0
              return
            }
            raf = requestAnimationFrame(tick)
          }
          raf = requestAnimationFrame(tick)
        }
        let cur = start
        ctl.current = {
          play: () => playFrom(cur >= total ? start : cur),
          pause: () => {
            stopRaf()
            setPlaying(false)
          },
          seek: (t) => {
            stopRaf()
            setPlaying(false)
            cur = t
            st.renderAt(t)
            setMs(t)
          },
          replay: () => playFrom(start),
        }
        // 記下目前位置(rAF 推進時更新 cur)
        const origRender = st.renderAt.bind(st)
        st.renderAt = (t: number) => {
          cur = t
          origRender(t)
        }
        playFrom(start)
      } catch (e) {
        if (!dead) {
          setLoadErr(errMsg(e))
          setPlaying(false)
          ctl.current = null
        }
      }
    }, 300)
    return () => {
      dead = true
      window.clearTimeout(timer)
      stopRaf()
      ctl.current = null
      try {
        stage?.destroy()
      } catch {
        /* 銷毀失敗不影響切換 */
      }
      root.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewKey])

  // 舞台固定 1920 寬:依容器寬度縮放
  useEffect(() => {
    const frame = frameRef.current
    if (!frame) return
    const apply = (): void => frame.style.setProperty('--s', String(frame.clientWidth / 1920))
    apply()
    const ro = new ResizeObserver(apply)
    ro.observe(frame)
    return () => ro.disconnect()
  }, [actorName])

  return { hostRef, frameRef, ctl, loadErr, setLoadErr, playing, ms, dur }
}
