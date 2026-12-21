import { describe, expect, it } from 'vitest'
import actor from './actor'
import { DEFAULT_TIME } from '../iphone-screen/screen'

describe('mac-screen', () => {
  it('預設值', () => {
    expect(actor.init!({})).toEqual({ appName: 'Finder', time: DEFAULT_TIME, win: null })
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
  it('browse 開視窗、換頁、closeWindow 關掉;缺欄位與沒有視窗都丟錯', () => {
    let st = actor.init!({})
    const w = { site: 'news-a', url: 'example.com/a', title: '標題 A', color: '#c8102e' }
    st = actor.apply!(st, 'browse', { browse: w })
    expect(st.win).toEqual(w)
    st = actor.apply!(st, 'browse', { browse: { site: 'news-b', url: 'example.com/b', title: '標題 B' } })
    expect(st.win).toMatchObject({ site: 'news-b', color: '#8a8f98' })
    expect(actor.apply!(st, 'closeWindow', { closeWindow: true }).win).toBeNull()
    expect(() => actor.apply!(actor.init!({}), 'closeWindow', { closeWindow: true })).toThrow('視窗')
    expect(() => actor.apply!(st, 'browse', { browse: { site: '', url: 'u', title: 't' } })).toThrow('site')
    expect(() => actor.apply!(st, 'browse', {} as never)).toThrow('browse')
  })
  it('虛擬滑鼠:開視窗先到 Dock 瀏覽器(pointer)再到網址列(text);已開著只到網址列;關閉到紅鈕(pointer)', () => {
    const none = actor.init!({})
    const open = actor.apply!(none, 'browse', { browse: { site: 's', url: 'u', title: 't' } })
    const c = (k: string, prev: typeof none) => actor.cursor!(k as never, {} as never, prev as never)
    expect(c('browse', none)?.moves.map((m) => [m.target, m.shape])).toEqual([['dock:browser', 'pointer'], ['win:addressbar', 'text']])
    expect(c('browse', open)?.moves.map((m) => [m.target, m.shape])).toEqual([['win:addressbar', 'text']])
    expect(c('closeWindow', open)?.moves[0]).toMatchObject({ target: 'win:close', shape: 'pointer' })
    expect(c('app', none)).toBeNull()
  })
})
