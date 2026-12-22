import { SkillBuddy } from '../../coverArt/SkillBuddy'
import { PosterCover } from '../../PosterCover'
import type { CoverProps } from '..'
import s from './1.6-ai.module.css'

// 「自動更新粉絲專頁（用 AI 完成）」封面:由左到右一條流程 —— AI 起草的貼文草稿 → 人的手按下大大的「核准」
// → 排定時間 → 已發布。插圖 viewBox 160×90,只用上方約 2/3,下面留給大標。純 SVG + CSS,自繪,不用任何平台標誌。

function Scene() {
  return (
    <svg className={s.scene} viewBox="0 0 160 90" preserveAspectRatio="xMidYMin meet" role="presentation">
      {/* 貼文草稿卡 */}
      <rect className={s.card} x="28" y="6" width="52" height="56" rx="4" />
      <circle className={s.avatar} cx="36" cy="14" r="4" />
      <rect className={s.line} x="43" y="12.500" width="16" height="3" rx="1.500" />
      <rect className={s.draftTag} x="61" y="9.500" width="16" height="9" rx="4.500" />
      <text className={s.draftText} x="69" y="16" textAnchor="middle">草稿</text>
      <rect className={s.line} x="32" y="22" width="44" height="3" rx="1.500" />
      <rect className={s.line} x="32" y="28" width="32" height="3" rx="1.500" />
      {/* 貼文配圖:可頌 */}
      <rect className={s.photo} x="32" y="35" width="44" height="23" rx="2.500" />
      <path className={s.bread} d="M40 52C40 42 68 42 68 52C68 55 63 55 61.500 52C58 48.500 50 48.500 46.500 52C45 55 40 55 40 52Z" />
      <path className={s.crust} d="M49 45.500l1.500 4.500M59 45.500l-1.500 4.500" />

      {/* AI:起草的人 */}
      <g transform="translate(17 43) scale(0.66) translate(-80 -39)">
        <SkillBuddy />
      </g>

      <path className={s.flow} d="M82.500 29h5m-3-3.500 3.500 3.500-3.500 3.500" />

      {/* 核准按鈕 + 按下去的手 */}
      <g transform="translate(-2.500 0)">
      <rect className={s.buttonShadow} x="91" y="21" width="37" height="20" rx="10" />
      <rect className={s.button} x="91" y="18" width="37" height="20" rx="10" />
      <path className={s.tick} d="M97 28l3.500 3.500 6-7" />
      <text className={s.buttonText} x="117" y="31.700" textAnchor="middle">核准</text>
      <path className={s.tap} d="M105 41.500l-5 3M107 45l-3 5M121 41.500l5 3" />
      <g className={s.hand}>
        <path
          className={s.skin}
          d="M110.500 39a3 3 0 0 1 6 0v9.500l7.500 1.800c3 .8 4 3 3.500 6l-1 5.700h-15l-6-8c-1.800-2.600 1.200-5 3.500-3l1.500 1.400Z"
        />
        <rect className={s.sleeve} x="110" y="60" width="18" height="6" rx="2" />
      </g>
      </g>

      <g transform="translate(-3 0)">
      <path className={s.flow} d="M129.500 24h4m-3-3.500 3.500 3.500-3.500 3.500" />

      {/* 排程時間 */}
      <circle className={s.clock} cx="146" cy="20" r="11" />
      <path className={s.clockHand} d="M146 13v7l5 3" />

      <path className={s.flow} d="M146 34v7m-3.500-3 3.500 3.500 3.500-3.500" />

      {/* 已發布 */}
      <rect className={s.done} x="132" y="45" width="28" height="13" rx="6.500" />
      <text className={s.doneText} x="146" y="54" textAnchor="middle">已發布</text>
      </g>
    </svg>
  )
}

export default function Cover(p: CoverProps) {
  return (
    <PosterCover
      {...p}
      head="AI 寫貼文，你按核准"
      highlight="你按核准"
      words={[]}
      layout="stack"
      tone="dark"
      hue={0}
      vars={{ '--bg': '#2b2a6b', '--fg': '#f7f6ff', '--hl': '#ffd36b' }}
      art={<Scene />}
    />
  )
}
