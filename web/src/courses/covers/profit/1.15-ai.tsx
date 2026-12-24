import { PosterCover } from '../../PosterCover'
import type { CoverProps } from '..'
import s from './1.15-ai.module.css'

// 「旅行照片，AI 幫你寫成遊記」封面:左邊手機相簿(滿滿的旅行照片)→ 右邊 tripace 文章編輯器(一篇排好的遊記)。
// 插圖 viewBox 160×90,只用上方約 2/3,下面留給大標。純 SVG + CSS,自繪,照片都是色塊插圖。

function Scene() {
  return (
    <svg className={s.scene} viewBox="0 0 160 90" preserveAspectRatio="xMidYMin meet" role="presentation">
      {/* 手機相簿 */}
      <rect className={s.phone} x="12" y="3" width="42" height="62" rx="6" />
      <rect className={s.screen} x="15" y="6" width="36" height="56" rx="4" />
      <rect className={s.notch} x="27" y="7.500" width="12" height="2.200" rx="1.100" />
      <g>
      <rect x="19.0" y="14.0" width="8.4" height="8.4" rx="1.2" fill="#e8553d"/><circle cx="24.9" cy="16.5" r="1.5" fill="#ffd9a0"/><path d="M19.0 22.4 L22.4 18.2 L24.9 20.7 L27.4 19.0 V22.4Z" fill="#ffd9a0" opacity=".55"/>
      <rect x="28.8" y="14.0" width="8.4" height="8.4" rx="1.2" fill="#2f9d7a"/><circle cx="34.7" cy="16.5" r="1.5" fill="#d8f5e6"/><path d="M28.8 22.4 L32.2 18.2 L34.7 20.7 L37.2 19.0 V22.4Z" fill="#d8f5e6" opacity=".55"/>
      <rect x="38.6" y="14.0" width="8.4" height="8.4" rx="1.2" fill="#d9892b"/><circle cx="44.5" cy="16.5" r="1.5" fill="#fff0c8"/><path d="M38.6 22.4 L42.0 18.2 L44.5 20.7 L47.0 19.0 V22.4Z" fill="#fff0c8" opacity=".55"/>
      <rect x="19.0" y="23.8" width="8.4" height="8.4" rx="1.2" fill="#2f6fb0"/><circle cx="24.9" cy="26.3" r="1.5" fill="#cfe6ff"/><path d="M19.0 32.2 L22.4 28.0 L24.9 30.5 L27.4 28.8 V32.2Z" fill="#cfe6ff" opacity=".55"/>
      <rect x="28.8" y="23.8" width="8.4" height="8.4" rx="1.2" fill="#8a4fb0"/><circle cx="34.7" cy="26.3" r="1.5" fill="#ecd9ff"/><path d="M28.8 32.2 L32.2 28.0 L34.7 30.5 L37.2 28.8 V32.2Z" fill="#ecd9ff" opacity=".55"/>
      <rect x="38.6" y="23.8" width="8.4" height="8.4" rx="1.2" fill="#c0423d"/><circle cx="44.5" cy="26.3" r="1.5" fill="#ffe0d6"/><path d="M38.6 32.2 L42.0 28.0 L44.5 30.5 L47.0 28.8 V32.2Z" fill="#ffe0d6" opacity=".55"/>
      <rect x="19.0" y="33.6" width="8.4" height="8.4" rx="1.2" fill="#2f9d7a"/><circle cx="24.9" cy="36.1" r="1.5" fill="#d8f5e6"/><path d="M19.0 42.0 L22.4 37.8 L24.9 40.3 L27.4 38.6 V42.0Z" fill="#d8f5e6" opacity=".55"/>
      <rect x="28.8" y="33.6" width="8.4" height="8.4" rx="1.2" fill="#d9892b"/><circle cx="34.7" cy="36.1" r="1.5" fill="#fff0c8"/><path d="M28.8 42.0 L32.2 37.8 L34.7 40.3 L37.2 38.6 V42.0Z" fill="#fff0c8" opacity=".55"/>
      <rect x="38.6" y="33.6" width="8.4" height="8.4" rx="1.2" fill="#e8553d"/><circle cx="44.5" cy="36.1" r="1.5" fill="#ffd9a0"/><path d="M38.6 42.0 L42.0 37.8 L44.5 40.3 L47.0 38.6 V42.0Z" fill="#ffd9a0" opacity=".55"/>
      <rect x="19.0" y="43.4" width="8.4" height="8.4" rx="1.2" fill="#8a4fb0"/><circle cx="24.9" cy="45.9" r="1.5" fill="#ecd9ff"/><path d="M19.0 51.8 L22.4 47.6 L24.9 50.1 L27.4 48.4 V51.8Z" fill="#ecd9ff" opacity=".55"/>
      <rect x="28.8" y="43.4" width="8.4" height="8.4" rx="1.2" fill="#c0423d"/><circle cx="34.7" cy="45.9" r="1.5" fill="#ffe0d6"/><path d="M28.8 51.8 L32.2 47.6 L34.7 50.1 L37.2 48.4 V51.8Z" fill="#ffe0d6" opacity=".55"/>
      <rect x="38.6" y="43.4" width="8.4" height="8.4" rx="1.2" fill="#2f6fb0"/><circle cx="44.5" cy="45.9" r="1.5" fill="#cfe6ff"/><path d="M38.6 51.8 L42.0 47.6 L44.5 50.1 L47.0 48.4 V51.8Z" fill="#cfe6ff" opacity=".55"/>
      <rect x="19.0" y="53.2" width="8.4" height="8.4" rx="1.2" fill="#d9892b"/><circle cx="24.9" cy="55.7" r="1.5" fill="#fff0c8"/><path d="M19.0 61.6 L22.4 57.4 L24.9 59.9 L27.4 58.2 V61.6Z" fill="#fff0c8" opacity=".55"/>
      <rect x="28.8" y="53.2" width="8.4" height="8.4" rx="1.2" fill="#e8553d"/><circle cx="34.7" cy="55.7" r="1.5" fill="#ffd9a0"/><path d="M28.8 61.6 L32.2 57.4 L34.7 59.9 L37.2 58.2 V61.6Z" fill="#ffd9a0" opacity=".55"/>
      <rect x="38.6" y="53.2" width="8.4" height="8.4" rx="1.2" fill="#2f9d7a"/><circle cx="44.5" cy="55.7" r="1.5" fill="#d8f5e6"/><path d="M38.6 61.6 L42.0 57.4 L44.5 59.9 L47.0 58.2 V61.6Z" fill="#d8f5e6" opacity=".55"/>
      </g>

      {/* AI 把照片整理成文章 */}
      <circle className={s.glow} cx="80" cy="30" r="12" />
      <path className={s.spark} d="M80 22l2.200 5.800L88 30l-5.800 2.200L80 38l-2.200-5.800L72 30l5.800-2.200Z" />
      <path className={s.flow} d="M58 30h8m-3-3.500 3.500 3.500-3.500 3.500" />
      <path className={s.flow} d="M94 30h6m-3-3.500 3.500 3.500-3.500 3.500" />

      {/* tripace 文章編輯器 */}
      <rect className={s.editor} x="104" y="6" width="50" height="56" rx="4" />
      <rect className={s.bar} x="105" y="7" width="48" height="7" rx="3" />
      <circle className={s.dot} cx="109" cy="10.500" r="1.300" />
      <circle className={s.dot} cx="113.500" cy="10.500" r="1.300" />
      <rect className={s.hero} x="108" y="17" width="42" height="18" rx="2" />
      <circle className={s.sun} cx="141" cy="22.500" r="3" />
      <path className={s.hill} d="M108 35l12-10 10 7 8-5 12 8Z" />
      <rect className={s.titleLine} x="108" y="39" width="34" height="3.200" rx="1.600" />
      <rect className={s.textLine} x="108" y="45" width="42" height="2.400" rx="1.200" />
      <rect className={s.textLine} x="108" y="50" width="30" height="2.400" rx="1.200" />
      <rect className={s.chip} x="136" y="53" width="15" height="6" rx="3" />
      <text className={s.chipText} x="143.500" y="57.400" textAnchor="middle">遊記</text>

      {/* 文章裡放連結,有人買就有佣金:浮出的金幣與 +$ 徽章 */}
      <circle className={s.coinGlow} cx="96" cy="58" r="11" />
      <circle className={s.coin} cx="96" cy="58" r="8" />
      <circle className={s.coinRim} cx="96" cy="58" r="5.800" />
      <text className={s.coinText} x="96" y="61.300" textAnchor="middle">$</text>
      <rect className={s.plus} x="101" y="44" width="15" height="7" rx="3.500" />
      <text className={s.plusText} x="108.500" y="49" textAnchor="middle">+佣金</text>
    </svg>
  )
}

export default function Cover(p: CoverProps) {
  return (
    <PosterCover
      {...p}
      head="AI 寫遊記，順便賺佣金"
      highlight="賺佣金"
      words={[]}
      layout="stack"
      tone="dark"
      hue={20}
      vars={{ '--bg': '#2a1f1b', '--fg': '#f7efe6', '--hl': '#ffb26b' }}
      art={<Scene />}
    />
  )
}
