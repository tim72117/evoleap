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
    const cards = [{ title: 'DNS 入門' }, { title: 'DNS 進階' }, { title: 'HTTPS 與 DNS' }, { title: 'HTTPS基礎' }, { title: '終端機' }, { title: '用 AI 做網頁' }]
    expect(hotTags(cards)).toEqual([
      { tag: 'DNS', count: 3 },
      { tag: 'HTTPS', count: 2 },
    ])
  })

  it('意圖標籤:比對關鍵字、一堂就列、排在工具標籤前面', () => {
    const cards = [{ title: '自動更新粉絲專頁' }, { title: '網域 一' }, { title: '終端機' }, { title: '終端機 二' }]
    expect(cardHasTag(cards[0], '自動化發文')).toBe(true)
    expect(hotTags(cards).map((x) => x.tag)).toEqual(['自動化發文', '換成自己的網址', '終端機'])
  })
})
