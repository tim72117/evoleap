import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { mountShell, type Shell } from '../../live/shell'
import '../../live/shell.css'
import { stageSize } from '../../live/place'
import { createStage, type Stage, type StageScript } from '../../live/stage'
import { flatVars, usesFlatStage, watchSafeArea } from '../../live/flatStage'
import type { LiveControl } from './contract'
import { editorStore, useEditor } from './editorStore'
import { captionAt } from './captionAt'
import { runCapture } from './previewCapture'
import { createPreviewLoader } from './previewLoader'
import { SceneChangeToast } from './SceneChangeToast'
import { ScriptErrorCard } from './ScriptErrorCard'
import styles from './PreviewPlayer.module.css'

// 預覽播放器:舞台 + 播放器外殼(shell)+ 剪輯用工具列。資料來自 editorStore(和 MCP 共用的即時腳本),
// 播放位置由外殼管,每格同步到 store。換方向時重建舞台與外殼並重新載入目前腳本。

const RATES = [0.5, 1, 1.5, 2]
const FRAME_MS = 33
type LoopMode = 'off' | 'all' | 'block'
type Guides = { r169: boolean; r916: boolean; cross: boolean }
const CC_KEY = 'editor:captions'
const readCc = (): boolean => {
  try {
    return localStorage.getItem(CC_KEY) === '1'
  } catch {
    return false
  }
}

