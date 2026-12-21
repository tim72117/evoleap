// @ts-expect-error 專案沒有裝 node 的型別;vitest 在 node 裡跑,讀 CSS 原始碼檢查用
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { defineActor, type ActorFrame } from '../../types'
import { ACTORS } from '../index'
import { mountEmbedded } from '../../wrapActor'
import actor, { baseNames, type PlayerState } from './actor'

const seen: ActorFrame<unknown>[] = []
beforeAll(() => {
  ACTORS['stub-base'] = defineActor<'bump', { bump: number }, object, { n: number }>({
    name: 'stub-base',
    kinds: ['bump'],
    init: () => ({ n: 0 }),
    apply: (st, _k, s) => ({ n: st.n + s.bump }),
    duration: () => 120,
    cursor: () => ({ moves: [{ at: 0, target: 'dot', shape: 'pointer' }], clickAt: 50 }),
    mount: () => ({ render: (f) => void seen.push(f as ActorFrame<unknown>), target: (n) => ({ id: `stub:${n}` }) as unknown as HTMLElement }),
  }) as never
})

const props = { base: { actor: 'stub-base' } }

describe('player 的基底', () => {
  it('init:沒寫基底 = null;寫了就建立基底演員的狀態;壞格式丟錯', () => {
    expect(actor.init!({}).base).toBeNull()
    expect(actor.init!(props).base).toEqual({ actor: 'stub-base', inner: { n: 0 } })
    expect(() => actor.init!({ base: {} as never })).toThrow(/actor/)
  })
  it('inner 動作轉給基底演員,player 自己的狀態不變;從頭重算得到同一個結果(seek 安全)', () => {
    const st0 = actor.init!(props)
    const st1 = actor.apply!(st0, 'inner', { inner: { bump: 2 } })
    const st2 = actor.apply!(st1, 'inner', { inner: { bump: 3 } })
    expect(st2.base?.inner).toEqual({ n: 5 })
    expect(st2.pos).toBe(st0.pos)
    expect(actor.apply!(actor.apply!(actor.init!(props), 'inner', { inner: { bump: 2 } }), 'inner', { inner: { bump: 3 } })).toEqual(st2)
  })
  it('沒有基底卻寫 inner:明確丟錯', () => {
    expect(() => actor.apply!(actor.init!({}), 'inner', { inner: { bump: 1 } })).toThrow(/基底/)
    expect(() => actor.duration('inner', { inner: { bump: 1 } }, {}, undefined)).toThrow(/基底/)
  })
  it('duration、cursor 用基底演員自己的;inner 的 ms 覆寫', () => {
    const st = actor.init!(props)
    expect(actor.duration('inner', { inner: { bump: 1 } }, props, st)).toBe(120)
    expect(actor.duration('inner', { inner: { bump: 1, ms: 700 } }, props, st)).toBe(700)
    expect(actor.cursor!('inner', { inner: { bump: 1 } }, st)?.moves[0].target).toBe('dot')
    expect(actor.cursor!('inner', { inner: { bump: 1 } }, { ...st, base: null })).toBeNull()
  })
  it('interrupts:inner 照基底演員、其餘不打斷', () => {
    expect(actor.interrupts!({ tap: 'ai' })).toBe(false)
    expect(actor.interrupts!({ inner: 'oops' } as never)).toBe(true)
  })
  it('baseNames:cast 與巢狀(device 包 player)的 props 裡都找得到', () => {
    expect(baseNames({ cast: { pl: { actor: 'player', props: { base: { actor: 'arch-map' } } } } })).toEqual(['arch-map'])
    expect(baseNames({ cast: { pl: { actor: 'device', props: { actor: 'player', props: { base: { actor: 'arch-map' } } } } } })).toEqual(['arch-map'])
    expect(baseNames({ cast: { pl: { actor: 'player' } } })).toEqual([])
  })
})

describe('mountEmbedded(基底的畫面轉發)', () => {
  const host = {} as HTMLElement
  const st = (n: number): PlayerState => ({ ...actor.init!({}), base: { actor: 'stub-base', inner: { n } } })
  const ev = (kind: string, p = 0.5) => ({ kind, step: kind === 'inner' ? { inner: { bump: 1 } } : { tap: 'ai' }, start: 0, dur: 100, local: 50, p })

  it('只把 kind 是 inner 的動作交給基底演員,view 換成它自己的狀態', () => {
    seen.length = 0
    const m = mountEmbedded<PlayerState>('player', host, { actor: 'stub-base' }, (s) => s.base)
    m.render({ events: [ev('inner'), ev('tap')], view: { state: st(2), prev: st(1), ev: ev('inner') } } as never, 0)
    expect(seen).toHaveLength(1)
    expect(seen[0].events.map((e) => e.kind)).toEqual(['bump'])
    expect(seen[0].view?.state).toEqual({ n: 2 })
    expect(seen[0].view?.prev).toEqual({ n: 1 })
    expect(seen[0].view?.ev?.kind).toBe('bump')
  })
  it('進行中的是 player 自己的動作(tap):基底看不到 ev', () => {
    seen.length = 0
    const m = mountEmbedded<PlayerState>('player', host, { actor: 'stub-base' }, (s) => s.base)
    m.render({ events: [ev('tap')], view: { state: st(1), prev: st(1), ev: ev('tap') } } as never, 0)
    expect(seen[0].events).toEqual([])
    expect(seen[0].view?.ev).toBeNull()
  })
  it('目標名稱轉給基底演員(沒有基底狀態時 view 為 null 也不丟錯)', () => {
    const m = mountEmbedded<PlayerState>('player', host, { actor: 'stub-base' }, (s) => s.base)
    expect((m.target('node:a', null) as unknown as { id: string }).id).toBe('stub:node:a')
  })
})

