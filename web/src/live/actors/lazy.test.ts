import { describe, expect, it } from 'vitest'
import { ACTORS } from './index'
import { ensureActors, LAZY_ACTOR_NAMES } from './lazy'

describe('browser 的區域實作(devtools)', () => {
  it('不在演員展示頁的清單裡(腳本不能直接寫它的名稱)', () => {
    expect(LAZY_ACTOR_NAMES).not.toContain('devtools')
    expect(LAZY_ACTOR_NAMES).toContain('browser')
  })
  it('但 ensureActors 載得到(browser + region: "devtools" 改寫後要用)', async () => {
    await ensureActors(['devtools'])
    expect(ACTORS.devtools?.name).toBe('devtools')
  })
})
