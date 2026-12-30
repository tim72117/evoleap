// 拖的時候只回報預覽,放開(或鍵盤放開、失焦)才寫入:一次拖曳 = 一筆復原紀錄。沒真的改值不寫;改回原值、卸載時取消預覽(sliderSession.ts)。
import { useEffect, useRef, useState } from 'react'
import s from './scenery.module.css'
import { createSliderSession } from './sliderSession'

export function Slider({ label, value, min, max, step = 1, format, onPreview, onCommit, onCancel }: { label: string; value: number; min: number; max: number; step?: number; format?: (v: number) => string; onPreview: (v: number) => void; onCommit: (v: number) => void; /** 預覽過但不寫入時 */ onCancel: () => void }) {
  const [local, setLocal] = useState(value)
  const [session] = useState(() => createSliderSession(value))
  const cancel = useRef(onCancel)
  cancel.current = onCancel
  useEffect(() => {
    setLocal(value)
    session.abandon(() => cancel.current())
    session.reset(value)
  }, [value, session])
  useEffect(() => () => session.abandon(() => cancel.current()), [session])
  const done = (e: { currentTarget: HTMLInputElement }) => session.done(Number(e.currentTarget.value), { commit: onCommit, cancel: onCancel })
  return (
    <label className={s.slider}>
      <span>{label}</span>
      <input
        type="range"
        aria-label={label}
        min={Math.min(min, value)}
        max={Math.max(max, value)}
        step={step}
        value={local}
        onChange={(e) => {
          const v = Number(e.target.value)
          session.change()
          setLocal(v)
          onPreview(v)
        }}
        onPointerUp={done}
        onPointerCancel={done}
        onKeyUp={done}
        onBlur={done}
      />
      <output>{format ? format(local) : local}</output>
    </label>
  )
}
