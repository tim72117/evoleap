import { describe, expect, it } from 'vitest'
import finder, { sideOn, titleOf } from './actor'

const side = [
  { label: '下載', icon: 'download', path: 'Downloads' },
  { label: '應用程式', icon: 'apps' },
  { label: '你的家目錄', icon: 'home', path: '' },
]

describe('finder 自訂側欄與標題', () => {
  it('反白與標題跟著目前資料夾', () => {
    const props = { sidebar: side, titles: { '': '家目錄', Downloads: '下載' } }
    expect(sideOn(side, '')).toEqual([false, false, true])
    expect(sideOn(side, 'Downloads')).toEqual([true, false, false])
    expect(titleOf(props, '')).toBe('家目錄')
    expect(titleOf(props, 'Downloads')).toBe('下載')
  })
  it('沒寫 titles 時維持原本的標題;title 優先', () => {
    expect(titleOf({}, '')).toBe('Finder')
    expect(titleOf({}, 'a/b')).toBe('b')
    expect(titleOf({ title: '固定', titles: { '': '家目錄' } }, '')).toBe('固定')
  })
  it('寫錯就丟錯', () => {
    expect(() => finder.init!({ sidebar: [{ label: '' }] })).toThrow(/label/)
    expect(() => finder.init!({ sidebar: [{ label: 'x', icon: 'nope' }] })).toThrow(/圖示/)
    expect(() => finder.init!({ titles: { '': 1 as never } })).toThrow(/titles/)
  })
})
