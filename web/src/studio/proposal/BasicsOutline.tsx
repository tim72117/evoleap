import ui from './proposal.module.css'

/** 研發基地各頁共用的條列清單 */
export function List({ items }: { items: string[] }) {
  return (
    <ul className={ui['plain-list']}>
      {items.map((t) => (
        <li key={t}>{t}</li>
      ))}
    </ul>
  )
}
