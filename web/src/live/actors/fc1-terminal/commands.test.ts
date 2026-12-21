import { afterEach, describe, expect, it, vi } from 'vitest'
import actor from './actor'
import { availableCommands, checkCommands, ownText, pressCommand } from './commands'

const KINDS = actor.kinds as readonly string[]
const commands = [
  { when: { 'web:stage': 'login' }, steps: [{ type: 'login', out: 'ok' }, { on: 'map', click: '#go' }] },
  { steps: [{ type: 'ls' }] },
]

/** 只夠 mount 用的假元素(本專案的單元測試沒有 DOM) */
class Fake {
  private kids = new Map<string, Fake>()
  appended: Fake[] = []
  listeners: Record<string, ((e: unknown) => void)[]> = {}
  classes = new Set<string>()
  dataset: Record<string, string> = {}
  style: Record<string, string> = {}
  innerHTML = ''
  textContent = ''
  className = ''
  hidden = false
  classList = {
    add: (c: string) => void this.classes.add(c),
    remove: (c: string) => void this.classes.delete(c),
    toggle: (c: string, on: boolean) => void (on ? this.classes.add(c) : this.classes.delete(c)),
    contains: (c: string) => this.classes.has(c),
  }
  querySelector(s: string): Fake | null {
    if (s === '[data-held]') return null
    if (!this.kids.has(s)) this.kids.set(s, new Fake())
    return this.kids.get(s)!
  }
  addEventListener(type: string, fn: (e: unknown) => void): void {
    ;(this.listeners[type] ??= []).push(fn)
  }
  append(x: Fake): void {
    this.appended.push(x)
  }
}
const mount = (props: object) => {
  const root = new Fake()
  const inst = actor.mount(root as unknown as HTMLElement, props as never)
  return { root, inst, window: root.querySelector('.ft-window')! }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('沒寫 commands:和原本一樣', () => {
  it('沒有 press、hear、destroy,畫面不多掛東西', () => {
    const { root, inst, window } = mount({})
    expect(Object.keys(inst).sort()).toEqual(['render', 'target'])
    expect(window.appended).toEqual([])
    expect([...root.classes]).toEqual(['A-fc1-terminal'])
  })
  it('狀態和時間不受影響', () => {
    expect(actor.init!({ cwd: '~/a' } as never)).toEqual({ cwd: '~/a', blocks: [] })
    const step = { type: 'ls', out: 'x' }
    expect(actor.duration('type', step as never, {} as never, undefined)).toBe(actor.duration('type', step as never, { commands } as never, undefined))
  })
})

describe('commands 的規則', () => {
  it('沒寫是空清單;寫錯在載入時丟錯', () => {
    expect(checkCommands(undefined, KINDS)).toEqual([])
    expect(checkCommands(commands, KINDS)).toHaveLength(2)
    for (const bad of [[], {}, [{ steps: [] }], [{ steps: [{ print: 'x' }] }], [{ steps: [{ type: 'a' }, { click: '#x' }] }], [{ steps: [{ type: 'a' }], when: 'login' }], [{ steps: [{ type: 'a' }], label: 'x' }]])
      expect(() => actor.init!({ commands: bad } as never), JSON.stringify(bad)).toThrow(/props\.commands/)
  })
  it('when 每一項都相等才看得到', () => {
    expect(availableCommands(commands, {})).toEqual([1])
    expect(availableCommands(commands, { 'web:stage': 'ask' })).toEqual([1])
    expect(availableCommands(commands, { 'web:stage': 'login', other: 'y' })).toEqual([0, 1])
  })
  it('按下去:自己的指令整行貼上,別的演員的步驟原樣送出,不改到腳本', () => {
    expect(ownText(commands[0])).toBe('login')
    expect(pressCommand(commands, 'ft:run:0')).toEqual([{ type: 'login', out: 'ok', paste: true }, { on: 'map', click: '#go' }])
    expect(commands[0].steps[0]).not.toHaveProperty('paste')
    expect(pressCommand(commands, 'ft:run:9')).toBeNull()
    expect(pressCommand(commands, 'et:run:login')).toBeNull()
  })
})

describe('寫了 commands 的演員', () => {
  it('有 press、hear;指令列依訊號出現與收起', () => {
    vi.useFakeTimers()
    vi.stubGlobal('document', { createElement: () => new Fake() })
    const { inst, window } = mount({ commands: [commands[0]] })
    const bar = window.appended[0]
    expect(bar.hidden).toBe(true)
    inst.hear!('map', { 'web:stage': 'login' })
    vi.runAllTimers()
    expect(bar.hidden).toBe(false)
    expect(inst.press!('ft:run:0')).toHaveLength(2)
    inst.hear!('map', { 'web:stage': 'create' })
    vi.runAllTimers()
    expect(bar.hidden).toBe(true)
    inst.destroy!()
  })
})
