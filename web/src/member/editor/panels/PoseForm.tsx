// object-3d 的 pose 步驟欄位表單:不用手改 JSON 就能調旋轉、位置、縮放、顏色、鏡頭、緩動。
// 欄位留空 = 沿用上一個姿態(步驟裡不寫這個欄位),輸入框的灰字顯示沿用來的實際值。
// 數字在失焦或按 Enter 才送出(一次修改一個版本,不會每敲一個字就存一次)。
import { useEffect, useRef, useState } from 'react'
import type { PoseStep } from '../../../live/actors/object-3d/pose'
import type { Step } from '../contract'
import { inheritedPose } from '../poseInherit'
import s from './panels.module.css'

const num = (t: string): number | null | undefined => {
  if (t.trim() === '') return null // 空 = 沿用
  const v = Number(t)
  return Number.isFinite(v) ? v : undefined // undefined = 不是數字,不送
}
const show = (v: number): string => String(Math.round(v * 1000) / 1000)

/** 一個數字欄:本地暫存文字,失焦或 Enter 才回報;外面的值變了(換步驟、AI 改了)就同步 */
function NumInput({ label, value, placeholder, onCommit }: { label: string; value: number | undefined; placeholder: string; onCommit: (v: number | null) => void }) {
  const [text, setText] = useState(value === undefined ? '' : show(value))
  useEffect(() => setText(value === undefined ? '' : show(value)), [value])
  const commit = () => {
    const v = num(text)
    if (v === undefined) {
      setText(value === undefined ? '' : show(value))
      return
    }
    if (v !== (value ?? null)) onCommit(v)
  }
  return (
    <label className={s.field} style={{ flex: 1, minWidth: 0 }}>
      {label}
      <input className={s.input} inputMode="decimal" value={text} placeholder={placeholder} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
    </label>
  )
}

/** 顏色欄:拖曳選色時只改本地的顏色,選色盤關閉(change)或失焦才送出,一次修改一個版本 */
function ColorInput({ value, fallback, onCommit }: { value: string | undefined; fallback: string; onCommit: (v: string) => void }) {
  const hex = (v: string | undefined): string | null => (v && /^#[0-9a-f]{6}$/i.test(v) ? v : null)
  const shown = hex(value) ?? hex(fallback) ?? '#83a56f'
  const [local, setLocal] = useState(shown)
  const ref = useRef<HTMLInputElement>(null)
  const latest = useRef({ local, shown, onCommit })
  latest.current = { local, shown, onCommit }
  const sent = useRef('')
  useEffect(() => {
    setLocal(shown)
    sent.current = ''
  }, [shown])
  const commit = () => {
    const c = latest.current
    const v = c.local.toLowerCase()
    if (v !== c.shown.toLowerCase() && v !== sent.current) {
      sent.current = v // change 與 blur 緊接著觸發時只送一次
      c.onCommit(c.local)
    }
  }
  // 瀏覽器原生的 change 事件在選色盤關閉、確定選色時才觸發(React 的 onChange 是每次拖曳都觸發)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.addEventListener('change', commit)
    return () => el.removeEventListener('change', commit)
  }, [])
  return <input ref={ref} type="color" className={s.input} style={{ height: 30, padding: 2 }} value={local} onChange={(e) => setLocal(e.target.value)} onBlur={commit} />
}

type Props = { step: Step; index: number; steps: readonly Step[]; actor: string | undefined; actorOf: (i: number) => string | undefined; onCommit: (next: Step) => void }

export function PoseForm({ step, index, steps, actor, actorOf, onCommit }: Props) {
  const base = inheritedPose(steps, index, actor, actorOf)
  const p = step as unknown as PoseStep
  const put = (patch: Record<string, unknown>) => {
    const next: Step = { ...step }
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined) delete next[k]
      else next[k] = v
    }
    onCommit(next)
  }
  /** 向量欄位(rotate、shift):全空 = 沿用;有填的用填的,沒填的補沿用值(欄位要整組寫) */
  const vec = (key: 'rotate' | 'shift', n: 2 | 3, i: number, v: number | null) => {
    const cur = (p[key] as number[] | undefined) ?? undefined
    const inherited = key === 'rotate' ? base.rot : base.pos
    const parts = Array.from({ length: n }, (_, j) => (j === i ? v : cur ? cur[j] : null))
    put({ [key]: parts.every((x) => x === null) ? undefined : parts.map((x, j) => x ?? inherited[j]) })
  }
  const cam = (key: 'az' | 'el' | 'dist', v: number | null) => {
    const next = { ...(p.camera ?? {}) } as Record<string, number>
    if (v === null) delete next[key]
    else next[key] = v
    put({ camera: Object.keys(next).length ? next : undefined })
  }
  const rot = p.rotate
  const pos = p.shift
  return (
    <>
      <div className={s.h}>3D 姿態(留空 = 沿用上一步)</div>
      <div className={s.muted} style={{ marginBottom: 4 }}>旋轉(度)</div>
      <div className={s.row}>
        {(['X', 'Y', 'Z'] as const).map((a, i) => (
          <NumInput key={a} label={a} value={rot?.[i]} placeholder={show(base.rot[i])} onCommit={(v) => vec('rotate', 3, i, v)} />
        ))}
      </div>
      <div className={s.muted} style={{ marginBottom: 4 }}>位置(-1 到 1,0 在正中央)</div>
      <div className={s.row}>
        {(['左右', '上下'] as const).map((a, i) => (
          <NumInput key={a} label={a} value={pos?.[i]} placeholder={show(base.pos[i])} onCommit={(v) => vec('shift', 2, i, v)} />
        ))}
        <NumInput label="縮放" value={p.scale} placeholder={show(base.scale)} onCommit={(v) => put({ scale: v === null ? undefined : v })} />
      </div>
      <div className={s.muted} style={{ marginBottom: 4 }}>鏡頭</div>
      <div className={s.row}>
        <NumInput label="水平角" value={p.camera?.az} placeholder={show(base.cam.az)} onCommit={(v) => cam('az', v)} />
        <NumInput label="仰角" value={p.camera?.el} placeholder={show(base.cam.el)} onCommit={(v) => cam('el', v)} />
        <NumInput label="距離" value={p.camera?.dist} placeholder={show(base.cam.dist)} onCommit={(v) => cam('dist', v)} />
      </div>
      <div className={s.row}>
        <label className={s.field} style={{ flex: 1 }}>顏色
          <ColorInput value={p.color} fallback={base.color ?? ''} onCommit={(v) => put({ color: v })} />
        </label>
        <button className={s.btn} disabled={p.color === undefined} onClick={() => put({ color: undefined })}>{p.color === undefined ? '沿用' : '清除(沿用)'}</button>
      </div>
      <div className={s.muted} style={{ marginBottom: 4 }}>緩動</div>
      <div className={s.row}>
        {([['out', '快到慢'], ['inOut', '慢快慢'], ['linear', '等速']] as const).map(([k, t]) => (
          <button key={k} className={p.ease === k ? s.btnPrimary : s.btn} onClick={() => put({ ease: p.ease === k ? undefined : k })}>{t}</button>
        ))}
      </div>
    </>
  )
}
