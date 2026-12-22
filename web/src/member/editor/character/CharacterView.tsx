// 角色:唯讀呈現腳本裡 svg 演員用 define 定義的圖形樣板。不編輯、不寫入 editorStore。
// 預覽用自己的小舞台(createStage),腳本只放一個 svg 演員;動作是把腳本裡與該實例相關的步驟接在後面播放。
import { useEffect, useMemo, useRef, useState } from 'react'
import { createStage, type Stage, type StageScript } from '../../../live/stage'
import { useEditor } from '../editorStore'
import { ScriptErrorCard } from '../ScriptErrorCard'
import { actionsFor, fitPlacement, instancesOf, listCharacters, partIds, type ScriptLike } from './characterModel'
import css from './CharacterView.module.css'

const fmt = (ms: number): string => `${(ms / 1000).toFixed(1)}s`
const errMsg = (e: unknown): string => (e instanceof Error ? e.message : String(e))
type Ctl = { play(): void; pause(): void; seek(t: number): void; replay(): void }
const DEFAULT_VB: [number, number, number, number] = [0, 0, 1600, 900]

export function CharacterView() {
  const script = useEditor((s) => s.script) as ScriptLike | null
  const chars = useMemo(() => listCharacters(script), [script])
  const [instSel, setInstSel] = useState<string | null>(null)
  const [useBg, setUseBg] = useState(true)
  const [loadErr, setLoadErr] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const [ms, setMs] = useState(0)
  const [range, setRange] = useState({ from: 0, to: 0 })
  const hostRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const ctl = useRef<Ctl | null>(null)

  // 選中的角色依「名稱 + 定義步驟」記,腳本更新後找得到就保留
  const [selKey, setSelKey] = useState<string | null>(null)
  const selIdx = chars.findIndex((c) => `${c.name}@${c.stepIndex}` === selKey)
  const cur = selIdx >= 0 ? chars[selIdx] : (chars[0] ?? null)

  const instances = useMemo(() => (cur ? instancesOf(script, cur.name) : []), [script, cur])
  const inst = instSel && instances.includes(instSel) ? instSel : (instances[0] ?? null)
  const actions = useMemo(() => (inst ? actionsFor(script, inst) : []), [script, inst])
  const hasMotion = actions.some((a) => 'tween' in a || 'snap' in a)
  const ids = useMemo(() => (cur ? partIds(cur.shapes) : []), [cur])

  // 預覽腳本(只有 svg 演員;沿用腳本裡 svg 演員的 viewBox / 漸層 / css / 範本,背景可關)
  const built = useMemo(() => {
    if (!cur) return null
    const castEntry = Object.values(script?.cast ?? {}).find((c) => c.actor === 'svg')
    const base = (castEntry?.props && typeof castEntry.props === 'object' ? castEntry.props : {}) as Record<string, unknown>
    const vb = Array.isArray(base.viewBox) && base.viewBox.length === 4 && base.viewBox.every((n) => typeof n === 'number') ? (base.viewBox as [number, number, number, number]) : DEFAULT_VB
    const props: Record<string, unknown> = { viewBox: vb }
    for (const k of ['gradients', 'css', 'defs']) if (base[k] !== undefined) props[k] = base[k]
    if (useBg && base.background !== undefined) props.background = base.background
    // 所有 define 先放(後定義的覆蓋前面),選中的角色最後再放一次,確保用它自己的那份
    const allDefs: Record<string, unknown> = {}
    for (const c of chars) allDefs[c.name] = c.shapes
    allDefs[cur.name] = cur.shapes
    const p = fitPlacement(cur.shapes, vb)
    const useId = inst ?? cur.name.replace(/[^\w-]/g, '_')
    const place = { id: useId, type: 'use', ref: cur.name, tx: p.tx, ty: p.ty, scale: p.scale }
    const head = { draw: [place], ms: 300 }
    const steps: unknown[] = [{ show: 'v' }, { define: allDefs }, head, ...(hasMotion ? actions : [])]
    return { sc: { title: '角色預覽', cast: { v: { actor: 'svg', props, place: 'full' } }, steps } as unknown as StageScript, head }
  }, [script, chars, cur, inst, actions, hasMotion, useBg])

  const liveRef = useRef<{ root: HTMLElement; stage: Stage } | null>(null)
  const key = built ? JSON.stringify(built.sc) : ''
  useEffect(() => {
    const host = hostRef.current
    if (!host || !built) return
    let dead = false
    let raf = 0
    let stage: Stage | null = null
    // 不閃動:新舞台先在背景(隱藏)建好,載入完成才換掉舊的,舊畫面一直留到那一刻
    const root = document.createElement('div')
    root.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;visibility:hidden'
    host.appendChild(root)
    let swapped = false
    const stopRaf = (): void => {
      if (raf) cancelAnimationFrame(raf)
      raf = 0
    }
    const timer = window.setTimeout(async () => {
      try {
        const st = createStage(root)
        stage = st
        setLoadErr(null)
        const total = await st.load(built.sc)
        if (dead) return
        const prev = liveRef.current
        liveRef.current = { root, stage: st }
        root.style.visibility = 'visible'
        swapped = true
        if (prev) {
          try {
            prev.stage.destroy()
          } catch {
            /* 舊舞台銷毀失敗不影響 */
          }
          prev.root.remove()
        }
        const h = st.steps.find((x) => x.step === (built.sc.steps as unknown[])[2])
        const headEnd = h ? h.start + h.dur : 0
        setRange({ from: headEnd, to: total })
        let at = headEnd
        const show = (t: number): void => {
          at = t
          st.renderAt(t)
          setMs(t)
        }
        const playFrom = (from: number): void => {
          stopRaf()
          const t0 = performance.now()
          setPlaying(true)
          const tick = (now: number): void => {
            if (dead) return
            const t = Math.min(from + (now - t0), total)
            show(t)
            if (t >= total) {
              setPlaying(false)
              raf = 0
              return
            }
            raf = requestAnimationFrame(tick)
          }
          raf = requestAnimationFrame(tick)
        }
        ctl.current = {
          play: () => playFrom(at >= total ? headEnd : at),
          pause: () => {
            stopRaf()
            setPlaying(false)
          },
          seek: (t) => {
            stopRaf()
            setPlaying(false)
            show(t)
          },
          replay: () => playFrom(headEnd),
        }
        show(headEnd) // 先停在角色放好的樣子;有動作時按播放才演
        setPlaying(false)
      } catch (e) {
        if (!dead) {
          setLoadErr(errMsg(e))
          setPlaying(false)
          ctl.current = null
        }
      }
    }, 200)
    return () => {
      dead = true
      window.clearTimeout(timer)
      stopRaf()
      if (!swapped) {
        // 還沒換上去的(被新的更新取代):直接丟掉,舊畫面維持原樣
        try {
          stage?.destroy()
        } catch {
          /* 銷毀失敗不影響切換 */
        }
        root.remove()
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  // 元件卸載時才真正銷毀目前顯示的舞台
  useEffect(() => () => {
    ctl.current = null
    const l = liveRef.current
    liveRef.current = null
    if (l) {
      try {
        l.stage.destroy()
      } catch {
        /* 忽略 */
      }
      l.root.remove()
    }
  }, [])

  // 舞台固定 1920 寬:依容器寬度縮放
  const hasCur = !!cur
  useEffect(() => {
    const frame = frameRef.current
    if (!frame) return
    const apply = (): void => frame.style.setProperty('--s', String(frame.clientWidth / 1920))
    apply()
    const ro = new ResizeObserver(apply)
    ro.observe(frame)
    return () => ro.disconnect()
  }, [hasCur])

  if (!chars.length) return <div className={css.root}><div className={css.empty}>腳本裡還沒有用 define 定義的角色</div></div>

  const dur = Math.max(range.to - range.from, 1)
  return (
    <div className={css.root}>
      <div className={css.list}>
        {chars.map((c) => {
          const k = `${c.name}@${c.stepIndex}`
          const on = cur === c
          return (
            <button key={k} className={`${css.card} ${on ? css.cardOn : ''}`} onClick={() => { setSelKey(k); setInstSel(null) }}>
              <span className={css.name}>{c.name}</span>
              <span className={css.sub}>{partIds(c.shapes).length} 個部件 · 第 {c.stepIndex + 1} 步定義</span>
            </button>
          )
        })}
      </div>

      {cur && (
        <>
          <div className={css.head}>
            <b>{cur.name}</b>
            <label className={css.dimRow}>
              <input type="checkbox" checked={useBg} onChange={(e) => setUseBg(e.target.checked)} /> 用腳本背景
            </label>
          </div>
          <div ref={frameRef} className={css.frame}>
            <div ref={hostRef} className={css.stageHost} />
          </div>
          {loadErr && <ScriptErrorCard error={loadErr} script={built?.sc as unknown as ScriptLike} variant="compact" />}

          <div className={css.section}>部件(唯讀)</div>
          <div className={css.chips}>
            {ids.map((id) => <span key={id} className={css.chip}>{id}</span>)}
            {!ids.length && <span className={css.dim}>沒有帶 id 的部件</span>}
          </div>

          <div className={css.section}>腳本裡的動作</div>
          {instances.length > 1 && (
            <div className={css.chips}>
              {instances.map((i) => (
                <button key={i} className={`${css.pick} ${i === inst ? css.pickOn : ''}`} onClick={() => setInstSel(i)}>{i}</button>
              ))}
            </div>
          )}
          {hasMotion ? (
            <>
              <div className={css.dim}>實例 {inst}:共 {actions.length} 步與它相關的動作(draw / tween / snap)</div>
              <div className={css.bar}>
                <button className={css.btn} onClick={() => (playing ? ctl.current?.pause() : ctl.current?.play())} disabled={!ctl.current}>{playing ? '⏸' : '▶'}</button>
                <button className={css.btn} onClick={() => ctl.current?.replay()} title="重播">↺</button>
                <input className={css.range} type="range" min={0} max={dur} step={10} value={Math.min(Math.max(ms - range.from, 0), dur)} onChange={(e) => ctl.current?.seek(range.from + Number(e.target.value))} />
                <span className={css.time}>{fmt(Math.max(ms - range.from, 0))} / {fmt(range.to - range.from)}</span>
              </div>
            </>
          ) : (
            <div className={css.dim}>腳本裡沒有這個角色的動作</div>
          )}
        </>
      )}
    </div>
  )
}
