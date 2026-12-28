import { describe, expect, it } from 'vitest'
import type { ScriptStep } from '../../live/types'
import type { StageScript } from '../../live/stage'
import { normalizeScenes } from './sceneNormalize'
import { momentsOf } from './scene'
import { withDemoTimeline } from './demoTimeline'

const parse = (s: string): Record<string, unknown> => JSON.parse(s)

describe('normalizeScenes(對照 Go 端 scriptscene 測試)', () => {
  it('頂層場景分配到包住 from 的步驟、接在舊場景後面,頂層欄位移除,輸入不被改動', () => {
    const input = parse(`{"scenes":[{"id":"s2","from":"b1","to":"b2"}],"steps":[{"checkpoint":"c1","demo":[{"id":"a1"}],"scenes":[{"id":"s1","from":"a1","to":"a1"}]},{"checkpoint":"c2","demo":[{"id":"b1"},{"id":"b2"}]}]}`)
    const snapshot = JSON.stringify(input)
    const out = normalizeScenes(input) as { scenes?: unknown; steps: { scenes?: { id: string }[] }[] }
    expect('scenes' in out).toBe(false)
    expect(out.steps[0].scenes?.map((s) => s.id)).toEqual(['s1'])
    expect(out.steps[1].scenes).toEqual([{ id: 's2', from: 'b1', to: 'b2' }])
    expect(JSON.stringify(input)).toBe(snapshot)
  })
  it('同一步驟舊場景在前、頂層場景接在後', () => {
    const out = normalizeScenes(parse(`{"scenes":[{"id":"t","from":"a1","to":"a1"}],"steps":[{"demo":[{"id":"a1"}],"scenes":[{"id":"o","from":"a1","to":"a1"}]}]}`)) as { steps: { scenes: { id: string }[] }[] }
    expect(out.steps[0].scenes.map((s) => s.id)).toEqual(['o', 't'])
  })
  it('沒有頂層 scenes 原樣回傳同一個物件', () => {
    const input = parse(`{"steps":[]}`)
    expect(normalizeScenes(input)).toBe(input)
  })
  const cases: Record<string, [string, RegExp]> = {
    跨步驟: [`{"scenes":[{"id":"s","from":"a1","to":"b1"}],"steps":[{"demo":[{"id":"a1"}]},{"demo":[{"id":"b1"}]}]}`, /跨了第 1 步與第 2 步/],
    找不到: [`{"scenes":[{"id":"s","from":"x","to":"x"}],"steps":[{"demo":[{"id":"a1"}]}]}`, /不是任何 demo 項目 id/],
    '缺 id': [`{"scenes":[{"from":"a1","to":"a1"}],"steps":[{"demo":[{"id":"a1"}]}]}`, /頂層場景缺 id/],
    'id 重複': [`{"scenes":[{"id":"s","from":"a1","to":"a1"}],"steps":[{"demo":[{"id":"a1"}],"scenes":[{"id":"s","from":"a1","to":"a1"}]}]}`, /場景 id「s」重複/],
    'demo 重複': [`{"scenes":[{"id":"s","from":"a1","to":"a1"}],"steps":[{"demo":[{"id":"a1"}]},{"demo":[{"id":"a1"}]}]}`, /場景「s」的 from「a1」在第 1、2 步重複/],
  }
  for (const [name, [js, msg]] of Object.entries(cases)) it(`錯誤:${name}`, () => expect(() => normalizeScenes(parse(js))).toThrow(msg))
})

// 端到端:同樣的場景寫在頂層與寫在步驟底下,產生相同的互動點與示範計畫
const st = (n: string): ScriptStep => ({ [n]: true }) as unknown as ScriptStep
const demo = [
  { id: 'i1', segment: 'one', ms: 1000, do: st('p1') },
  { id: 'i2', ms: 1000, do: st('p2') },
  { id: 'i3', segment: 'two', ms: 1000, do: st('p3') },
]
const scenes = [
  { id: 'a', title: 'A', from: 'i1', to: 'i2', interact: true },
  { id: 'b', from: 'i3', to: 'i3' },
]
const step = (extra: object) => ({ id: 'm1', checkpoint: '互動一', options: [{ label: 'x', steps: [] }], live: true, stage: { focus: 'main' }, demo, ...extra })
const base = { title: 't', cast: {} }

describe('頂層場景與舊格式等價', () => {
  const legacy = { ...base, steps: [step({ scenes })] } as unknown as StageScript
  const top = { ...base, scenes, steps: [step({})] } as unknown as StageScript
  it('互動點與示範計畫相同', () => {
    const a = momentsOf(normalizeScenes(top) as StageScript)
    const b = momentsOf(legacy)
    expect(a[0].scenes).toHaveLength(2)
    expect(a).toEqual(b)
    const plan = (ms: typeof a) => withDemoTimeline({ ...base, steps: [] } as unknown as StageScript, ms, undefined).plans
    expect(plan(a)).toEqual(plan(b))
    expect(plan(a).m1.scenes?.map((s) => s.id)).toEqual(['a', 'b'])
  })
})

it('沒被場景指到的跨步驟重複 id 放行(對照 Go 端)', () => {
  const js = `{"scenes":[{"id":"s","from":"b1","to":"b1"}],"steps":[{"demo":[{"id":"a1"},{"id":"b1"}]},{"demo":[{"id":"a1"}]}]}`
  expect(() => normalizeScenes(JSON.parse(js))).not.toThrow()
})
