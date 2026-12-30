import type { CoverProps } from '.'
import wreath from './craft-wreath.webp'
import s from './craft.module.css'

// 「聖誕花圈手作課」封面:左邊文字,右邊是桌上的黏土花圈(紙盤底圈、深淺綠葉、紅果、松果、星星、鈴鐺、紅蝴蝶結)。
// 圖是自己建模算出來的(web/art/craft-cover/,重算方式見 render.mjs),底色和影子都在圖裡,深淺主題同一張。
// 單課封面 craft/1.1.tsx、craft/1.2.tsx 用同一個畫面,只換文字。
export function CraftCover({ kicker, title, sub, children }: { kicker: string; title: string[]; sub: string } & Pick<CoverProps, 'children'>) {
  return (
    <div className={s.cover}>
      <img className={s.art} src={wreath} alt="" width="1600" height="900" decoding="async" />
      <div className={s.body} aria-hidden="true">
        <p className={s.kicker}>{kicker}</p>
        <p className={s.title}>{title.map((line) => <span key={line}>{line}</span>)}</p>
        <p className={s.sub}>{sub}</p>
      </div>
      {children}
    </div>
  )
}

export default function Cover({ children }: CoverProps) {
  return <CraftCover kicker="黏土手作" title={['聖誕花圈', '手作課']} sub="做一個你自己設計的花圈">{children}</CraftCover>
}
