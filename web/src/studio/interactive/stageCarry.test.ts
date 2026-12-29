import { describe, expect, it } from 'vitest'
import { planDemo, screenOf, stageCarry, type DemoItem } from './demoEngine'

// 舞台層級的 layout / spotlight 跨大段重設保留(演員狀態才重設),和影片時間軸一致
const items = [
  { id: 'a', segment: 'one', say: '一', do: [{ at: 0, layout: { rail: false } }, { at: 100, spotlight: 'ws:x' }] },
  { id: 'b', segment: 'two', say: '二', do: [{ at: 0, aiOpen: true }] },
  { id: 'c', say: '三', do: [{ at: 0, layout: { rail: true } }] },
] as unknown as DemoItem[]

describe('stageCarry', () => {
  const plan = planDemo(items, () => 1000)
  it('重設之前最後的 layout 與非空 spotlight 帶進新的大段', () => {
    expect(stageCarry(plan, 0)).toEqual([])
    expect(stageCarry(plan, 1)).toEqual([{ layout: { rail: false, ms: 0 }, ms: 1, replay: true }, { spotlight: 'ws:x', ms: 1 }])
    expect(stageCarry(plan, 3)).toEqual([{ layout: { rail: true, ms: 0 }, ms: 1, replay: true }, { spotlight: 'ws:x', ms: 1 }])
  })
  it('screenOf 在第二個大段開頭仍帶著 rail:false', () => {
    const { steps } = screenOf(plan, plan.starts[1] + 10)
    expect(steps[0]).toMatchObject({ layout: { rail: false } })
    expect(steps.some((s) => 'aiOpen' in s)).toBe(true)
  })
  it('inset 逐邊疊、重設時瞬間套用(layout.ms 為 0)', () => {
    const insetItems = [
      { id: 'a', segment: 'one', say: '一', do: [{ at: 0, layout: { inset: { bottom: 100 }, ms: 500 } }, { at: 200, layout: { inset: { right: 40 } } }] },
      { id: 'b', segment: 'two', say: '二', do: [{ at: 0, aiOpen: true }] },
    ] as unknown as DemoItem[]
    const p = planDemo(insetItems, () => 1000)
    expect(stageCarry(p, 1)).toEqual([{ layout: { inset: { bottom: 100, right: 40 }, ms: 0 }, ms: 1, replay: true }])
  })
  it('place 逐層疊、重設時瞬間套用,後面的 null 在狀態上才移除', () => {
    const placeItems = [
      { id: 'a', segment: 'one', say: '一', do: [{ at: 0, layout: { place: { 'ws:player': { slot: 'base', z: 10 } } } }, { at: 200, layout: { place: { 'ws:player': { show: false } } } }] },
      { id: 'b', segment: 'two', say: '二', do: [{ at: 0, aiOpen: true }] },
    ] as unknown as DemoItem[]
    const p = planDemo(placeItems, () => 1000)
    expect(stageCarry(p, 1)).toEqual([{ layout: { place: { 'ws:player': { slot: 'base', z: 10, show: false } }, ms: 0 }, ms: 1, replay: true }])
  })
})

describe('stageCarry:佈景', () => {
  it('照順序重送換景,關掉之前的不用', () => {
    const list = [
      { id: 'a', segment: 'one', say: '一', do: [{ at: 0, scenery: { set: 'park' } }, { at: 10, scenery: false }, { at: 20, scenery: { set: 'classroom' } }, { at: 30, scenery: { mood: 'night' } }] },
      { id: 'b', segment: 'two', say: '二' },
    ] as unknown as DemoItem[]
    expect(stageCarry(planDemo(list, () => 1000), 1)).toEqual([false, { set: 'classroom' }, { mood: 'night' }].map((scenery) => ({ scenery, ms: 1 })))
  })
})
