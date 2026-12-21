import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PAGE_SIGNAL, PROBE_SIGNAL } from '../../probe'
import { createFollow } from './follow'

describe('browser:跟著別的演員的網頁版本與測試游標', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('別的訊號不處理;收到版本與游標記下來,晚一拍重畫一次', () => {
    const redraw = vi.fn()
    const follow = createFollow(redraw)
    expect(follow.hear({ 'ai:state': 'work' })).toBe(false)
    expect(follow.get()).toBeNull()
    const probe = { at: 'send', state: 'move', part: 0.2 }
    expect(follow.hear({ [PAGE_SIGNAL]: { site: 'ws-p1' }, [PROBE_SIGNAL]: probe })).toBe(true)
    follow.hear({ [PAGE_SIGNAL]: { site: 'ws-p2' } })
    expect(follow.get()).toEqual({ site: 'ws-p2', probe: null })
    expect(redraw).not.toHaveBeenCalled()
    vi.runAllTimers()
    expect(redraw).toHaveBeenCalledTimes(1)
  })

  it('拆掉後不再重畫', () => {
    const redraw = vi.fn()
    const follow = createFollow(redraw)
    follow.hear({ [PAGE_SIGNAL]: { site: 'ws-p1' } })
    follow.destroy()
    vi.runAllTimers()
    expect(redraw).not.toHaveBeenCalled()
  })
})
