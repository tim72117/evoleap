import { describe, expect, it } from 'vitest'
import actor, { askRelevant, stateAfter } from './actor'

describe('devtools 的操作', () => {
  const start = (props = {}) => actor.init!(props)
  const opened = () => actor.apply!(start(), 'open', { open: 'title' })

  it('右鍵檢查會打開並選中那一行;選取模式點網頁會切回 Elements', () => {
    const st = opened()
    expect(st).toMatchObject({ open: true, tab: 'elements', selected: 'title' })
    let s2 = actor.apply!(st, 'tab', { tab: 'Network' })
    s2 = actor.apply!(s2, 'pick', { pick: true })
    s2 = actor.apply!(s2, 'hover', { hover: 'nav' })
    expect(s2.expanded).toContain('header')
    s2 = actor.apply!(s2, 'inspect', { inspect: 'cart' })
    expect(s2).toMatchObject({ tab: 'elements', selected: 'cart', temp: {} })
  })

  it('操作對不上狀態時報錯', () => {
    expect(() => actor.apply!(start(), 'tab', { tab: 'network' })).toThrow('還沒打開')
    expect(() => actor.apply!(opened(), 'tab', { tab: 'sources' })).toThrow('沒有「sources」')
    expect(() => actor.apply!(opened(), 'inspect', { inspect: 'banner' })).toThrow('沒有叫')
    expect(() => actor.apply!(opened(), 'open', { open: true })).toThrow('已經打開')
    expect(() => actor.apply!(opened(), 'inspect', { inspect: 'logo' })).toThrow('收合')
    const picking = actor.apply!(opened(), 'pick', { pick: true })
    expect(() => actor.apply!(picking, 'hover', { hover: 'meta' })).toThrow('網頁上看不到')
    expect(() => actor.apply!(picking, 'click', { click: 'buy' })).toThrow('inspect')
  })

  it('Network 要在開著時重新整理才有紀錄,request 可以用名稱或第幾列', () => {
    const closedReload = actor.apply!(start(), 'reload', { reload: true })
    expect(closedReload.recorded).toBe(false)
    let st = actor.apply!(opened(), 'tab', { tab: 'network' })
    expect(() => actor.apply!(st, 'request', { request: 1 })).toThrow('還沒有紀錄')
    st = actor.apply!(st, 'reload', { reload: true })
    expect(actor.apply!(st, 'request', { request: 'app.js' }).request).toBe(2)
    expect(actor.apply!(st, 'request', { request: 1 }).request).toBe(0)
    expect(() => actor.apply!(st, 'request', { request: 99 })).toThrow('沒有「99」')
  })

  it('重新整理會清空 Console;收合會改選上層', () => {
    let st = actor.apply!(opened(), 'error', { error: '壞了' })
    expect(st.console.at(-1)).toMatchObject({ level: 'error', src: 'app.js' })
    expect(actor.apply!(st, 'reload', { reload: true }).console).toEqual([])
    st = actor.apply!(st, 'inspect', { inspect: 'price' })
    st = actor.apply!(st, 'collapse', { collapse: 'card' })
    expect(st.selected).toBe('card')
  })

  it('長度與虛擬滑鼠', () => {
    expect(actor.duration('reload', { reload: true }, {}, undefined)).toBeGreaterThan(2000)
    expect(actor.cursor!('inspect', { inspect: 'buy' }, actor.apply!(opened(), 'pick', { pick: true }))?.moves[0].target).toBe('el:buy')
    expect(actor.cursor!('inspect', { inspect: 'buy' }, opened())?.moves[0].target).toBe('node:buy')
  })
})

describe('devtools 練習面板', () => {
  const props = { play: true, assistant: {}, console: [{ level: 'error', text: '壞了', src: 'app.js:14' }] }
  const run = (steps: Record<string, unknown>[]) => stateAfter(props, steps)

  it('Console 打 querySelector:找得到回元素,找不到回 null', () => {
    const st = run([{ run: "document.querySelector('#cart-btn')" }])
    expect(st).toMatchObject({ open: true, tab: 'console', found: false })
    expect(st.console.at(-1)).toMatchObject({ level: 'out', text: 'null' })
    const ok = run([{ run: "document.querySelector('#cartBtn')" }])
    expect(ok.found).toBe(true)
    expect(ok.console.at(-1)?.text).toContain('button')
  })

  it('改文字只在這一次:重新整理就恢復;沒修好的錯誤重新整理會再出現,修好就不會', () => {
    let st = run([{ run: "document.querySelector('.title').textContent = '小安的店'" }])
    expect(st.texts).toEqual({ title: '小安的店' })
    st = run([{ error: '另一則' }, { reload: true }])
    expect(st.console.map((m) => m.text)).toEqual(['壞了'])
    st = run([{ fix: true }, { reload: true }])
    expect(st.console).toEqual([])
    expect(() => run([{ fix: true }, { fix: true }])).toThrow('已經修好')
  })

  it('reset 回到起始畫面但留下對話', () => {
    const st = run([{ chat: { user: '嗨' } }, { pane: 'ai' }, { open: true }, { fix: true }, { run: "document.querySelector('h1')" }, { reset: true }])
    expect(st).toMatchObject({ open: false, fixed: false, found: false, pane: 'ai' })
    expect(st.console.map((m) => m.text)).toEqual(['壞了'])
    expect(st.chat).toHaveLength(1)
  })

  it('AI 助手要有 play 才能寫', () => {
    expect(() => actor.init!({ assistant: {} })).toThrow('play')
    expect(() => actor.init!({ play: true, asks: [{ say: 'a', turns: [{}] }] })).toThrow('assistant')
  })
})

describe('AI 選項只列目前情境相關的', () => {
  const props = { play: true, assistant: {}, console: [] }
  const ask = (say: string, when?: string[]) => ({ say, turns: [{ do: { tab: 'console' } }], when })
  it('asked: 可以寫選項的 id', () => {
    const all = [{ id: 'one', say: '第一句', turns: [{}] }, { id: 'two', say: '第二句', turns: [{}], when: ['asked:one'] }]
    const none = stateAfter(props, [])
    const after = stateAfter(props, [{ chat: { user: '第一句' } }])
    expect(askRelevant(all[1], none, all)).toBe(false)
    expect(askRelevant(all[1], after, all)).toBe(true)
  })
  it('依分頁、選取、修好與否、問過沒有', () => {
    const st = (steps: Record<string, unknown>[]) => stateAfter(props, steps)
    expect(askRelevant(ask('a', ['tab:console']), st([]))).toBe(false)
    expect(askRelevant(ask('a', ['tab:console']), st([{ tab: 'console' }, { open: true }].reverse() as never))).toBe(true)
    expect(askRelevant(ask('a', ['selected:name']), st([{ open: 'name' }]))).toBe(true)
    expect(askRelevant(ask('a', ['!cssFixed']), st([{ fix: 'css' }]))).toBe(false)
    expect(askRelevant(ask('b', ['asked:a']), st([{ chat: { user: 'a' } }]))).toBe(true)
    expect(askRelevant(ask('a'), st([{ chat: { user: 'a' } }]))).toBe(false)
    expect(() => askRelevant(ask('a', ['bogus']), st([]))).toThrow('不認得')
  })
})
