import { useEffect, useRef, useState } from 'react'
import { clearMark, setMark } from '../live/mark'
import type { Shell } from '../live/shell'
import type { ScriptStep } from '../live/types'
import { actionsOf, locate, type DemoPlan } from '../studio/interactive/demoEngine'
import { stateAfter } from '../live/actors/fc2-git/actor'
import { isViewStep, panelContent, taskDone, viewSteps } from './courseGuide'
import styles from './GuideLayer.module.css'

// 帶著做的 git 課疊在練習面板上的一層:照播放位置讓腳本操作面板(做不到的步驟就跳過,學員做過的結果不重置)、
// 在小任務的段尾暫停、顯示小區塊與重點框。時間軸、旁白、字幕是播放器的(demoTimeline.ts)。

/** 段尾前多少毫秒暫停 */
const HOLD_MS = 60
/** 一次跳超過這麼多是學員自己拖時間軸,不停下來 */
const JUMP_MS = 1500
const RESUME_MS = 1500

type Rect = { x: number; y: number; w: number; h: number }

type Props = {
  plan: DemoPlan
  /** 這份清單在時間軸上的開始 */
  at: number
  shell: () => Shell | undefined
  props: Record<string, unknown>
  /** 面板上演過的步驟(學員的、腳本的、AI 工具的) */
  history: ScriptStep[]
  /** 舞台載好了沒:沒載好先不動作 */
  ready: boolean
  /** 腳本示範一步 */
  act: (step: ScriptStep) => void
  /** 演員身上目標的位置(相對這一層) */
  rectOf: (target: string, layer: HTMLElement) => Rect | null
  /** 演員身上目標的元素:圈選框直接掛在它身上(層級跟著元素,不會蓋住演員自己的浮層) */
  elementOf: (target: string) => HTMLElement | null
  /** 只有沒接後端時才給:回到一開始的檔案 */
  reset?: () => void
}

