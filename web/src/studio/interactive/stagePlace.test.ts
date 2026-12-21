import { describe, expect, it } from 'vitest'
import { checkLayout, effectivePlace, layoutAt, mergeLayout, type Placement } from '../../live/stageLayout'
import type { StageScript } from '../../live/types'
import { momentsOf, staticScript } from './scene'

const half = { x: 0, y: 0, w: '50%', h: '100%' }
const rest: Placement = { x: '50%', y: 0, w: '50%', h: '100%', z: 3, show: true }
const scriptOf = (stage: Record<string, unknown>, top: Record<string, unknown> = { stage: 'flat' }): StageScript =>
  ({
    title: 't',
    ...top,
    cast: { a: { actor: 'arch-map' }, b: { actor: 'arch-map', hidden: true }, c: { actor: 'arch-map' } },
    steps: [{ layout: { place: { a: { slot: 'panel' } } } }, { checkpoint: 'q', id: 'q', options: [{ label: 'ok', steps: [] }], stage }],
  }) as unknown as StageScript
const withB = [{ id: 'b', kinds: [] }]
const build = (place?: Record<string, Placement>) => staticScript(scriptOf({ focus: 'a', with: ['b'] }), {}, 'q', 'a', [], withB, place)
/** 靜態舞台載入後的排位狀態(和 stage.ts 一樣:先 checkLayout 驗證,狀態用原本寫的值算) */
const stateOf = (place: Record<string, Placement>) => {
  const [first] = build(place).steps as unknown as { layout: Parameters<typeof checkLayout>[0] & object }[]
  checkLayout(first.layout)
  return layoutAt([{ start: 0, set: first.layout }], 0)
}

describe('stage.place(初始排版)', () => {
  it('沒寫:靜態腳本與互動模式的排位和原本逐值一樣', () => {
    expect(build(undefined)).toEqual(staticScript(scriptOf({ focus: 'a', with: ['b'] }), {}, 'q', 'a', [], withB))
    expect(build().steps).toEqual([])
    const place = { a: { slot: 'panel' as const }, b: { slot: 'dock' as const } }
    expect(effectivePlace(place, {}, true)).toEqual({ b: { slot: 'dock' } })
    expect(effectivePlace(place, {}, false)).toBe(place)
    expect(mergeLayout(layoutAt([{ start: 0, set: { place } }], 0), { place: { a: null } }).place).toEqual({ b: { slot: 'dock' } })
  })
  it('互動模式與示範中都採用;過渡時間沿用預設', () => {
    const state = stateOf({ a: half, b: rest })
    expect(effectivePlace(state.place, {}, true)).toEqual({ a: half, b: rest })
    expect(effectivePlace(state.place, {}, false).b).toMatchObject(rest)
    expect(state.msSet).toBeUndefined()
  })
  it('示範改過排位:播放中照步驟,學員接手回到初始;null 也回到初始', () => {
    const state = stateOf({ a: half })
    const moved = mergeLayout(state, { place: { a: { slot: 'base', z: 9 } } })
    expect(effectivePlace(moved.place, {}, false).a).toMatchObject({ slot: 'base', z: 9 })
    expect(effectivePlace(moved.place, {}, true)).toEqual({ a: half })
    expect(mergeLayout(moved, { place: { a: null } }).place.a).toMatchObject(half)
    expect(effectivePlace(mergeLayout(moved, { place: { a: null } }).place, {}, true)).toEqual({ a: half })
  })
  it('學員開的工具面板照舊蓋過', () => {
    const state = stateOf({ a: half, b: rest })
    expect(effectivePlace(state.place, { b: true }, true)).toEqual({ a: half, b: { slot: 'panel', show: true, z: 6 } })
    expect(effectivePlace(state.place, { b: false }, true).b).toEqual({ slot: 'panel', show: false, z: 6 })
  })
  it('載入時驗證', () => {
    const ok = { focus: 'a', with: ['b'], place: { a: half, 'b:layer': { slot: 'base' } } }
    expect(momentsOf(scriptOf(ok))[0].stage?.place).toEqual(ok.place)
    const bad: [Record<string, unknown>, RegExp][] = [
      [{ place: { z: half } }, /不在演員表/],
      [{ place: { c: half } }, /stage\.with/],
      [{ place: { a: null } }, /null/],
      [{ place: { a: { slot: 'left' } } }, /stage\.place\.a\.slot/],
      [{ place: { a: { x: 0 } } }, /四個/],
      [{ place: { a: { slot: 'base', initial: { slot: 'base' } } } }, /initial/],
      [{ place: [] }, /stage\.place/],
      [{ split: true }, /split/],
    ]
    for (const [patch, message] of bad) expect(() => momentsOf(scriptOf({ ...ok, ...patch })), JSON.stringify(patch)).toThrow(message)
    expect(() => momentsOf(scriptOf(ok, {}))).toThrow('flat')
  })
})
