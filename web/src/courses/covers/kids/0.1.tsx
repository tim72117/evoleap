import { PosterCover } from '../../PosterCover'
import type { CoverProps } from '..'
import s from './0.1.module.css'

// 背景:左邊是笑臉的網頁(正面),中間一個翻面箭頭,右邊翻到背面——
// 背面是一塊一塊彩色積木,每塊都掛著名字牌。viewBox 160×45,收在封面上方空白區。
const BLOCKS = [
  { x: 108, y: 8, w: 40, h: 8, c: 'b1' },
  { x: 108, y: 19, w: 18, h: 10, c: 'b2' },
  { x: 130, y: 19, w: 18, h: 10, c: 'b3' },
  { x: 108, y: 32, w: 40, h: 6, c: 'b4' },
]

function Art() {
  return (
    <svg className={s.art} viewBox="0 0 160 45" role="presentation">
      <g className={s.cloud}>
        <ellipse cx="22" cy="8" rx="9" ry="4" />
        <circle cx="17" cy="6" r="3.5" />
        <circle cx="26" cy="5.5" r="4" />
      </g>
      <g className={s.cloud2}>
        <ellipse cx="86" cy="38" rx="7" ry="3" />
        <circle cx="83" cy="36.5" r="3" />
        <circle cx="90" cy="36" r="3.4" />
      </g>
      {/* 正面:笑臉網頁 */}
      <g className={s.front}>
        <rect className={s.card} x="22" y="6" width="44" height="34" rx="7" />
        <rect className={s.bar} x="22" y="6" width="44" height="7" rx="3.5" />
        <circle className={s.dot} cx="28" cy="9.5" r="1.3" />
        <circle className={s.dot} cx="33" cy="9.5" r="1.3" />
        <circle className={s.eye} cx="37" cy="24" r="2.4" />
        <circle className={s.eye} cx="51" cy="24" r="2.4" />
        <path className={s.smile} d="M38 30 Q44 36 50 30" />
        <circle className={s.cheek} cx="33" cy="29" r="2.2" />
        <circle className={s.cheek} cx="55" cy="29" r="2.2" />
      </g>
      {/* 翻面箭頭 */}
      <g className={s.flip}>
        <path className={s.arrow} d="M70 14 Q86 -2 102 14" />
        <path className={s.arrow} d="M96 10 L102 14 L95 17" />
      </g>
      {/* 背面:積木 + 名字牌 */}
      <rect className={s.back} x="102" y="3" width="52" height="40" rx="7" />
      {BLOCKS.map((b, i) => (
        <g key={i}>
          <rect className={`${s.block} ${s[b.c]}`} x={b.x} y={b.y} width={b.w} height={b.h} rx="3" />
          <rect className={s.tag} x={b.x + 2} y={b.y + b.h / 2 - 1.4} width={Math.min(12, b.w - 6)} height="2.8" rx="1.4" />
        </g>
      ))}
      <path className={`${s.star} ${s.s1}`} d="M156 6 l1.2 2.6 2.8 .3 -2.1 1.9 .6 2.8 -2.5 -1.4 -2.5 1.4 .6 -2.8 -2.1 -1.9 2.8 -.3z" />
      <path className={`${s.star} ${s.s2}`} d="M72 36 l1 2.1 2.3 .3 -1.7 1.6 .5 2.3 -2.1 -1.2 -2.1 1.2 .5 -2.3 -1.7 -1.6 2.3 -.3z" />
    </svg>
  )
}

export default function Cover(p: CoverProps) {
  return (
    <PosterCover
      {...p}
      art={<Art />}
      head="翻到網頁的背面"
      highlight="背面"
      words={['積木', '名字', '一塊一塊']}
      layout="stack"
      tone="paper"
      hue={0}
      vars={{ '--bg': '#ffe58a', '--fg': '#3b2a1a', '--hl': '#ff5a3c' }}
    />
  )
}
