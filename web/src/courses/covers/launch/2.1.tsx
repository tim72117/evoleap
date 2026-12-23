import { PosterCover } from '../../PosterCover'
import type { CoverProps } from '..'
import s from './2.1.module.css'

// 「建立帳號與專案」封面:左邊終端機(AI)用虛線連到右邊的雲,線中間一把鑰匙(授權);
// 雲旁邊是專案卡(勾=建好了),雲裡有一張小卡片代表帳單。
// 插圖 viewBox 160×90。PosterCover 的小標、大標、標籤貼著底部排(小標約在 y≥39),
// 整張插圖收在 y≈8–36 的上方空白區,不和文字重疊。純 SVG + CSS,自繪,沒有任何公司標誌。
function Scene() {
  return (
    <svg className={s.scene} viewBox="0 0 160 90" preserveAspectRatio="xMidYMin meet" role="presentation">
      {/* 終端機(AI 在這裡) */}
      <rect className={s.term} x="6" y="12" width="30" height="22" rx="3" />
      <path className={s.prompt} d="M12 20l4 3-4 3M19 27h8" />
      <text className={s.label} x="21" y="9" textAnchor="middle">AI</text>

      {/* 連線 + 鑰匙 */}
      <path className={s.link} d="M38 23H84" />
      <circle className={s.keyBg} cx="60" cy="23" r="7" />
      <circle className={s.key} cx="57.500" cy="23" r="2.300" />
      <path className={s.key} d="M59.800 23H65M63 23v2.500M65 23v2" />

      {/* 雲端 */}
      <path className={s.cloud} d="M88 34C80 34 80 22 88 22C88 12 104 10 108 18C116 15 122 23 118 29C121 32 119 34 115 34Z" />
      <rect className={s.card} x="97" y="24" width="12" height="8" rx="1.500" />
      <path className={s.cardLine} d="M97 27h12M99.500 30h3" />

      {/* 專案卡 */}
      <path className={s.link} d="M119 23H126" />
      <rect className={s.proj} x="126" y="13" width="28" height="21" rx="3" />
      <path className={s.tab} d="M126 17h9" />
      <circle className={s.ok} cx="140" cy="26" r="4.500" />
      <path className={s.tick} d="M137.800 26l1.600 1.600 3-3.200" />
      <text className={s.label} x="140" y="9" textAnchor="middle">專案</text>
    </svg>
  )
}

export default function Cover(p: CoverProps) {
  return (
    <PosterCover
      {...p}
      kicker="建立帳號與專案"
      head="帳號你申請，專案交給 AI"
      highlight="交給 AI"
      words={['申請雲端帳號', 'AI 連入雲端', '建立專案']}
      layout="stack"
      tone="dark"
      hue={0}
      vars={{ '--bg': '#0d1b2a', '--fg': '#eef3f8', '--hl': '#3ddc97' }}
      art={<Scene />}
    />
  )
}
