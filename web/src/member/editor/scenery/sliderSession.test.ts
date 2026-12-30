import { describe, expect, it, vi } from 'vitest'
import { createSliderSession } from './sliderSession'

const spies = () => ({ commit: vi.fn(), cancel: vi.fn() })

describe('sliderSession', () => {
  it('沒改過值(只 Tab 過、點一下沒動):不寫入也不取消', () => {
    const s = createSliderSession(18)
    const on = spies()
    s.done(20, on) // 瀏覽器把 18 貼齊成 20
    s.abandon(on.cancel)
    expect(on.commit).not.toHaveBeenCalled()
    expect(on.cancel).not.toHaveBeenCalled()
  })
  it('改了值放開寫入一次', () => {
    const s = createSliderSession(0.4)
    const on = spies()
    s.change()
    s.done(0.8, on)
    s.done(0.8, on) // 放開後的失焦
    expect(on.commit.mock.calls).toEqual([[0.8]])
    expect(on.cancel).not.toHaveBeenCalled()
  })
  it('拖離又拖回原值:取消預覽、不寫入', () => {
    const s = createSliderSession(0.4)
    const on = spies()
    s.change()
    s.done(0.4, on)
    expect(on.cancel).toHaveBeenCalledTimes(1)
    expect(on.commit).not.toHaveBeenCalled()
  })
  it('拖到一半卸載:取消預覽', () => {
    const s = createSliderSession(0.4)
    const on = spies()
    s.change()
    s.abandon(on.cancel)
    expect(on.cancel).toHaveBeenCalledTimes(1)
  })
})
