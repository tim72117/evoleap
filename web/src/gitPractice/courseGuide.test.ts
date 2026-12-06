import { describe, expect, it } from 'vitest'
import { stateAfter } from '../live/actors/fc2-git/actor'
import { isViewStep, reached, taskDone, viewSteps } from './courseGuide'

const props = { commits: ['建立專案'], work: { 'index.html': 'U', '.env': 'U', 'debug.log': 'U' } }

describe('終端機分頁跟著播放位置', () => {
  const views = [
    { at: 90, step: { term: 'git status --short' } },
    { at: 100, step: { term: 'git log' } },
    { at: 120, step: { pane: 'screen' } },
  ]
  it('term、pane 才算這一層的步驟', () => {
    expect(isViewStep({ term: 'ls' })).toBe(true)
    expect(isViewStep({ pane: 'screen' })).toBe(true)
    expect(isViewStep({ chat: { say: '好' } })).toBe(true)
    expect(isViewStep({ ignore: '.env' })).toBe(false)
  })
  it('往前:補上還沒演的(一次跳過去也一樣)', () => {
    expect(viewSteps(views, 0, 50)).toEqual({ steps: [], applied: 0 })
    expect(viewSteps(views, 0, 95)).toEqual({ steps: [{ term: 'git status --short' }], applied: 1 })
    expect(viewSteps(views, 1, 130)).toEqual({ steps: [{ term: 'git log' }, { pane: 'screen' }], applied: 3 })
  })
  it('往回:清掉終端機、回到畫面,再從頭演到那一刻', () => {
    expect(viewSteps(views, 3, 95)).toEqual({ steps: [{ term: 'clear' }, { pane: 'screen' }, { term: 'git status --short' }], applied: 1 })
    expect(viewSteps(views, 3, 10)).toEqual({ steps: [{ term: 'clear' }, { pane: 'screen' }], applied: 0 })
    expect(viewSteps(views, 2, 95).applied).toBe(1)
  })
})

describe('帶著做的 git 課', () => {
  it('小任務照目前狀態判斷', () => {
    const st = (steps: unknown[]) => stateAfter(props, steps)
    expect(taskDone('ignored-one', props, st([{ ignore: '.env' }]))).toBe(true)
    expect(taskDone('ignored-all', props, st([{ ignore: '.env' }]))).toBe(false)
    expect(taskDone('ignored-all', props, st([{ ignore: '.env' }, { ignore: '*.log' }]))).toBe(true)
    expect(taskDone('committed', props, st([{ add: 'index.html' }]))).toBe(false)
    expect(taskDone('committed', props, st([{ add: 'index.html' }, { commit: 'x' }]))).toBe(true)
  })
})

describe('AI 助手的對話跟著播放位置', () => {
  it('往回拖:清掉對話再重演到那裡', () => {
    const views = [{ at: 10, step: { chat: { say: '一' } } }, { at: 20, step: { chat: { say: '二' } } }]
    expect(viewSteps(views, 2, 15)).toEqual({ steps: [{ term: 'clear' }, { chat: 'clear' }, { pane: 'screen' }, { chat: { say: '一' } }], applied: 1 })
  })
})

describe('往回拖', () => {
  it('沒跨過任何分頁步驟也重演(清掉學員中途的對話)', () => {
    const views = [{ at: 10, step: { chat: { say: '一' } } }]
    expect(viewSteps(views, 1, 15, true).steps).toEqual([{ term: 'clear' }, { chat: 'clear' }, { pane: 'screen' }, { chat: { say: '一' } }])
  })
})

describe('瀏覽器課(devtools)', () => {
  it('每一步都跟著播放位置走;往回或按播放時先 reset 再演到目前位置', () => {
    const views = [
      { at: 0, step: { open: true } },
      { at: 1000, step: { tab: 'network' } },
      { at: 5000, step: { reload: true } },
    ]
    expect(isViewStep({ tab: 'console' }, 'devtools')).toBe(true)
    expect(isViewStep({ tab: 'console' })).toBe(false)
    const back = viewSteps(views, 3, 2000, true, 'devtools')
    expect(back.steps[0]).toEqual({ reset: true })
    expect(back.steps.slice(-2)).toEqual([{ open: true }, { tab: 'network' }])
    expect(back.applied).toBe(2)
  })
})

describe('小任務 ask:代號', () => {
  const props = { play: true, assistant: {}, asks: [{ id: 'why', say: '為什麼沒變？', turns: [{}] }] }
  it('代號換成那句話去對照;寫整句也行', () => {
    const history = [{ chat: { user: '為什麼沒變？' } }]
    expect(reached('devtools', 'ask:why', props, history)).toBe(true)
    expect(reached('devtools', 'ask:為什麼沒變？', props, history)).toBe(true)
    expect(reached('devtools', 'ask:why', props, [])).toBe(false)
  })
})
