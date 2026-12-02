import { describe, expect, it } from 'vitest'
import { NEW_DAYS, rankTopics, sortByViews } from './useTopicViews'

const topics = [
  { id: 'launch', open: true },
  { id: 'kids', open: true },
  { id: 'web', open: true },
  { id: 'print3d', open: true },
  { id: 'ai-apps' },
  { id: 'monetize' },
]
const views = { launch: 70, kids: 42, web: 36, print3d: 26, 'ai-apps': 99 }
const opened = { print3d: '2026-12-01T09:54:37Z', launch: '2026-01-01T00:00:00Z' }
const ids = (list: { id: string }[]) => list.map((t) => t.id)

describe('rankTopics:新上線先排,已開放依觀看次數,未開放在最後', () => {
  it('開放不到 14 天排最前面', () => {
    expect(ids(rankTopics(topics, views, opened, new Date('2026-12-10T00:00:00Z')))).toEqual(['print3d', 'launch', 'kids', 'web', 'ai-apps', 'monetize'])
  })
  it('滿 14 天後和其他已開放的主題一樣照觀看次數', () => {
    expect(ids(rankTopics(topics, views, opened, new Date('2026-12-20T00:00:00Z')))).toEqual(['launch', 'kids', 'web', 'print3d', 'ai-apps', 'monetize'])
  })
  it('還沒讀到觀看次數時照原本的順序', () => {
    expect(ids(rankTopics(topics, null, opened, new Date('2026-12-20T00:00:00Z')))).toEqual(['launch', 'kids', 'web', 'print3d', 'ai-apps', 'monetize'])
  })
})

describe('sortByViews:全部課程頁也讓新課先排', () => {
  it('開放不到 14 天排最前面,其他照觀看次數', () => {
    const list = ['web', 'launch', 'print3d', 'kids']
    expect(sortByViews(list, (x) => x, views, opened, new Date('2026-12-10T00:00:00Z'))).toEqual(['print3d', 'launch', 'kids', 'web'])
    expect(sortByViews(list, (x) => x, views, opened, new Date('2026-12-20T00:00:00Z'))).toEqual(['launch', 'kids', 'web', 'print3d'])
  })
})

describe('讀不到 opened', () => {
  it('當沒有新課,照觀看次數', () => {
    expect(NEW_DAYS).toBe(14)
    expect(ids(rankTopics(topics, views, undefined, new Date('2026-12-10T00:00:00Z')))).toEqual(['launch', 'kids', 'web', 'print3d', 'ai-apps', 'monetize'])
    expect(sortByViews(['web', 'print3d', 'launch'], (x) => x, views)).toEqual(['launch', 'web', 'print3d'])
  })
})
