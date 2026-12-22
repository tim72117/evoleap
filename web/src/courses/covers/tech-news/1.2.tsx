import { PosterCover } from '../../PosterCover'
import type { CoverProps } from '..'
import s from './1.2.module.css'

// 「Claude Meetings:讓 Claude 進會議幫你記重點」封面:左邊是視訊會議的四格畫面(其中一格是 Claude),
// 右邊是 Claude 記下來的筆記與待辦,中間一條箭頭連起來。插圖 viewBox 160×90,只用上方約 2/3,下面留給大標。純 SVG + CSS,自繪,不用任何平台標誌。

function Scene() {
  return (
    <svg className={s.scene} viewBox="0 0 160 90" preserveAspectRatio="xMidYMin meet" role="presentation">
      {/* 視訊會議視窗 */}
      <rect className={s.win} x="12" y="6" width="84" height="54" rx="4" />
      <rect className={s.tile} x="16" y="10" width="38" height="20" rx="2.500" />
      <rect className={s.tile} x="58" y="10" width="38" height="20" rx="2.500" />
      <rect className={s.tile} x="16" y="33" width="38" height="20" rx="2.500" />
      <rect className={s.tileClaude} x="58" y="33" width="38" height="20" rx="2.500" />
      <circle className={s.a1} cx="35" cy="20" r="5.500" />
      <circle className={s.a2} cx="77" cy="20" r="5.500" />
      <circle className={s.a3} cx="35" cy="43" r="5.500" />
      <circle className={s.a4} cx="77" cy="43" r="6.500" />
      <path className={s.spark} d="M77 37.500l1.400 4.200 4.200 1.400-4.200 1.400-1.400 4.200-1.400-4.200-4.200-1.400 4.200-1.400z" />
      <rect className={s.bar} x="12" y="55" width="84" height="5" rx="2.500" />
      <circle className={s.ctl} cx="38" cy="57.500" r="1.600" />
      <circle className={s.ctl} cx="45" cy="57.500" r="1.600" />
      <circle className={s.ctl} cx="52" cy="57.500" r="1.600" />
      <rect className={s.hang} x="59" y="56" width="8" height="3" rx="1.500" />

      <path className={s.flow} d="M99 33h8m-3-3.500 3.500 3.500-3.500 3.500" />

      {/* 會議筆記與待辦 */}
      <rect className={s.note} x="112" y="6" width="44" height="54" rx="4" />
      <text className={s.noteTitle} x="117" y="15">會議筆記</text>
      <rect className={s.line} x="117" y="19" width="34" height="2.500" rx="1.250" />
      <rect className={s.line} x="117" y="24" width="26" height="2.500" rx="1.250" />
      <rect className={s.divider} x="117" y="30" width="34" height="0.800" />
      <text className={s.todoTitle} x="117" y="37">待辦</text>
      <g>
        <rect className={s.box} x="117" y="40" width="5" height="5" rx="1.200" />
        <path className={s.tick} d="M118 42.500l1.300 1.300 2-2.600" />
        <rect className={s.line} x="125" y="41.200" width="22" height="2.500" rx="1.250" />
        <rect className={s.box} x="117" y="47" width="5" height="5" rx="1.200" />
        <path className={s.tick} d="M118 49.500l1.300 1.300 2-2.600" />
        <rect className={s.line} x="125" y="48.200" width="18" height="2.500" rx="1.250" />
        <rect className={s.boxOpen} x="117" y="54" width="5" height="5" rx="1.200" />
        <rect className={s.line} x="125" y="55.200" width="14" height="2.500" rx="1.250" />
      </g>
    </svg>
  )
}

export default function Cover(p: CoverProps) {
  return (
    <PosterCover
      {...p}
      head="Claude 進會議"
      highlight="進會議"
      words={[]}
      layout="stack"
      tone="dark"
      hue={0}
      vars={{ '--bg': '#262624', '--fg': '#faf9f5', '--hl': '#e8946f' }}
      art={<Scene />}
    />
  )
}
