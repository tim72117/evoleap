import { PosterCover } from '../../PosterCover'
import type { CoverProps } from '..'
import s from './24-know.module.css'

// 「什麼是技能(Skill)」封面:一顆 skill-agent 吉祥物(藍白圓形小夥伴,頭頂有插槽),旁邊的技能卡片(繪圖、行銷、剪輯、財經…)
// 正被裝進頭頂插槽,像插卡匣。技能卡片的造型與課程內 skill-agent 演員的彩色檔案一致(資料夾式卡片 + 一個圖示 + 名字)。
// 背景插圖 viewBox 160×66;文字在下方,所以圖放上半部。純 SVG + CSS,不用外部圖檔。

const FOLDER = 'M0 4a3 3 0 0 1 3-3h5l2 2.500h7a3 3 0 0 1 3 3V21a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3Z'

type SkillProps = { x: number; y: number; r?: number; color: string; name: string; delay: number; children: React.ReactNode }

/** 一張技能卡片:20×24,上方圖示、下方名字 */
function Skill({ x, y, r = 0, color, name, delay, children }: SkillProps) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r} 10 12)`}>
      <g className={s.bob} style={{ animationDelay: `${delay}s` }}>
        <path className={s.cardShade} d={FOLDER} transform="translate(0.8 1.2)" />
        <path className={s.card} d={FOLDER} style={{ fill: color }} />
        <path className={s.cardLight} d="M3 3.500h14" />
        <g className={s.icon}>{children}</g>
        <text className={s.name} x="10" y="21.200" textAnchor="middle">{name}</text>
      </g>
    </g>
  )
}

function Scene() {
  return (
    <svg className={s.scene} viewBox="0 0 160 66" role="presentation">
      {/* 技能往大腦裡送的虛線軌跡 */}
      <path className={s.trail} d="M30 22C42 22 46 30 56 34" />
      <path className={s.trail} d="M34 50C44 50 48 46 57 44" />
      <path className={s.trail} d="M130 22C118 22 114 30 104 34" />
      <path className={s.trail} d="M126 50C116 50 112 46 103 44" />
      <path className={s.trail} d="M80 22V27" />

      {/* skill-agent 吉祥物:珍珠白圓球 + 藍色臉,頭頂有插槽,左側星星天線 */}
      <g className={s.buddyWrap}>
        <g className={s.buddy}>
          <path className={s.limb} d="M63.500 40c-4 1-6 4-5 7" />
          <path className={s.limb} d="M96.500 40c4 1 6 4 5 7" />
          <ellipse className={s.foot} cx="73" cy="56.500" rx="5" ry="2.600" />
          <ellipse className={s.foot} cx="87" cy="56.500" rx="5" ry="2.600" />
          <path className={s.stem} d="M68 22.500C66 18 66 14 67 11" />
          <path className={s.star} d="M67 5.500l1.300 2.700 3 .4-2.200 2.100.5 3-2.600-1.400-2.600 1.400.5-3-2.200-2.100 3-.4Z" />
          <circle className={s.ball} cx="80" cy="39" r="18" />
          <path className={s.shine} d="M68 29q4-5 10-6" />
          <rect className={s.slot} x="72" y="20.200" width="16" height="3.800" rx="1.900" />
          <ellipse className={s.cheek} cx="68.500" cy="43.500" rx="3" ry="1.800" />
          <ellipse className={s.cheek} cx="91.500" cy="43.500" rx="3" ry="1.800" />
          <circle className={s.eye} cx="72.500" cy="38.500" r="2.800" />
          <circle className={s.eye} cx="87.500" cy="38.500" r="2.800" />
          <circle className={s.eyeShine} cx="73.500" cy="37.400" r="1" />
          <circle className={s.eyeShine} cx="88.500" cy="37.400" r="1" />
          <path className={s.smile} d="M76 43.500q4 3.600 8 0" />
        </g>
      </g>

      {/* 技能卡片:左右各兩張往吉祥物身上裝,最後一張從上面插入 */}
      <Skill x={6} y={9} r={-8} color="#2fb7a4" name="繪圖" delay={0}>
        <path className={s.stroke} d="M5.200 15.500c-2.500 0-2.500-5 1.800-5.800 3-.5 6.200 1.200 6.800 3.600.4 1.700-1.800 1.800-2.600 1-1-1-2.500 0-1.600 1.400.6 1-1.400 1.800-4.400-.2Z" />
        <circle className={s.dotW} cx="7" cy="12.200" r="0.9" />
        <circle className={s.dotW} cx="9.600" cy="10.700" r="0.9" />
        <circle className={s.dotW} cx="12" cy="12.400" r="0.9" />
        <path className={s.stroke} d="M14.500 7.500l-4.200 4.200" />
      </Skill>
      <Skill x={22} y={36} r={6} color="#f0803c" name="行銷" delay={0.6}>
        <path className={s.fillW} d="M4.500 11.500h3.200l5.300-3.200v9.400l-5.300-3.200H4.500Z" />
        <path className={s.stroke} d="M7.500 14.800l.9 3.200M15 10.600q1.800 1.700 0 3.400" />
      </Skill>
      <Skill x={134} y={9} r={8} color="#8a6fe0" name="剪輯" delay={0.3}>
        <circle className={s.stroke} cx="6.800" cy="15.800" r="1.700" />
        <circle className={s.stroke} cx="13.200" cy="15.800" r="1.700" />
        <path className={s.stroke} d="M7.800 14.300L13 7.800M12.200 14.300L7 7.800" />
      </Skill>
      <Skill x={118} y={36} r={-6} color="#f2b938" name="財經" delay={0.9}>
        <path className={s.fillW} d="M5.500 16.500v-3h2.200v3ZM8.900 16.500V10h2.200v6.500ZM12.300 16.500V7.500h2.200v9Z" />
      </Skill>

      {/* 從上方正在插入的一張:待辦 */}
      <g className={s.insert}>
        <Skill x={70} y={-2.500} color="#58b86a" name="待辦" delay={1.2}>
          <path className={s.stroke} d="M5.500 8.500l1.300 1.300 2.200-2.400M5.500 13l1.300 1.300 2.200-2.400M11.500 8.600h3.500M11.500 13.200h3.500" />
        </Skill>
      </g>

      {/* 閃光 */}
      <path className={s.spark} d="M46 14l.9 2.300 2.300.9-2.300.9L46 20.400l-.9-2.300-2.300-.9 2.300-.9Z" />
      <path className={s.spark} style={{ animationDelay: '1s' }} d="M114 56l.7 1.800 1.800.7-1.800.7-.7 1.800-.7-1.800-1.800-.7 1.800-.7Z" />
    </svg>
  )
}

export default function Cover(p: CoverProps) {
  return (
    <PosterCover
      {...p}
      kicker="Agent Skill"
      head="你的AI同一套做法每次都要重講嗎？"
      highlight="重講"
      words={[]}
      layout="stack"
      tone="dark"
      hue={0}
      vars={{ '--bg': '#10213f', '--fg': '#f4f7ff', '--hl': '#ffd36b' }}
      art={<Scene />}
    />
  )
}
