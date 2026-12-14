import { describe, expect, it } from 'vitest'
import { checkTabs, envOf, pressSteps, viewOf } from './plan'

const tabs = checkTabs([{ id: 'local', label: '本機' }, { id: 'prod', label: '正式環境' }])

describe('env-tabs', () => {
  it('分頁清單要有 id、label,代號不能重複', () => {
    expect(() => checkTabs([])).toThrow()
    expect(() => checkTabs([{ id: 'a' }])).toThrow()
    expect(() => checkTabs([{ id: 'a', label: 'A' }, { id: 'a', label: 'B' }])).toThrow()
  })
  it('AI 對話步驟一定要寫對 env', () => {
    expect(envOf({ user: 'hi', env: 'prod' }, tabs)).toBe('prod')
    expect(() => envOf({ user: 'hi' }, tabs)).toThrow()
    expect(() => envOf({ user: 'hi', env: 'x' }, tabs)).toThrow()
  })
  it('點分頁', () => {
    expect(pressSteps(tabs, 'et:pane:prod')).toEqual([{ pane: 'prod' }])
    expect(pressSteps(tabs, 'et:pane:x')).toBeNull()
    expect(pressSteps(tabs, 'ws:pane:prod')).toBeNull()
  })
  it('分頁可以畫 AI 對話或網頁,其他不行', () => {
    expect(viewOf(tabs[0])).toBe('claude-desktop')
    expect(viewOf({ id: 'w', label: '網址', view: 'browser' })).toBe('browser')
    expect(() => checkTabs([{ id: 'w', label: '網址', view: 'xx' }])).toThrow()
    expect(viewOf({ id: 't', label: '終端機', view: 'terminal' })).toBe('terminal')
    expect(viewOf({ id: 'm', label: '訊息', view: 'chat' })).toBe('chat')
  })
})
