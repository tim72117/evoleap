import { describe, expect, it } from 'vitest'
import { isDockedSlot, panelShown, aiPropsOf, applyStep, autoApplyOf, chatModeOf, claimApply, resultCueOf, dispatchOf, durationOf, initState, inlineAsk, phaseOf, triggersVisible, showsBaseAsk, unsent, type AiAssistantProps } from './model'

const props = { asks: { hello: { prompt: '你好', reply: [{ say: '嗨' }] }, b: { prompt: 'B', reply: [{ say: 'b' }] } } }
const withResult = (extra: object = {}): AiAssistantProps =>
  ({
    asks: { fix: { prompt: '修一下', reply: [{ say: '好' }], result: [{ on: 'code', open: 'a.js' }, { on: 'page', reload: true }], resultLabel: '套用修正', ...extra } },
    ai: { looks: { plain: { title: 'A' }, chat: { chat: true } } },
  }) as never
const sent = (p: AiAssistantProps) => applyStep(initState(p), 'aiSend', { aiSend: 'fix', auto: true })

describe('ai-assistant model', () => {
  it('props.place 放行四個角落、錯值丟清楚錯誤', () => {
    for (const place of ['right', 'center', 'side', 'bottom-left', 'bottom-right', 'top-left', 'top-right']) expect(() => initState({ ...props, place } as never)).not.toThrow()
    expect(() => initState({ ...props, place: 'middle' } as never)).toThrow(/props\.place 要寫.*bottom-left.*middle/)
  })
  it('asksOn 限定可列清單', () => {
    const s1 = applyStep(initState(props as never), 'asksOn', { asksOn: ['hello'] } as never)
    expect(unsent(s1)).toEqual(['hello'])
  })
  it('asksOn 代號不存在要丟錯', () => {
    expect(() => applyStep(initState(props as never), 'asksOn', { asksOn: ['x'] } as never)).toThrow()
  })

  describe('result / aiApply', () => {
    it('舊寫法({ tool }、沒有 on、空清單)報錯並指向 on', () => {
      expect(() => initState({ asks: { a: { prompt: 'p', result: [{ tool: { code: { open: 'x' } } }] } } } as never)).toThrow(/on/)
      expect(() => initState({ asks: { a: { prompt: 'p', result: [{ base: { x: 1 } }] } } } as never)).toThrow(/取消/)
      expect(() => initState({ asks: { a: { prompt: 'p', result: [] } } } as never)).toThrow()
      expect(() => initState({ asks: { a: { prompt: 'p', result: [{ on: 'x' }] } } } as never)).toThrow(/沒有動作/)
      expect(() => initState({ asks: { a: { prompt: 'p', autoApply: true } } } as never)).toThrow(/autoApply/)
    })
    it('送出後有套用鈕(ready),aiApply 收合面板、記下已套用', () => {
      const s1 = sent(withResult())
      expect(s1.ready).toBe('fix')
      const s2 = applyStep(s1, 'aiApply', { aiApply: true })
      expect(s2).toMatchObject({ open: false, ready: null, applied: ['fix'], from: { apply: 'fix' } })
    })
    it('aiApply 派送:result 每一項 → { to: on, action: 其餘欄位 }', () => {
      const s2 = applyStep(sent(withResult()), 'aiApply', { aiApply: 'fix' })
      expect(dispatchOf('aiApply', s2)).toEqual([
        { to: 'code', action: { open: 'a.js' } },
        { to: 'page', action: { reload: true } },
      ])
      expect(dispatchOf('aiSend', s2)).toEqual([])
    })
    it('還沒送出、已套用過不能再套(autoApply 可重複)', () => {
      expect(() => applyStep(initState(withResult()), 'aiApply', { aiApply: 'fix' })).toThrow(/還沒送出/)
      const done = applyStep(sent(withResult()), 'aiApply', { aiApply: 'fix' })
      expect(() => applyStep(done, 'aiApply', { aiApply: 'fix' })).toThrow(/套用過/)
      const auto = applyStep(sent(withResult({ autoApply: true })), 'aiApply', { aiApply: 'fix' })
      expect(auto.ready).toBeNull()
      expect(() => applyStep(auto, 'aiApply', { aiApply: 'fix' })).not.toThrow()
      expect(unsent(auto)).toEqual(['fix'])
    })
    it('autoApply:點建議句、按送出鈕(輸入框已帶入)都接著套用;沒寫 autoApply 不接', () => {
      const auto = withResult({ autoApply: true })
      expect(autoApplyOf({ aiSend: 'fix' }, sent(auto))).toBe('fix')
      const opened = applyStep(initState(auto), 'aiOpen', { aiOpen: 'fix' })
      expect(autoApplyOf({ aiSend: true }, applyStep(opened, 'aiSend', { aiSend: true, auto: true }))).toBe('fix')
      expect(autoApplyOf({ aiSend: true }, sent(withResult()))).toBeNull()
      expect(autoApplyOf({ aiOpen: true }, sent(auto))).toBeNull()
    })
    it('follow:要搭配 autoApply,只放 ai 與 aiClose', () => {
      const follow = [{ ai: { say: '通過' } }, { aiClose: true }]
      expect(() => initState(withResult({ autoApply: true, follow }))).not.toThrow()
      expect(() => initState(withResult({ follow }))).toThrow(/autoApply/)
      expect(() => initState(withResult({ autoApply: true, follow: [{ aiSend: 'fix' }] }))).toThrow(/follow/)
    })
    it('確認卡拒絕就沒有套用鈕', () => {
      const p = { asks: { a: { prompt: 'p', reply: [{ ask: '可以嗎', options: ['不要', '好'] }], result: [{ on: 'x', go: 1 }] } } } as never
      const asked = applyStep(initState(p), 'aiSend', { aiSend: 'a', auto: true })
      expect(applyStep(asked, 'aiChoose', { aiChoose: 0 }).ready).toBeNull()
    })
    it('aiApply 的時間 = 面板收合時間', () => {
      expect(durationOf('aiApply', { aiApply: 'fix' }, withResult(), sent(withResult()))).toBeGreaterThan(0)
    })
  })

  describe('外觀與聊天模式', () => {
    it('ai.looks 要是物件;asks.look 要在 looks 裡', () => {
      expect(() => initState({ ai: { looks: [] }, asks: {} } as never)).toThrow()
      expect(() => initState({ asks: { a: { prompt: 'p', look: 'x' } } } as never)).toThrow(/ai.looks/)
    })
    it('aiLook 換外觀並清空對話;不存在報錯', () => {
      const s1 = applyStep(sent(withResult()), 'aiLook', { aiLook: 'plain' })
      expect(s1).toMatchObject({ look: 'plain', chat: [], ready: null })
      expect(() => applyStep(s1, 'aiLook', { aiLook: 'nope' })).toThrow(/ai.looks/)
    })
    it('asks.look 送出時先換外觀', () => {
      const p = withResult({ look: 'chat' })
      const s1 = applyStep(initState(p), 'aiSend', { aiSend: 'fix', auto: true })
      expect(s1.look).toBe('chat')
      expect(s1.chat[0]).toEqual({ user: '修一下' })
    })
    it('chatMode:look 決定,chatMode 動作蓋過', () => {
      const p = withResult()
      const s0 = initState(p)
      expect(chatModeOf(s0, p)).toBe(false)
      const c = applyStep(s0, 'aiLook', { aiLook: 'chat' })
      expect(chatModeOf(c, p)).toBe(true)
      expect(chatModeOf(applyStep(c, 'chatMode', { chatMode: false }), p)).toBe(false)
      expect(chatModeOf(applyStep(s0, 'chatMode', { chatMode: true }), p)).toBe(true)
      expect(() => applyStep(s0, 'chatMode', { chatMode: 'x' })).toThrow()
    })
    it('aiPropsOf 去掉 button/looks 並蓋上外觀', () => {
      const p = { ai: { button: 'b', title: 't', looks: { x: { title: 'X' } } } } as never
      expect(aiPropsOf(p, null)).toEqual({ title: 't' })
      expect(aiPropsOf(p, 'x')).toEqual({ title: 'X' })
    })
  })

  describe('基底詢問(hear)', () => {
    const d = { id: 'budget', seq: 2, prompt: '預算?', reply: '每天 500', applyLabel: '套用預算', apply: { adsApply: 'budget', value: { budget: 500 } } }
    it('inlineAsk:套用的動作演在來源演員上,腳本同代號的 ask 蓋過去', () => {
      const a = inlineAsk('ads', d)
      expect(a).toMatchObject({ key: 'budget@2', prompt: '預算?', resultLabel: '套用預算', result: [{ on: 'ads', adsApply: 'budget', value: { budget: 500 } }] })
      expect(inlineAsk('ads', d, { budget: { prompt: '自訂', reply: [{ say: 'x' }] } })).toMatchObject({ prompt: '自訂', result: [{ on: 'ads' }] })
    })
    it('帶內容送出:登記進 asks、不列在建議提問、可以套用並派送給來源', () => {
      const s0 = initState({ asks: {} } as never)
      const a = inlineAsk('ads', d)
      expect(showsBaseAsk(s0, d)).toBe(true)
      const s1 = applyStep(s0, 'aiSend', { aiSend: a, auto: true })
      expect(showsBaseAsk(s1, d)).toBe(false)
      expect(unsent(s1)).toEqual([])
      expect(s1.ready).toBe('budget@2')
      const s2 = applyStep(s1, 'aiApply', { aiApply: true })
      expect(dispatchOf('aiApply', s2)).toEqual([{ to: 'ads', action: { adsApply: 'budget', value: { budget: 500 } } }])
    })
  })
})

