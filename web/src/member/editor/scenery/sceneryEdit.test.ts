import { describe, expect, it } from 'vitest'
import type { StageScript } from '../../../live/stage'
import type { TimelineBlock } from '../contract'
import { newChangeStep, scenerySegments, scriptSceneryProblem, stateBeforeScene, stateBeforeStep } from './sceneryEdit'
import { SETS } from '../../../anim/sets'
import { defineSets } from '../../../live/sceneryRegistry'

defineSets(SETS)

const script = (x: object): StageScript => x as unknown as StageScript
const block = (start: number, step: Record<string, unknown>): TimelineBlock => ({ id: `${start}`, index: 0, kind: 'scenery', actor: null, start, dur: 800, label: '', step })

describe('sceneryEdit', () => {
  const s = script({ scenery: { set: 'park' }, steps: [{ wait: 1 }, { scenery: { mood: 'night' } }, { scenery: false }] })
  it('某一步之前的佈景', () => {
    expect(stateBeforeStep(s, 1)).toEqual({ set: 'park' })
    expect(stateBeforeStep(s, 2)).toEqual({ set: 'park', mood: 'night' })
    expect(stateBeforeStep(s, 3)).toBeNull()
  })
  it('章節格式照場景順序疊', () => {
    const c = script({ chapters: [{ id: 'c', scenes: [{ id: 'a', scenery: { set: 'classroom' }, content: [] }, { id: 'b', content: [] }] }] })
    expect(stateBeforeScene(c, 'a')).toBeNull()
    expect(stateBeforeScene(c, 'b')).toEqual({ set: 'classroom' })
  })
  it('關掉整片佈景後,只寫部分覆寫的步驟會被抓出來', () => {
    expect(scriptSceneryProblem(s)).toBeNull()
    expect(scriptSceneryProblem(script({ steps: [{ scenery: { mood: 'night' } }] }))).toContain('第 1 步')
  })
  it('新增換景:沒佈景換公園,有佈景切日夜', () => {
    expect(newChangeStep(script({ steps: [] }), 0).scenery).toEqual({ set: 'park' })
    expect(newChangeStep(s, 1).scenery).toEqual({ mood: 'night' })
  })
  it('mid:型別要對、後面要有步驟', () => {
    const base = { set: 'park' }
    const mid = { scenery: { mood: 'night' }, mid: true }
    expect(scriptSceneryProblem(script({ scenery: base, steps: [mid, { wait: 1 }] }))).toBeNull()
    expect(scriptSceneryProblem(script({ scenery: base, steps: [{ wait: 1 }, mid] }))).toContain('不能是最後一步')
    expect(scriptSceneryProblem(script({ scenery: base, steps: [mid, mid] }))).toContain('第 1 步')
    expect(scriptSceneryProblem(script({ scenery: base, steps: [{ ...mid, mid: 'yes' }, { wait: 1 }] }))).toContain('true 或 false')
  })
  it('時間軸分段:mid 在下一步的中點直接換', () => {
    const go: TimelineBlock = { ...block(501, { go: 'home' }), kind: 'go', dur: 1600 }
    const seg = scenerySegments({ set: 'park' }, [block(500, { scenery: { mood: 'night' }, mid: true }), go], 4000)
    expect(seg.map((x) => [x.start, x.end, x.fade, x.mid])).toEqual([[0, 1301, 0, undefined], [1301, 4000, 0, true]])
  })
  it('時間軸分段', () => {
    expect(scenerySegments(null, [], 1000)).toEqual([])
    const seg = scenerySegments({ set: 'park' }, [block(500, { scenery: { mood: 'night' }, ms: 300 })], 2000)
    expect(seg.map((x) => [x.start, x.end, x.fade])).toEqual([[0, 500, 0], [500, 2000, 300]])
    expect(seg[1]!.state).toEqual({ set: 'park', mood: 'night' })
  })
})
