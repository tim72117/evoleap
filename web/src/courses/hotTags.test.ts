import { describe, expect, it } from 'vitest'
import { cardHasTag, hotTags } from './hotTags'

describe('hotTags', () => {
  it('英文詞用單字邊界:AI 不命中 email、Git 不命中 GitHub', () => {
    expect(cardHasTag({ title: 'email detail' }, 'AI')).toBe(false)
    expect(cardHasTag({ title: '用 AI 做網頁' }, 'AI')).toBe(true)
    expect(cardHasTag({ title: '部署到 GitHub Pages' }, 'Git')).toBe(false)
    expect(cardHasTag({ title: 'Git 與 GitHub' }, 'Git')).toBe(true)
    expect(cardHasTag({ title: 'GitHub' }, 'GitHub')).toBe(true)
  })

  it('中文詞找子字串,也看簡介', () => {
    expect(cardHasTag({ title: 'x', summary: '認識網頁結構' }, '網頁')).toBe(true)
  })

  it('依課數由多到少排,少於 2 堂課的不列', () => {
    const cards = [{ title: 'AI 入門' }, { title: 'AI 進階' }, { title: '網頁 與 AI' }, { title: '網頁基礎' }, { title: '部署' }]
    expect(hotTags(cards)).toEqual([
      { tag: 'AI', count: 3 },
      { tag: '網頁', count: 2 },
    ])
  })
})
