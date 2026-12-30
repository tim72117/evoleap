import type { CoverProps } from '.'
import s from './weather-lab.module.css'

// 「天氣偵探社:用資料預測明天」封面(國中・科學與資料)。
// 自己排版:左邊文字,右邊像儀表板一角的示意插圖(氣溫曲線、氣壓與風向、衛星雲圖格點、放大鏡下的雲與太陽)。
// 全是自畫圖形,不用真實品牌或商標圖。插圖 viewBox 160×90,與封面同比例,文字在左半部、插圖在右半部。

// 衛星雲圖格點:6 欄 × 5 列,數字越大雲越厚
const GRID = [
  [0, 1, 2, 2, 1, 0],
  [1, 2, 3, 3, 2, 1],
  [0, 2, 3, 3, 3, 1],
  [0, 1, 2, 3, 2, 0],
  [0, 0, 1, 2, 1, 0],
]
const TONE = ['', s.c1, s.c2, s.c3]

function Scene() {
  return (
    <svg className={s.scene} viewBox="0 0 160 90" role="presentation" preserveAspectRatio="xMidYMid slice">
      <defs>
        <clipPath id="wl-lens"><circle cx="134" cy="66" r="14" /></clipPath>
        <linearGradient id="wl-sun" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe9a3" />
          <stop offset="1" stopColor="#ffb938" />
        </linearGradient>
      </defs>

      {/* 背景:淡淡的緯經線 */}
      <path className={s.bgGrid} d="M0 18H160M0 36H160M0 54H160M0 72H160M80 0V90M100 0V90M120 0V90M140 0V90" />

      {/* 氣溫曲線卡片 */}
      <rect className={s.card} x="82" y="7" width="72" height="38" rx="3" />
      <text className={s.cardHead} x="86" y="14">氣溫 °C</text>
      <rect className={s.chip} x="119" y="9.4" width="30" height="6" rx="3" />
      <text className={s.chipText} x="134" y="13.7" textAnchor="middle">1013 hPa</text>
      <path className={s.chartGrid} d="M86 22H150M86 29H150M86 36H150" />
      <path className={s.area} d="M86 38C93 36 97 32 103 31S113 36 119 29S131 17 138 21S146 27 150 24V40H86Z" />
      <path className={s.line} pathLength={1} d="M86 38C93 36 97 32 103 31S113 36 119 29S131 17 138 21S146 27 150 24" />
      {/* 明天的預測:虛線延伸 */}
      <path className={s.predict} d="M138 21C142 20 146 27 150 24" />
      <circle className={s.dot} cx="119" cy="29" r="1.4" />
      <circle className={s.dotNow} cx="150" cy="24" r="1.8" />
      <text className={s.tick} x="86" y="42.2">今天</text>
      <text className={s.tick} x="150" y="42.2" textAnchor="end">明天?</text>

      {/* 衛星雲圖格點 */}
      <rect className={s.card} x="82" y="50" width="34" height="33" rx="3" />
      <text className={s.cardHead} x="86" y="56.4">雲圖</text>
      {GRID.map((row, y) =>
        row.map((v, x) => (
          <rect
            key={`${x}-${y}`}
            className={`${s.cell} ${TONE[v]}`}
            x={86 + x * 4.6}
            y={59 + y * 4.6}
            width="4"
            height="4"
            rx="0.8"
          />
        )),
      )}

      {/* 風向小符號 */}
      <g className={s.windIcon} transform="translate(120 56)">
        <circle className={s.compass} cx="5" cy="5" r="5" />
        <path className={s.needle} d="M5 1.2L6.8 5.6L5 4.8L3.2 5.6Z" transform="rotate(40 5 5)" />
      </g>
      <text className={s.tick} x="125" y="70" textAnchor="middle">東北風</text>

      {/* 放大鏡:鏡片內是雲與太陽 */}
      <g className={s.lens}>
        <circle className={s.lensFill} cx="134" cy="66" r="14" />
        <g clipPath="url(#wl-lens)">
          <circle className={s.sunGlow} cx="140" cy="60" r="9" />
          <circle fill="url(#wl-sun)" cx="140" cy="60" r="5.2" />
          <g className={s.cloud}>
            <path d="M121 74a4.4 4.4 0 0 1 .8-8.7a6 6 0 0 1 11.4-1.2a5 5 0 0 1 6.3 4.8a4 4 0 0 1-1 5.1Z" />
          </g>
        </g>
        <circle className={s.rim} cx="134" cy="66" r="14" />
        <path className={s.shine} d="M124.6 60a11 11 0 0 1 6-5" />
        <path className={s.handle} d="M144.2 76.2L152.5 84.5" />
      </g>
    </svg>
  )
}

export default function Cover({ children }: CoverProps) {
  return (
    <div className={s.cover}>
      <Scene />
      <div className={s.body} aria-hidden="true">
        <p className={s.kicker}>國中</p>
        <p className={s.title}>天氣偵探社</p>
        <p className={s.sub}>用資料預測明天</p>
        <ul className={s.tags}>
          <li>讀資料</li>
          <li>找規律</li>
          <li>做預測</li>
        </ul>
      </div>
      {children}
    </div>
  )
}
