import type { JSX } from 'react'

// 課前封面的內建插圖。只用圖形、不放字;顏色讀 --cv-*(LessonCover.module.css),viewBox 480×360。

const CARD = 'var(--cv-card)'
const LINE = 'var(--cv-line)'
const SOFT = 'var(--cv-soft)'
const ACC = 'var(--cv-accent)'
const TINT = 'var(--cv-tint)'
const WARM = 'var(--cv-warm)'
const CAT = 'var(--cv-cat)'
const CAT_DARK = 'var(--cv-cat-dark)'
const INK = 'var(--cv-ink)'

const Bar = ({ x, y, w, h = 7, color = SOFT }: { x: number; y: number; w: number; h?: number; color?: string }) => <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={color} />

/** 連線:從上方節點底部垂直下來再橫過去 */
const link = (x1: number, y1: number, x2: number, y2: number) => `M${x1} ${y1} V${(y1 + y2) / 2} H${x2} V${y2}`

/** 網頁是一棵樹:小花(橘貓)坐在左下,右邊一棵由整個網頁長出名片盒、圖片、文字、按鈕的樹 */
function KidsTree(): JSX.Element {
  return (
    <svg viewBox="0 0 480 360" role="presentation" aria-hidden="true">
      {/* 樹的連線 */}
      <g fill="none" stroke={LINE} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
        <path d={link(300, 66, 232, 128)} />
        <path d={link(300, 66, 400, 128)} />
        <path d={link(232, 176, 188, 240)} />
        <path d={link(232, 176, 276, 240)} />
      </g>
      {/* 樹根:整個網頁(小視窗) */}
      <rect x="248" y="22" width="104" height="44" rx="12" fill={ACC} />
      <circle cx="264" cy="38" r="3.4" fill={WARM} />
      <circle cx="276" cy="38" r="3.4" fill="#fff" opacity="0.6" />
      <circle cx="288" cy="38" r="3.4" fill="#fff" opacity="0.6" />
      <Bar x={262} y={51} w={76} h={6} color="#fff" />
      {/* 名片盒 */}
      <rect x="170" y="128" width="124" height="48" rx="12" fill={TINT} stroke={ACC} strokeWidth="3" />
      <rect x="186" y="143" width="34" height="18" rx="5" fill={WARM} />
      <Bar x={228} y={146} w={52} h={6} color={ACC} />
      <Bar x={228} y={158} w={36} h={5} color={SOFT} />
      {/* 按鈕 */}
      <rect x="348" y="128" width="104" height="48" rx="24" fill={ACC} />
      <circle cx="376" cy="152" r="9" fill="#fff" opacity="0.9" />
      <Bar x={394} y={147} w={42} h={10} color="#fff" />
      {/* 圖片(葉子) */}
      <rect x="140" y="240" width="96" height="70" rx="12" fill={CARD} stroke={LINE} strokeWidth="3" />
      <circle cx="166" cy="262" r="8" fill={WARM} />
      <path d="M148 302 l24 -26 l18 18 l12 -12 l26 20z" fill={ACC} opacity="0.85" />
      {/* 文字(葉子) */}
      <rect x="248" y="240" width="96" height="70" rx="12" fill={CARD} stroke={LINE} strokeWidth="3" />
      <Bar x={262} y={256} w={68} h={8} color={ACC} />
      <Bar x={262} y={274} w={68} h={7} color={SOFT} />
      <Bar x={262} y={290} w={44} h={7} color={SOFT} />
      {/* 地面 */}
      <ellipse cx="86" cy="330" rx="78" ry="12" fill={SOFT} opacity="0.55" />
      {/* 小花:橘貓,側身坐著,尾巴捲在身旁 */}
      <path d="M26 322 C -4 318 -2 272 30 266 C 20 284 36 300 52 308 Z" fill={CAT} />
      <path d="M26 322 C 6 318 8 288 28 276" fill="none" stroke={CAT_DARK} strokeWidth="5" strokeLinecap="round" opacity="0.55" />
      <path d="M40 330 C 24 290 44 238 90 232 C 138 232 156 286 140 330Z" fill={CAT} />
      <path d="M62 250 l4 22 M80 246 l2 26 M98 248 l-1 24" stroke={CAT_DARK} strokeWidth="5" strokeLinecap="round" opacity="0.5" />
      <ellipse cx="116" cy="326" rx="26" ry="9" fill={CAT} />
      <ellipse cx="62" cy="326" rx="22" ry="8" fill={CAT} />
      <ellipse cx="116" cy="304" rx="22" ry="30" fill="#fff" opacity="0.88" />
      {/* 頭 */}
      <path d="M62 196 l6 -34 l24 18 Z" fill={CAT} />
      <path d="M138 196 l-6 -34 l-24 18 Z" fill={CAT} />
      <path d="M71 180 l3 -12 l9 7z" fill="#f3b3a4" />
      <path d="M129 180 l-3 -12 l-9 7z" fill="#f3b3a4" />
      <ellipse cx="100" cy="206" rx="46" ry="38" fill={CAT} />
      <path d="M92 172 v12 M100 170 v14 M108 172 v12" stroke={CAT_DARK} strokeWidth="4" strokeLinecap="round" opacity="0.55" />
      <ellipse cx="100" cy="220" rx="18" ry="13" fill="#fff" opacity="0.9" />
      <ellipse cx="84" cy="203" rx="6" ry="7.5" fill={INK} />
      <ellipse cx="116" cy="203" rx="6" ry="7.5" fill={INK} />
      <circle cx="86" cy="200" r="2.2" fill="#fff" />
      <circle cx="118" cy="200" r="2.2" fill="#fff" />
      <path d="M95 214 h10 l-5 6z" fill="#e58a8a" />
      <path d="M100 220 v4 M100 224 q-6 6 -12 2 M100 224 q6 6 12 2" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M66 214 h-18 M66 222 l-16 5 M134 214 h18 M134 222 l16 5" stroke={INK} strokeWidth="1.8" strokeLinecap="round" opacity="0.5" />
      {/* 兩隻小爪子搭著往樹看 */}
      <ellipse cx="148" cy="262" rx="9" ry="7" fill="#fff" opacity="0.9" />
    </svg>
  )
}

export const COVER_ART: Record<string, () => JSX.Element> = { 'kids-tree': KidsTree }
