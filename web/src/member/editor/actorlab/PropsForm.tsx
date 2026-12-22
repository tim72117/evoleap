// 登場設定 props(JSON)表單。
import css from '../ActorLab.module.css'

export function PropsForm({ text, err, onChange }: { text: string; err?: string; onChange: (t: string) => void }) {
  return (
    <>
      <div className={css.section}>登場設定 props(JSON)</div>
      <textarea className={`${css.code} ${err ? css.codeBad : ''}`} rows={4} spellCheck={false} value={text} onChange={(e) => onChange(e.target.value)} />
      {err && <div className={css.err}>{err}</div>}
    </>
  )
}
