// 屬性面板:選取的步驟(欄位表單 + JSON)、或選取的演員、或腳本整體設定。改動只在失焦/按套用時送出。
import { useEffect, useRef, useState } from 'react'
import type { Step } from '../contract'
import { editorStore, useEditor } from '../editorStore'
import { BaseScenery, StepScenery } from '../scenery/SceneryPanel'
import { stepKindOf } from '../stepLabel'
import { PoseForm } from './PoseForm'
import { SceneEditor } from './SceneEditor'
import s from './panels.module.css'

const COMMON = ['narration', 'chapter', 'ms', 'pause', 'on']
const PLACES = ['window', 'full', 'left', 'right', 'center']
const pretty = (v: unknown): string => JSON.stringify(v, null, 2)

function StepEditor({ index, step }: { index: number; step: Step }) {
  const script = useEditor((x) => x.script)
  const total = script?.steps.length ?? 0
  const castIds = Object.keys(script?.cast ?? {})
  const blocks = useEditor((x) => x.timeline.blocks)
  const allSteps = (script?.steps ?? []) as unknown as Step[]
  // 3D 演員(object-3d)的 pose 步驟才顯示姿態表單;演員代號用舞台排好的結果
  const blk = blocks.find((b) => b.index === index)
  const poseActor = blk && blk.actor && blk.kind === 'pose' && script?.cast?.[blk.actor]?.actor === 'object-3d' ? blk.actor : null
  const restOf = (st: Step): Step => Object.fromEntries(Object.entries(st).filter(([k]) => !COMMON.includes(k)))
  const [narration, setNarration] = useState('')
  const [chapter, setChapter] = useState('')
  const [ms, setMs] = useState('')
  const [pause, setPause] = useState('')
  const [on, setOn] = useState('')
  const [json, setJson] = useState('')
  const [err, setErr] = useState('')
  const key = JSON.stringify(step)
  const lastSent = useRef<string | null>(null)
  useEffect(() => {
    lastSent.current = null
    setNarration(typeof step.narration === 'string' ? step.narration : '')
    setChapter(typeof step.chapter === 'string' ? step.chapter : '')
    setMs(step.ms == null ? '' : String(step.ms))
    setPause(step.pause == null ? '' : String(step.pause))
    setOn(typeof step.on === 'string' ? step.on : '')
    setJson(pretty(restOf(step)))
    setErr('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, key])

  /** 把表單整理成整步,有變才送 */
  const apply = async () => {
    let rest: Step
    try {
      const v = JSON.parse(json || '{}')
      if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('必須是物件')
      rest = v as Step
    } catch (e) {
      setErr('JSON 錯誤:' + (e instanceof Error ? e.message : String(e)))
      return
    }
    const num = (t: string): number | undefined => (t.trim() === '' || Number.isNaN(Number(t)) ? undefined : Number(t))
    const next: Step = { ...rest }
    if (narration) next.narration = narration
    if (chapter) next.chapter = chapter
    if (num(ms) !== undefined) next.ms = num(ms)
    if (num(pause) !== undefined) next.pause = num(pause)
    if (on) next.on = on
    const nk = JSON.stringify(next)
    if (nk === JSON.stringify(step) || nk === lastSent.current) return
    lastSent.current = nk
    setErr('')
    if (!(await editorStore.replaceStep(index, next))) lastSent.current = null
  }

  return (
    <>
      <div className={s.title}>第 {index + 1} 步 · {stepKindOf(index, blocks, step)}</div>
      <div className={s.row}>
        <button className={s.btn} disabled={index <= 0} onClick={() => { void editorStore.moveStep(index, index - 1).then((ok) => ok && editorStore.select({ step: index - 1 })) }}>上移</button>
        <button className={s.btn} disabled={index >= total - 1} onClick={() => { void editorStore.moveStep(index, index + 1).then((ok) => ok && editorStore.select({ step: index + 1 })) }}>下移</button>
        <button className={s.btn} onClick={() => void editorStore.duplicateStep(index)}>複製</button>
        <button className={s.btnDanger} onClick={() => { void editorStore.removeStep(index).then((ok) => ok && editorStore.select({ step: null })) }}>刪除</button>
      </div>
      <StepScenery key={index} index={index} step={step} />
      <label className={s.field}>旁白
        <textarea className={s.textarea} value={narration} onChange={(e) => setNarration(e.target.value)} onBlur={() => void apply()} />
      </label>
      <label className={s.field}>章節(chapter)
        <input className={s.input} value={chapter} onChange={(e) => setChapter(e.target.value)} onBlur={() => void apply()} />
      </label>
      <div className={s.row}>
        <label className={s.field} style={{ flex: 1 }}>長度 ms(空 = 自動)
          <input className={s.input} inputMode="numeric" value={ms} onChange={(e) => setMs(e.target.value)} onBlur={() => void apply()} />
        </label>
        <label className={s.field} style={{ flex: 1 }}>停頓 pause
          <input className={s.input} inputMode="numeric" value={pause} onChange={(e) => setPause(e.target.value)} onBlur={() => void apply()} />
        </label>
      </div>
      <label className={s.field}>演員(on)
        <select className={s.select} value={on} onChange={(e) => { setOn(e.target.value) }} onBlur={() => void apply()}>
          <option value="">(未指定)</option>
          {on && !castIds.includes(on) && <option value={on}>{on}</option>}
          {castIds.map((id) => <option key={id} value={id}>{id}</option>)}
        </select>
      </label>
      {poseActor !== null && (
        <PoseForm step={step} index={index} steps={allSteps} actor={poseActor} actorOf={(i) => blocks.find((b) => b.index === i)?.actor ?? undefined} onCommit={(next) => void editorStore.replaceStep(index, next)} />
      )}
      <label className={s.field}>其餘欄位(JSON)
        <textarea className={`${s.textarea} ${s.mono}`} style={{ minHeight: 140 }} spellCheck={false} value={json} onChange={(e) => setJson(e.target.value)} onBlur={() => void apply()} />
      </label>
      {err && <div className={s.err}>{err}</div>}
      <button className={s.btnPrimary} onClick={() => void apply()}>套用</button>
    </>
  )
}

function ActorEditor({ id }: { id: string }) {
  const entry = useEditor((x) => x.script?.cast?.[id])
  const [json, setJson] = useState('')
  const [err, setErr] = useState('')
  const key = JSON.stringify(entry?.props ?? {})
  const lastSent = useRef<string | null>(null)
  useEffect(() => { lastSent.current = null; setJson(pretty(entry?.props ?? {})); setErr('') }, [id, key]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!entry) return <div className={s.muted}>找不到演員 {id}</div>
  const place = typeof entry.place === 'string' ? entry.place : ''
  const saveProps = async () => {
    try {
      const v = JSON.parse(json || '{}')
      if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('必須是物件')
      setErr('')
      const vk = JSON.stringify(v)
      if (vk !== JSON.stringify(entry.props ?? {}) && vk !== lastSent.current) {
        lastSent.current = vk
        if (!(await editorStore.edit((d) => { d.cast[id].props = v }))) lastSent.current = null
      }
    } catch (e) {
      setErr('JSON 錯誤:' + (e instanceof Error ? e.message : String(e)))
    }
  }
  return (
    <>
      <div className={s.title}>演員 {id}</div>
      <div className={s.row}><span className={s.pill}>{entry.actor}</span>{entry.hidden && <span className={s.pill}>隱藏</span>}</div>
      <label className={s.field}>位置(place)
        <select className={s.select} value={place} onChange={(e) => void editorStore.edit((d) => { d.cast[id].place = (e.target.value || undefined) as never })}>
          <option value="">{entry.place && !place ? '(自訂,見 JSON)' : '(預設)'}</option>
          {PLACES.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </label>
      <label className={s.field}>props(JSON)
        <textarea className={`${s.textarea} ${s.mono}`} style={{ minHeight: 160 }} spellCheck={false} value={json} onChange={(e) => setJson(e.target.value)} onBlur={() => void saveProps()} />
      </label>
      {err && <div className={s.err}>{err}</div>}
      <button className={s.btnPrimary} onClick={() => void saveProps()}>套用</button>
    </>
  )
}

function ScriptSettings() {
  const script = useEditor((x) => x.script)
  const [title, setTitle] = useState('')
  useEffect(() => setTitle(script?.title ?? ''), [script?.title])
  if (!script) return <div className={s.muted}>尚未載入腳本</div>
  return (
    <>
      <div className={s.title}>腳本設定</div>
      <div className={s.muted} style={{ marginBottom: 8 }}>在時間軸或腳本面板選一步,可編輯該步;選圖層可編輯演員。</div>
      <label className={s.field}>標題
        <input className={s.input} value={title} onChange={(e) => setTitle(e.target.value)} onBlur={() => title !== script.title && void editorStore.edit((d) => { d.title = title })} />
      </label>
      <label className={s.field}>舞台種類
        <select className={s.select} value={script.stage ?? 'scaled'} onChange={(e) => void editorStore.edit((d) => { d.stage = e.target.value as 'flat' | 'scaled' })}>
          <option value="scaled">scaled(1920×1080 縮放)</option>
          <option value="flat">flat(真實 CSS px)</option>
        </select>
      </label>
      <label className={s.field}>語音設定檔(voice.profile)
        <select className={s.select} value={script.voice?.profile ?? ''} onChange={(e) => void editorStore.edit((d) => {
          const p = e.target.value as 'default' | 'kids' | 'showcase' | 'news' | 'campus' | ''
          const v = { ...(d.voice ?? {}) }
          if (p) v.profile = p; else delete v.profile
          if (Object.keys(v).length) d.voice = v; else delete d.voice
        })}>
          <option value="">(預設)</option>
          {['default', 'kids', 'showcase', 'news', 'campus'].map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </label>
      <BaseScenery />
      <div className={s.h}>演員表</div>
      <div className={s.list}>
        {Object.entries(script.cast ?? {}).map(([id, c]) => (
          <button key={id} className={s.item} onClick={() => editorStore.select({ actor: id })}><span className={s.kind}>{c.actor}</span><span className={s.ellipsis}>{id}</span></button>
        ))}
      </div>
    </>
  )
}

export function InspectorPanel() {
  const sel = useEditor((x) => x.selection)
  const script = useEditor((x) => x.script)
  const step = sel.step != null ? (script?.steps?.[sel.step] as unknown as Step | undefined) : undefined
  return (
    <div className={s.root}>
      {sel.scene ? <SceneEditor key={sel.scene} sceneId={sel.scene} /> : step && sel.step != null ? <StepEditor index={sel.step} step={step} /> : sel.actor ? <ActorEditor id={sel.actor} /> : <ScriptSettings />}
    </div>
  )
}
