import { beforeAll, describe, expect, it } from 'vitest'
import type { AnyActor } from '../../types'
import { ACTORS } from '../index'
import { composeRegions, regionProps } from './regions'

// 假的 page(browser)與 devtools 演員:檢查多區域的轉發與狀態合併,不碰真實畫面
const fake = (name: string, kinds: string[], dur: number): AnyActor => ({
  name,
  kinds,
  init: (p: object) => ({ name, p, log: [] as string[] }),
  apply: (st: unknown, kind: string) => ({ ...(st as object), log: [...(st as { log: string[] }).log, kind] }),
  duration: () => dur,
  autoFocus: (kind: string) => `${name}-${kind}`,
  cursor: (kind: string) => ({ moves: [{ at: 0, target: `t-${kind}` }], clickAt: 1 }),
  interrupts: (s: object) => !('tab' in s),
  mount: () => ({ render() {}, target: () => null }),
}) as unknown as AnyActor

const base = fake('browser', ['site', 'click'], 100)
const comp = composeRegions(base)

beforeAll(() => {
  ACTORS.devtools = fake('devtools', ['tab', 'open'], 700)
})

describe('regionProps', () => {
  it('沒寫 regions 回傳 null;陣列與物件都正規化,devtools 預設 look panel', () => {
    expect(regionProps({})).toBeNull()
    expect(regionProps({ regions: ['page', 'devtools'] })).toEqual({ page: {}, devtools: { look: 'panel' } })
    expect(regionProps({ regions: { devtools: { look: 'x' } } })).toEqual({ devtools: { look: 'x' } })
  })
  it('區域名稱錯、重複、空都丟錯', () => {
    expect(() => regionProps({ regions: { pg: {} } })).toThrow(/區域只能是/)
    expect(() => regionProps({ regions: ['page', 'page'] })).toThrow(/重複/)
    expect(() => regionProps({ regions: {} })).toThrow(/至少/)
    expect(() => regionProps({ regions: { page: 3 } })).toThrow(/物件/)
  })
})

describe('composeRegions', () => {
  const props = { regions: { page: { site: 's' }, devtools: {} } }
  it('kinds 多一個 in,其餘不變', () => {
    expect(comp.kinds).toEqual(['site', 'click', 'in'])
  })
  it('沒有 regions 時全部交給原本的 browser', () => {
    expect((comp.init!({ site: 's' }) as { name: string }).name).toBe('browser')
    expect(comp.duration('click', { click: 'x' }, {}, undefined)).toBe(100)
  })
  it('init 每個區域各有一份狀態;最上層多餘的 props 丟錯', () => {
    const st = comp.init!(props) as { inner: Record<string, { name: string }> }
    expect(Object.keys(st.inner)).toEqual(['page', 'devtools'])
    expect(st.inner.devtools.name).toBe('devtools')
    expect(() => comp.init!({ ...props, site: 's' })).toThrow(/regions\.page\.site/)
  })
  it('沒有 in 的動作是 page 的、in 的動作轉給該區域,狀態互不影響', () => {
    let st = comp.init!(props)
    st = comp.apply!(st, 'click', { click: 'a' })
    st = comp.apply!(st, 'in', { in: 'devtools', do: { tab: 'network' } })
    const inner = (st as { inner: Record<string, { log: string[] }> }).inner
    expect(inner.page.log).toEqual(['click'])
    expect(inner.devtools.log).toEqual(['tab'])
  })
  it('時間用該區域演員的;外層 ms 優先', () => {
    expect(comp.duration('click', { click: 'a' }, props, undefined)).toBe(100)
    expect(comp.duration('in', { in: 'devtools', do: { tab: 'n' } }, props, undefined)).toBe(700)
    expect(comp.duration('in', { in: 'devtools', do: { tab: 'n' }, ms: 50 }, props, undefined)).toBe(50)
  })
  it('目標、滑鼠、interrupts 依區域加前綴或轉發', () => {
    expect(comp.autoFocus!('in', { in: 'devtools', do: { open: true } })).toBe('devtools/devtools-open')
    const st = comp.init!(props)
    expect(comp.cursor!('in', { in: 'devtools', do: { open: true } }, st)?.moves[0].target).toBe('devtools/t-open')
    expect(comp.interrupts!({ in: 'devtools', do: { tab: 'n' } })).toBe(false)
    expect(comp.interrupts!({ in: 'devtools', do: { open: true } })).toBe(true)
  })
  it('用沒開的區域或錯的 in/do 會報錯', () => {
    const st = comp.init!({ regions: { page: { site: 's' } } })
    expect(() => comp.apply!(st, 'in', { in: 'devtools', do: { tab: 'n' } })).toThrow(/沒有開/)
    expect(() => comp.apply!(st, 'in', { in: 'x', do: {} })).toThrow(/in 要是/)
    expect(() => comp.apply!(st, 'in', { in: 'page' })).toThrow(/do/)
    expect(() => comp.apply!(comp.init!(props), 'in', { in: 'devtools', do: { nope: 1 } })).toThrow(/沒有這個動作/)
  })
})
