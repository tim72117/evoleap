import { PosterCover } from '../../PosterCover'
import type { CoverProps } from '..'
import s from './0.2.module.css'

// 背景:一棵「元件樹」——頂端是整個頁面,往下分成區塊,最底下是文字、圖片等葉子。
// 節點座標都在這裡,想改樹的形狀直接改 NODES / EDGES。viewBox 160×90。
const ROOT = { x: 68, y: 4, w: 24, h: 10 }
const MID = [
  { x: 14, y: 32, w: 28, h: 10 },
  { x: 66, y: 32, w: 28, h: 10 },
  { x: 118, y: 32, w: 28, h: 10 },
]
const LEAVES = [
  { x: 4, y: 62 },
  { x: 28, y: 62 },
  { x: 62, y: 62 },
  { x: 100, y: 62 },
  { x: 124, y: 62 },
  { x: 148, y: 62 },
]
const LEAF = { w: 12, h: 9 }
// 每個中層節點連到哪些葉子
const KIDS = [[0, 1], [2, 3], [4, 5]]

const cx = (n: { x: number; w: number }) => n.x + n.w / 2
const link = (x1: number, y1: number, x2: number, y2: number) => `M${x1} ${y1} V${(y1 + y2) / 2} H${x2} V${y2}`

function Tree() {
  return (
    <svg className={s.tree} viewBox="0 0 160 76" role="presentation">
      {MID.map((m, i) => (
        <path key={`r${i}`} className={s.line} d={link(cx(ROOT), ROOT.y + ROOT.h, cx(m), m.y)} />
      ))}
      {KIDS.map((ks, i) =>
        ks.map((k) => <path key={`m${i}-${k}`} className={s.line} d={link(cx(MID[i]), MID[i].y + MID[i].h, LEAVES[k].x + LEAF.w / 2, LEAVES[k].y)} />),
      )}
      <rect className={s.root} x={ROOT.x} y={ROOT.y} width={ROOT.w} height={ROOT.h} rx="3" />
      {MID.map((m, i) => (
        <rect key={i} className={s.node} x={m.x} y={m.y} width={m.w} height={m.h} rx="3" />
      ))}
      {LEAVES.map((l, i) => (
        <rect key={i} className={i === 1 || i === 4 ? s.leaf : s.node} x={l.x} y={l.y} width={LEAF.w} height={LEAF.h} rx="2.5" />
      ))}
    </svg>
  )
}

export default function Cover(p: CoverProps) {
  return <PosterCover {...p} art={<Tree />} head="網頁是一棵樹" highlight="樹" words={['瀏覽器照著樹由上往下', '一層一層畫', '樹改了']} layout="stack" tone="paper" />
}
