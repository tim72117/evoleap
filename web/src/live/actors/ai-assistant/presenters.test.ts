import { describe, expect, it } from 'vitest'
import { PRESENTERS, presenterOf, registerPresenter } from './presenters'

describe('presenters', () => {
  it('內建 claude、gemini;不存在的報錯並列出有的', () => {
    expect(Object.keys(PRESENTERS)).toEqual(expect.arrayContaining(['claude', 'gemini']))
    expect(() => presenterOf('nope')).toThrow(/gemini/)
  })
  it('registerPresenter 登記自訂展示員,重複名稱或沒有 mount 報錯', () => {
    const mount = (() => ({})) as never
    registerPresenter('test-custom', { mount })
    expect(presenterOf('test-custom').name).toBe('test-custom')
    expect(() => registerPresenter('test-custom', { mount })).toThrow(/已經登記/)
    expect(() => registerPresenter('x', {} as never)).toThrow(/mount/)
  })
})
