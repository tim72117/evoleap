import { describe, expect, it } from 'vitest'
import { clicksOf, clickTarget, sendAims, sendReady } from './cursor'
import type { DemoPlan } from './demoEngine'

describe('示範游標', () => {
  it('送出(aiSend、腳本寫的發話)點送出鈕,不是輸入框', () => {
    for (const step of [{ aiSend: 'agent' }, { aiSend: true }, { ai: { user: '你好' } }]) expect(clickTarget(step)).toEqual({ sel: '.cd-send, .gm-send', send: true })
  })
  it('打開面板、套用照舊', () => {
    expect(clickTarget({ aiOpen: 'agent' })).toEqual({ sel: '[data-t="af:open"]', wantOpen: true })
    expect(clickTarget({ aiApply: 'agent' })).toEqual({ sel: '[data-t^="af:apply:"]' })
  })
  it('打字中不按;按鈕被按下、或剛送出去才按', () => {
    expect(sendReady('wait', true, 3000)).toBe(false)
    expect(sendReady('press', true, 3000)).toBe(true)
    expect(sendReady(null, true, 100)).toBe(true)
    expect(sendReady(null, false, 100)).toBe(false)
    expect(sendReady(null, false, 700)).toBe(true)
    expect(sendReady('wait', true, 20000)).toBe(true)
  })
  it('送出緊接上一個點擊、或跳時間落在後面:到了時間、或演員還在送,仍去瞄送出鈕', () => {
    // 前一下和送出擠在一起:送出被往後排到前一下按完,當下還沒瞄過
    const plan = { items: [{ do: [{ at: 0, click: '.a' }, { at: 100, aiClose: true }, { at: 200, aiOpen: 'x' }, { at: 300, aiSend: true }] }], starts: [0] } as unknown as DemoPlan
    const send = clicksOf(plan).at(-1)!
    expect(send.where.send).toBe(true)
    expect(sendAims(false, 0, null)).toBe(true)
    expect(sendAims(false, 3000, 'wait')).toBe(true)
    expect(sendAims(false, 3000, 'press')).toBe(true)
    expect(sendAims(true, 3000, null)).toBe(true)
    expect(sendAims(false, 3000, null)).toBe(false)
    expect(sendAims(false, 20000, 'wait')).toBe(false)
  })
})
