// @ts-expect-error 專案沒有裝 node 的型別;vitest 在 node 裡跑,讀原始碼檢查用
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import actor from './actor'

const script = { site: 'news-uber-dr' }
beforeAll(async () => {
  await actor.load?.(script)
})

describe('browser props.chrome', () => {
  it('只收布林;沒寫等於 true(維持原本的瀏覽器視窗)', () => {
    expect(() => actor.init!({ look: 'card', site: 'news-uber-dr', chrome: false })).not.toThrow()
    expect(() => actor.init!({ look: 'card', site: 'news-uber-dr', chrome: true })).not.toThrow()
    expect(() => actor.init!({ look: 'card', site: 'news-uber-dr' })).not.toThrow()
    expect(() => actor.init!({ look: 'card', site: 'news-uber-dr', chrome: 'no' as never })).toThrow('chrome')
  })
})

describe('browser 不再自動變手機', () => {
  const src: string = readFileSync(new URL('./actor.ts', import.meta.url), 'utf8')
  const css: string = readFileSync(new URL('./actor.css', import.meta.url), 'utf8')
  it('程式裡沒有手機外框的判斷與標記', () => {
    for (const w of ['as-phone', 'pf-phone', 'pf-screen', 'PHONE_STATUS', 'PHONE_HOME', 'isNarrowSafe']) expect(src).not.toContain(w)
  })
  it('樣式裡沒有 as-phone 規則', () => {
    expect(css).not.toContain('as-phone')
  })
})
