// 屬性面板的「佈景」區:整片的佈景、步驟換景、章節格式的場景換景。寫入前先確認整份腳本的佈景仍然合法。
import { useEffect, useState, type ReactNode } from 'react'
import type { StageScript } from '../../../live/stage'
import type { SceneryChange, StageScenery } from '../../../live/sceneryModel'
import { findScene } from '../chaptersModel'
import type { Step } from '../contract'
import { editorStore, useEditor } from '../editorStore'
import { insertIndexAt } from '../timelineOps'
import panel from '../panels/panels.module.css'
import { DEFAULT_CHANGE_MS, newChange, newChangeStep, scriptSceneryProblem, stateBeforeScene, stateBeforeStep } from './sceneryEdit'
import { stateName } from './sceneryNames'
import { BUILTIN_SETS, collectSetRefs, ensureSets } from '../../../live/sceneryRegistry'
import { previewScenery, SceneryFields, type Own } from './SceneryFields'
import { Slider } from './Slider'
import s from './scenery.module.css'

/** 面板要用的場景組(內建的四組 + 腳本用到的);驗證與縮圖都是同步的,載好才畫欄位 */
function useScenerySets(script: StageScript | null | undefined): { ready: boolean; note: ReactNode; error: ReactNode } {
  const refs = [...new Set([...BUILTIN_SETS, ...collectSetRefs(script)])].join()
  const [done, setDone] = useState({ refs: '', error: '' })
  useEffect(() => {
    let off = false
    ensureSets(refs.split(',')).then(
      () => !off && setDone({ refs, error: '' }),
      (e: unknown) => !off && setDone({ refs, error: e instanceof Error ? e.message : String(e) }),
    )
    return () => void (off = true)
  }, [refs])
  // 有要不到的場景組也照畫欄位(這樣才換得掉),錯誤列在上面
  const ready = done.refs === refs
  return {
    ready,
    note: <div className={panel.muted}>載入場景組中…</div>,
    error: ready && done.error ? <div className={panel.err}>{done.error}</div> : null,
  }
}

/** 改腳本的佈景;改完整支影片有一景不合法就不寫,並回傳原因 */
function useSceneryEdit() {
  const [err, setErr] = useState('')
  const edit = async (fn: (d: StageScript) => void): Promise<boolean> => {
    setErr('')
    const ok = await editorStore.edit((d) => {
      const before = scriptSceneryProblem(d)
      fn(d)
      const after = before ? null : scriptSceneryProblem(d)
      if (after) {
        setErr(after)
        throw new Error('佈景沒有寫入')
      }
    })
    return ok
  }
  return { err: err && <div className={panel.err}>沒有寫入:{err}</div>, edit }
}

/** 播放頭位置插入換景步驟,並選取它 */
export function insertSceneryStep(index: number): Promise<void> {
  const script = editorStore.get().script
  if (!script) return Promise.resolve()
  // 要不到也照插(editorStore 會驗證,錯誤照它的方式顯示)
  return ensureSets([...BUILTIN_SETS, ...collectSetRefs(script)]).catch(() => undefined).then(() => editorStore.insertStep(index, newChangeStep(script, index))).then((ok) => {
    if (!ok) return
    editorStore.select({ step: index, actor: null, scene: null })
    editorStore.setUi({ rightTab: 'inspector' })
  })
}

export function BaseScenery() {
  const script = useEditor((x) => x.script)
  const { err, edit } = useSceneryEdit()
  const sets = useScenerySets(script)
  if (!script) return null
  if (!sets.ready) return sets.note
  const base = script.scenery
  const write = (next: StageScenery | undefined) => edit((d) => {
    if (next) d.scenery = next
    else delete d.scenery
  })
  return (
    <section data-testid="scenery-base">
      {sets.error}
      <div className={panel.h}>佈景(整片)</div>
      <label className={s.check}>
        <input type="checkbox" checked={!!base} onChange={(e) => void write(e.target.checked ? { set: 'park' } : undefined)} /> 使用佈景
      </label>
      {base && <SceneryFields prev={null} own={base as Own} inherit={false} onCommit={(next) => write(next as StageScenery)} />}
      {!!script.steps && (
        <button
          className={panel.btn}
          onClick={() => {
            const st = editorStore.get()
            void insertSceneryStep(insertIndexAt(st.timeline.blocks, st.script?.steps?.length ?? 0, st.time))
          }}
        >
          ＋ 在播放頭位置換景
        </button>
      )}
      {err}
    </section>
  )
}

