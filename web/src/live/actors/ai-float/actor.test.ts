import { beforeAll, describe, expect, it } from 'vitest'
import { ACTORS } from '../index'
import { ensureActors } from '../lazy'
import { defineActor, type AnyActor } from '../../types'
import { applyStep, baseFrameAt, baseState, chatAt, closeStep, initState, inlineAsk, sendAt, showsBaseAsk, durationOf, unsent, asking, openTool, KINDS, type AiFloatProps, type AiFloatState, type Kind } from './model'
import { askRequest, type AdsState } from '../ads-console/model'

// 不是網頁的基底:有自己狀態的假演員
const counter = defineActor<'add', Record<string, unknown>, object, number>({
  name: 'test-counter',
  kinds: ['add'],
  duration: () => 100,
  init: () => 0,
  apply: (n, _k, s) => n + (s.add as number),
  mount: () => ({ render: () => {}, target: () => null }),
})
const props: AiFloatProps = {
  base: { actor: 'test-counter' },
  asks: { up: { prompt: '加五', reply: [{ say: '好' }], result: [{ add: 2 }, { add: 3 }] } },
  triggers: [{ target: 'x', ask: 'up' }],
}
const run = (st: AiFloatState, steps: object[]): AiFloatState => steps.reduce<AiFloatState>((x, s) => applyStep(x, KINDS.find((k) => k in s) as Kind, s as Record<string, unknown>), st)

beforeAll(async () => {
  ACTORS['test-counter'] = counter as unknown as AnyActor
  await ensureActors(['ai-float', 'ads-console'])
})

