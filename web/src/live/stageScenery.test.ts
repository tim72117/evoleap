import { describe, expect, it } from 'vitest'
import demo from '../../art/anim/stage-scenery.json'
import { checkSceneryChange, mergeSceneryPatch, resolveScenery, sceneryFrame, type StageScenery } from './sceneryModel'
import { frameOf, prepareScenery, tintOf } from './stageScenery'
import { SETS } from '../anim/sets'
import { defineSets } from './sceneryRegistry'

defineSets(SETS)

const bad = (spec: unknown): (() => unknown) => () => resolveScenery(spec as StageScenery)
const leaf = (svg: string) => ({ objects: { leaf: { svg } }, scatter: [{ object: 'leaf', count: 1 }] })

describe('舞台佈景', () => {
  it('最短寫法與示範腳本', () => {
    expect(resolveScenery({ set: 'park' })).toMatchObject({ fade: 0.4, blur: 2 })
    expect(() => prepareScenery(demo.scenery as unknown as StageScenery)).not.toThrow()
  })
  it('前景色調:白天沒有,黃昏有,換景中取中間值', () => {
    const day: StageScenery = { set: 'bobo-park' }
    const dusk: StageScenery = { set: 'bobo-park', mood: 'dusk' }
    expect(tintOf({ from: null, to: null, p: 1 })).toBeNull()
    expect(tintOf({ from: day, to: day, p: 1 })).toBeNull()
    expect(tintOf({ from: day, to: dusk, p: 1 })).toEqual([1, 0.84, 0.72])
    expect(tintOf({ from: day, to: dusk, p: 0.5 })).toEqual([1, 0.92, 0.86])
  })
  it('寫錯有清楚的訊息', () => {
    expect(bad({ set: 'prak' })).toThrow('找不到場景組「prak」(有:park、classroom、bobo-park、bobo-home)')
    expect(bad({ set: 'park', mood: 'noon' })).toThrow('找不到色調「noon」(有:day、dusk、night')
    expect(bad({ set: 'park', opacity: 1 })).toThrow('不認得的欄位「opacity」')
    expect(bad({ set: 'park', fade: 2, blur: -1 })).toThrow('fade 要在 0–1;blur 要在 0–20')
    expect(bad({})).toThrow('要寫 set')
    expect(bad('park')).toThrow('scenery 要寫成物件')
    expect(bad({ scatter: [{ object: 'x', count: 1 }] })).toThrow('找不到物件「x」')
  })
  it('自帶的 svg 只收畫圖元素', () => {
    for (const svg of ['<image href="a.png"/>', '<script>1</script>', '<g onload="x()"/>', '<g/onclick=x>', '<rect fill="url(https://a/b)"/>']) expect(bad(leaf(svg))).toThrow('物件「leaf」')
    for (const url of [`url(#g)`, `url('#g')`, `url("#g")`, `url( '#g' )`]) expect(bad(leaf(url.includes("'") ? `<rect style="fill:${url}"/>` : `<rect style='fill:${url}'/>`))).not.toThrow()
    for (const url of [`url('https://a/b')`, `url("//a/b")`, `url(a.png#g)`, `url( 'data:x')`]) expect(bad(leaf(url.includes("'") ? `<rect style="fill:${url}"/>` : `<rect style='fill:${url}'/>`))).toThrow('外部資源')
  })
  it('實體、CSS 跳脫、沒用 url() 的載入都擋下', () => {
    for (const svg of [
      `<rect style="fill:url&#40;https://a/b)"/>`,
      `<rect style="mask-image:&#117;rl(https://a/b)"/>`,
      `<rect mask="url&lpar;https://a/b)"/>`,
      `<rect style="fill:u\\72l(https://a/b)"/>`,
      `<rect mask="u\\72l(https://a/b)"/>`,
      `<rect style="mask:image-set('a.png' 1x)"/>`,
      `<rect style="position:fixed"/>`,
      `<g data-t="x"/>`,
    ])
      expect(bad(leaf(svg))).toThrow('物件「leaf」')
  })
  it('型別寫錯是清楚的訊息,不是 TypeError', () => {
    const one = (o: unknown, rule: unknown = { object: 'a', count: 1 }) => bad({ objects: { a: o }, scatter: [rule] })
    expect(bad({ set: 'park', objects: 'x' })).toThrow('objects 要是物件')
    expect(bad({ set: 'park', scatter: 'x' })).toThrow('scatter 要是陣列')
    expect(one(null)).toThrow('物件「a」:要是物件')
    expect(one({ svg: '<g/>', motion: { do: 'fall' } })).toThrow('motion 要是陣列')
    expect(one({ svg: '<g/>', motion: [null] })).toThrow('不認得的動法「undefined」')
    expect(one({ svg: '<g/>', motion: [{ do: 'toString' }] })).toThrow('不認得的動法「toString」')
    expect(one({ svg: '<g/>' }, null)).toThrow('scatter[0]:要是物件')
  })
  it('基底加步驟的部分覆寫', () => {
    const base: StageScenery = { set: 'park', mood: 'dusk', fade: 0.2, objects: { a: { svg: '<g/>', width: 10 } }, scatter: [{ object: 'a', count: 1 }] }
    expect(mergeSceneryPatch(base, { mood: 'night', fade: null, objects: { a: { width: 20 } }, scatter: [] })).toEqual({ set: 'park', mood: 'night', objects: { a: { svg: '<g/>', width: 20 } }, scatter: [] })
    expect(base.mood).toBe('dusk')
  })
  it('步驟換景:依序疊加、false 關掉、只有最後一個在淡化', () => {
    const base: StageScenery = { set: 'park', mood: 'dusk' }
    expect(sceneryFrame(base, [])).toEqual({ from: base, to: base, p: 1 })
    const night = { value: { mood: 'night' }, age: 200, dur: 800 }
    expect(sceneryFrame(base, [night])).toMatchObject({ from: { mood: 'dusk' }, to: { mood: 'night' }, p: 0.25 })
    const off = { value: false as const, age: 900, dur: 800 }
    expect(sceneryFrame(base, [night, off])).toMatchObject({ from: { mood: 'night' }, to: null, p: 1 })
    // 沒有基底也能引入;關掉之後從空白疊起
    expect(sceneryFrame(null, [{ value: { set: 'classroom' }, age: 0, dur: 1 }])).toEqual({ from: null, to: { set: 'classroom' }, p: 1 })
    expect(sceneryFrame(base, [off, { value: { set: 'classroom' }, age: 0, dur: 800 }])).toEqual({ from: null, to: { set: 'classroom' }, p: 0 })
    for (const bad of [null, true, 'park', []]) expect(() => checkSceneryChange(bad)).toThrow('scenery 要寫成')
  })
  it('取景框:地面貼下緣,直式取中間', () => {
    expect(frameOf(1920, 1080)).toEqual({ x: 0, y: 0, w: 1920, h: 1080 })
    expect(frameOf(1080, 1920)).toEqual({ x: 420, y: -840, w: 1080, h: 1920 })
    const wide = frameOf(1200, 500)
    expect([wide.w, wide.y + wide.h]).toEqual([1920, 1080])
  })
})
