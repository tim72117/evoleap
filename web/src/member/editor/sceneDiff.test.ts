import { describe, expect, it } from 'vitest'
import type { StageScript } from '../../live/stage'
import { describeChange, diffScenes, sceneKey, sceneOutline } from './sceneDiff'

const demo = (a: string, b: string) => [{ id: a }, { id: b }]
const legacy = (extra: Record<string, unknown> = {}): StageScript =>
  ({ steps: [{ id: 'cp1', checkpoint: '第一點', demo: demo('a', 'b'), scenes: [{ id: 'old', title: '舊場景', from: 'a', to: 'b', ...extra }] }] }) as unknown as StageScript
const top = (extra: Record<string, unknown> = {}): StageScript =>
  ({ steps: [{ id: 'cp1', checkpoint: '第一點', demo: demo('a', 'b') }, { id: 'cp2', demo: demo('c', 'd') }], scenes: [{ id: 'sc', title: '頂層', from: 'c', to: 'd', ...extra }] }) as unknown as StageScript

describe('sceneOutline', () => {
  it('舊格式:場景在互動點底下', () => {
    const o = sceneOutline(legacy())
    expect(o.top).toEqual([])
    expect(o.checkpoints[0].scenes[0]).toMatchObject({ id: 'old', location: 'checkpoint', demoCount: 2 })
  })
  it('頂層場景:列在 top,位置標示為頂層,並帶歸屬步驟', () => {
    const o = sceneOutline(top())
    expect(o.top).toHaveLength(1)
    expect(o.top[0]).toMatchObject({ id: 'sc', location: 'top', step: 2, checkpoint: 'cp2', demoCount: 2, invalid: false })
    expect(o.checkpoints.every((c) => c.scenes.length === 0)).toBe(true)
  })
  it('新舊混用', () => {
    const s = top()
    ;(s.steps[0] as unknown as { scenes: unknown[] }).scenes = [{ id: 'old', from: 'a', to: 'b' }]
    const o = sceneOutline(s)
    expect(o.top.map((x) => x.id)).toEqual(['sc'])
    expect(o.checkpoints[0].scenes.map((x) => x.id)).toEqual(['old'])
  })
  it('normalize 丟錯不崩潰,回 error 與空大綱', () => {
    const bad = top({ from: 'zzz' })
    const o = sceneOutline(bad)
    expect(o.error).toContain('zzz')
    expect(o.top).toEqual([])
    expect(o.checkpoints).toEqual([])
  })
})

describe('diffScenes', () => {
  it('頂層場景新增、修改、刪除', () => {
    const none = { steps: top().steps } as unknown as StageScript
    const added = diffScenes(none, top())
    expect(added).toMatchObject([{ scene: 'sc', kind: 'added', location: 'top' }])
    expect(describeChange(added[0])).toContain('腳本頂層')
    expect(diffScenes(top(), top({ title: '改了' }))).toMatchObject([{ kind: 'changed', fields: ['標題'], location: 'top' }])
    expect(diffScenes(top(), none)).toMatchObject([{ kind: 'removed', location: 'top' }])
    expect(diffScenes(top(), top())).toEqual([])
  })
  it('舊格式照舊', () => {
    expect(diffScenes(legacy(), legacy({ interact: true }))).toMatchObject([{ kind: 'changed', fields: ['互動'], location: 'checkpoint' }])
  })
  it('舊格式搬到頂層:同一場景被視為移除+新增(存放位置不同)', () => {
    const moved = { steps: [{ id: 'cp1', demo: demo('a', 'b') }], scenes: [{ id: 'old', title: '舊場景', from: 'a', to: 'b' }] } as unknown as StageScript
    const kinds = diffScenes(legacy(), moved).map((c) => c.kind).sort()
    expect(kinds).toEqual(['added', 'removed'])
  })
  it('任一版 normalize 出錯:不報異動也不崩潰', () => {
    expect(diffScenes(top(), top({ from: 'zzz' }))).toEqual([])
    expect(diffScenes(top({ from: 'zzz' }), top())).toEqual([])
    expect(diffScenes(null, undefined)).toEqual([])
  })
  it('sceneKey:頂層場景不依步驟', () => {
    expect(sceneKey('cp', 2, 'x', true)).toBe('top/x')
    expect(sceneKey('cp', 2, 'x')).toBe('cp/x')
  })
})
