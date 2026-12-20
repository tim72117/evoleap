import { describe, expect, it } from 'vitest'
import { staticSelfPress } from './scene'

// 互動頁靜態層能不能點:focus 演員沒有 selfPress(例如 editor)時,stage.operable 裡有 selfPress 的演員(ai-assistant)也要讓靜態層接收點擊
describe('staticSelfPress', () => {
  const has = (ids: string[]) => (id: string) => ids.includes(id)
  it('focus 有 selfPress → 接收', () => expect(staticSelfPress('ws', undefined, has(['ws']))).toBe(true))
  it('focus 沒有、operable 有 → 接收', () => expect(staticSelfPress('ws', ['as'], has(['as']))).toBe(true))
  it('都沒有 → 不接收', () => expect(staticSelfPress('ws', ['as'], has([]))).toBe(false))
  it('有 selfPress 但不在 focus 也不在 operable(背景 with 演員)→ 不接收', () => expect(staticSelfPress('ws', ['as'], has(['bg']))).toBe(false))
  it('沒有 operable 清單 → 只看 focus', () => expect(staticSelfPress('ws', undefined, has(['as']))).toBe(false))
})
