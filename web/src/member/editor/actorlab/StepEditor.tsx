// 動作步驟編輯器:新增、排序、複製、刪除、單步試播、單步加入時間軸。
import type { Step } from '../contract'
import { kindOfStep, type Parsed, type Row } from './helpers'
import css from '../ActorLab.module.css'

interface Props {
  rows: Row[]
  kinds: string[]
  newKind: string
  onNewKind: (k: string) => void
  selRow: number | null
  onSelRow: (i: number) => void
  parsed: Parsed
  onAdd: () => void
  onUpdate: (id: number, text: string) => void
  onMove: (i: number, d: number) => void
  onDup: (i: number) => void
  onDel: (i: number) => void
  onSolo: (id: number) => void
  onAddOne: (i: number) => void
}

export function StepEditor(p: Props) {
  const { rows, parsed, selRow } = p
  return (
    <>
      <div className={css.section}>動作步驟(暫存,{rows.length} 步)</div>
      <div className={css.addRow}>
        <select className={css.select} value={p.newKind} onChange={(e) => p.onNewKind(e.target.value)}>
          {p.kinds.map((k) => <option key={k} value={k}>{k}</option>)}
          {!p.kinds.length && <option value="">(沒有動作種類)</option>}
        </select>
        <button className={css.btn} onClick={p.onAdd} disabled={!p.newKind}>＋新增</button>
      </div>
      {rows.map((r, i) => {
        const st: Step | undefined = parsed.steps.find((s) => s.id === r.id)?.step
        return (
          <div key={r.id} className={`${css.row} ${selRow === i ? css.rowOn : ''}`} onClick={() => p.onSelRow(i)}>
            <div className={css.rowHead}>
              <span className={css.rowNo}>{i + 1}</span>
              <span className={css.rowKind}>{st ? kindOfStep(st, p.kinds) : '⚠'}</span>
              <span className={css.spacer} />
              <button className={css.mini} title="只播這一步" onClick={(e) => { e.stopPropagation(); p.onSolo(r.id) }}>▶這步</button>
              <button className={css.mini} title="上移" onClick={(e) => { e.stopPropagation(); p.onMove(i, -1) }}>↑</button>
              <button className={css.mini} title="下移" onClick={(e) => { e.stopPropagation(); p.onMove(i, 1) }}>↓</button>
              <button className={css.mini} title="複製" onClick={(e) => { e.stopPropagation(); p.onDup(i) }}>⧉</button>
              <button className={css.mini} title="刪除" onClick={(e) => { e.stopPropagation(); p.onDel(i) }}>✕</button>
            </div>
            <textarea className={`${css.code} ${parsed.stepErrs[r.id] ? css.codeBad : ''}`} rows={Math.min(10, r.text.split('\n').length)} spellCheck={false} value={r.text} onChange={(e) => p.onUpdate(r.id, e.target.value)} onFocus={() => p.onSelRow(i)} />
            {parsed.stepErrs[r.id] && <div className={css.err}>{parsed.stepErrs[r.id]}</div>}
            <button className={css.mini} onClick={(e) => { e.stopPropagation(); p.onAddOne(i) }}>加入時間軸</button>
          </div>
        )
      })}
      {!rows.length && <div className={css.dim}>還沒有步驟:從上面選動作種類新增。</div>}
    </>
  )
}
