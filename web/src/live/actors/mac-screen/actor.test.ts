import { describe, expect, it } from 'vitest'
import actor, { DEFAULT_TIME } from './actor'

describe('mac-screen', () => {
  it('預設值', () => {
    expect(actor.init!({})).toEqual({ appName: 'Finder', time: DEFAULT_TIME })
  })
  it('props 驗證', () => {
    expect(() => actor.init!({ wallpaper: 'x' as never })).toThrow('wallpaper')
    expect(() => actor.init!({ dock: ['nope'] })).toThrow('nope')
    expect(() => actor.init!({ appName: '' })).toThrow('appName')
  })
  it('動作換 App 名稱與時間,不改原狀態', () => {
    const st = actor.init!({ appName: '備忘錄' })
    expect(actor.apply!(st, 'app', { app: '終端機' }).appName).toBe('終端機')
    expect(actor.apply!(st, 'clock', { clock: '週三 9:42' }).time).toBe('週三 9:42')
    expect(st.appName).toBe('備忘錄')
    expect(() => actor.apply!(st, 'app', { app: '' })).toThrow()
  })
})
