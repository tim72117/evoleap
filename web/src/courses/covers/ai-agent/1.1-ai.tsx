import type { CoverProps } from '..'
import s from './1.1-ai.module.css'

// 「做自己的 AI 工具剪片」封面:一句話指令 → 剪輯台(預覽畫面 + 時間軸片段與波形)。
// 版面同 claude-code/12-ai:插圖 viewBox 160×44 放上半部,文字在下半部,兩者不重疊。

const WAVE = [2, 4, 7, 3, 5, 8, 6, 2, 4, 6, 3, 7, 5, 2, 4, 8, 5, 3, 6, 4, 2, 5, 7, 3, 4, 2]

function Scene() {
  return (
    <svg className={s.scene} viewBox="0 0 160 44" role="presentation">
      {/* 一句話指令 */}
      <rect className={s.ask} x="0" y="8" width="50" height="15" rx="6" />
      <text className={s.askText} x="25" y="17.6" textAnchor="middle">剪一支 15 秒</text>
      <circle className={s.bot} cx="9" cy="33" r="6" />
      <path className={s.spark} d="M9 29l1.1 2.9 2.9 1.1-2.9 1.1-1.1 2.9-1.1-2.9-2.9-1.1 2.9-1.1Z" />
      <path className={s.link} d="M18 33C36 33 40 26 58 26" />

      {/* 剪輯台:預覽畫面 */}
      <rect className={s.panel} x="60" y="1" width="100" height="42" rx="4" />
      <rect className={s.screen} x="88" y="4" width="44" height="19" rx="2" />
      <path className={s.hill} d="M88 23l13-10 8 6 9-8 14 12Z" />
      <circle className={s.sun} cx="124" cy="9" r="2.4" />
      <path className={s.play} d="M107 9.5l7 4-7 4Z" />

      {/* 時間軸:三段片段 */}
      <rect className={s.clipA} x="64" y="26" width="30" height="8" rx="1.5" />
      <rect className={s.clipB} x="95.5" y="26" width="22" height="8" rx="1.5" />
      <rect className={s.clipC} x="119" y="26" width="37" height="8" rx="1.5" />
      {/* 波形 */}
      {WAVE.map((h, i) => (
        <rect key={i} className={s.wave} x={64.5 + i * 3.55} y={39 - h / 2.4} width="1.6" height={h / 1.2} rx="0.8" />
      ))}
      {/* 播放頭 */}
      <g className={s.head}>
        <path d="M105 24.5V42" />
        <path d="M102.6 23h4.8l-2.4 3Z" />
      </g>
    </svg>
  )
}

export default function Cover({ children }: CoverProps) {
  return (
    <div className={s.cover}>
      <Scene />
      <div className={s.body} aria-hidden="true">
        <p className={s.title}>一句話，讓 AI 幫你剪片</p>
        <p className={s.sub}>自己做剪片工具，接上 Claude</p>
        <ul className={s.tags}>
          <li>影片剪輯</li>
          <li>MCP</li>
          <li>Claude</li>
        </ul>
      </div>
      {children}
    </div>
  )
}
