// 一份佈景寫法的控制項:場景組、色調、淡化、模糊、散佈物件。整片的佈景、步驟換景、場景換景共用。
// own 是腳本裡實際寫的那一份(整片佈景或部分覆寫),prev 是它之前的佈景;畫面上看到的 = prev 疊上 own。
import { MOODS } from '../../../anim/setHelpers'
import { getSet } from '../../../live/sceneryRegistry'
import type { Scatter, SceneryObject } from '../../../anim/scenery'
import { applyScenery, DEFAULT_BLUR, DEFAULT_FADE, type SceneryChange, type StageScenery } from '../../../live/sceneryModel'
import { editorStore } from '../editorStore'
import panel from '../panels/panels.module.css'
import { specProblem } from './sceneryEdit'
import { moodName } from './sceneryNames'
import { ScatterFields } from './ScatterFields'
import { moodsOf, SetPicker } from './SetPicker'
import { Slider } from './Slider'
import s from './scenery.module.css'

export type Own = Record<string, unknown>

/** 暫時把舞台的佈景換成這一景;undefined = 取消。寫得不對的不預覽 */
export function previewScenery(spec: StageScenery | null | undefined): void {
  if (spec && specProblem(spec)) return
  editorStore.getPlayer()?.stage.previewScenery(spec)
}

export function SceneryFields({ prev, own, inherit, onCommit }: { prev: StageScenery | null; own: Own; /** 部分覆寫:沒寫的欄位沿用之前的佈景 */ inherit: boolean; onCommit: (next: Own) => Promise<boolean> }) {
  const effective = (o: Own): StageScenery => applyScenery(prev, o as SceneryChange) ?? {}
  const now = effective(own)
  const changed = (fn: (o: Own) => void): Own => {
    const next = structuredClone(own)
    fn(next)
    return next
  }
  const preview = (fn: (o: Own) => void) => previewScenery(effective(changed(fn)))
  const commit = (fn: (o: Own) => void) => {
    const next = changed(fn)
    if (JSON.stringify(next) === JSON.stringify(own)) return previewScenery(undefined)
    void onCommit(next).then((ok) => !ok && previewScenery(undefined))
  }
  const put = (key: string, v: unknown) => (o: Own) => {
    if (v === undefined) delete o[key]
    else o[key] = v
  }
  const set = now.set === undefined ? undefined : getSet(now.set)
  const moods = Object.keys({ ...MOODS, ...set?.moods })
  const mood = now.mood ?? 'day'
  /** 換場景組(含升級版本):新的那一組沒有目前的色調就回到白天 */
  const pickSet = (ref: string) =>
    commit((o) => {
      o.set = ref
      if (moodsOf(ref).includes(mood)) return
      if (inherit) o.mood = 'day'
      else delete o.mood
    })
  const chip = (on: boolean) => (on ? panel.chipOn : panel.chip)
  const cancel = () => previewScenery(undefined)
  const reset = (key: 'fade' | 'blur') => inherit && key in own && (
    <button className={s.reset} onClick={() => commit(put(key, undefined))}>
      {key === 'fade' ? '淡化' : '模糊'}改回沿用
    </button>
  )
  return (
    <>
      <div className={s.label}>場景組{inherit && own.set === undefined && <small>(沿用)</small>}</div>
      <SetPicker current={now.set} mood={mood} onPick={pickSet} />
      <div className={s.label}>色調{inherit && own.mood === undefined && <small>(沿用)</small>}</div>
      <div className={panel.chips}>
        {moods.map((m) => (
          <button key={m} className={chip(mood === m)} aria-pressed={mood === m} onClick={() => commit(put('mood', !inherit && m === 'day' ? undefined : m))}>
            {moodName(m)}
          </button>
        ))}
        {inherit && own.mood !== undefined && (
          <button className={s.reset} onClick={() => commit(put('mood', undefined))}>沿用</button>
        )}
        {inherit && own.set !== undefined && prev && (
          <button className={s.reset} onClick={() => commit(put('set', undefined))}>場景組沿用</button>
        )}
      </div>
      <Slider label="淡化" value={now.fade ?? DEFAULT_FADE} min={0} max={1} step={0.05} format={(v) => `${Math.round(v * 100)}%`} onPreview={(v) => preview(put('fade', v))} onCommit={(v) => commit(put('fade', v))} onCancel={cancel} />
      <Slider label="模糊" value={now.blur ?? DEFAULT_BLUR} min={0} max={20} step={0.5} format={(v) => `${v}px`} onPreview={(v) => preview(put('blur', v))} onCommit={(v) => commit(put('blur', v))} onCancel={cancel} />
      {reset('fade')}
      {reset('blur')}
      <ScatterFields
        rules={[now.scatter ?? []].flat() as Scatter[]}
        objects={(now.objects ?? {}) as Record<string, SceneryObject>}
        preview={preview}
        commit={commit}
        cancel={cancel}
      />
    </>
  )
}