describe('ai-float 的狀態', () => {
  it('帶入提示詞、送出、結果送回基底', () => {
    let st = initState(props)
    st = applyStep(st, 'aiOpen', { aiOpen: 'up' })
    expect(st).toMatchObject({ open: true, pending: 'up' })
    st = applyStep(st, 'aiSend', { aiSend: true })
    expect(st).toMatchObject({ pending: null, ready: 'up', chat: [{ user: '加五' }, { say: '好' }] })
    expect(chatAt(st, 0).chat).toHaveLength(1)
    st = applyStep(st, 'aiApply', { aiApply: true })
    expect(st).toMatchObject({ open: false, ready: null, applied: ['up'] })
    expect(baseFrameAt(st, 0.1, 0).view?.state).toBe(2)
    expect(baseFrameAt(st, null, 0).view?.state).toBe(5)
    expect(() => applyStep(st, 'aiApply', { aiApply: 'up' })).toThrow('套用過')
  })

  it('腳本播放逐字打,學員點的整段帶入;跳到哪一格都算得出來', () => {
    const typedStep = applyStep(initState(props), 'aiSend', { aiSend: 'up' })
    const auto = applyStep(initState(props), 'aiSend', { aiSend: 'up', auto: true })
    expect(sendAt(typedStep, 0.01).composer).not.toBe('加五')
    expect(sendAt(auto, 0)).toMatchObject({ composer: '加五', press: null, chat: [] })
    const total = durationOf('aiSend', { aiSend: 'up', auto: true }, props, initState(props))
    expect(sendAt(auto, 700 / total).press).toBeGreaterThan(0)
    expect(sendAt(auto, 1)).toMatchObject({ composer: null, p: 1 })
    expect(sendAt(auto, 1).chat).toHaveLength(2)
  })

  it('問過的不再列,基底用 base:ask 問過的同一個 id 也算', () => {
    const st = initState({ ...props, asks: { up: { prompt: '加五' }, more: { prompt: '再加' } } })
    expect(unsent(st)).toEqual(['up', 'more'])
    expect(unsent(applyStep(st, 'aiSend', { aiSend: { key: 'up@1', prompt: '加五' } }))).toEqual(['more'])
  })

  it('學員送出的停在確認卡,按了才往下;拒絕可以再交代', () => {
    const reply = [{ ask: 'rm a', select: 1, denied: '不做' }, { say: '好了' }]
    const st = initState({ ...props, asks: { up: { prompt: '加五', reply: reply as never } } })
    expect(applyStep(st, 'aiSend', { aiSend: 'up' }).chat).toHaveLength(3)
    const waiting = applyStep(st, 'aiSend', { aiSend: 'up', auto: true })
    expect(asking(waiting)).toBe(true)
    expect(waiting.chat).toHaveLength(2)
    expect(applyStep(waiting, 'aiChoose', { aiChoose: 1 }).chat.slice(2)).toEqual([{ choose: 1 }, { say: '好了' }])
    const denied = applyStep(waiting, 'aiChoose', { aiChoose: 0 })
    expect(unsent(denied)).toEqual(['up'])
    expect(denied.chat.at(-1)).toEqual({ say: '不做' })
  })

  it('浮動工具:分頁代號要對;開工具就收 AI,開 AI 就收工具', () => {
    const tools = [{ pane: 'term', label: '終端機' }]
    expect(() => initState({ ...props, tools })).toThrow('tools')
    const base = { actor: 'test-tabs', props: { tabs: [{ id: 'map' }, { id: 'term' }] } }
    ;(ACTORS as Record<string, unknown>)['test-tabs'] = { name: 'test-tabs', kinds: ['pane'], init: () => ({ pane: 'map' }), apply: (_: unknown, __: string, s: { pane: string }) => ({ pane: s.pane }), duration: () => 0 }
    let st = applyStep(initState({ base, tools }), 'aiOpen', { aiOpen: true })
    st = applyStep(st, 'base', { base: { pane: 'term' } })
    expect([openTool(st), st.open]).toEqual(['term', false])
    st = applyStep(st, 'aiOpen', { aiOpen: true })
    expect([openTool(st), st.open]).toEqual([null, true])
  })

  it('設定或操作不對就丟錯', () => {
    expect(() => initState({ base: { actor: 'nope' } })).toThrow('找不到基底演員')
    expect(() => initState({ ...props, triggers: [{ on: 'a', ask: 'no' }] })).toThrow('不存在的 ask')
    expect(() => initState({ ...props, asks: { up: { prompt: 'p', result: [{ fly: 1 }] } } })).toThrow('沒有這個動作')
    expect(() => applyStep(initState(props), 'aiSend', { aiSend: true })).toThrow()
    expect(() => applyStep(initState(props), 'aiApply', { aiApply: 'up' })).toThrow('還沒送出')
    expect(applyStep(initState(props), 'base', { base: { add: 1 } }).base.log).toHaveLength(1)
  })
})


describe('ai-float 和 ads-console 的 base:ask', () => {
  it('帶入、送出、套用回後台', () => {
    const wizard = [{ adsNew: true }, { adsGoal: 'leads' }, { adsNext: true }, { adsType: 'search' }, { adsNext: true }, { adsAsk: 'budget' }]
    let st = run(initState({ base: { actor: 'ads-console' } }), wizard.map((base) => ({ base })))
    const detail = askRequest(baseState(st) as AdsState, 'budget')
    expect(showsBaseAsk(st, detail)).toBe(true)
    st = run(st, [{ aiSend: inlineAsk(detail) }])
    expect(showsBaseAsk(st, detail)).toBe(false)
    expect(st.chat[0]).toEqual({ user: detail.prompt })
    st = run(st, [{ aiApply: true }])
    expect((baseState(st) as AdsState).draft).toMatchObject({ budget: 500, days: 3 })
    expect((baseState(st) as AdsState).ask).toBeNull()
  })

  it('收起用基底的 AskClose 動作', () => {
    expect(closeStep({ id: 'x', prompt: 'p' }, ['adsNew', 'adsAskClose'])).toEqual({ adsAskClose: true })
    expect(closeStep({ id: 'x', prompt: 'p' }, ['add'])).toBeNull()
  })
})
