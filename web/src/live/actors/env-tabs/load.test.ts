import { describe, expect, it } from 'vitest'
import browser from '../browser/actor'
import envTabs from './actor'

describe('env-tabs 的網頁素材', () => {
  it('和 browser 一樣在演出前下載(部分課程的網頁是用到才下載)', () => {
    expect(browser.load).toBeTypeOf('function')
    expect(envTabs.load).toBeTypeOf('function')
  })
})
