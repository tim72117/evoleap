import { describe, expect, it } from 'vitest'
import { usable } from './useStageElement'

// 不需要 DOM:只看 usable 問的兩件事(在不在 inert 裡、是不是被關掉的 rail)
const rail = ({ inert = false, railOff = false, isRail = true } = {}): HTMLElement =>
  ({
    matches: () => isRail,
    closest: (s: string) => ((s === '[inert]' ? inert : railOff) ? {} : null),
  }) as unknown as HTMLElement

describe('usable:浮動工具列看得到才掛', () => {
  it('一般的工具列可以掛', () => expect(usable(rail())).toBe(true))
  it('腳本關掉 rail 時不掛', () => expect(usable(rail({ railOff: true }))).toBe(false))
  it('保留中的舞台不掛', () => expect(usable(rail({ inert: true }))).toBe(false))
  it('不是 rail 的元素不受 rail 開關影響', () => expect(usable(rail({ railOff: true, isRail: false }))).toBe(true))
})