describe('示範面板不蓋滿基底', () => {
  const css: string = readFileSync(new URL('./actor.css', import.meta.url), 'utf8')
  it('寬畫面:面板寬 50cqw、上緣 24%;窄畫面:寬 78cqw、上緣 38%、下緣 100px,基底上方仍看得到', () => {
    expect(css).toMatch(/\.pl-aipanel \{[^}]*top: 24%;[^}]*width: 50cqw;/)
    expect(css).toMatch(/\.pl-narrow \.pl-aipanel \{[^}]*top: 38%;[^}]*width: 78cqw;[^}]*bottom: 100px;/)
  })
  it('有基底時畫面區不墊深色底(內層演員自己畫背景)', () => {
    expect(css).toMatch(/\.A-player\[data-has-base\] \.pl-screen \{ background: none; \}/)
  })
})

describe('假工具列的顯示動作與 controls', () => {
  it('tools 動作切換狀態;初始值看 props.tools;壞值丟錯;時長 400 毫秒、可用 ms 覆寫', () => {
    expect(actor.init!({}).tools).toBe(true)
    expect(actor.init!({ tools: false }).tools).toBe(false)
    const st = actor.init!({})
    const off = actor.apply!(st, 'tools', { tools: false })
    expect(off.tools).toBe(false)
    expect(actor.apply!(off, 'tools', { tools: true }).tools).toBe(true)
    expect(off.pos).toBe(st.pos)
    expect(() => actor.apply!(st, 'tools', { tools: 'no' as never })).toThrow(/tools 要寫/)
    expect(actor.duration('tools', { tools: false }, {}, st)).toBe(400)
    expect(actor.cursor!('tools', { tools: false }, st)).toBeNull()
  })
  it('tools、controls 的 props 要是布林', () => {
    expect(() => actor.init!({ tools: 'x' as never })).toThrow(/tools 要是/)
    expect(() => actor.init!({ controls: 1 as never })).toThrow(/controls 要是/)
    expect(() => actor.init!({ controls: false })).not.toThrow()
  })
  it('controls:false 不畫控制列,畫面區與基底鋪滿、沒有圓角墊底(與 device 裡的課程畫面同大同位置)', () => {
    const css: string = readFileSync(new URL('./actor.css', import.meta.url), 'utf8')
    expect(css).toMatch(/\[data-controls="off"\] \.pl-vp, [^{]*\.pl-capwrap, [^{]*\.pl-bare \{ pointer-events: none; \}/)
    expect(css).toMatch(/\.A-player \.pl-screen \{ position: absolute; inset: 0;/)
    expect(css).toMatch(/\.A-player \.pl-base \{ position: absolute; inset: 0;/)
    expect(css).toMatch(/\.A-player\[data-has-base\] \.pl-screen \{ border-radius: 0; \}/)
    // device 的 Mac 外框(mac-screen 的視窗)內容區也是 inset:0 鋪滿:兩邊的內層同一個盒子
    const mac: string = readFileSync(new URL('../mac-screen/actor.css', import.meta.url), 'utf8')
    expect(mac).toMatch(/\.ms-appbody \{ position: absolute; inset: 0;/)
    expect(mac).toMatch(/\.ms-appbody > \* \{ position: absolute; inset: 0; \}/)
  })
})

describe('player 互動模式展示', () => {
  const run = (props: Record<string, unknown>, steps: Record<string, unknown>[]) => {
    let st = actor.init!(props as never)
    for (const s of steps) {
      const kind = (actor.kinds as readonly string[]).find((k) => k in s)!
      st = actor.apply!(st, kind as never, s as never)
    }
    return st
  }
  it('controls 動態、playMode、hands、leave、breathe、scriptHere', () => {
    expect(run({ controls: false }, [{ controls: true }]).controls).toBe(true)
    const a = run({}, [{ playMode: 'interact' }, { hands: true }, { breathe: 'btn:mode' }, { scriptHere: true }])
    expect(a).toMatchObject({ mode: 'interact', hands: true, breathe: 'btn:mode', hint: true })
    const b = run({}, [{ playMode: 'interact' }, { hands: true }, { leave: true }])
    expect(b).toMatchObject({ mode: 'auto', hands: null, playing: true })
    expect(b.pos).toBeGreaterThan(0)
  })
  it('壞值丟錯', () => {
    expect(() => run({}, [{ playMode: 'x' }])).toThrow()
    expect(() => run({}, [{ hands: 'yes' }])).toThrow()
  })
})
