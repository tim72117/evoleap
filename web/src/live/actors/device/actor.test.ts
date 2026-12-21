import { beforeAll, describe, expect, it } from 'vitest'
// @ts-expect-error 專案沒有裝 node 的型別;vitest 在 node 裡跑,讀原始碼檢查用
import { readFileSync } from 'node:fs'
import { defineActor } from '../../types'
import { ACTORS } from '../index'
import actor, { wrappedNames } from './actor'
import { wrapInterrupts } from '../../wrapActor'
import { DEFAULT_BREAKPOINTS, normalizeBreakpoints, pickDevice } from './layout'

beforeAll(() => {
  ACTORS['stub-inner'] = defineActor<'bump', { bump: number }, object, { n: number }>({
    name: 'stub-inner', kinds: ['bump'], init: () => ({ n: 0 }), apply: (st, _k, s) => ({ n: st.n + s.bump }), duration: () => 100, mount: () => ({ render() {}, target: () => null }),
  }) as never
})

describe('device 選裝置', () => {
  it('依寬度:≤600 iphone、≤1024 ipad、其餘 mac(邊界含等於)', () => {
    expect(pickDevice(375, 'auto')).toBe('iphone')
    expect(pickDevice(600, 'auto')).toBe('iphone')
    expect(pickDevice(601, 'auto')).toBe('ipad')
    expect(pickDevice(1024, 'auto')).toBe('ipad')
    expect(pickDevice(1025, 'auto')).toBe('mac')
    expect(pickDevice(0, 'auto')).toBe('iphone')
  })
  it('固定 device 不看寬度', () => {
    expect(pickDevice(300, 'mac')).toBe('mac')
    expect(pickDevice(3000, 'iphone')).toBe('iphone')
    expect(pickDevice(800, 'ipad')).toBe('ipad')
  })
  it('自訂 breakpoints', () => {
    const bp = normalizeBreakpoints({ iphone: 500, ipad: 900 })
    expect(pickDevice(500, 'auto', bp)).toBe('iphone')
    expect(pickDevice(900, 'auto', bp)).toBe('ipad')
    expect(pickDevice(901, 'auto', bp)).toBe('mac')
    expect(normalizeBreakpoints({ ipad: 1200 })).toEqual({ iphone: 600, ipad: 1200 })
    expect(normalizeBreakpoints(undefined)).toEqual(DEFAULT_BREAKPOINTS)
  })
  it('breakpoints 不合法會丟錯', () => {
    expect(() => normalizeBreakpoints({ iphone: 800, ipad: 800 })).toThrow(/小於/)
    expect(() => normalizeBreakpoints({ iphone: -1 })).toThrow(/大於 0/)
    expect(() => normalizeBreakpoints([] as never)).toThrow(/breakpoints/)
  })
})

describe('device props', () => {
  it('init 驗證', () => {
    expect(() => actor.init!({ actor: 'stub-inner', device: 'tv' as never })).toThrow(/device/)
    expect(() => actor.init!({ actor: 'stub-inner', breakpoints: { iphone: 900, ipad: 800 } })).toThrow(/小於/)
    expect(() => actor.init!({} as never)).toThrow(/actor/)
    expect(actor.init!({ actor: 'stub-inner', device: 'ipad' })).toEqual({ actor: 'stub-inner', inner: { n: 0 } })
  })
  it('apply 轉發、wrappedNames', () => {
    const st = actor.apply!(actor.init!({ actor: 'stub-inner' }), 'inner', { inner: { bump: 2 } } as never)
    expect(st.inner).toEqual({ n: 2 })
    expect(wrappedNames({ cast: { d: { actor: 'device', props: { actor: 'browser' } } } })).toEqual(['browser'])
  })
})

describe('wrapInterrupts', () => {
  it('inner 不是物件時不丟 TypeError,視為可打斷', () => {
    expect(wrapInterrupts({ inner: 'oops' })).toBe(true)
    expect(wrapInterrupts({ inner: null })).toBe(true)
    expect(wrapInterrupts({})).toBe(true)
  })
})

describe('device 量不到寬度', () => {
  type Fake = { className: string; innerHTML: string; dataset: Record<string, string>; classList: { add(): void }; removeAttribute(): void; insertAdjacentHTML(): void; querySelector(): Fake; clientWidth: number; isConnected: boolean }
  const fake = (): Fake => ({ className: '', innerHTML: '', dataset: {}, classList: { add() {} }, removeAttribute() {}, insertAdjacentHTML() {}, querySelector: () => fake(), clientWidth: 0, isConnected: true })
  it('寬度 0 先畫 mac、之後維持目前裝置;量得到才切換;外層離開 document 就停止觀察', () => {
    for (const name of ['mac-screen', 'iphone-screen']) ACTORS[name] = defineActor<'clock', { clock: string }, object, object>({ name, kinds: ['clock'], init: () => ({}), apply: (st) => st, duration: () => 0, mount: () => ({ render() {}, target: () => null }) }) as never
    let callback: () => void = () => {}
    let disconnected = 0
    const saved = (globalThis as { ResizeObserver?: unknown }).ResizeObserver
    ;(globalThis as { ResizeObserver?: unknown }).ResizeObserver = class { constructor(cb: () => void) { callback = cb } observe() {} disconnect() { disconnected += 1 } }
    try {
      const root = fake()
      const inst = actor.mount!(root as never, { actor: 'stub-inner' })
      const frame = { events: [], view: null } as never
      expect(root.dataset.device).toBe('mac')
      inst.render(frame, 0)
      expect(root.dataset.device).toBe('mac')
      root.clientWidth = 400
      inst.render(frame, 0)
      expect(root.dataset.device).toBe('iphone')
      // 量不到(display:none)不退到視窗寬度,維持 iphone
      root.clientWidth = 0
      inst.render(frame, 0)
      expect(root.dataset.device).toBe('iphone')
      callback()
      expect(root.dataset.device).toBe('iphone')
      expect(disconnected).toBe(0)
      root.isConnected = false
      callback()
      expect(disconnected).toBe(1)
    } finally {
      ;(globalThis as { ResizeObserver?: unknown }).ResizeObserver = saved
      delete ACTORS['mac-screen']
      delete ACTORS['iphone-screen']
    }
  })
})

const deviceCss: string = readFileSync(new URL('./actor.css', import.meta.url), 'utf8')
const stageSrc: string = readFileSync(new URL('../../stage.ts', import.meta.url), 'utf8')

describe('兩個 device 疊在同一個版位(交叉淡化)', () => {
  it('Mac 外框鋪滿自己的容器,所以 device 包 player 與 device 包課程畫面在同一個 base 版位時外框完全重合', () => {
    expect(deviceCss).toMatch(/\.A-device \.dv-host \{ position: absolute; inset: 0; \}/)
    expect(deviceCss).toMatch(/\.A-device \{ position: relative; width: 100%; height: 100%; container-type: size; \}/)
  })
  it('排位的 show 切換在 layout.ms > 0 連續播放時連 opacity、visibility 一起過渡(淡入淡出),演員與層相同', () => {
    expect(stageSrc).toMatch(/opacity \$\{moveMs\}ms ease, visibility \$\{moveMs\}ms/)
  })
})
