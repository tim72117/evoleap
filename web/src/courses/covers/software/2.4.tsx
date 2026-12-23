import { PosterCover } from '../../PosterCover'
import type { CoverProps } from '..'
import octocat from './github-invertocat-white.svg'
import s from './2.4.module.css'

// 「Git 與 GitHub:程式的存檔點」封面:一條由存檔點(圓點)串成的時間線,
// 最後一個壞掉的點(紅 ×)被弧線箭頭退回上一個好的點;右上角 GitHub 章魚貓,從最新的點往上 push。
// 插圖 viewBox 160×90。PosterCover 的小標與大標貼著底部排(小標約在 y≥39),
// 所以整張插圖(時間線、標籤、revert 弧線)全收在 y≈8–36 的上方空白區,右上方塊與 push 箭頭在右側(小標的字到不了那裡)。
// 純 SVG + CSS,自繪;Invertocat 用既有的白色標誌。

const GOOD = [14, 38, 62, 86]
const BAD = 110
const T = 30 // 時間線 y

function Scene() {
  return (
    <svg className={s.scene} viewBox="0 0 160 90" preserveAspectRatio="xMidYMin meet" role="presentation">
      {/* 時間線 */}
      <path className={s.line} d={`M6 ${T}H${BAD + 8}`} />
      {GOOD.map((x) => (
        <circle key={x} className={s.good} cx={x} cy={T} r="5" />
      ))}
      <path className={s.tick} d={GOOD.map((x) => `M${x - 2.2} ${T}l1.700 1.700 3-3.200`).join('')} />
      <circle className={s.bad} cx={BAD} cy={T} r="5.500" />
      <path className={s.cross} d={`M${BAD - 2.200} ${T - 2.200}l4.400 4.400M${BAD + 2.200} ${T - 2.200}l-4.400 4.400`} />
      <text className={s.label} x="50" y={T - 10} textAnchor="middle">commit</text>

      {/* 退回:從壞掉的點繞一個弧回到上一個好點(弧頂 y=16,字在弧上方) */}
      <path className={s.revert} d={`M${BAD - 3} ${T - 7}C${BAD - 10} 13.700 98 13.700 ${GOOD[3] + 3} ${T - 7}`} />
      <path className={s.revert} d={`M${GOOD[3] + 9} ${T - 10.500}L${GOOD[3] + 3} ${T - 6.500}L${GOOD[3] + 3.500} ${T - 13.500}`} />
      <text className={s.label} x="98" y="12.500" textAnchor="middle">revert</text>

      {/* push 到 GitHub */}
      <rect className={s.cloud} x="126" y="8" width="28" height="22" rx="5" />
      <image className={s.octo} href={octocat} x="131" y="11" width="18" height="18" />
      <path className={s.push} d="M140 43V34" />
      <path className={s.push} d="M136 38l4-4.500 4 4.500" />
      <text className={s.label} x="140" y="50" textAnchor="middle">push</text>
    </svg>
  )
}

export default function Cover(p: CoverProps) {
  return (
    <PosterCover
      {...p}
      kicker="Git 與 GitHub"
      head="改壞了，能退回去嗎？"
      highlight="退回去"
      words={['commit 存檔', 'push 上傳', 'revert 退回']}
      layout="stack"
      tone="dark"
      hue={0}
      vars={{ '--bg': '#0d1117', '--fg': '#e6edf3', '--hl': '#3fb950' }}
      art={<Scene />}
    />
  )
}
