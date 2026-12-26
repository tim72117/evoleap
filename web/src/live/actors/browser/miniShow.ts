// 網頁內的小演出:示範網頁的 script.js 呼叫 evo.miniShow(容器, 選項),容器裡放進真正的演員(目前是 bobo),
// 用 createStage + renderAt 配 rAF 演一小段;按播放才演。演員畫面是真的演員渲染,不是截圖。
// 步驟取自真實腳本「波波今天不想洗澡」(bobo-bath):編輯器預覽與「播出來的樣子」共用這一份。
import stageCss from '../../stage.css?inline'
import boboCss from '../bobo/actor.css?inline'

type AnyStep = Record<string, unknown>

/** 小演出的步驟:逐字取自 bobo-bath 的第 1、2、4 步(旁白、動作、台詞都與原腳本一致) */
export const BOBO_MINI_STEPS: AnyStep[] = [
  { play: 'puddle', narration: '波波是一隻愛玩的小熊。今天在公園裡，他跳進每一個水坑，噗通！噗通！' },
  { play: 'sand', narration: '他在沙坑裡挖了一條好長的隧道。沙子跑進了耳朵，也跑進了指甲縫。' },
  { say: '今天好好玩喔！', mood: 'laugh' },
]

export interface MiniShowOpts {
  /** 演前幾步(預設全部) */
  count?: number
  /** 字幕元素:隨時間換成目前那一步的旁白(或台詞) */
  caption?: HTMLElement | null
  /** 每一格回報:目前毫秒、總長、目前步驟(0 起算) */
  onTick?: (ms: number, total: number, idx: number) => void
  onEnd?: () => void
  /** 舞台建好、時間表算出來時 */
  onReady?: (m: MiniShow) => void
}

export interface MiniShow {
  play(): void
  pause(): void
  seek(ms: number): void
  setCount(n: number): void
  total(): number
  /** 每一步的起點、長度、字幕(全部步驟,不受 setCount 限制) */
  timeline(): { start: number; dur: number; narration: string }[]
  destroy(): void
}

export function mountMiniShow(host: HTMLElement, opts: MiniShowOpts = {}): MiniShow {
  const style = document.createElement('style')
  style.textContent = `${stageCss}\n${boboCss}\n.ms-wrap{position:absolute;inset:0;overflow:hidden;background:#fff8ec}.ms-stage{position:absolute;left:0;top:0;width:1920px;height:1080px;transform-origin:0 0}`
  const wrap = document.createElement('div')
  wrap.className = 'ms-wrap'
  const root = document.createElement('div')
  root.className = 'ms-stage'
  wrap.appendChild(root)
  host.replaceChildren(style, wrap)

  const fit = (): void => {
    const w = wrap.clientWidth || host.clientWidth || 1920
    const h = wrap.clientHeight || host.clientHeight || 1080
    const s = Math.max(w / 1920, h / 1080)
    root.style.transform = `translate(${(w - 1920 * s) / 2}px,${(h - 1080 * s) / 2}px) scale(${s})`
  }
  fit()
  const ro = new ResizeObserver(fit)
  ro.observe(wrap)

  let dead = false
  let count = opts.count ?? BOBO_MINI_STEPS.length
  let stage: import('../../stage').Stage | null = null
  let tot = 0
  let full = 0
  let cur = 0
  let raf = 0
  let gen = 0
  let timeline: { start: number; dur: number; narration: string }[] = []

  const show = (ms: number): void => {
    if (!stage) return
    cur = ms
    stage.renderAt(ms)
    let idx = -1
    for (let i = 0; i < timeline.length; i++) if (ms >= timeline[i].start) idx = i
    if (opts.caption) opts.caption.textContent = idx >= 0 ? timeline[idx].narration : ''
    opts.onTick?.(ms, tot, Math.max(0, idx))
  }
  const stop = (): void => {
    if (raf) cancelAnimationFrame(raf)
    raf = 0
  }
  const build = async (): Promise<void> => {
    const my = ++gen
    stop()
    const { createStage } = await import('../../stage')
    if (dead || my !== gen) return
    stage?.destroy()
    const st = createStage(root)
    stage = st
    const steps = BOBO_MINI_STEPS
    const script = { title: '波波今天不想洗澡', cast: { bobo: { actor: 'bobo', props: { scene: 'park' }, place: 'full' } }, steps: [{ show: 'bobo' }, ...steps] }
    full = await st.load(script as never)
    if (dead || my !== gen) return
    // 字幕:每一步的旁白,沒有旁白的 say 就顯示台詞
    timeline = st.steps
      .filter((e) => e.actor === 'bobo' && e.kind !== 'show' && e.kind !== 'hide')
      .map((e) => {
        const s = e.step as AnyStep
        return { start: e.start, dur: e.dur, narration: (s.narration as string | undefined) ?? '' }
      })
    setLimit()
    show(0)
    opts.onReady?.(self)
  }
  /** 只演前 count 步:總長是第 count 步結束的時間 */
  function setLimit(): void {
    const e = timeline[Math.min(count, timeline.length) - 1]
    tot = e ? Math.min(full, e.start + e.dur) : full
  }
  const play = (): void => {
    if (!stage) return
    stop()
    const from = cur >= tot ? 0 : cur
    const t0 = performance.now()
    const tick = (now: number): void => {
      if (dead) return
      const t = Math.min(from + (now - t0), tot)
      show(t)
      if (t >= tot) {
        raf = 0
        opts.onEnd?.()
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
  }

  const self: MiniShow = {
    play,
    pause: stop,
    seek: (ms) => {
      stop()
      show(Math.max(0, Math.min(ms, tot)))
    },
    setCount: (n) => {
      count = Math.max(1, Math.min(n, BOBO_MINI_STEPS.length))
      setLimit()
      opts.onTick?.(cur, tot, 0)
    },
    total: () => tot,
    timeline: () => timeline.slice(),
    destroy: () => {
      dead = true
      stop()
      ro.disconnect()
      try {
        stage?.destroy()
      } catch {
        /* 銷毀失敗不影響換頁 */
      }
      host.replaceChildren()
    },
  }
  void build()
  return self
}
