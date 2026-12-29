import { describe, expect, it } from 'vitest'
import { addChapter, addScene, chaptersOf, findScene, moveChapter, moveScene, removeChapter, removeScene, renameChapter, sceneAsks, stepChapter, stepScene } from './chaptersModel'

const script = {
  cast: { as: { actor: 'ai-assistant', props: { asks: { a: { label: '甲', prompt: '做甲' }, b: { prompt: '做乙' } } } } },
  chapters: [{ id: 'c', title: '章', scenes: [{ id: 's', content: [{ id: 'x', do: [{ on: 'as', aiSend: 'a' }] }], entry: { flow: [{ on: 'as', asksOn: ['a', 'b'] }] } }] }],
}

describe('章節格式讀取', () => {
  it('找章節與場景,舊格式回 null', () => {
    expect(chaptersOf({ steps: [] })).toBeNull()
    expect(chaptersOf(script)?.[0].scenes[0].id).toBe('s')
    expect(findScene(script, 's')?.content).toHaveLength(1)
    expect(findScene(script, 'none')).toBeNull()
  })
  it('列出場景用到的提示詞,不重複', () => {
    expect(sceneAsks(script, findScene(script, 's')!).map((x) => [x.key, x.label, x.prompt])).toEqual([['a', '甲', '做甲'], ['b', 'b', '做乙']])
  })
})

describe('章節結構操作', () => {
  const sc = (id: string, extra: object = {}) => ({ id, ...extra, content: [{ id: `${id}-a`, segment: id, say: id, ms: 1000 }] })
  const make = () => ({ chapters: [
    { id: 'v05', scenes: [sc('fifth'), sc('export')] },
    { id: 'v06', scenes: [sc('sixth'), sc('safe', { interact: true, initial: [1] }), sc('fail')] },
  ] })
  const shape = (s: unknown) => chaptersOf(s)!.map((c) => `${c.id}:${c.scenes.map((x) => x.id).join(',')}`).join(' ')

  it('拖曳:移到指定位置,空章節移除', () => {
    const s = make()
    moveScene(s, 'fail', 'v05', 'export')
    expect(shape(s)).toBe('v05:fifth,fail,export v06:sixth,safe')
    moveScene(s, 'sixth', 'v05', null)
    moveScene(s, 'safe', 'v05', null)
    expect(shape(s)).toBe('v05:fifth,fail,export,sixth,safe')
    const m = make()
    moveChapter(m, 'v06', 'v05')
    expect(shape(m)).toBe('v06:sixth,safe,fail v05:fifth,export')
  })
  it('跨章節搬移不帶走別的場景,互動設定保留', () => {
    const s = make()
    stepScene(s, 'sixth', -1)
    expect(shape(s)).toBe('v05:fifth,export,sixth v06:safe,fail')
    stepScene(s, 'safe', -1)
    stepScene(s, 'safe', -1)
    expect(shape(s)).toBe('v05:fifth,export,safe,sixth v06:fail')
    expect(findScene(s, 'safe')).toMatchObject({ interact: true, initial: [1] })
    stepScene(s, 'fail', -1) // 原章節空了就移除
    expect(shape(s)).toBe('v05:fifth,export,safe,sixth,fail')
  })
  it('新增、刪除、搬移、改名章節與場景', () => {
    const s = make()
    const scene = addScene(s, 'v05')
    expect(shape(s)).toBe(`v05:fifth,export,${scene} v06:sixth,safe,fail`)
    removeScene(s, scene)
    const ch = addChapter(s, 'v05')
    stepChapter(s, ch, -1)
    expect(chaptersOf(s)![0].id).toBe(ch)
    expect(findScene(s, `${ch}-s`)!.content[0].segment).toBe('新場景')
    renameChapter(s, ch, '改名')
    expect(chaptersOf(s)![0].title).toBe('改名')
    removeChapter(s, ch)
    removeChapter(s, 'v06')
    expect(shape(s)).toBe('v05:fifth,export')
    expect(() => removeChapter(s, 'v05')).toThrow('至少')
  })
})
