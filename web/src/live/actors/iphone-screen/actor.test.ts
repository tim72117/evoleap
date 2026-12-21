import { describe, expect, it } from 'vitest'
// @ts-expect-error 專案沒有裝 node 的型別;vitest 在 node 裡跑,讀 CSS 原始碼檢查用
import { readFileSync } from 'node:fs'
import actor from './actor'
import { DEFAULT_TIME, phoneHtml } from './screen'

const css: string = readFileSync(new URL('./screen.css', import.meta.url), 'utf8')

describe('iphone-screen', () => {
  it('預設值與 clock 動作', () => {
    const st = actor.init!({})
    expect(st).toEqual({ time: DEFAULT_TIME })
    expect(actor.apply!(st, 'clock', { clock: '週三 9:42' }).time).toBe('週三 9:42')
    expect(() => actor.apply!(st, 'clock', { clock: '' })).toThrow('clock')
  })
  it('props 驗證', () => {
    expect(() => actor.init!({ wallpaper: 'x' as never })).toThrow('wallpaper')
    expect(() => actor.init!({ dock: ['nope'] })).toThrow('iphone-screen:dock')
  })
  it('底部 Dock 取前四個 App,不含垃圾桶', () => {
    const html = phoneHtml([{ app: 'trash' }, { app: 'mail' }, { app: 'code' }, { app: 'notes' }, { app: 'finder' }, { app: 'terminal' }])
    expect(html.split('<div class="ms-pdock">')[1].match(/<i style/g)).toHaveLength(4)
  })
  it('每個 font-size 都有上限', () => {
    const bad = [...css.matchAll(/font-size:\s*([^;}]+)[;}]/g)].map((m) => m[1].trim()).filter((v) => !/^(min|clamp)\(/.test(v))
    expect(bad).toEqual([])
  })
})
