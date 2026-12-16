import { lessonKeywords } from './coverKeywords'
import styles from './PosterCover.module.css'

// 海報式課程封面(像知識圖卡):大標題 + 幾個關鍵詞方塊 + 抽象幾何裝飾,不畫具象插圖。
// 版型(4 種)與配色(3 種)由課程 id 雜湊決定,同一堂課永遠一樣;顏色只用 --site-* 變數、黑白與 color-mix。

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

const LAYOUTS = ['stack', 'bigmark', 'split', 'frame'] as const
const TONES = ['dark', 'paper', 'bold'] as const

/** 「準備工具：安裝 AI 程式助手並設定權限」→ 小標「準備工具」、大標「安裝 AI 程式助手並設定權限」 */
function splitTitle(title: string): { kicker?: string; head: string } {
  const m = title.match(/^(.{2,10}?)[：:]\s*(.+)$/)
  return m ? { kicker: m[1], head: m[2] } : { head: title }
}

export function PosterCover({ id, title, summary, mark, children }: { id: string; title: string; summary?: string; mark?: string; children?: React.ReactNode }) {
  const seed = hash(id)
  const layout = LAYOUTS[seed % LAYOUTS.length]
  const tone = TONES[(seed >>> 4) % TONES.length]
  const { kicker, head } = splitTitle(title)
  const words = lessonKeywords(title, summary, 4).filter((w) => w !== kicker)
  // 大標裡的第一個關鍵詞用強調色
  const hit = words.find((w) => head.includes(w) && w !== head)
  const parts = hit ? head.split(hit) : [head]
  const style = { '--hue': `${((seed >>> 8) % 6) * 60}deg`, '--tilt': `${((seed >>> 12) % 3) * 6 - 6}deg` } as React.CSSProperties
  return (
    <div className={`${styles.poster} ${styles[layout]} ${styles[tone]}`} style={style}>
      <div className={styles.bg} aria-hidden="true" />
      <div className={styles.body} aria-hidden="true">
        {kicker && <p className={styles.kicker}>{kicker}</p>}
        <p className={styles.head}>
          {hit ? (
            <>
              {parts[0]}
              <em>{hit}</em>
              {parts.slice(1).join(hit)}
            </>
          ) : (
            head
          )}
        </p>
        {words.length > 0 && (
          <ul className={styles.words}>
            {words.slice(0, layout === 'split' ? 3 : 3).map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        )}
      </div>
      {mark && (
        <span className={styles.mark} aria-hidden="true">
          {mark}
        </span>
      )}
      {children}
    </div>
  )
}
