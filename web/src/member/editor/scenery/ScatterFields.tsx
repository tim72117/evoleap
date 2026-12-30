// 散佈物件的數量/間距、深度、速度。只調腳本裡已有的規則(新增物件要寫 svg,由 AI 或 JSON 處理)。
// 陣列在部分覆寫裡是整個取代,所以改一條也寫回整份 scatter / motion。
import { MAX_COUNT, MIN_EVERY, type Motion, type Range, type Scatter, type SceneryObject } from '../../../anim/scenery'
import { MIN_DEPTH } from '../../../parallax/parallax'
import panel from '../panels/panels.module.css'
import type { Own } from './SceneryFields'
import { Slider } from './Slider'
import s from './scenery.module.css'

type Change = (o: Own) => void

/** 單一值一支滑桿;[小, 大] 兩支(互不超過) */
function RangeSliders({ label, value, min, max, step, onPreview, onCommit, onCancel }: { label: string; value: Range; min: number; max: number; step: number; onPreview: (v: Range) => void; onCommit: (v: Range) => void; onCancel: () => void }) {
  if (typeof value === 'number') return <Slider label={label} value={value} min={min} max={max} step={step} onPreview={onPreview} onCommit={onCommit} onCancel={onCancel} />
  const [a, b] = value
  const low = (v: number): Range => [Math.min(v, b), b]
  const high = (v: number): Range => [a, Math.max(v, a)]
  return (
    <>
      <Slider label={`${label}(最小)`} value={a} min={min} max={max} step={step} onPreview={(v) => onPreview(low(v))} onCommit={(v) => onCommit(low(v))} onCancel={onCancel} />
      <Slider label={`${label}(最大)`} value={b} min={min} max={max} step={step} onPreview={(v) => onPreview(high(v))} onCommit={(v) => onCommit(high(v))} onCancel={onCancel} />
    </>
  )
}

export function ScatterFields({ rules, objects, preview, commit, cancel }: { rules: Scatter[]; objects: Record<string, SceneryObject>; preview: (fn: Change) => void; commit: (fn: Change) => void; cancel: () => void }) {
  if (!rules.length) return <div className={panel.muted}>這個佈景沒有散佈物件。</div>
  const rule = (i: number, patch: Partial<Scatter>): Change => (o) => {
    o.scatter = rules.map((r, k) => (k === i ? { ...r, ...patch } : r))
  }
  const speed = (name: string, at: number, v: Range): Change => (o) => {
    const own = (o.objects ?? {}) as Record<string, Record<string, unknown>>
    const motion = objects[name]!.motion!.map((m, k) => (k === at ? ({ ...m, speed: v } as Motion) : m))
    o.objects = { ...own, [name]: { ...own[name], motion } }
  }
  const slider = (label: string, value: Range, min: number, max: number, step: number, change: (v: Range) => Change) => (
    <RangeSliders label={label} value={value} min={min} max={max} step={step} onPreview={(v) => preview(change(v))} onCommit={(v) => commit(change(v))} onCancel={cancel} />
  )
  return (
    <>
      <div className={s.label}>散佈物件</div>
      {rules.map((r, i) => (
        <div key={i} className={s.rule}>
          <div className={s.ruleName}>{[r.object].flat().join('、')}</div>
          {r.count !== undefined && slider('數量', r.count, 1, MAX_COUNT, 1, (v) => rule(i, { count: v as number }))}
          {r.every !== undefined && slider('間距', r.every, MIN_EVERY, 1000, 10, (v) => rule(i, { every: v as number }))}
          {slider('深度', r.depth ?? 0, MIN_DEPTH, 4000, 50, (v) => rule(i, { depth: v }))}
          {[r.object].flat().flatMap((name) =>
            (objects[name]?.motion ?? []).map((m, at) => {
              if (m.do === 'drift') return <div key={`${name}.${at}`}>{slider(`${name} 飄移速度`, m.speed, -300, 300, 5, (v) => speed(name, at, v))}</div>
              if (m.do === 'fall') return <div key={`${name}.${at}`}>{slider(`${name} 落下速度`, m.speed ?? 90, 10, 400, 5, (v) => speed(name, at, v))}</div>
              return null
            }),
          )}
        </div>
      ))}
    </>
  )
}
