import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import actor from './actor'
import { createStageCues, signalClicks } from './stageCues'

/** 只夠 mount 用的假元素(本專案的單元測試沒有 DOM) */
class Fake {
  private kids = new Map<string, Fake>()
  dataset: Record<string, string> = {}
  style: Record<string, string> = {}
  innerHTML = ''
  textContent = ''
  classList = { add: () => {}, toggle: () => {} }
  querySelector(s: string): Fake {
    if (!this.kids.has(s)) this.kids.set(s, new Fake())
    return this.kids.get(s)!
  }
  attachShadow(): Fake {
    return new Fake()
  }
  setAttribute(): void {}
  addEventListener(): void {}
}
const script = { site: 'news-uber-dr' }
beforeAll(async () => {
  await actor.load?.(script)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const mount = (props: object) => {
  const Observer = class {
    observe(): void {}
  }
  vi.stubGlobal('MutationObserver', Observer)
  vi.stubGlobal('ResizeObserver', Observer)
  return actor.mount(new Fake() as unknown as HTMLElement, props as never)
}

describe('browser props.stageCues', () => {
  it('沒寫:沒有 hear、signals,destroy 無條件有(env-tabs 裡的網頁分頁也走這條)', () => {
    expect(Object.keys(mount(script)).sort()).toEqual(['destroy', 'render', 'signal', 'target'])
    expect(actor.init!(script as never)).toEqual({ site: 'news-uber-dr', width: 'desktop', scroll: 'top', clicks: [], loads: 0 })
  })
  it('寫了才有;不是布林在載入時丟錯', () => {
    const inst = mount({ ...script, stageCues: true })
    expect(Object.keys(inst).sort()).toEqual(['destroy', 'hear', 'render', 'signal', 'signals', 'target'])
    expect(() => actor.init!({ ...script, stageCues: 'yes' } as never)).toThrow('stageCues')
  })

  it('換步驟發代號並回報訊號;ai:state 點網頁的通知元素、發「步驟:狀態」,同一狀態只一次', () => {
    vi.useFakeTimers()
    const log: string[] = []
    const cues = createStageCues({ signal: (n) => log.push(`signal ${n}`), cue: (v) => log.push(`cue ${v}`), changed: () => log.push('changed') })
    expect(cues.signals()).toEqual({ 'web:stage': null })
    cues.stage('ask')
    expect(cues.signals()).toEqual({ 'web:stage': 'ask' })
    cues.hear('as', { 'ai:state': 'work' })
    cues.hear('as', { 'ai:state': 'work' })
    cues.hear('as', { 'ai:state': null })
    cues.hear('as', { 'ai:state': 'ask' })
    vi.runAllTimers()
    expect(log).toEqual(['cue ask', 'changed', 'signal ai-work', 'cue ask:work', 'signal ai-ask', 'cue ask:ask'])
    cues.hear('as', { 'ai:state': 'stop' })
    cues.destroy()
    vi.runAllTimers()
    expect(log).toHaveLength(6)
  })

  it('學員接手中只放行新增的通知點擊', () => {
    const clicks = ['#t1', '[data-bw-signal="auth"]', { '#a': 'b' }, '#go5']
    expect(signalClicks(clicks, 0)).toEqual(['[data-bw-signal="auth"]'])
    expect(signalClicks(clicks, 2)).toEqual([])
  })
})
