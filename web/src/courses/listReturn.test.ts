import { describe, expect, it } from 'vitest'
import { keepsListReturn } from './listReturn'

describe('listReturn', () => {
  it('首頁、單課頁、登入頁保留紀錄;課程總覽與其他頁作廢', () => {
    expect(['/', '/courses/web/0-1', '/login'].filter((p) => !keepsListReturn(p))).toEqual([])
    // 這次就是從卡片點進總覽頁(規劃中的課):留著
    expect(keepsListReturn('/courses/advanced', '/courses/advanced')).toBe(true)
    expect(['/topics', '/topics/software', '/courses/software', '/member', '/privacy'].filter((p) => keepsListReturn(p))).toEqual([])
  })
})
