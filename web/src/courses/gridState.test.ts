import { describe, expect, it } from 'vitest'
import { gridVisible, sidebarTopics } from './gridState'

describe('gridVisible', () => {
  const s = { loading: true, cards: 1, waited: false, shownBefore: false }
  it('還有地圖在讀:先維持佔位', () => expect(gridVisible(s)).toBe(false))
  it('等夠久:畫讀到的卡片;一張都沒有仍是佔位', () => {
    expect(gridVisible({ ...s, waited: true })).toBe(true)
    expect(gridVisible({ ...s, waited: true, cards: 0 })).toBe(false)
  })
  it('之前畫過:不再換回佔位', () => expect(gridVisible({ ...s, shownBefore: true })).toBe(true))
  it('全部讀完', () => expect(gridVisible({ ...s, loading: false, cards: 0 })).toBe(true))
})

describe('sidebarTopics', () => {
  const courses = [
    { id: 'a', topicId: 'x', topic: 'X' },
    { id: 'b', topicId: 'y', topic: 'Y' },
    { id: 'c', topicId: '', topic: '其他' },
  ]
  it('照清單列,不看卡片到了沒;扣掉看不到的課', () => {
    expect(sidebarTopics(courses, new Set(), '_')).toEqual([['x', 'X'], ['y', 'Y'], ['_', '其他']])
    expect(sidebarTopics(courses, new Set(['b']), '_')).toEqual([['x', 'X'], ['_', '其他']])
  })
})
