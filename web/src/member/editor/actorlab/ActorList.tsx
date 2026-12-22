// 演員清單:搜尋 + 「這支腳本用到的」/「全部演員」。
import { catalogEntry } from '../actorCatalog'
import css from '../ActorLab.module.css'

export interface CatalogItem {
  name: string
  summary: string
  kinds: string[]
}
export interface UsedCast {
  id: string
  actor: string
  props: Record<string, unknown> | undefined
}

export const labIdOf = (name: string): string => name.replace(/[^\w-]/g, '_')

interface Props {
  query: string
  onQuery: (q: string) => void
  used: UsedCast[]
  others: CatalogItem[]
  actorName: string | null
  labId: string
  onPickUsed: (c: UsedCast) => void
  onPickOther: (name: string) => void
}

function Item(p: { name: string; sub: string; count: number; active: boolean; onClick: () => void }) {
  return (
    <button className={`${css.item} ${p.active ? css.itemOn : ''}`} onClick={p.onClick} title={p.sub || p.name}>
      <span className={css.itemName}>{p.name}</span>
      {p.sub && <span className={css.itemSub}>{p.sub}</span>}
      <span className={css.count}>{p.count || '·'}</span>
    </button>
  )
}

export function ActorList({ query, onQuery, used, others, actorName, labId, onPickUsed, onPickOther }: Props) {
  return (
    <>
      <input className={css.search} placeholder="搜尋演員…" value={query} onChange={(e) => onQuery(e.target.value)} />
      <div className={css.list}>
        {used.length > 0 && <div className={css.group}>這支腳本用到的</div>}
        {used.map((c) => (
          <Item key={`c-${c.id}`} name={c.actor} sub={`代號 ${c.id}`} count={catalogEntry(c.actor).kinds.length} active={actorName === c.actor && labId === c.id} onClick={() => onPickUsed(c)} />
        ))}
        <div className={css.group}>全部演員({others.length})</div>
        {others.map((e) => (
          <Item key={e.name} name={e.name} sub={e.summary} count={e.kinds.length} active={actorName === e.name && labId === labIdOf(e.name)} onClick={() => onPickOther(e.name)} />
        ))}
        {!used.length && !others.length && <div className={css.empty}>沒有符合的演員</div>}
      </div>
    </>
  )
}
