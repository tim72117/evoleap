import { SkillBuddy } from '../../coverArt/SkillBuddy'
import { PosterCover } from '../../PosterCover'
import type { CoverProps } from '..'
import s from './2.5.module.css'

// 「瀏覽器開發者工具入門」封面:一個網頁視窗,上面是被檢查框起來的按鈕,下面是開發者工具的 Console 紅色錯誤;
// 右側 AI 指向那一行,說出出錯的位置。錯誤內容照課程腳本(app.js:14 TypeError)。
// 插圖 viewBox 160×90,只用上方約 2/3,下面留給大標。純 SVG + CSS,自繪,不用任何官方標誌。

function Scene() {
  return (
    <svg className={s.scene} viewBox="0 0 160 90" preserveAspectRatio="xMidYMin meet" role="presentation">
      {/* 網頁視窗 */}
      <rect className={s.page} x="6" y="5" width="108" height="57" rx="4" />
      <path className={s.bar} d="M6 13V9a4 4 0 0 1 4-4h100a4 4 0 0 1 4 4v4Z" />
      <circle cx="11" cy="9" r="1.400" fill="#ff6b61" />
      <circle cx="16" cy="9" r="1.400" fill="#ffc247" />
      <circle cx="21" cy="9" r="1.400" fill="#4cd070" />
      <rect className={s.line} x="13" y="17" width="34" height="4" rx="2" />
      <rect className={s.line} x="13" y="24" width="24" height="3" rx="1.500" />

      {/* 被檢查的按鈕 */}
      <rect className={s.button} x="68" y="21" width="36" height="10" rx="5" />
      <rect className={s.buttonText} x="78" y="24.500" width="16" height="3" rx="1.500" />
      <rect className={s.inspect} x="65" y="18.500" width="42" height="15" rx="1.500" />
      <rect className={s.tag} x="65" y="13.500" width="20" height="6" rx="1" />
      <text className={s.tagText} x="75" y="18" textAnchor="middle">button</text>

      {/* 開發者工具:Console */}
      <path className={s.tools} d="M6 36h108v22a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4Z" />
      <text className={s.tab} x="11" y="43">Console</text>
      <path className={s.underline} d="M11 45.500h24" />
      <rect className={s.errorRow} x="6" y="48" width="108" height="11" />
      <circle className={s.errorDot} cx="14" cy="53.500" r="3.600" />
      <path className={s.cross} d="M12.400 51.900l3.200 3.200M15.600 51.900l-3.200 3.200" />
      <text className={s.error} x="21" y="55.700">TypeError · app.js:14</text>

      {/* AI:指向錯誤列 */}
      <path className={s.link} d="M126 46C122 53 120 53.500 116 53.500" />
      <path className={s.arrow} d="M119.500 49.500l-5 4 5 4" />
      <g transform="translate(137 45) scale(0.6) translate(-80 -39)">
        <SkillBuddy />
      </g>
      <g className={s.bubble}>
        <path className={s.say} d="M122 5h30a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4h-12l-4 4-4-4h-10a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4Z" />
        <text className={s.sayText} x="137" y="15.700" textAnchor="middle">找到了</text>
      </g>
    </svg>
  )
}

export default function Cover(p: CoverProps) {
  return (
    <PosterCover
      {...p}
      head="按鈕沒反應，錯在哪？"
      highlight="錯在哪"
      words={[]}
      layout="stack"
      tone="dark"
      hue={0}
      vars={{ '--bg': '#173a63', '--fg': '#f5f9ff', '--hl': '#ffd36b' }}
      art={<Scene />}
    />
  )
}
