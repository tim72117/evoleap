import { bearSvg, faceSvg, FUR, OVERALL } from '../../../live/actors/bobo/art'
import type { CoverProps } from '..'
import s from './1.module.css'

// 「使用 evoleap 製作自己的動畫」封面:編輯器的意象——預覽畫面裡是小熊波波(直接用 bobo 演員的 SVG),
// 右邊是旁白、演員、動作三張卡,下面一條時間軸。插圖 viewBox 160×56 放上半部,文字在下半部,兩者不重疊。
// 左上角留給「草稿」標籤。

// 小熊:穿吊帶褲、笑臉、右手舉起來打招呼(只改字串,不動演員本身)
const BEAR = bearSvg()
  .replace('<g class="bb-head">', '<g class="bb-head" transform="translate(0 -330)">')
  .replace('<g class="bb-clothes"></g>', `<g class="bb-clothes">${OVERALL}</g>`)
  .replace('<g class="bb-face"></g>', `<g class="bb-face">${faceSvg('happy', { blink: false, talk: false, film: 0, foam: 0, lick: 0, chew: 0 })}</g>`)
  .replace('class="bb-armRpos" transform="translate(96 -228)"', 'class="bb-armRpos" transform="translate(96 -228) rotate(-138)"')

const CARDS = [
  { label: '旁白', cls: s.voice },
  { label: '演員', cls: s.actor },
  { label: '動作', cls: s.action },
]

const TRACKS = [
  { y: 46.2, cls: s.voice, clips: [[22, 30], [55, 22], [80, 40]] },
  { y: 49.6, cls: s.actor, clips: [[22, 62], [88, 46]] },
  { y: 53, cls: s.action, clips: [[34, 14], [66, 18], [104, 12], [124, 24]] },
]

function Scene() {
  return (
    <svg className={s.scene} viewBox="0 0 160 57" role="presentation" style={{ '--bb-fur': FUR } as React.CSSProperties}>
      {/* 預覽畫面 */}
      <rect className={s.win} x="29" y="1" width="80" height="41" rx="3" />
      <circle className={s.dot} cx="33" cy="3.8" r="1" />
      <circle className={s.dot} cx="36.2" cy="3.8" r="1" />
      <circle className={s.dot} cx="39.4" cy="3.8" r="1" />
      <rect className={s.sky} x="30.5" y="6.5" width="77" height="34" rx="2" />
      <circle className={s.sun} cx="96" cy="14" r="4" />
      <path className={s.grass} d="M30.5 34C50 29 70 36 107.5 31V38.5a2 2 0 0 1-2 2H32.5a2 2 0 0 1-2-2Z" />
      <g transform="translate(64 38.5) scale(0.066)">
        <g className={s.bob} dangerouslySetInnerHTML={{ __html: BEAR }} />
      </g>
      <rect className={s.bubble} x="78" y="19" width="24" height="10" rx="4" />
      <path className={s.bubble} d="M80 26l-4 4 8-2Z" />
      <text className={s.bubbleText} x="90" y="25.8" textAnchor="middle">你好！</text>

      {/* AI 在幫忙:預覽左下角的小標記 */}
      <rect className={s.ai} x="33" y="30" width="19" height="8.5" rx="4.25" />
      <path className={s.aiSpark} d="M38 31.6l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8Z" />
      <text className={s.aiText} x="46" y="36.2" textAnchor="middle">AI</text>

      {/* 旁白、演員、動作 */}
      {CARDS.map((c, i) => (
        <g key={c.label} transform={`translate(113 ${1 + i * 14})`}>
          <rect className={s.card} width="39" height="12" rx="2.5" />
          <rect className={c.cls} x="3" y="3" width="6" height="6" rx="1.5" />
          <text className={s.cardText} x="12" y="8">{c.label}</text>
          <path className={s.line} d="M25 5h10M25 8h7" />
        </g>
      ))}

      {/* 時間軸 */}
      <path className={s.play} d="M11 46.8v6l5-3Z" />
      {TRACKS.map((t) => t.clips.map(([x, w]) => <rect key={`${t.y}-${x}`} className={t.cls} x={x} y={t.y} width={w} height="2.4" rx="1.2" />))}
      <path className={s.head} d="M62 45v11.5" />
    </svg>
  )
}

export default function Cover({ children }: CoverProps) {
  return (
    <div className={s.cover}>
      <Scene />
      <div className={s.body} aria-hidden="true">
        <p className={s.title}>使用 evoleap 製作自己的<em>動畫</em></p>
        <p className={s.sub}>請 AI 寫旁白、排動作，畫面就演出來</p>
      </div>
      {children}
    </div>
  )
}
