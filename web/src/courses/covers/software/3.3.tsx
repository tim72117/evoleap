import { PosterCover } from '../../PosterCover'
import type { CoverProps } from '..'
import octocat from './github-invertocat-white.svg'
import styles from './github.module.css'

// 「部署到 GitHub Pages」:GitHub 經典深色配色(canvas #0d1117、文字 #e6edf3、綠 #3fb950),
// 背景是貢獻圖方格(綠色四階)加官方 Invertocat 標誌(白色,不改色、不變形)。大標用動機寫法(痛點問句)。
const LEVELS = ['#161b22', '#0e4429', '#006d32', '#26a641', '#39d353'] as const
const COLS = 26, ROWS = 7, CELL = 12, GAP = 3

// 固定的偽亂數(同一張封面永遠一樣):越靠右越亮,像一路 commit 上來
const cells = Array.from({ length: COLS * ROWS }, (_, i) => {
  const c = Math.floor(i / ROWS), r = i % ROWS
  const n = Math.sin(i * 12.9898 + 78.233) * 43758.5453
  const rnd = n - Math.floor(n)
  const level = Math.min(4, Math.floor(rnd * 2.2 + (c / COLS) * 3.2))
  return { x: c * (CELL + GAP), y: r * (CELL + GAP), fill: LEVELS[level] }
})

function Graph() {
  const w = COLS * (CELL + GAP) - GAP, h = ROWS * (CELL + GAP) - GAP
  return (
    <svg className={styles.graph} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMaxYMid meet">
      {cells.map((c, i) => (
        <rect key={i} x={c.x} y={c.y} width={CELL} height={CELL} rx="2.5" fill={c.fill} />
      ))}
    </svg>
  )
}

export default function Cover(p: CoverProps) {
  return (
    <PosterCover
      {...p}
      kicker="部署到 GitHub Pages"
      head="做好的網站，別人看得到嗎？"
      highlight="別人"
      words={['push 到 GitHub', '免買主機', '拿到網址']}
      layout="stack"
      tone="dark"
      hue={0}
      vars={{ '--bg': '#0d1117', '--fg': '#e6edf3', '--hl': '#3fb950' }}
      art={
        <>
          <Graph />
          <img className={styles.mark} src={octocat} alt="" />
        </>
      }
    />
  )
}