/** 換成部分覆寫 / 關閉佈景的切換 */
function ModeChips({ off, onPatch, onOff }: { off: boolean; onPatch: () => void; onOff: () => void }) {
  return (
    <div className={panel.chips}>
      <button className={off ? panel.chip : panel.chipOn} aria-pressed={!off} onClick={() => off && onPatch()}>換景/換色調</button>
      <button className={off ? panel.chipOn : panel.chip} aria-pressed={off} onClick={() => !off && onOff()}>關閉佈景</button>
    </div>
  )
}

/** 選到換景步驟時 */
export function StepScenery({ index, step }: { index: number; step: Step }) {
  const script = useEditor((x) => x.script)
  const { err, edit } = useSceneryEdit()
  const sets = useScenerySets(script)
  if (!script || !('scenery' in step)) return null
  if (!sets.ready) return sets.note
  const change = step.scenery as SceneryChange
  const prev = stateBeforeStep(script, index)
  const write = (fn: (s: Step) => void) => edit((d) => fn(d.steps[index] as unknown as Step))
  const ms = typeof step.ms === 'number' ? step.ms : DEFAULT_CHANGE_MS
  return (
    <section data-testid="scenery-step">
      {sets.error}
      <div className={panel.h}>換景</div>
      <div className={panel.muted}>之前:{stateName(prev)}</div>
      <ModeChips off={change === false} onPatch={() => void write((x) => void (x.scenery = newChange(prev)))} onOff={() => void write((x) => void (x.scenery = false))} />
      <label className={s.check}>
        <input
          type="checkbox"
          checked={step.mid === true}
          onChange={(e) =>
            void write((x) => {
              if (e.target.checked) {
                x.mid = true
                // 直接換、不佔時間:長度與停頓用不到
                delete x.ms
                delete x.pause
              } else delete x.mid
            })
          }
        />{' '}
        翻頁時才換(下一步的中點直接換,不淡化)
      </label>
      {step.mid !== true && <Slider label="淡化長度" value={ms} min={0} max={3000} step={100} format={(v) => `${(v / 1000).toFixed(1)}s`} onPreview={() => {}} onCommit={(v) => void write((x) => void (x.ms = v))} onCancel={() => {}} />}
      {change !== false && <SceneryFields prev={prev} own={change as Own} inherit onCommit={(next) => write((x) => void (x.scenery = next))} />}
      <button
        className={panel.btnDanger}
        onClick={() => {
          previewScenery(undefined)
          void edit((d) => void d.steps.splice(index, 1)).then((ok) => ok && editorStore.select({ step: null }))
        }}
      >
        刪除這個換景
      </button>
      {err}
    </section>
  )
}

/** 章節格式:場景開始時換景(場景沒有淡化長度可設,固定 0.8 秒) */
export function SceneScenery({ sceneId }: { sceneId: string }) {
  const script = useEditor((x) => x.script)
  const { err, edit } = useSceneryEdit()
  const sets = useScenerySets(script)
  const scene = script && findScene(script, sceneId)
  if (!script || !scene) return null
  if (!sets.ready) return sets.note
  const has = 'scenery' in scene
  const change = scene.scenery as SceneryChange
  const prev = stateBeforeScene(script, sceneId)
  const write = (v: SceneryChange | undefined) => edit((d) => {
    const sc = findScene(d, sceneId)
    if (!sc) throw new Error(`找不到場景 ${sceneId}`)
    if (v === undefined) delete sc.scenery
    else sc.scenery = v
  })
  return (
    <section data-testid="scenery-scene">
      {sets.error}
      <div className={panel.h}>換景</div>
      <div className={panel.muted}>之前:{stateName(prev)}</div>
      <label className={s.check}>
        <input type="checkbox" checked={has} onChange={(e) => void write(e.target.checked ? newChange(prev) : undefined)} /> 這個場景開始時換景
      </label>
      {has && <ModeChips off={change === false} onPatch={() => void write(newChange(prev))} onOff={() => void write(false)} />}
      {has && change !== false && <SceneryFields prev={prev} own={change as Own} inherit onCommit={(next) => write(next as SceneryChange)} />}
      {err}
    </section>
  )
}
