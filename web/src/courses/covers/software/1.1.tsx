import { useId } from 'react'
import { PosterCover } from '../../PosterCover'
import type { CoverProps } from '..'
import s from './1.1.module.css'

// 「為什麼不用學寫程式,也能做出軟體」封面:抽象意象。一個幾何人頭剪影,從中線分成兩半。
// 左=以前:線條糾結、向外爆開(暖紅);右=現在:幾道平順弧線匯向一個發光點,也就是 AI(青綠)。
// 整張滿版插圖 viewBox 160×90,下段淡回底色留給文字。

// 糾結的線團:固定公式算出來的封閉曲線,每次畫都一樣
const KNOT =
  Array.from({ length: 361 }, (_, i) => {
    const t = (i / 360) * Math.PI * 2
    const x = 68 + 9.5 * Math.sin(5 * t) + 5 * Math.sin(11 * t + 1) + 2.5 * Math.cos(2 * t)
    const y = 24 + 9 * Math.sin(7 * t + 2) + 4.5 * Math.cos(13 * t) + 2 * Math.sin(3 * t)
    return `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`
  }).join('') + 'Z'

// 從線團甩出去的線頭
const STRANDS = [
  'M63 17C56 6 49 17 42 9S33 9 29 5',
  'M60 25C50 20 49 33 40 27S29 30 22 24',
  'M63 33C55 40 49 32 45 40S35 42 31 47',
  'M69 13C68 4 60 9 57 2',
]

// 匯向發光點的平順弧線
const FLOWS = ['M80 13C96 7 112 11 126 26', 'M80 25C96 19 110 34 126 26', 'M80 39C100 48 116 40 126 26']

const HEAD = 'M80 8C68 8 61.500 17 61.500 27.500C61.500 36 65.500 41.500 72 45V60H88V45C94.500 41.500 98.500 36 98.500 27.500C98.500 17 92 8 80 8Z'

function Scene() {
  // 同一頁可能畫兩次(其中一份隱藏),漸層 id 要各自獨立
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const id = (name: string) => `c11${uid}-${name}`
  const url = (name: string) => `url(#${id(name)})`
  return (
    <svg className={s.scene} viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" role="presentation">
      <defs>
        <linearGradient id={id('sky')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#261420" />
          <stop offset="0.400" stopColor="#35192a" />
          <stop offset="0.600" stopColor="#10333f" />
          <stop offset="1" stopColor="#0c2635" />
        </linearGradient>
        <linearGradient id={id('floor')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.420" stopColor="#101a27" stopOpacity="0" />
          <stop offset="0.640" stopColor="#101a27" stopOpacity="0.960" />
        </linearGradient>
        <linearGradient id={id('warm')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff8a5c" stopOpacity="0.550" />
          <stop offset="1" stopColor="#8a2f4a" stopOpacity="0.350" />
        </linearGradient>
        <linearGradient id={id('cool')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8df0e0" stopOpacity="0.650" />
          <stop offset="1" stopColor="#1d6f7c" stopOpacity="0.350" />
        </linearGradient>
        <linearGradient id={id('flow')} gradientUnits="userSpaceOnUse" x1="80" y1="0" x2="126" y2="0">
          <stop offset="0" stopColor="#6fd8d0" stopOpacity="0.350" />
          <stop offset="1" stopColor="#e8fffa" />
        </linearGradient>
        <radialGradient id={id('heat')}>
          <stop offset="0" stopColor="#ff6a45" stopOpacity="0.600" />
          <stop offset="1" stopColor="#ff6a45" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('aura')}>
          <stop offset="0" stopColor="#fff8e0" />
          <stop offset="0.140" stopColor="#c9fff0" stopOpacity="0.850" />
          <stop offset="0.450" stopColor="#63d9cc" stopOpacity="0.250" />
          <stop offset="1" stopColor="#63d9cc" stopOpacity="0" />
        </radialGradient>
        <clipPath id={id('left')}>
          <rect width="80" height="90" />
        </clipPath>
        <clipPath id={id('right')}>
          <rect x="80" width="80" height="90" />
        </clipPath>
      </defs>

      <rect width="160" height="90" fill={url('sky')} />
      <ellipse className={s.heat} cx="62" cy="23" rx="42" ry="32" fill={url('heat')} />
      <circle className={s.aura} cx="126" cy="26" r="28" fill={url('aura')} />

      {/* 剪影的兩半 */}
      <path d={HEAD} fill={url('warm')} clipPath={url('left')} />
      <path d={HEAD} fill={url('cool')} clipPath={url('right')} />

      {/* 以前:糾結、爆開 */}
      <g className={s.tangle}>
        <path className={s.knot} d={KNOT} />
        {STRANDS.map((d) => (
          <path key={d} className={s.strand} d={d} />
        ))}
        <path className={s.shard} d="M50 4l4 1.500-3.200 2.500ZM26 14l5 .5-3 3.500ZM35 34l2.500-3.500 1.500 4.500ZM55 46l4-1-1.500 4ZM18 36l3.500 1-2.800 2.200Z" />
      </g>

      {/* 現在:平順的弧線匯向 AI */}
      {FLOWS.map((d) => (
        <g key={d}>
          <path className={s.flow} d={d} stroke={url('flow')} />
          <path className={s.pulse} d={d} pathLength="100" />
        </g>
      ))}
      <circle className={s.ring} cx="126" cy="26" r="8" />
      <circle className={s.ringFar} cx="126" cy="26" r="14" />
      <circle className={s.core} cx="126" cy="26" r="3.600" />

      <path className={s.mid} d="M80 3V54" />
      <rect width="160" height="90" fill={url('floor')} />

      <text className={s.before} x="14" y="47">以前</text>
      <text className={s.now} x="146" y="47" textAnchor="end">現在</text>
    </svg>
  )
}

export default function Cover(p: CoverProps) {
  return (
    <PosterCover
      {...p}
      kicker="不用學寫程式"
      head="指揮 AI，就能做軟體"
      highlight="指揮 AI"
      words={[]}
      layout="stack"
      tone="dark"
      hue={0}
      vars={{ '--bg': '#101a27', '--fg': '#f2fbfa', '--hl': '#ffd36b' }}
      art={<Scene />}
    />
  )
}
