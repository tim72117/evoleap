import { describe, expect, it } from 'vitest'
// @ts-expect-error scripts 端的 .mjs 沒有型別宣告
import { demoSpeakerLines, narrationLines } from '../../../scripts/lib/narrationLines.mjs'
import { expandChapters } from './sceneNormalize'
import { chaptersOfPlan, checkDemo, checkScenes, planDemo, planScenes } from './demoEngine'
import { effectivePlace } from '../../live/stageLayout'

const script = {
  title: 't',
  cast: { as: { actor: 'ai-assistant', props: {} }, web: { actor: 'browser' } },
  speakers: { narrator: { via: 'narration', voice: true }, user: { via: 'send', to: 'as' } },
  page: { stages: [{ promptsFrom: 'dev' }] },
  chapters: [{ id: 'c', scenes: [{ id: 'dev', interact: true, content: [
    { id: 'i1', segment: 's', ms: 20000, lines: [
      { who: 'narrator', text: '旁白' },
      { who: 'user', text: '第一段' },
      { who: 'as', text: '好', ms: 900 },
      { who: 'user', text: '第二段', voice: true },
      { who: 'web', do: { site: 'b' }, re: 'done' },
    ] },
    { id: 'i2', lines: [{ who: 'narrator', text: '只有字幕', voice: false }] },
  ] }] }],
}

describe('章節台詞 lines', () => {
  it('展開結果過得了播放端檢查,分段點用章節名稱', () => {
    const step = (expandChapters({ ...script, chapters: [{ ...script.chapters[0], title: '第一章' }] }) as any).steps[0]
    const demo = checkDemo(step.demo, 'x')
    const plan = planDemo(demo, () => 1000)
    plan.scenes = planScenes(plan, checkScenes(step.scenes, demo, 'x'))
    expect(chaptersOfPlan(plan, 0)).toEqual([{ at: 0, label: '第一章' }])
  })
  it('展開成 say、do、asks、試玩選單與課程頁提示詞', () => {
    const out = expandChapters(script) as any
    const [i1, i2] = out.steps[0].demo
    expect(i1.say).toBe('旁白')
    expect(i1.do).toEqual([{ aiSend: 'i1-p1', at: 0, on: 'as' }, { aiSend: 'i1-p2', at: 7000, on: 'as' }])
    expect(i2.voice).toBe(false)
    expect(out.cast.as.props.asks['i1-p1']).toMatchObject({ prompt: '第一段', reply: [{ say: '好', ms: 900 }], autoApply: true })
    expect(out.cast.as.props.asks['i1-p2'].result).toEqual([{ site: 'b', on: 'web' }])
    expect(out.steps[0].scenes[0].initial).toEqual([{ asksOn: ['i1-p1', 'i1-p2'], on: 'as' }])
    expect(out.page.stages[0].prompts).toEqual(['第一段', '第二段'])
    expect((script.cast.as.props as any).asks).toBeUndefined()
  })
  it('配音:旁白預設配、提示詞與回覆預設不配,voice 可逐行覆寫', () => {
    expect(narrationLines(script)).toEqual(['旁白'])
    expect(demoSpeakerLines(script).lines.map((l: { text: string }) => l.text)).toEqual(['第二段'])
  })
})

describe('場景走位', () => {
  const script = {
    cast: { web: {}, desk: {} }, player: { stage: { focus: 'web' } },
    chapters: [{ id: 'c', scenes: [
      { id: 'a', blocking: { base: 'desk' }, content: [{ id: 'i1', lines: [{ blocking: { base: 'web' }, at: 500 }] }] },
      { id: 'b', content: [{ id: 'i2', lines: [] }] },
    ] }],
  }
  it('沿用前面的狀態,中途走位寫進時間軸', () => {
    const step = (expandChapters(script) as any).steps[0]
    expect(step.demo[0].do.map((a: any) => a.at)).toEqual([0, 500])
    expect(step.scenes[1].initial[0].layout.place).toEqual({ desk: { hold: true, show: false }, web: { hold: true, show: true, slot: 'base' } })
    expect(step.scenes[0]).not.toHaveProperty('blocking')
  })
  it('學員接手時照舊', () => {
    const place = { web: { show: false, hold: true }, other: { show: false } }
    expect(effectivePlace(place, {}, true)).toEqual({ web: { show: false, hold: true } })
  })
  it('不在 cast 的演員報錯', () => {
    expect(() => expandChapters({ ...script, cast: { web: {} } })).toThrow('desk')
  })
})
