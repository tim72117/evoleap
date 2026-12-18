import { PosterCover } from '../../PosterCover'
import type { CoverProps } from '..'
import s from './0.3.module.css'

// 「如何避免 AI 將秘密推到 Git 上」:封面大標用這一課的 SEO 標題(資料庫的 seoTitle),沒有才退回課名。
// 背景插圖(viewBox 160×38):左邊是 .env 檔、鑰匙、鎖(紅色=秘密),虛線往右被紅色禁止記號擋下;
// 中間是 AI 盾牌(綠色),右邊是乾淨的 Git 分支一路 push 出去。
function Scene() {
  return (
    <svg className={s.scene} viewBox="0 0 160 38" role="presentation">
      {/* 秘密:.env 文件卡片 */}
      <rect className={s.secret} x="3" y="5" width="20" height="26" rx="2.5" />
      <text className={s.secretText} x="5.6" y="15">.env</text>
      <path className={s.secretLine} d="M6 21h12M6 26h8" />
      {/* 秘密:鑰匙 */}
      <circle className={s.secret} cx="33" cy="12" r="5" />
      <path className={s.secretLine} d="M33 17v13M33 24h4M33 29h3" />
      {/* 秘密:鎖 */}
      <path className={s.secretLine} d="M43 21v-4a5 5 0 0 1 10 0v4" />
      <rect className={s.secret} x="41" y="21" width="14" height="10" rx="2" />
      <circle className={s.dot} cx="48" cy="26" r="1.4" />

      {/* 想往外送的虛線,被擋下 */}
      <path className={s.flow} d="M57 19H62" />
      <circle className={s.blockRing} cx="60" cy="19" r="5.2" />
      <path className={s.blockSlash} d="M56.6 22.4 63.4 15.6" />

      {/* AI 盾牌 */}
      <path className={s.shield} d="M82 1.5 100 6.5V19c0 8-7.5 14.5-18 17.5C71.5 33.500 64 27 64 19V6.500Z" />
      <path className={s.shieldInner} d="M82 5 96.500 9V19c0 6.500-6 11.500-14.500 14.500C73.500 30.500 67.500 25.500 67.500 19V9Z" />
      <text className={s.ai} x="82" y="23.500" textAnchor="middle">AI</text>
      <path className={s.spark} d="M92 10l1 2.600 2.600 1-2.600 1-1 2.600-1-2.600-2.600-1 2.600-1Z" />

      {/* 乾淨的 Git 分支,一路推出去 */}
      <path className={s.gitLine} d="M106 19H148" />
      <path className={s.gitLine} d="M116 19c4 0 4-9 9-9h8" />
      <circle className={s.nodeOn} cx="110" cy="19" r="2.800" />
      <circle className={s.node} cx="125" cy="10" r="2.800" />
      <circle className={s.nodeOn} cx="133" cy="19" r="2.800" />
      <path className={s.arrow} d="M158 19l-8 5.500v-11Z" />
    </svg>
  )
}

export default function Cover(p: CoverProps) {
  return (
    <PosterCover
      {...p}
      head={p.seoTitle ?? p.title}
      highlight="秘密"
      words={['AI 會出錯', '雙重把關']}
      layout="stack"
      tone="dark"
      hue={0}
      vars={{ '--bg': '#0d1b2a', '--fg': '#eef3f8', '--hl': '#3ddc97' }}
      art={<Scene />}
    />
  )
}
