// 未發布主題的網址把關:什麼情況算找不到頁面。
import { describe, expect, it } from 'vitest'
import type { CourseListState } from '../content/courseList'
import type { CourseMapState } from '../content/courseMap'
import type { TopicsState } from '../content/topics'
import { courseBlocked } from './PublishGate'

const list: CourseListState = { status: 'ready', courses: [{ id: 'web', title: 'w', access: 'free', topicId: 'web', topic: 'w', topicSlogan: '' }], hidden: ['launch'] }
const mapOf = (topicId: string): CourseMapState => ({ status: 'ready', map: { id: 'x', title: 'x', access: 'free', topicId, units: [] } })
const topics: TopicsState = { status: 'ready', topics: [{ id: 'web', name: 'w', slogan: '' }] }

describe('courseBlocked', () => {
  it('地圖回 404、或是清單標成未發布的課:擋', () => {
    expect(courseBlocked('kids', list, { status: 'error', missing: true }, topics)).toBe(true)
    expect(courseBlocked('launch', list, mapOf('launch'), topics)).toBe(true)
  })
  it('清單沒有、主題也不在主題清單:擋', () => {
    expect(courseBlocked('kids', list, mapOf('kids'), topics)).toBe(true)
  })
  it('清單沒有但沒有主題、或主題已發布(單元全部先不公開):網址照樣打得開', () => {
    expect(courseBlocked('profit', list, mapOf(''), topics)).toBe(false)
    expect(courseBlocked('hidden', list, mapOf('web'), topics)).toBe(false)
  })
  it('API 不可用或讀取中:不擋', () => {
    expect(courseBlocked('kids', { status: 'error' }, { status: 'error' }, { status: 'error' })).toBe(false)
    expect(courseBlocked('kids', { status: 'loading' }, { status: 'loading' }, { status: 'loading' })).toBe(false)
  })
})