describe('resultCue(由狀態推導)與連點套用', () => {
  const p = withResult({ resultCue: 'done' })
  const applied = (q = p) => applyStep(sent(q), 'aiApply', { aiApply: 'fix' })
  it('套用演完發一次;演到一半不發;第一次看到的狀態(seek)不發;靜止不重複', () => {
    const s0 = initState(p)
    const s1 = applied()
    let r = resultCueOf(s0, null, false)
    expect(r).toEqual({ seq: 0 })
    expect(resultCueOf(s1, r.seq, true)).toEqual({ seq: 0 })
    r = resultCueOf(s1, r.seq, false)
    expect(r).toEqual({ seq: 1, cue: 'done' })
    expect(resultCueOf(s1, r.seq, false)).toEqual({ seq: 1 })
    expect(resultCueOf(s1, null, false)).toEqual({ seq: 1 })
  })
  it('autoApply 重複套用每次都發;往回拖到套用之前不發,再前進才發', () => {
    const q = withResult({ resultCue: 'done', autoApply: true })
    const a1 = applyStep(sent(q), 'aiApply', { aiApply: 'fix' })
    const a2 = applyStep(a1, 'aiApply', { aiApply: 'fix' })
    expect(resultCueOf(a2, 1, false)).toEqual({ seq: 2, cue: 'done' })
    expect(resultCueOf(sent(q), 2, false)).toEqual({ seq: 0 })
    expect(resultCueOf(a1, 0, false)).toEqual({ seq: 1, cue: 'done' })
  })
  it('沒寫 resultCue 不發', () => {
    expect(resultCueOf(applied(withResult()), 0, false)).toEqual({ seq: 1, cue: undefined })
  })
  it('連點套用:畫面沒更新前只過一次,更新後或逾時放行', () => {
    const queued = new Map<string, { seq: number; at: number }>()
    const s1 = sent(p)
    expect(claimApply(queued, s1, 'fix', 1000)).toBe(true)
    expect(claimApply(queued, s1, 'fix', 1100)).toBe(false)
    expect(claimApply(queued, s1, 'other', 1100)).toBe(true)
    expect(claimApply(queued, applied(), 'fix', 1200)).toBe(true)
    expect(claimApply(queued, applied(), 'fix', 4000)).toBe(true)
  })
  it('腳本重複寫 aiApply 仍然報錯', () => {
    expect(() => applyStep(applied(), 'aiApply', { aiApply: 'fix' })).toThrow(/套用過/)
  })
})

