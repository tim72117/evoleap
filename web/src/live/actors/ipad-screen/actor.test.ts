import { describe, expect, it } from 'vitest'
import actor from './actor'
import { DEFAULT_TIME } from '../iphone-screen/screen'

describe('ipad-screen', () => {
  it('預設值與 clock 動作', () => {
    const st = actor.init!({})
    expect(st).toEqual({ time: DEFAULT_TIME })
    expect(actor.apply!(st, 'clock', { clock: '週三 9:42' }).time).toBe('週三 9:42')
  })
  it('props 驗證', () => {
    expect(() => actor.init!({ wallpaper: 'x' as never })).toThrow('wallpaper')
    expect(() => actor.init!({ orientation: 'x' as never })).toThrow('orientation')
    expect(() => actor.init!({ homeBar: 1 as never })).toThrow('homeBar')
    expect(() => actor.init!({ dock: ['nope'] })).toThrow('ipad-screen:dock')
  })
})
