import { PosterCover } from '../../PosterCover'
import type { CoverProps } from '..'
import styles from './1.12-ai.module.css'

// 「投放廣告（用 AI 完成）」:暖色紙底,背景是 A、B 兩則廣告(A 暫停、B 保留),呼應「AI 先建好暫停、你確認才啟用」。
// 大標用動機寫法(痛點問句),不放成效數字(課程範例只有 6 筆預約)。
function Tile({ cls, tag, head }: { cls: string; tag: string; head: string }) {
  return (
    <div className={`${styles.tile} ${cls}`}>
      <p className={styles.ad}>廣告 · croissant.tw</p>
      <p className={styles.title}>{head}</p>
      <div className={styles.line} />
      <div className={`${styles.line} ${styles.short}`} />
      <span className={styles.badge}>{tag}</span>
    </div>
  )
}

export default function Cover(p: CoverProps) {
  return (
    <PosterCover
      {...p}
      kicker="AI 投放廣告"
      head="Google 廣告設定很繁雜嗎？"
      highlight="繁雜"
      words={['先暫停再啟用', 'A/B 測試', '交給 AI']}
      layout="stack"
      tone="paper"
      hue={0}
      vars={{ '--bg': '#fdf1d8', '--fg': '#1c1a10', '--hl': '#e8820a' }}
      art={
        <div className={styles.tiles}>
          <Tile cls={styles.a} tag="A" head="栗子季開賣" />
          <Tile cls={styles.b} tag="B" head="撕開聽得到聲音" />
        </div>
      }
    />
  )
}
