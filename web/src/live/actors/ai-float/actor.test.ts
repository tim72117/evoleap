import { beforeAll, describe, expect, it } from 'vitest'
import { ACTORS } from '../index'
import { ensureActors } from '../lazy'
import { defineActor, type AnyActor } from '../../types'
import { awayAt, panelPose, EXIT_MS, ENTER_MS, TOGGLE_MS, applyStep, baseFrameAt, baseState, chatAt, closeStep, usesChatMode, initState, inlineAsk, sendAt, showsBaseAsk, durationOf, unsent, asking, openTool, toolFrameAt, KINDS, type AiFloatProps, type AiFloatState, type Kind } from './model'
import actor from './actor'
import macScreen from '../mac-screen/actor'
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

// 獨立工具用的假演員:記下寫了幾次
const pad = defineActor<'write', Record<string, unknown>, object, { n: number }>({
  name: 'test-pad',
  kinds: ['write'],
  duration: () => 777,
  init: () => ({ n: 0 }),
  apply: (st, _k, s) => ({ n: st.n + (typeof s.write === 'number' ? s.write : 1) }),
  mount: () => ({ render: () => {}, target: () => null }),
})

beforeAll(async () => {
  ACTORS['test-counter'] = counter as unknown as AnyActor
  ACTORS['test-pad'] = pad as unknown as AnyActor
  ACTORS['mac-screen'] = macScreen as unknown as AnyActor
  await ensureActors(['ai-float', 'ads-console', 'mac-screen'])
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

  it('獨立工具:基底是任何演員;sync 跟著基底演、tool 自己演、同時間只開一個面板', () => {
    const tools = [{ pane: 'pad', label: '記事', actor: 'test-pad', sync: { add: { write: 1 } } }]
    const p: AiFloatProps = { ...props, tools }
    let st = initState(p)
    expect(st.panel).toBeNull()
    // 基底做 add:工具同步演一筆(時間同基底那一步),狀態有變就打開面板
    st = applyStep(st, 'base', { base: { add: 1 } })
    expect(st.panel).toBe('pad')
    expect(st.tools.pad.log).toHaveLength(1)
    expect(st.tools.pad.log[0]).toMatchObject({ ref: 0, dur: 100 })
    expect(durationOf('base', { base: { add: 1 } }, p, initState(p))).toBe(100)
    // 基底演到一半:工具那一筆跟著演到同一格;還沒開始演的筆不算
    const bf = baseFrameAt(st, 0.5, 0)
    expect(toolFrameAt(st, 'pad', null, bf, 0).events[0]).toMatchObject({ kind: 'write', p: 0.5 })
    expect(toolFrameAt(st, 'pad', null, baseFrameAt(st, null, 0), 0).view).toMatchObject({ state: { n: 1 }, ev: null })
    // 工具自己的動作
    st = applyStep(st, 'toolClose', { toolClose: true })
    expect(st.panel).toBeNull()
    st = applyStep(st, 'tool', { tool: { pad: { write: 5, ms: 321 } } })
    expect([st.panel, st.open, st.tools.pad.log.at(-1)?.state]).toEqual(['pad', false, { n: 6 }])
    expect(durationOf('tool', { tool: { pad: { write: 5, ms: 321 } } }, p, initState(p))).toBe(321)
    expect(durationOf('tool', { tool: { pad: { write: 5 } } }, p, initState(p))).toBe(777)
    const own = toolFrameAt(st, 'pad', 0.4, baseFrameAt(st, null, 0), 0)
    expect(own.events.at(-1)).toMatchObject({ p: 0.4 })
    expect(own.events[0].p).toBe(1)
    // 開 AI 就收掉工具面板
    st = applyStep(st, 'aiOpen', { aiOpen: true })
    expect([st.panel, st.open]).toEqual([null, true])
    st = applyStep(st, 'toolOpen', { toolOpen: 'pad' })
    expect([st.panel, st.open]).toEqual(['pad', false])
  })

  it('sync 寫成清單時依基底做完的狀態挑第一個符合 when 的;從中途直接算也一樣', () => {
    const tools = [{ pane: 'pad', label: '記事', actor: 'test-pad', sync: { add: [{ when: { x: 1 }, step: { write: 10 } }, { when: { x: 2 }, step: { write: 100 } }, { step: { write: 1000 } }] } }]
    // 假基底的狀態是數字,when 對不到欄位 → 落到沒寫 when 的那一筆
    const st = run(initState({ ...props, tools }), [{ base: { add: 1 } }, { base: { add: 2 } }])
    expect(st.tools.pad.log.map((e) => e.step.write)).toEqual([1000, 1000])
    expect(st.tools.pad.log.map((e) => e.ref)).toEqual([0, 1])
    // 直接跳到第二筆演到一半的畫面:第一筆已完成、第二筆演到 0.75
    const mid = toolFrameAt(st, 'pad', null, baseFrameAt(st, 0.75, 0), 0)
    expect(mid.events.map((e) => e.p)).toEqual([1, 0.75])
    expect(mid.view?.state).toEqual({ n: 2000 })
    const none = initState({ ...props, tools: [{ pane: 'pad', label: '記事', actor: 'test-pad', sync: { add: [{ when: { x: 1 }, step: { write: 1 } }] } }] })
    expect(applyStep(none, 'base', { base: { add: 1 } }).tools.pad.log).toHaveLength(0)
  })

  it('提示詞的結果可以改獨立工具:套用時工具演、面板打開,時間算上工具的動作', () => {
    const tools = [{ pane: 'pad', label: '記事', actor: 'test-pad' }]
    const p: AiFloatProps = { base: props.base, tools, asks: { mix: { prompt: '混', reply: [{ say: '好' }], result: [{ add: 2 }, { tool: { pad: { write: 4 } } }, { tool: { pad: { write: 1, ms: 50 } } }] }, only: { prompt: '只改工具', result: [{ tool: { pad: { write: 7 } } }] } } }
    let st = run(initState(p), [{ aiSend: 'mix' }, { aiApply: true }])
    expect([st.panel, st.open, st.tools.pad.log.map((e) => [e.ref, e.state])]).toEqual(['pad', false, [[null, { n: 4 }], [null, { n: 5 }]]])
    expect(baseState(st)).toBe(2)
    // 基底的 100 + 工具的 777 + 50
    expect(durationOf('aiApply', { aiApply: 'mix' }, p, run(initState(p), [{ aiSend: 'mix' }]))).toBe(100 + 777 + 50)
    expect(toolFrameAt(st, 'pad', 0.5, baseFrameAt(st, 0.5, 0), 0).view?.state).toEqual({ n: 5 })
    st = run(initState(p), [{ aiSend: 'only' }, { aiApply: true }])
    expect(durationOf('aiApply', { aiApply: 'only' }, p, run(initState(p), [{ aiSend: 'only' }]))).toBe(777)
    expect(st.panel).toBe('pad')
    // 設定不對:結果指到不存在或沒有 actor 的工具、工具沒有那個動作
    expect(() => initState({ base: props.base, asks: { x: { prompt: 'p', result: [{ tool: { pad: { write: 1 } } }] } } })).toThrow('asks.x.result')
    expect(() => initState({ base: p.base, tools, asks: { x: { prompt: 'p', result: [{ tool: { pad: { fly: 1 } } }] } } })).toThrow('沒有這個動作')
    expect(() => initState({ base: p.base, tools, asks: { x: { prompt: 'p', result: [{ tool: { pad: { write: 1 }, other: { write: 1 } } }] } } })).toThrow('工具代號')
  })

  it('autoApply:沒有套用鈕(ready 不設)、可以重複問、每次 aiApply 都重演工具', () => {
    const tools = [{ pane: 'pad', label: '記事', actor: 'test-pad' }]
    const p: AiFloatProps = { base: props.base, tools, asks: { a: { prompt: 'A', reply: [{ say: '好' }], autoApply: true, result: [{ tool: { pad: { write: 1 } } }] }, b: { prompt: 'B', autoApply: true, result: [{ tool: { pad: { write: 10 } } }] } } }
    let st = run(initState(p), [{ aiSend: 'a', auto: true }])
    expect(st.ready).toBeNull()
    expect(unsent(st)).toEqual(['a', 'b'])
    st = run(st, [{ aiApply: 'a' }, { aiSend: 'b', auto: true }, { aiApply: 'b' }, { aiSend: 'a', auto: true }, { aiApply: 'a' }])
    expect([st.tools.pad.log.map((e) => e.state), st.applied, st.panel, st.open]).toEqual([[{ n: 1 }, { n: 11 }, { n: 12 }], ['a', 'b'], 'pad', false])
    expect(() => initState({ base: props.base, asks: { x: { prompt: 'p', autoApply: true } } })).toThrow('autoApply')
  })

  it('asksOn:跟著段落換可以列出的提示詞,不動其他狀態;null 回到原本的規則', () => {
    const p: AiFloatProps = { base: props.base, asks: { a: { prompt: 'A' }, b: { prompt: 'B' }, c: { prompt: 'C' } } }
    const st0 = run(initState(p), [{ aiOpen: true }])
    expect(unsent(st0)).toEqual(['a', 'b', 'c'])
    const st = run(st0, [{ asksOn: ['b'] }])
    expect(unsent(st)).toEqual(['b'])
    expect({ ...st, offer: null }).toEqual(st0)
    expect(durationOf('asksOn', { asksOn: ['b'] }, p, st0)).toBe(1)
    expect(unsent(run(st, [{ asksOn: [] }]))).toEqual([])
    expect(unsent(run(st, [{ asksOn: null }]))).toEqual(['a', 'b', 'c'])
    // 送過的照樣不列
    expect(unsent(run(st, [{ aiSend: 'b' }]))).toEqual([])
    expect(() => run(st, [{ asksOn: ['nope'] }])).toThrow('asksOn')
  })

  it('虛擬滑鼠:按鈕是 pointer、輸入框是 text', () => {
    const c = (k: string) => actor.cursor!(k as never, {} as never, undefined)
    expect(c('aiOpen')?.moves[0]).toMatchObject({ target: 'fab', shape: 'pointer' })
    expect(c('aiSend')?.moves.map((m) => m.shape)).toEqual(['text', 'pointer'])
    expect(c('aiApply')?.moves[0].shape).toBe('pointer')
    expect(c('base')).toBeNull()
  })

  it('place 只能寫 right 或 center;sessions 只能是布林或字串陣列', () => {
    for (const place of ['right', 'center'] as const) expect(() => initState({ ...props, place })).not.toThrow()
    expect(() => initState({ ...props, place: 'left' as never })).toThrow('place')
    for (const sessions of [true, false, ['優化首頁', '修 bug']]) expect(() => initState({ ...props, sessions })).not.toThrow()
    for (const sessions of ['yes', 1, [1], ['']]) expect(() => initState({ ...props, sessions: sessions as never })).toThrow('sessions')
  })
  it('獨立工具的設定或操作不對就丟錯', () => {
    const t = { pane: 'pad', label: '記事', actor: 'test-pad' }
    expect(() => initState({ ...props, tools: [{ ...t, actor: 'nope' }] })).toThrow('找不到工具演員')
    expect(() => initState({ ...props, tools: [{ ...t, sync: { fly: { write: 1 } } }] })).toThrow('不是基底的動作')
    expect(() => initState({ ...props, tools: [{ ...t, sync: { add: { fly: 1 } } }] })).toThrow('沒有這個動作')
    expect(() => initState({ ...props, tools: [t, t] })).toThrow('重複')
    const st = initState({ ...props, tools: [t] })
    expect(() => applyStep(st, 'tool', { tool: { nope: { write: 1 } } })).toThrow('獨立工具')
    expect(() => applyStep(st, 'tool', { tool: { pad: { write: 1 }, other: { write: 1 } } })).toThrow('工具代號')
    expect(() => applyStep(st, 'toolOpen', { toolOpen: 'x' })).toThrow('toolOpen')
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

describe('聊天模式只在腳本用到時注入', () => {
  it('沒寫 chat、looks 也沒有 chat:不用', () => {
    expect(usesChatMode(undefined)).toBe(false)
    expect(usesChatMode({})).toBe(false)
    expect(usesChatMode({ chat: false, looks: { a: {}, b: { chat: false } } })).toBe(false)
  })
  it('ai.chat 或任一個 look 有 chat:用', () => {
    expect(usesChatMode({ chat: true })).toBe(true)
    expect(usesChatMode({ looks: { a: {}, b: { chat: true } } })).toBe(true)
  })
})

describe('ai-float 預設基底', () => {
  it('沒寫 base 就用 mac-screen,props 照樣交給它;寫了 base 完全照舊', () => {
    expect(initState({}).base).toMatchObject({ actor: 'mac-screen', start: { appName: 'Finder' } })
    expect(initState({ base: { props: { appName: '備忘錄' } } }).base).toMatchObject({ actor: 'mac-screen', start: { appName: '備忘錄' } })
    expect(initState({ base: { actor: 'test-counter' } }).base.actor).toBe('test-counter')
    const st = run(initState({}), [{ base: { app: '終端機' } }])
    expect((baseState(st) as { appName: string }).appName).toBe('終端機')
  })
})

describe('ai-float 窄畫面樣式(CSS 結構)', () => {
  const readCss = async (): Promise<string> => ((await import(/* @vite-ignore */ `${'node:'}fs`)) as { readFileSync(p: URL, enc: string): string }).readFileSync(new URL('./actor.css', import.meta.url), 'utf8')
  it('手機:AI 面板近滿高(基底高度減 3.5em,四角圓角、離底 0.5em),獨立工具面板仍 82%;晶片顯示;標題路徑單行省略', async () => {
    const css = await readCss()
    expect(css).toMatch(/\.A-ai-float \.af-panel \{ bottom: 0\.5em; height: calc\(100% - 3\.5em\);[^}]*border-radius: 1\.6em;/)
    expect(css).toMatch(/\.af-panel, \.A-ai-float \.af-tool-panel \{[^}]*height: 82%/)
    expect(css).toMatch(/\.af-panel \{ bottom: 0\.5em; height: calc\(100% - 3\.5em\);[^}]*box-shadow/)
    // Safari 不支援 overflow-clip-margin:不可依賴它(工具列畫在 wrap 右緣外)
    expect(css.replace(/\/\*[\s\S]*?\*\//g, '')).not.toContain('overflow-clip-margin')
    expect(css).toMatch(/\.af-wrap \{[^}]*overflow: visible/)
    expect(css).toMatch(/\.af-base \{[^}]*clip-path: inset\(-4em\)/)
    expect(css).toMatch(/\.fs-root \.A-ai-float \.af-bar \{ right: calc\(0\.4em - var\(--fs-tools/)
    expect(css).toMatch(/\.ios \.cd-bar \.cd-folder \{ display: inline-flex/)
    expect(css).toMatch(/\.ios \.cd-bar \.cm-model \{ display: inline;/)
    expect(css).toMatch(/\.cd-sessMeta \{[^}]*white-space: nowrap; text-overflow: ellipsis/)
  })
})

describe('ai-float 面板開關與手機自動滑出', () => {
  const st = (open: boolean, cat: 'chat' | 'work' | undefined, prevCat: 'chat' | 'work' | undefined, wasOpen = true): AiFloatState => {
    const s = initState({})
    return { ...s, open, from: { ...s.from, open: wasOpen, cat, prevCat } }
  }
  it('桌機(narrow=false)開關動畫與以前相同:淡入淡出 + translateY,沒有右滑', () => {
    expect(panelPose(false, true, ENTER_MS / 2)).toMatchObject({ slide: 0 })
    const c = panelPose(false, true, ENTER_MS / 2)
    expect(c.lift).toBeCloseTo((1 - c.shown) * 2)
    expect(panelPose(false, true, ENTER_MS)).toEqual({ shown: 0, lift: 2, slide: 0 })
    expect(panelPose(true, false, 0)).toEqual({ shown: 0, lift: 2, slide: 0 })
    expect(panelPose(true, false, ENTER_MS)).toEqual({ shown: 1, lift: 0, slide: 0 })
    expect(panelPose(true, true, 50).shown).toBe(1)
    expect(panelPose(false, true, null).shown).toBe(0)
  })
  it('手機(narrow=true)收起:easeIn 往右滑出並淡出,退完才 hidden;打開同桌機', () => {
    const mid = panelPose(false, true, EXIT_MS / 2, true)
    expect(mid.slide).toBeGreaterThan(0)
    expect(mid.slide).toBeLessThan(0.5)
    expect(mid.shown).toBeCloseTo(1 - mid.slide)
    expect(panelPose(false, true, EXIT_MS, true)).toEqual({ shown: 0, lift: 0, slide: 1 })
    expect(panelPose(true, false, 0, true)).toEqual(panelPose(true, false, 0))
  })
  it('awayAt:桌機永遠 0;手機依最近一步的種類(聊天在前、工具/基底退右側);同類連續不重複動畫', () => {
    for (const s of [st(true, 'work', 'chat'), st(true, 'chat', 'work'), st(true, 'work', 'work')]) expect(awayAt(false, s, 100, 1000)).toBe(0)
    expect(awayAt(true, st(true, 'chat', 'chat'), null, 0)).toBe(0)
    expect(awayAt(true, st(true, 'work', 'work'), 50, 1000)).toBe(1) // 工具接工具:一直在右邊
    expect(awayAt(true, st(true, 'chat', 'chat'), 50, 1000)).toBe(0)
    expect(awayAt(true, st(true, 'work', 'chat'), null, 0)).toBe(1) // 演完/seek 到步驟之後:退開
    expect(awayAt(true, st(false, 'work', 'chat'), 100, 1000)).toBe(0) // 面板沒開:不算
    expect(awayAt(true, st(true, 'work', 'chat', false), 100, 1000)).toBe(1) // 這一步才打開的:沒有「之前的位置」可滑,直接是終點
  })
  it('awayAt:退開 EXIT_MS easeIn、滑回 ENTER_MS easeOut,起訖在步驟開頭,步驟比動畫短就以步驟長度為準;seek 由 local 決定', () => {
    const out = st(true, 'work', 'chat')
    expect(awayAt(true, out, 0, 2000)).toBe(0)
    expect(awayAt(true, out, EXIT_MS / 2, 2000)).toBeGreaterThan(0)
    expect(awayAt(true, out, EXIT_MS / 2, 2000)).toBeLessThan(0.5)
    expect(awayAt(true, out, EXIT_MS, 2000)).toBe(1)
    expect(awayAt(true, out, 100, 100)).toBe(1) // 步驟只有 100ms:100ms 就退完
    const back = st(true, 'chat', 'work')
    expect(awayAt(true, back, 0, 2000)).toBe(1)
    expect(awayAt(true, back, ENTER_MS / 2, 2000)).toBeLessThan(0.5) // easeOut:前半段已經回來很多
    expect(awayAt(true, back, ENTER_MS, 2000)).toBe(0)
  })
  it('時間表與寬度無關:applyStep 的 cat 只看動作種類,durationOf 不吃 narrow', () => {
    const s0 = initState({})
    const a = applyStep(s0, 'aiOpen', { aiOpen: { key: 'k', prompt: 'hi' } })
    expect(a.from.cat).toBe('chat')
    const b = applyStep(a, 'ai', { ai: { say: 'x' } })
    expect([b.from.cat, b.from.prevCat]).toEqual(['chat', 'chat'])
    expect(durationOf('ai', { ai: { say: 'x' } }, {}, a)).toBe(durationOf('ai', { ai: { say: 'x' } }, {}, a))
    expect(durationOf('aiClose', { aiClose: true }, {}, undefined)).toBe(TOGGLE_MS)
    expect(durationOf.length).toBe(4) // (kind, step, props, prev):沒有版面參數
  })
})
