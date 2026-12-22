// 目標 targets 與動作種類 kinds 的標籤區。
import css from '../ActorLab.module.css'

export function TargetsPanel({ targets, kinds, onFocus }: { targets: string[]; kinds: string[]; onFocus: (t: string) => void }) {
  return (
    <>
      <div className={css.section}>目標 targets(點一下設成選中步驟的 focus)</div>
      <div className={css.chips}>
        {targets.map((t) => <button key={t} className={css.chip} onClick={() => onFocus(t)}>{t}</button>)}
        {!targets.length && <span className={css.dim}>沒有列出目標</span>}
      </div>
      <div className={css.section}>動作種類 kinds</div>
      <div className={css.chips}>
        {kinds.map((k) => <span key={k} className={css.kind}>{k}</span>)}
      </div>
    </>
  )
}
