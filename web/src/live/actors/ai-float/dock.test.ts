import { beforeAll, describe, expect, it } from 'vitest'
import { ACTORS } from '../index'
import { ensureActors } from '../lazy'
import { defineActor, type AnyActor } from '../../types'
import { DOCK_MS, dockFontScale, dockProgress, dockRect, lerpRect } from './dock'
import { applyStep, durationOf, initState, toolDocked, KINDS, type AiFloatProps, type AiFloatState, type Kind } from './model'
import macScreen from '../mac-screen/actor'

const pad = defineActor<'write', Record<string, unknown>, object, { n: number }>({
  name: 'test-dockpad',
  kinds: ['write'],
  duration: () => 300,
  init: () => ({ n: 0 }),
  apply: (st) => ({ n: st.n + 1 }),
  mount: () => ({ render: () => {}, target: () => null }),
})
const props: AiFloatProps = { tools: [{ pane: 'code', label: '程式', actor: 'test-dockpad' }, { pane: 'other', label: '別的', actor: 'test-dockpad' }] }
const run = (st: AiFloatState, steps: object[]): AiFloatState => steps.reduce<AiFloatState>((x, s) => applyStep(x, KINDS.find((k) => k in s) as Kind, s as Record<string, unknown>), st)

beforeAll(async () => {
  ACTORS['test-dockpad'] = pad as unknown as AnyActor
  ACTORS['mac-screen'] = macScreen as unknown as AnyActor
  await ensureActors(['ai-float', 'mac-screen'])
})

describe('停靠的矩形', () => {
  const wrap = { x: 0, y: 0, w: 1000, h: 600 }
  it('展示區夾在外框裡,右邊扣掉工具列預留', () => {
    expect(dockRect(wrap, { x: 100, y: 50, w: 700, h: 500 })).toEqual({ x: 100, y: 50, w: 700, h: 500 })
    expect(dockRect(wrap, { x: 100, y: 50, w: 700, h: 500 }, 60)).toEqual({ x: 100, y: 50, w: 640, h: 500 })
    expect(dockRect(wrap, { x: -20, y: -10, w: 1200, h: 900 })).toEqual({ x: 0, y: 0, w: 1000, h: 600 })
    expect(dockRect(wrap, { x: 0, y: 0, w: 30, h: 30 }, 80).w).toBe(1)
  })
  it('lerpRect:位置與寬高一起過渡', () => {
    const a = { x: 600, y: 10, w: 380, h: 580 }
    const b = { x: 100, y: 50, w: 700, h: 500 }
    expect(lerpRect(a, b, 0)).toEqual(a)
    expect(lerpRect(a, b, 1)).toEqual(b)
    expect(lerpRect(a, b, 0.5)).toEqual({ x: 350, y: 30, w: 540, h: 540 })
  })
  it('字級倍數:寬高比例取小的,跟著停靠程度走', () => {
    const a = { x: 0, y: 0, w: 400, h: 500 }
    const b = { x: 0, y: 0, w: 800, h: 600 }
    expect(dockFontScale(a, b, 1)).toBeCloseTo(1.2)
    expect(dockFontScale(a, b, 0)).toBe(1)
    expect(dockFontScale(a, b, 0.5)).toBeCloseTo(1.1)
  })
})

describe('停靠的動畫進度(只看狀態與這一步的進度)', () => {
  const anim = { ms: 1000, animate: true }
  it('停靠:0 → 1;放開:1 → 0;中點是 0.5', () => {
    expect(dockProgress(true, anim, 0)).toBe(0)
    expect(dockProgress(true, anim, 500)).toBeCloseTo(0.5)
    expect(dockProgress(true, anim, 1000)).toBe(1)
    expect(dockProgress(false, anim, 0)).toBe(1)
    expect(dockProgress(false, anim, 500)).toBeCloseTo(0.5)
    expect(dockProgress(false, anim, 5000)).toBe(0)
  })
  it('不在這一步(沒有進度)、面板原本沒開(animate: false)、減少動態時直接是目標狀態', () => {
    expect(dockProgress(true, anim, null)).toBe(1)
    expect(dockProgress(false, anim, null)).toBe(0)
    expect(dockProgress(true, { ms: 1000, animate: false }, 100)).toBe(1)
    expect(dockProgress(true, anim, 100, true)).toBe(1)
    expect(dockProgress(false, anim, 100, true)).toBe(0)
  })
  it('seek:同樣的狀態與進度算出同樣的結果,和之前走過什麼無關', () => {
    expect([0, 300, 700].map((t) => dockProgress(true, anim, t))).toEqual([0, 300, 700].map((t) => dockProgress(true, anim, t)))
    expect(dockProgress(true, anim, 300)).toBeLessThan(dockProgress(true, anim, 700))
  })
})

