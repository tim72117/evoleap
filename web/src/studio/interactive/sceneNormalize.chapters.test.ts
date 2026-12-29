import { describe, expect, it } from 'vitest'
import { normalizeScenes } from './sceneNormalize'

const script = {
  title: '課',
  cast: {},
  chapters: [
    { id: 'c1', title: '第一章', scenes: [
      { id: 'dev', title: '開發', content: [{ id: 'a', say: '一' }, { id: 'b', say: '二' }] },
      { id: 'try', title: '試用', interact: true, content: [{ id: 'c', say: '三' }] },
    ] },
  ],
}

describe('章節格式', () => {
  it('展開成一個有 demo 與 scenes 的步驟', () => {
    const out = normalizeScenes(script) as { chapters?: unknown; steps: { checkpoint: string; demo: { id: string }[]; scenes: { id: string; from: string; to: string; interact?: boolean }[] }[] }
    expect(out.chapters).toBeUndefined()
    expect(out.steps).toHaveLength(1)
    expect(out.steps[0].checkpoint).toBe('課')
    expect(out.steps[0].demo.map((d) => d.id)).toEqual(['a', 'b', 'c'])
    expect(out.steps[0].scenes.map((s) => [s.id, s.from, s.to])).toEqual([['dev', 'a', 'b'], ['try', 'c', 'c']])
    expect(script.chapters[0].scenes[0].content).toHaveLength(2)
  })
  it('不合格式就丟錯', () => {
    expect(() => normalizeScenes({ ...script, steps: [] })).toThrow('不能同時寫')
    expect(() => normalizeScenes({ chapters: [{ id: 'c', scenes: [{ id: 's', content: [] }] }] })).toThrow('content')
  })
})

it('場景的 scenery 展開成開場步驟(放在第一項與進場動作最前面)', () => {
  const out = normalizeScenes({ chapters: [{ id: 'c', scenes: [{ id: 's', scenery: false, initial: [{ spotlight: null }], content: [{ id: 'a', do: { wait: 1 } }] }] }] }) as { steps: { demo: { do: unknown[] }[]; scenes: Record<string, unknown>[] }[] }
  const step = out.steps[0]!
  expect(step.demo[0]!.do).toEqual([{ scenery: false, at: 0 }, { wait: 1 }])
  expect(step.scenes[0]!.initial).toEqual([{ scenery: false }, { spotlight: null }])
  expect(step.scenes[0]).not.toHaveProperty('scenery')
})