export function GuideLayer({ plan, at, shell, props, history, ready, act, rectOf, elementOf, reset }: Props) {
  const [index, setIndex] = useState(0)
  /** 目前掛著圈選標記的元素(只清自己掛的) */
  const marked = useRef<HTMLElement | null>(null)
  /** 停下來等學員的那一項 */
  const [waiting, setWaiting] = useState<number | null>(null)
  // 手機直式的位置小,小區塊一開始收著
  const [open, setOpen] = useState(() => !matchMedia('(max-width: 600px)').matches)
  /** 橫式:卡片放在儲存庫那一欄的下半部,不蓋到檔案 */
  const [dock, setDock] = useState<Rect | null>(null)
  const layerRef = useRef<HTMLDivElement>(null)
  // shell 每次畫面更新都是新的函式:放 ref,計時與逐格的 effect 才不會一直重來
  const latest = useRef({ history, act, props, shell })
  latest.current = { history, act, props, shell }
  const last = useRef<number | null>(null)
  /** 終端機分頁與指令(term、pane)已經演到第幾個:它們跟著播放位置走,往回拖也要回去(其他動作是學員的結果,不倒退) */
  const viewApplied = useRef(0)

  useEffect(() => {
    if (!ready) return
    let raf = 0
    const timed = plan.items.flatMap((item, i) => actionsOf(item).map((a) => ({ ...a, at: plan.starts[i] + a.at }))).sort((x, y) => x.at - y.at)
    const views = timed.filter((a) => isViewStep(a.step as Record<string, unknown>))
    const doing = timed.filter((a) => !isViewStep(a.step as Record<string, unknown>))
    const frame = (): void => {
      raf = requestAnimationFrame(frame)
      const player = latest.current.shell()
      if (!player) return
      const t = player.time - at
      const from = last.current ?? (t < 500 ? -1 : t)
      last.current = t
      setIndex(locate(plan, t).index)
      if (player.playing) setWaiting(null)
      const view = viewSteps(views as { at: number; step: Record<string, unknown> }[], viewApplied.current, t)
      viewApplied.current = view.applied
      for (const step of view.steps) latest.current.act(step as ScriptStep)
      if (t <= from) return
      for (const a of doing.filter((x) => x.at > from && x.at <= t)) latest.current.act(a.step)
      if (!player.playing || t - from > JUMP_MS) return
      plan.items.forEach((item, i) => {
        const end = plan.starts[i] + plan.lengths[i] - HOLD_MS
        const { props: p, history: h } = latest.current
        if (!item.try || !(from < end && t >= end)) return
        if (item.try.until && taskDone(item.try.until, p, stateAfter(p, h))) return
        player.pause()
        setWaiting(i)
        setOpen(true)
      })
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [plan, at, ready])

  const shown = waiting ?? index
  const item = plan.items[shown]
  const state = ready ? stateAfter(props, history) : null
  const done = waiting !== null && !!item.try?.until && !!state && taskDone(item.try.until, props, state)
  // 做完了(自己點或 AI 工具做的):停一下就接著播
  useEffect(() => {
    if (!done) return
    const timer = window.setTimeout(() => latest.current.shell()?.play(), RESUME_MS)
    return () => window.clearTimeout(timer)
  }, [done])

  // 目前的小區塊、重點框、章節:沿用前面最近一次寫的
  const panelSpec = [...plan.items.slice(0, shown + 1)].reverse().find((x) => x.panel !== undefined || x.segment !== undefined)?.panel
  const panel = panelSpec && state ? panelContent(panelSpec, props, history as Record<string, unknown>[]) : null

  useEffect(() => {
    const measure = (): void => {
      const layer = layerRef.current
      const target = item.mark && waiting === null ? elementOf(item.mark) : null
      if (marked.current && marked.current !== target) clearMark(marked.current)
      if (target) setMark(target)
      marked.current = target
      const repo = layer && rectOf('repo', layer)
      const work = layer && rectOf('work', layer)
      // 直式(工作區在儲存庫上面)沒有欄可以放:用樣式表的位置(底部)
      const column = repo && work && repo.y < work.y + work.h / 2
      setDock((old) => {
        const next = column ? repo : null
        return JSON.stringify(old) === JSON.stringify(next) ? old : next
      })
    }
    measure()
    const timer = window.setInterval(measure, 400)
    return () => {
      window.clearInterval(timer)
      if (marked.current) clearMark(marked.current)
      marked.current = null
    }
  }, [item, waiting, rectOf, elementOf, ready])

  const next = (): void => {
    const player = shell()
    if (!player) return
    if (waiting !== null) {
      setWaiting(null)
    } else {
      // 跳到下一段;跳過的示範動作照樣會做
      const i = plan.items.findIndex((x, k) => k > shown && x.segment !== undefined)
      player.seek(at + (i < 0 ? plan.total : plan.starts[i] + 1))
    }
    player.play()
  }
  const lastSegment = !plan.items.slice(shown + 1).some((x) => x.segment !== undefined)

  return (
    <div ref={layerRef} className={styles.layer} data-testid="course-guide">
      <section className={styles.card} aria-label="跟著做" style={dock ? { left: dock.x + 8, width: dock.w - 16, right: 'auto', bottom: 'auto', top: open && panel ? dock.y + dock.h * 0.34 : undefined, ...(open && panel ? { height: dock.h * 0.66 - 8 } : { top: dock.y + dock.h - 8, transform: 'translateY(-100%)' }) } : undefined}>
        <header>
          <b>{plan.segment[shown]}</b>
          {panel && (
            <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
              {open ? '收起' : '展開'}
            </button>
          )}
          {reset && (
            <button type="button" onClick={reset}>
              重置
            </button>
          )}
          {(waiting !== null || !lastSegment) && (
            <button type="button" className={waiting !== null ? styles.primary : undefined} onClick={next}>
              {waiting !== null ? '下一步' : '略過這段'}
            </button>
          )}
        </header>
        <p className={styles.task} role="status">
          {waiting !== null && item.try ? (done ? '完成了！接著往下看。' : item.try.task) : ''}
        </p>
        {panel && open && (
          <div className={styles.panel}>
            {panel.title && <h3>{panel.title}</h3>}
            {panel.body && <pre>{panel.body}</pre>}
            {panel.note && <p>{panel.note}</p>}
          </div>
        )}
      </section>
    </div>
  )
}
