import { describe, expect, it, vi } from 'vitest'
import { PROGRESS_CHECK_TIMEOUT_MS, runProgressGate } from './progressGate'
import { coverShouldShow } from '../cover'

const flush = () => new Promise((r) => setTimeout(r, 0))

describe('runProgressGate', () => {
  it('load 正常:套用進度並設為已檢查', async () => {
    const onLoaded = vi.fn()
    const onSettled = vi.fn()
    runProgressGate(() => Promise.resolve(12_000), { onLoaded, onSettled })
    await flush()
    expect(onLoaded).toHaveBeenCalledWith(12_000)
    expect(onSettled).toHaveBeenCalled()
  })
  it('load reject:不套用,但仍設為已檢查(不卡封面)', async () => {
    const onLoaded = vi.fn()
    const onSettled = vi.fn()
    runProgressGate(() => Promise.reject(new Error('x')), { onLoaded, onSettled })
    await flush()
    expect(onLoaded).not.toHaveBeenCalled()
    expect(onSettled).toHaveBeenCalled()
  })
  it('load 同步丟錯也一樣', async () => {
    const onSettled = vi.fn()
    runProgressGate(() => { throw new Error('x') }, { onLoaded: vi.fn(), onSettled })
    await flush()
    expect(onSettled).toHaveBeenCalled()
  })
  it('effect 重跑:第一次被作廢不套用,但旗標仍會設;第二次照常完成', async () => {
    const first = { onLoaded: vi.fn(), onSettled: vi.fn() }
    const second = { onLoaded: vi.fn(), onSettled: vi.fn() }
    const cancel = runProgressGate(() => Promise.resolve(1), first)
    cancel()
    runProgressGate(() => Promise.resolve(2), second)
    await flush()
    expect(first.onLoaded).not.toHaveBeenCalled()
    expect(first.onSettled).toHaveBeenCalled()
    expect(second.onLoaded).toHaveBeenCalledWith(2)
    expect(second.onSettled).toHaveBeenCalled()
  })
  it('一直沒回應:逾時後視為已檢查', () => {
    vi.useFakeTimers()
    try {
      const onSettled = vi.fn()
      runProgressGate(() => new Promise(() => {}), { onLoaded: vi.fn(), onSettled })
      vi.advanceTimersByTime(PROGRESS_CHECK_TIMEOUT_MS - 1)
      expect(onSettled).not.toHaveBeenCalled()
      vi.advanceTimersByTime(1)
      expect(onSettled).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('封面與腳本錯誤', () => {
  it('coverShouldShow 本身不看 error;KidsPlayer 以 !error 擋封面(見 showCover)', () => {
    expect(coverShouldShow({ art: 'kids-tree' }, { timeMs: 0, playing: false, dismissed: false })).toBe(true)
  })
})