describe('ai:state 訊號與預設可見規則', () => {
  const p = withResult()
  it('phaseOf:沒送過是 null,做到一半 work,停在確認卡 ask,走完 null', () => {
    expect(phaseOf(initState(p), false)).toBeNull()
    const st = sent(p)
    expect(phaseOf(st, true)).toBe('work')
    expect(phaseOf(st, false)).toBeNull()
    const askP = { asks: { q: { prompt: 'Q', reply: [{ say: 'a' }, { ask: '要嗎?', options: ['是'] }] } } } as never
    const st2 = applyStep(initState(askP), 'aiSend', { aiSend: 'q', auto: true })
    expect(phaseOf(st2, false)).toBe('ask')
  })
  it('triggersVisible:找不到觸發點照列;找得到要有一個看得到', () => {
    expect(triggersVisible([])).toBe(true)
    expect(triggersVisible([false, true])).toBe(true)
    expect(triggersVisible([false])).toBe(false)
  })
})

describe('會議動作當回覆(展示員 claude 畫會議視圖)', () => {
  it('asks.reply 可以寫 meet*/transcript/meetDoc,長度照 claude-desktop', () => {
    const asks = { a: { prompt: '請整理', reply: [{ transcript: '嗨', who: '小美' }, { meetDoc: '文件' }, { say: '好' }] } }
    expect(() => initState({ asks } as never)).not.toThrow()
    expect(() => initState({ asks: { a: { prompt: 'x', reply: [{ nope: 1 }] } } } as never)).toThrow('reply 只能是')
  })
})

describe('停靠模式判定', () => {
  it('base/dock/rail/overlay/full = 停靠;矩形、panel、沒排位 = 浮動', () => {
    for (const s of ['base', 'dock', 'rail', 'overlay', 'full']) expect(isDockedSlot(s)).toBe(true)
    for (const s of ['rect', 'panel', undefined]) expect(isDockedSlot(s)).toBe(false)
  })
  it('停靠時面板一律顯示且 aiClose 收不起來;浮動時照狀態', () => {
    expect(panelShown(false, false, true)).toBe(true)
    expect(panelShown(false, false, false)).toBe(false)
    expect(panelShown(true, false, false)).toBe(true)
    // aiOpen → aiClose 之後(open=false)停靠仍是同一個視窗
    const st = applyStep(applyStep(initState({ asks: { a: { prompt: 'x' } } } as never), 'aiOpen', { aiOpen: 'a' } as never), 'aiClose', { aiClose: true } as never)
    expect(st.open).toBe(false)
    expect(panelShown(st.open, false, true)).toBe(true)
  })
})