const fmt = (ms: number): string => {
  const t = Math.max(0, Math.round(ms))
  const m = Math.floor(t / 60000)
  const s = Math.floor((t % 60000) / 1000)
  return `${m}:${String(s).padStart(2, '0')}.${String(Math.floor((t % 1000) / 10)).padStart(2, '0')}`
}
const cssStr = (s: string): string => s.replace(/["\\]/g, '\\$&')

export function PreviewPlayer() {
  const viewRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const outlineRef = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState<'fit' | '100'>('fit')
  const [rate, setRate] = useState(1)
  const [loop, setLoop] = useState<LoopMode>('off')
  const [guides, setGuides] = useState<Guides>({ r169: false, r916: false, cross: false })
  const [cc, setCc] = useState(readCc)
  const [caption, setCaption] = useState('')
  const ccRef = useRef(cc)
  ccRef.current = cc
  const rateRef = useRef(rate)
  const loopRef = useRef(loop)
  rateRef.current = rate
  loopRef.current = loop

  const aspect = useEditor((s) => s.aspect)
  const time = useEditor((s) => s.time)
  const duration = useEditor((s) => s.duration)
  const playing = useEditor((s) => s.playing)
  const timeline = useEditor((s) => s.timeline)
  const selection = useEditor((s) => s.selection)
  const muted = useEditor((s) => s.mutedActors)
  const loadError = useEditor((s) => s.loaded?.error)
  const script = useEditor((s) => s.script)
  // 乾淨舞台的腳本要和播放器一樣掛 .fs-root / .fs-safe,不然 layout.place(含場景走位)整個不生效
  const flat = usesFlatStage(script as StageScript | null)
  const safeArea = flat ? (script as StageScript).safeArea : undefined
  const safeVars = JSON.stringify(flatVars(safeArea))

  // ----- 舞台 + 外殼(方向或舞台種類改變時重建)-----
  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    const stageEl = document.createElement('div')
    const stage: Stage = createStage(stageEl, { aspect })
    const shell: Shell = mountShell(box, { stage: stageEl, title: '即時腳本', aspect, globalKeys: false, flat })
    let stopWatch = (): void => {}
    const safe = flat ? box.querySelector<HTMLElement>('.vp-stage') : null
    if (safe) {
      box.classList.add('fs-root')
      for (const [k, v] of Object.entries(JSON.parse(safeVars) as Record<string, string>)) box.style.setProperty(k, v)
      safe.classList.add('fs-safe')
      safe.dataset.fsSafe = ''
      stopWatch = watchSafeArea(box, safe, () => stage.renderAt(shell.time))
    }
    shell.setRate(rateRef.current)
    let disposed = false
    let raf = 0
    let reactRaf = 0
    const unbind = editorStore.bindPlayer({ stage, shell, stageEl })
    const loader = createPreviewLoader(stage, shell, editorStore.get().time, () => disposed)

    // 載入:script / assets 的參照變了就載(一次一版的排隊在 loader 裡)
    let seen: unknown = null
    let seenAssets: unknown = null
    const sync = () => {
      const s = editorStore.get()
      if (!s.script || (s.script === seen && s.assets === seenAssets)) return
      seen = s.script
      seenAssets = s.assets
      loader.apply({ version: s.version, script: s.script, assets: s.assets })
    }
    const unsub = editorStore.subscribe(sync)
    sync()

    // MCP:截圖、操控
    const resetReact = () => {
      cancelAnimationFrame(reactRaf)
      stage.unreact()
    }
    editorStore.handlers.capture = (req) => runCapture(req, { stage, shell, stageEl, duration: () => loader.duration, resetReact })
    editorStore.handlers.control = (c: LiveControl) => {
      if (c.op === 'styles') return // 風格選擇由 liveDoc 直接處理
      // seek / play 前先回到時間軸的畫面(點擊後的狀態不要留著)
      if (c.op === 'seek' || c.op === 'play') {
        resetReact()
        stage.renderAt(shell.time)
      }
      if (c.op === 'seek') editorStore.seek(c.at ?? 0)
      else if (c.op === 'play') editorStore.play()
      else if (c.op === 'pause') editorStore.pause()
      else if (c.op === 'select' && typeof c.step === 'number') editorStore.select({ step: c.step })
    }

    // 自由操作:點演員身上標著 data-t 的元素,演出演員回傳的步驟,疊在目前的畫面上
    const onPress = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>('[data-t]')
      const actor = el?.closest<HTMLElement>('.slot[data-free]')?.dataset.cast
      const steps = el && actor ? stage.press(actor, el.dataset.t!) : null
      if (!el || !actor || !steps?.length) return
      let run: { id: number; duration: number }
      try {
        run = stage.react(steps.map((x) => ({ ...x, on: actor })) as never, { fromFrame: true })
      } catch (err) {
        console.error('自由操作失敗', err)
        return
      }
      cancelAnimationFrame(reactRaf)
      const began = performance.now()
      const tick = (now: number) => {
        const ms = Math.min(run.duration, now - began)
        stage.reactAt(run.id, ms)
        if (ms < run.duration) reactRaf = requestAnimationFrame(tick)
      }
      reactRaf = requestAnimationFrame(tick)
    }
    stageEl.addEventListener('click', onPress)

    // 每格:同步時間與播放狀態、區間循環、選取框
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const st = editorStore.get()
      const total = loader.duration
      const t = shell.time
      if (total > 0) {
        const mode = loopRef.current
        if (mode !== 'off' && (shell.playing || shell.ended)) {
          let from = 0
          let to = total
          if (mode === 'block') {
            const b = st.timeline.blocks.find((x) => x.index === st.selection.step)
            if (b) {
              from = b.start
              to = Math.min(total, b.start + b.dur)
            }
          }
          if (to - from > 50 && (t >= to - 1 || shell.ended)) {
            shell.seek(from)
            shell.play()
          }
        }
      }
      editorStore.set({ playing: shell.playing, time: shell.time })
      // 字幕:依舞台的旁白時間表(展開 demo 後)算當下句子,關閉時為空
      const cap = ccRef.current ? captionAt(stage.captions, shell.time) : ''
      setCaption((p) => (p === cap ? p : cap))
      // 選中演員的輪廓框
      const o = outlineRef.current
      const frame = frameRef.current
      if (o && frame) {
        const id = st.selection.actor
        const slot = id ? stageEl.querySelector<HTMLElement>(`.slot[data-cast="${cssStr(id)}"]`) : null
        const r = slot?.getBoundingClientRect()
        const f = frame.getBoundingClientRect()
        if (r && r.width > 1 && r.height > 1) {
          o.style.display = 'block'
          o.style.left = `${r.left - f.left}px`
          o.style.top = `${r.top - f.top}px`
          o.style.width = `${r.width}px`
          o.style.height = `${r.height}px`
        } else o.style.display = 'none'
      }
    }
    raf = requestAnimationFrame(tick)

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      cancelAnimationFrame(reactRaf)
      stageEl.removeEventListener('click', onPress)
      unsub()
      unbind()
      editorStore.handlers.capture = undefined
      editorStore.handlers.control = undefined
      shell.destroy()
      stage.destroy()
      stopWatch()
      box.replaceChildren()
      box.classList.remove('fs-root')
      box.removeAttribute('style')
      delete box.dataset.fsNarrow
      for (const k of ['fsRail', 'fsRailAnim', 'fsInset', 'fsLayoutAnim', 'fsStage']) delete box.dataset[k]
    }
  }, [aspect, flat, safeVars])

  useEffect(() => {
    editorStore.getPlayer()?.shell.setRate(rate)
  }, [rate])

  // ----- 預覽框大小:適應(塞進可用區)或 100%(舞台原尺寸,可捲動)-----
  useEffect(() => {
    const view = viewRef.current
    const frame = frameRef.current
    if (!view || !frame) return
    const { w: W, h: H } = stageSize(aspect)
    const fit = () => {
      let w = W
      if (zoom === 'fit') {
        const pad = 16
        const s = Math.min(Math.max(view.clientWidth - pad, 40) / W, Math.max(view.clientHeight - pad, 40) / H)
        w = Math.floor(W * s)
      }
      frame.style.width = `${w}px`
      frame.style.height = `${Math.round((w * H) / W)}px`
      editorStore.getPlayer()?.shell.refit()
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(view)
    return () => ro.disconnect()
  }, [aspect, zoom])

  // ----- 點選演員:不吃掉自由操作的 press(只讀取,不阻止事件);點空白取消選取 -----
  const onFrameClick = useCallback((e: React.MouseEvent) => {
    if ((e.target as Element).closest('.vp-bottom, .vp-top, .vp-big, .vp-stop')) return
    const hit = document.elementsFromPoint(e.clientX, e.clientY).find((el) => el.matches('.slot[data-cast]')) as HTMLElement | undefined
    editorStore.select({ actor: hit?.dataset.cast ?? null })
  }, [])

  // ----- 工具列的計算 -----
  const bounds = useMemo(() => {
    const set = new Set<number>([0, duration])
    for (const c of timeline.chapters) set.add(Math.round(c.at))
    for (const b of timeline.blocks) if (b.index >= 0) set.add(Math.round(b.start))
    return [...set].filter((x) => x >= 0 && x <= duration).sort((a, b) => a - b)
  }, [timeline, duration])
  const jump = (dir: -1 | 1) => {
    const t = editorStore.get().time
    const target = dir < 0 ? [...bounds].reverse().find((b) => b < t - 80) : bounds.find((b) => b > t + 1)
    editorStore.seek(target ?? (dir < 0 ? 0 : duration))
  }
  const step = (dir: -1 | 1) => {
    editorStore.pause()
    editorStore.seek(editorStore.get().time + dir * FRAME_MS)
  }
  const hasBlock = selection.step != null && timeline.blocks.some((b) => b.index === selection.step)
  const toggleLoop = (m: LoopMode) => setLoop(loop === m ? 'off' : m)
  const toggleCc = () =>
    setCc((v) => {
      try {
        localStorage.setItem(CC_KEY, v ? '0' : '1')
      } catch {
        // 存不了就只在這次有效
      }
      return !v
    })
  const toggleGuide = (k: keyof Guides) => setGuides((g) => ({ ...g, [k]: !g[k] }))

  const hideCss = muted.map((id) => `.${styles.frame} .slot[data-cast="${cssStr(id)}"]{visibility:hidden!important}`).join('\n')
  const f = aspect === 'landscape' ? 16 / 9 : 9 / 16
  const guideBox = (r: number): React.CSSProperties => (r >= f ? { width: '100%', height: `${(f / r) * 100}%` } : { height: '100%', width: `${(r / f) * 100}%` })

  return (
    <div className={styles.root}>
      <div ref={viewRef} className={`${styles.view} ${zoom === '100' ? styles.scroll : ''}`}>
        <SceneChangeToast />
        <div ref={frameRef} className={styles.frame} onClick={onFrameClick}>
          {hideCss && <style>{hideCss}</style>}
          <div ref={boxRef} className={styles.box} data-testid="editor-preview" />
          <div className={styles.overlay} aria-hidden="true">
            {guides.r169 && <div className={styles.guide} style={guideBox(16 / 9)} />}
            {guides.r916 && <div className={styles.guide} style={guideBox(9 / 16)} />}
            {guides.cross && (
              <>
                <div className={styles.hline} />
                <div className={styles.vline} />
              </>
            )}
            <div ref={outlineRef} className={styles.outline} />
          </div>
          {cc && caption && (
            <div className={styles.caption} aria-live="off" data-testid="editor-caption">
              <span>{caption}</span>
            </div>
          )}
        </div>
        {loadError && <div className={styles.error}><ScriptErrorCard error={loadError} script={script} variant="compact" /></div>}
      </div>
      <div className={styles.bar} role="toolbar" aria-label="預覽工具列">
        <span className={styles.time}>
          {fmt(time)} <i>/ {fmt(duration)}</i>
        </span>
        <button onClick={() => jump(-1)} title="上一個章節 / 區塊邊界">
          ⏮
        </button>
        <button onClick={() => step(-1)} title="退一格(約 33ms)">
          ◂
        </button>
        <button className={styles.play} onClick={() => editorStore.togglePlay()} title="播放 / 暫停">
          {playing ? '❚❚' : '▶'}
        </button>
        <button onClick={() => step(1)} title="進一格(約 33ms)">
          ▸
        </button>
        <button onClick={() => jump(1)} title="下一個章節 / 區塊邊界">
          ⏭
        </button>
        <span className={styles.sep} />
        <select value={rate} onChange={(e) => setRate(Number(e.target.value))} title="倍速">
          {RATES.map((r) => (
            <option key={r} value={r}>
              {r}×
            </option>
          ))}
        </select>
        <button className={loop === 'all' ? styles.on : ''} onClick={() => toggleLoop('all')} title="循環整段影片">
          循環
        </button>
        <button className={loop === 'block' ? styles.on : ''} disabled={!hasBlock && loop !== 'block'} onClick={() => toggleLoop('block')} title="循環選取的區塊">
          循環此段
        </button>
        <button className={cc ? styles.on : ''} aria-pressed={cc} onClick={toggleCc} title="顯示旁白字幕">
          字幕
        </button>
        <span className={styles.grow} />
        <button className={guides.r169 ? styles.on : ''} onClick={() => toggleGuide('r169')} title="16:9 安全框">
          16:9
        </button>
        <button className={guides.r916 ? styles.on : ''} onClick={() => toggleGuide('r916')} title="9:16 安全框">
          9:16
        </button>
        <button className={guides.cross ? styles.on : ''} onClick={() => toggleGuide('cross')} title="中心十字線">
          ＋
        </button>
        <button onClick={() => setZoom(zoom === 'fit' ? '100' : 'fit')} title="預覽縮放:適應 / 100%">
          {zoom === 'fit' ? '適應' : '100%'}
        </button>
      </div>
    </div>
  )
}
