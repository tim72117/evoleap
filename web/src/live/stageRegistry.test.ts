import { describe, expect, it, vi } from 'vitest'
import { destroyStageOf, registerStage } from './stageRegistry'

describe('stageRegistry:外殼卸載時一處銷毀舞台', () => {
  it('銷毀掛在該元素上的舞台,且只銷毀一次(重複呼叫安全)', () => {
    const root = {}
    const destroy = vi.fn()
    registerStage(root, { destroy })
    destroyStageOf(root)
    destroyStageOf(root)
    expect(destroy).toHaveBeenCalledTimes(1)
  })
  it('沒登記的元素不丟錯', () => {
    expect(() => destroyStageOf({})).not.toThrow()
  })
  it('同一元素重建舞台:只銷毀最新的,不會誤殺別的元素上的舞台', () => {
    const root = {}
    const other = {}
    const oldD = vi.fn()
    const newD = vi.fn()
    const otherD = vi.fn()
    registerStage(root, { destroy: oldD })
    registerStage(other, { destroy: otherD })
    registerStage(root, { destroy: newD })
    destroyStageOf(root)
    expect(newD).toHaveBeenCalledTimes(1)
    expect(oldD).not.toHaveBeenCalled()
    expect(otherD).not.toHaveBeenCalled()
  })
})
