import { useEffect, useRef, useState } from 'react'
import { clearMark, setMark } from '../live/mark'
import type { Shell } from '../live/shell'
import type { ScriptStep } from '../live/types'
import { actionsOf, locate, type DemoPlan } from '../studio/interactive/demoEngine'
import { isViewStep, reached, viewSteps } from './courseGuide'

// 帶著做的 git 課的播放控制:照播放位置讓腳本操作面板(做不到的步驟就跳過,學員做過的結果不重置)、
// 在小任務的段尾暫停、框起重點。畫面上不另外放東西:說明交給旁白、字幕與演員,停下來時學員做完按播放繼續。
// 時間軸、旁白、字幕是播放器的(demoTimeline.ts)。

/** 段尾前多少毫秒暫停 */
const HOLD_MS = 60
/** 一次跳超過這麼多是學員自己拖時間軸,不停下來 */
const JUMP_MS = 1500
const RESUME_MS = 1500
/** 時間倒退超過這麼多才算往回拖(播放時鐘偶爾會小幅抖動) */
const BACK_MS = 200

type Props = {
  plan: DemoPlan
  /** 這份清單在時間軸上的開始 */
  at: number
  shell: () => Shell | undefined
  /** 演員名稱(fc2-git、devtools):小任務的判斷依演員不同 */
  actor: string
  props: Record<string, unknown>
  /** 面板上演過的步驟(學員的、腳本的、AI 工具的) */
  history: ScriptStep[]
  /** 舞台載好了沒:沒載好先不動作 */
  ready: boolean
  /** 腳本示範一步 */
  act: (step: ScriptStep) => void
  /** 演員身上目標的元素:圈選框直接掛在它身上(層級跟著元素,不會蓋住演員自己的浮層) */
  elementOf: (target: string) => HTMLElement | null
}

export function GuideLayer({ plan, at, shell, actor, props, history, ready, act, elementOf }: Props) {
  const [index, setIndex] = useState(0)
  /** 目前掛著圈選標記的元素(只清自己掛的) */
  const marked = useRef<HTMLElement | null>(null)
  /** 停下來等學員的那一項 */
  const [waiting, setWaiting] = useState<number | null>(null)
  // shell 每次畫面更新都是新的函式:放 ref,計時與逐格的 effect 才不會一直重來
  const latest = useRef({ history, act, props, shell })
  latest.current = { history, act, props, shell }
  const last = useRef<number | null>(null)
  /** 終端機分頁與指令(term、pane)已經演到第幾個:它們跟著播放位置走,往回拖也要回去(其他動作是學員的結果,不倒退) */
  const viewApplied = useRef(0)
  const wasPlaying = useRef(false)
  /** 學員做完任務、自動接著播:畫面是他剛做出來的,不用回到說明畫面 */
  const autoResumed = useRef(false)

  useEffect(() => {
    if (!ready) return
    let raf = 0
    const timed = plan.items.flatMap((item, i) => actionsOf(item).map((a) => ({ ...a, at: plan.starts[i] + a.at }))).sort((x, y) => x.at - y.at)
    const views = timed.filter((a) => isViewStep(a.step as Record<string, unknown>, actor))
    const doing = timed.filter((a) => !isViewStep(a.step as Record<string, unknown>, actor))
    const frame = (): void => {
      raf = requestAnimationFrame(frame)
      const player = latest.current.shell()
      if (!player) return
      const t = player.time - at
      // 剛掛上就在中段(拖曳、接續上次進度、看完測驗往回拖):前面的動作一次補齊
      const from = last.current ?? -1
      last.current = t
      // 接著播、或拖了時間軸:AI 對話框正在示範的那一輪中止,免得和腳本混在一起
      const seeked = t < from || (!player.playing && Math.abs(t - from) > 50) || t - from > JUMP_MS
      if ((player.playing && !wasPlaying.current) || seeked) window.dispatchEvent(new CustomEvent('course-ai-cancel'))
      const wasPlayingBefore = wasPlaying.current
      wasPlaying.current = player.playing
      setIndex(locate(plan, t).index)
      if (player.playing) setWaiting(null)
      const before = viewApplied.current
      // 往回拖就重演,不管有沒有跨過分頁步驟(學員中途和 AI 的對話才會一致地清掉)
      // 瀏覽器課:學員玩過之後按播放,也把畫面帶回目前這段說明的樣子
      const resumed = actor === 'devtools' && player.playing && !wasPlayingBefore && !autoResumed.current
      if (player.playing) autoResumed.current = false
      const back = t < from - BACK_MS || resumed
      const view = viewSteps(views as { at: number; step: Record<string, unknown> }[], before, t, back, actor)
      viewApplied.current = view.applied
      // 往回:先照播放位置重演分頁、終端機與對話
      const rewound = back || view.applied < before
      if (rewound) for (const step of view.steps) latest.current.act(step as ScriptStep)
      // 往前:分頁類和其他示範照時間先後一起演(一次跳過去時,切分頁、打指令要看到當時的狀態)
      const due = [
        ...(rewound ? [] : views.slice(before, view.applied)),
        ...(t > from ? doing.filter((x) => x.at > from && x.at <= t) : []),
      ].sort((x, y) => x.at - y.at)
      for (const a of due) latest.current.act(a.step)
      if (t <= from) return
      if (!player.playing || t - from > JUMP_MS) return
      plan.items.forEach((item, i) => {
        const end = plan.starts[i] + plan.lengths[i] - HOLD_MS
        const { props: p, history: h } = latest.current
        if (!item.try || !(from < end && t >= end)) return
        if (item.try.until && reached(actor, item.try.until, p, h)) return
        player.pause()
        setWaiting(i)
      })
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [plan, at, ready, actor])

  const item = plan.items[waiting ?? index]
  /** 'ai-button' 是播放列上的 AI 圖示(全課共通的發話入口,不在演員身上);其他是演員身上的目標 */
  const markTarget = (name: string): HTMLElement | null =>
    name === 'ai-button' ? ([...document.querySelectorAll<HTMLElement>('[data-ai-button]')].find((b) => b.checkVisibility?.() ?? true) ?? null) : elementOf(name)
  const until = waiting === null ? undefined : item.try?.until
  const done = !!until && ready && reached(actor, until, props, history)
  // 做完了(自己點或 AI 工具做的):停一下就接著播
  useEffect(() => {
    if (!done) return
    // AI 還在回話(接著播會把它中止):等它做完
    let timer = 0
    const resume = (): void => {
      if (document.querySelector('.ai-dock[data-busy="true"]')) timer = window.setTimeout(resume, 300)
      else {
        autoResumed.current = true
        latest.current.shell()?.play()
      }
    }
    timer = window.setTimeout(resume, RESUME_MS)
    return () => window.clearTimeout(timer)
  }, [done])

  useEffect(() => {
    const update = (): void => {
      // 等學員用 AI 圖示發問時,框起來的對話框一直留著提示
      const target = item.mark && (waiting === null || item.try?.until?.startsWith('ask:')) ? markTarget(item.mark) : null
      if (marked.current && marked.current !== target) clearMark(marked.current)
      if (target) setMark(target)
      marked.current = target
    }
    update()
    const timer = window.setInterval(update, 400)
    return () => {
      window.clearInterval(timer)
      if (marked.current) clearMark(marked.current)
      marked.current = null
    }
  }, [item, waiting, elementOf, ready])

  return null
}
