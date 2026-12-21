import { PosterCover } from '../../PosterCover'
import type { CoverProps } from '..'
import s from './1.2.module.css'

// 「準備工具:安裝 AI 程式助手並設定權限」封面:中間一面大盾牌(先問過你),
// 兩側是拒絕與允許兩顆大按鈕,強調拒絕。
// 背景插圖 viewBox 160×66;文字在下方,所以圖放上半部。純 SVG + CSS,自繪,不用外部圖檔。

function Scene() {
  return (
    <svg className={s.scene} viewBox="0 0 160 66" role="presentation">
      {/* 拒絕 */}
      <g className={s.deny}>
        <circle className={s.denyDot} cx="30" cy="33" r="17" />
        <path className={s.mark} d="M23.500 26.500l13 13M36.500 26.500l-13 13" />
      </g>

      {/* 盾牌 + 問號 */}
      <g className={s.shield}>
        <path className={s.shieldBody} d="M80 1l27 10v19c0 17-11 28-27 35-16-7-27-18-27-35V11Z" />
        <path className={s.ask} d="M71 23c0-6 4-9 9.500-9s9 3.500 9 8.500c0 6.500-9 7-9 15" />
        <circle className={s.askDot} cx="80.500" cy="49" r="4" />
      </g>

      {/* 允許 */}
      <circle className={s.allowDot} cx="130" cy="33" r="15" />
      <path className={s.allowMark} d="M122.500 33.500l5.500 5.500 10-11" />
    </svg>
  )
}

export default function Cover(p: CoverProps) {
  return (
    <PosterCover
      {...p}
      kicker="準備工具"
      head="AI 動檔案前，先問過你"
      highlight="先問過你"
      words={[]}
      layout="stack"
      tone="dark"
      hue={0}
      vars={{ '--bg': '#0e2b33', '--fg': '#f2fbfa', '--hl': '#ffd36b' }}
      art={<Scene />}
    />
  )
}
