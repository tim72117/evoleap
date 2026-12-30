import type { CoverProps } from '..'
import { CraftCover } from '../craft'

export default function Cover({ children }: CoverProps) {
  return <CraftCover kicker="聖誕花圈手作課" title={['動手設計', '你的花圈']} sub="拉紙盤、捏黏土、組裝黏合">{children}</CraftCover>
}