describe('toolDock、toolFloat 的狀態', () => {
  it('停靠與放開記在 docked;面板原本開著才有動畫,沒開就直接是目標狀態', () => {
    let st = run(initState(props), [{ toolOpen: 'code' }])
    st = applyStep(st, 'toolDock', { toolDock: 'code', ms: 900 })
    expect(st.docked).toEqual(['code'])
    expect(st.panel).toBe('code')
    expect(st.from.dock).toEqual({ id: 'code', ms: 900, animate: true })
    st = applyStep(st, 'toolFloat', { toolFloat: 'code' })
    expect(st.docked).toEqual([])
    expect(st.from.dock).toEqual({ id: 'code', ms: DOCK_MS, animate: true })
    const fresh = applyStep(initState(props), 'toolDock', { toolDock: 'code' })
    expect(fresh.from.dock?.animate).toBe(false)
    expect(fresh.panel).toBe('code')
  })
  it('時間 = ms(沒寫用預設),下一步會清掉這一步的動畫資訊', () => {
    const open = run(initState(props), [{ toolOpen: 'code' }])
    expect(durationOf('toolDock', { toolDock: 'code', ms: 450 }, props, open)).toBe(450)
    expect(durationOf('toolFloat', { toolFloat: 'code' }, props, open)).toBe(DOCK_MS)
    expect(applyStep(applyStep(open, 'toolDock', { toolDock: 'code' }), 'toolClose', { toolClose: true }).from.dock).toBeUndefined()
  })
  it('收起面板就不再停靠;換別的面板時記得誰停靠著', () => {
    let st = run(initState(props), [{ toolOpen: 'code' }, { toolDock: 'code' }, { toolOpen: 'other' }])
    expect(st.docked).toEqual(['code'])
    st = run(st, [{ toolOpen: 'code' }, { toolClose: true }])
    expect(st.docked).toEqual([])
  })
  it('toolDocked:面板開著而且停靠才算(工具列圖示標色、不可點)', () => {
    let st = run(initState(props), [{ toolOpen: 'code' }])
    expect(toolDocked(st, 'code')).toBe(false)
    st = run(st, [{ toolDock: 'code' }])
    expect(toolDocked(st, 'code')).toBe(true)
    expect(toolDocked(st, 'other')).toBe(false)
    expect(toolDocked(run(st, [{ toolOpen: 'other' }]), 'code')).toBe(false)
    expect(toolDocked(run(st, [{ toolFloat: 'code' }]), 'code')).toBe(false)
  })
  it('tools[].dock: true:一開始就停靠並開著;AI 面板打開與它共存', () => {
    const p: AiFloatProps = { tools: [{ pane: 'code', label: '程式', actor: 'test-dockpad', dock: true }, { pane: 'other', label: '別的', actor: 'test-dockpad' }] }
    let st = initState(p)
    expect(st.docked).toEqual(['code'])
    expect(st.panel).toBe('code')
    expect(toolDocked(st, 'code')).toBe(true)
    st = applyStep(st, 'aiOpen', { aiOpen: true })
    expect(st.open).toBe(true)
    expect(st.panel).toBe('code')
    st = applyStep(st, 'tool', { tool: { code: { write: 1 } } })
    expect(st.open).toBe(true)
    st = applyStep(st, 'aiClose', { aiClose: true })
    expect(st.open).toBe(false)
    expect(st.panel).toBe('code')
    expect(st.docked).toEqual(['code'])
  })
  it('浮動(沒停靠)的工具面板:AI 面板打開仍收起它(同時間只開一個)', () => {
    let st = run(initState(props), [{ toolOpen: 'code' }])
    st = applyStep(st, 'aiOpen', { aiOpen: true })
    expect(st.panel).toBeNull()
  })
  it('dock 寫錯、超過一個 → 丟錯', () => {
    const two: AiFloatProps = { tools: [{ pane: 'a', label: 'a', actor: 'test-dockpad', dock: true }, { pane: 'b', label: 'b', actor: 'test-dockpad', dock: true }] }
    expect(() => initState(two)).toThrow('dock')
    expect(() => initState({ tools: [{ pane: 'a', label: 'a', actor: 'test-dockpad', dock: 'yes' as never }] })).toThrow('dock')
  })
  it('寫錯:工具不存在、ms 不是正數', () => {
    expect(() => applyStep(initState(props), 'toolDock', { toolDock: 'nope' })).toThrow('toolDock')
    expect(() => applyStep(initState(props), 'toolFloat', { toolFloat: 'code', ms: 0 })).toThrow('ms')
    expect(() => applyStep(initState(props), 'toolDock', { toolDock: 'code', ms: '快' })).toThrow('ms')
  })
})
