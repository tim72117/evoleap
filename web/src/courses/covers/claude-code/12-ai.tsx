import type { CoverProps } from '..'
import s from './12-ai.module.css'

// 「用 MCP 連接 Notion」封面:左邊和 AI 對話,右邊 Notion 風格的小資料庫表格(示意圖形,不用真實帳號與商標圖)。
// 自己排版(不用 PosterCover),因為要主標 + 副標兩層。插圖 viewBox 160×44,放上半部;文字在下半部,兩者不重疊。

const ROWS = [
  { name: '登入頁改版', chip: s.done, state: '完成' },
  { name: '付款錯誤回報', chip: s.doing, state: '進行中' },
  { name: '週會行動項目', chip: s.todo, state: '待辦' },
]

function Scene() {
  return (
    <svg className={s.scene} viewBox="0 0 160 44" role="presentation">
      {/* 對話:人提問,AI 回覆 */}
      <rect className={s.ask} x="26" y="4" width="50" height="13" rx="5" />
      <text className={s.askText} x="51" y="12.6" textAnchor="middle">整理本週進度</text>
      <circle className={s.bot} cx="11" cy="31" r="6" />
      <path className={s.spark} d="M11 27l1.1 2.9 2.9 1.1-2.9 1.1-1.1 2.9-1.1-2.9-2.9-1.1 2.9-1.1Z" />
      <rect className={s.reply} x="20" y="24.5" width="50" height="13" rx="5" />
      <text className={s.replyText} x="45" y="33.1" textAnchor="middle">週報寫好了 ✓</text>
      <path className={s.link} d="M71 31C79 31 79 22 87 22" />

      {/* 資料庫表格 */}
      <rect className={s.sheet} x="88" y="3" width="68" height="39" rx="3" />
      <path className={s.grid} d="M88 12h68M88 22h68M88 32h68M129 12v30" />
      <rect className={s.icon} x="92" y="5.4" width="4.2" height="4.2" rx="1" />
      <text className={s.head} x="98.5" y="9.3">任務資料庫</text>
      {ROWS.map((r, i) => (
        <g key={r.name} transform={`translate(0 ${12 + i * 10})`}>
          <text className={s.cell} x="92" y="6.6">{r.name}</text>
          <rect className={r.chip} x="132" y="2" width="21" height="6" rx="1.5" />
          <text className={s.chipText} x="142.5" y="6.4" textAnchor="middle">{r.state}</text>
        </g>
      ))}
    </svg>
  )
}

export default function Cover({ children }: CoverProps) {
  return (
    <div className={s.cover}>
      <Scene />
      <div className={s.body} aria-hidden="true">
        <p className={s.title}>想讓 AI 直接整理 Notion？</p>
        <p className={s.sub}>用 Claude Code 跨資料庫整理、寫週報</p>
        <ul className={s.tags}>
          <li>Notion</li>
          <li>MCP</li>
          <li>Claude Code</li>
        </ul>
      </div>
      {children}
    </div>
  )
}
