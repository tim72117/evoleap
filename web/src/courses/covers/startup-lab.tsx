import type { CoverProps } from '.'
import s from './startup-lab.module.css'

// 「校園創業實驗室」封面(高中・商業與創業):左文字、右插圖(便利貼牆 + 路線圖 + 打勾訂單 + 校園攤位)。
// 純示意圖形,不用真實品牌;自己排版(不用 PosterCover)。插圖 viewBox 100×88。

const NOTES = [
  { x: 4, y: 5, r: -5, c: s.n1 },
  { x: 19, y: 4, r: 4, c: s.n2 },
  { x: 34, y: 6, r: -3, c: s.n3 },
  { x: 8, y: 20, r: 3, c: s.n2 },
  { x: 24, y: 21, r: -6, c: s.n3 },
  { x: 38, y: 20, r: 5, c: s.n1 },
]

const STEPS = [
  { x: 8, t: '點子' },
  { x: 33, t: '訪談' },
  { x: 58, t: '原型' },
  { x: 83, t: '客人' },
]

function Scene() {
  return (
    <svg className={s.scene} viewBox="0 0 100 88" role="presentation">
      {/* 便利貼牆 */}
      <rect className={s.board} x="0" y="0" width="52" height="36" rx="3" />
      {NOTES.map((n, i) => (
        <g key={i} transform={`rotate(${n.r} ${n.x + 5.5} ${n.y + 5.5})`}>
          <rect className={n.c} x={n.x} y={n.y} width="11" height="11" rx="0.8" />
          <path className={s.line} d={`M${n.x + 2} ${n.y + 4}h7M${n.x + 2} ${n.y + 7}h5`} />
        </g>
      ))}
      <circle className={s.pin} cx="26" cy="2.4" r="1.3" />

      {/* 打勾的訂單 */}
      <g className={s.order}>
        <rect className={s.paper} x="60" y="3" width="36" height="31" rx="3" />
        <path className={s.line2} d="M65 11h14M65 17h20M65 23h12" />
        <circle className={s.badge} cx="85" cy="25" r="7.5" />
        <path className={s.check} d="M81.3 25.3l2.8 2.9 5-5.6" />
      </g>

      {/* 路線圖:點子 → 訪談 → 原型 → 第一位客人 */}
      <path className={s.route} d="M8 47H83" />
      {STEPS.map((p, i) => (
        <g key={p.t}>
          <circle className={i === 3 ? s.stopHi : s.stop} cx={p.x} cy="47" r={i === 3 ? 3.6 : 2.8} />
          <text className={s.stepText} x={p.x} y="55" textAnchor="middle">{p.t}</text>
        </g>
      ))}

      {/* 校園攤位 */}
      <g className={s.stall}>
        <path className={s.post} d="M8 62v26M92 62v26" />
        <path className={s.awnA} d="M4 60h92l-5 9H9Z" />
        <path className={s.awnB} d="M17.3 60h15.3l-1.2 9H18.5ZM47.9 60h15.3l-.6 9H48.5ZM78.5 60h12l-1.5 9H78.2Z" />
        <rect className={s.counter} x="6" y="76" width="88" height="12" rx="1.5" />
        {/* 商品:杯子、小袋、盒 */}
        <path className={s.cup} d="M20 76l1.4-8h8.2l1.4 8Z" />
        <rect className={s.lid} x="20.6" y="66.2" width="10" height="2" rx="0.8" />
        <rect className={s.bag} x="40" y="68" width="10" height="8" rx="1" />
        <path className={s.bagTop} d="M40 68l5-3 5 3" />
        <rect className={s.box} x="56" y="70" width="9" height="6" rx="0.8" />
        <rect className={s.box2} x="58" y="66" width="9" height="5" rx="0.8" />
        {/* 價牌 */}
        <g className={s.tagG}>
          <path className={s.tagBody} d="M72 66h13l2.5 4-2.5 4H72Z" />
          <text className={s.tagText} x="78" y="71.6" textAnchor="middle">$30</text>
        </g>
      </g>
    </svg>
  )
}

export default function Cover({ children }: CoverProps) {
  return (
    <div className={s.cover}>
      <Scene />
      <div className={s.body} aria-hidden="true">
        <p className={s.kicker}>高中</p>
        <p className={s.title}>校園創業實驗室</p>
        <p className={s.sub}>從點子到第一位客人</p>
        <ul className={s.tags}>
          <li>訪談</li>
          <li>原型</li>
          <li>開賣</li>
        </ul>
      </div>
      {children}
    </div>
  )
}
