import { cloneElement } from 'react'
import { COVER_ART } from '../../../live/cover/CoverArt'
import { PosterCover } from '../../PosterCover'
import type { CoverProps } from '..'
import s from './0.2.module.css'

// 背景:小花(橘貓)坐在左下,右邊一棵由整個網頁長出名片盒、圖片、文字、按鈕的樹。
// 插圖與課前封面共用(live/cover/CoverArt.tsx 的 kids-tree);這裡只裁掉四周的空白讓主體放大,顏色由 0.2.module.css 的 --cv-* 帶入。
const KidsTree = COVER_ART['kids-tree']

function Art() {
  return <div className={s.art}>{cloneElement(KidsTree() as React.ReactElement<{ viewBox?: string }>, { viewBox: '-8 14 468 346' })}</div>
}

export default function Cover(p: CoverProps) {
  return (
    <PosterCover
      {...p}
      art={<Art />}
      head="網頁是一棵樹"
      highlight="樹"
      words={[]}
      layout="stack"
      tone="paper"
      hue={30}
      vars={{ '--bg': '#fdeedd', '--fg': '#3a2c22', '--hl': '#e8553d' }}
    />
  )
}
