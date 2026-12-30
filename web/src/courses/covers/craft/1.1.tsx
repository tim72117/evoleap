import type { CoverProps } from '..'
import { CraftCover } from '../craft'

export default function Cover({ children }: CoverProps) {
  return <CraftCover kicker="聖誕花圈手作課" title={['聖誕花圈', '自己動手做']} sub="紙盤、葉片、裝飾、緞帶">{children}</CraftCover>
}
