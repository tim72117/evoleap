import { describe, expect, it } from 'vitest'
import { bumpContentEpoch, contentKey } from './cacheEpoch'

describe('contentKey', () => {
  it('登出或登入過期後換 key:之前記在訪客底下的內容讀不到', () => {
    const before = contentKey('zh-Hant', 'guest', 'web')
    expect(contentKey('zh-Hant', 'guest', 'web')).toBe(before)
    bumpContentEpoch()
    expect(contentKey('zh-Hant', 'guest', 'web')).not.toBe(before)
  })
})
