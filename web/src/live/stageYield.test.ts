import { describe, expect, it } from 'vitest'
import { checkLayout, DEFAULT_LAYOUT, layoutAt, mergeLayout } from './stageLayout'
import { awayOf, fadeShare, isPanelAttention, isPanelSoft, workShare, type CatEvent } from './stagePanels'
import { ENTER_MS, EXIT_MS } from './stageUnits'
import { awayWhileYield, checkYield, effectiveYield, YIELD_LOOK, YIELD_MS, yieldEvents, yieldLook, yieldProgress, yieldShiftPx, yieldStep, yieldTier, YIELD_OFF } from './stageYield'

const on = (start: number, fade = false) => ({ start, on: true, fade })
const off = (start: number) => ({ start, on: false, fade: false })
const pf = (ev: Parameters<typeof yieldProgress>[0], ms: number) => yieldProgress(ev, ms, false, 'fade')

describe('yieldTier:裝置分級', () => {
  it('≤640 手機、641–899 平板、≥900 桌機(門檻由呼叫端給)', () => {
    expect([360, 640, 641, 820, 899, 900, 1200].map((w) => yieldTier(w, 640, 900))).toEqual(['phone', 'phone', 'tablet', 'tablet', 'tablet', 'desktop', 'desktop'])
  })
  it('版面還沒排好(0、負數、NaN、Infinity)不分級成手機', () => {
    for (const w of [0, -1, NaN, Infinity]) expect(yieldTier(w, 640, 900)).toBe('desktop')
  })
})

describe('各裝置的終點:退避管位置、淡化管透明度', () => {
  it('進度 0 一律不變(舊腳本)', () => {
    for (const t of ['desktop', 'tablet', 'phone'] as const) expect(yieldLook(t, 0, 0)).toMatchObject({ opacity: 1, shiftPct: 0 })
  })
  it('退避不淡化:不透明度維持 1', () => {
    for (const t of ['desktop', 'tablet', 'phone'] as const) expect(yieldLook(t, 1, 0).opacity).toBe(1)
  })
  it('淡化終點:桌機 0.9、平板 0.85、手機 0.7;中間值線性', () => {
    expect(yieldLook('desktop', 1, 1).opacity).toBe(0.9)
    expect(yieldLook('tablet', 1, 1).opacity).toBe(0.85)
    expect(yieldLook('phone', 1, 1).opacity).toBe(0.7)
    expect(yieldLook('phone', 1, 0.5).opacity).toBeCloseTo(0.85, 5)
    expect(yieldLook('phone', 1, 2).opacity).toBe(0.7)
  })
  it('位移:桌機不動;平板 7% 面板寬度;手機 = 面板左緣移到基底寬度一半(不是面板寬度的一半)', () => {
    expect(yieldShiftPx('desktop', 1, 12, 366, 390)).toBe(0)
    expect(yieldShiftPx('tablet', 1, 12, 400, 820)).toBeCloseTo(28, 5)
    expect(yieldShiftPx('phone', 1, 12, 366, 390)).toBe(183) // 左緣 12 → 195 = 390 × 0.5
    expect(12 + yieldShiftPx('phone', 1, 12, 366, 390)).toBe(YIELD_LOOK.phone.edgeFrac! * 390)
    expect(yieldShiftPx('phone', 0.5, 12, 366, 390)).toBe(91.5)
    expect(yieldShiftPx('phone', 0, 12, 366, 390)).toBe(0)
  })
  it('手機左緣已經在一半右邊就不再移(不往左)', () => {
    expect(yieldShiftPx('phone', 1, 250, 140, 390)).toBe(0)
  })
})

describe('yield 的值與狀態', () => {
  it('true 開始(沒淡化)、false 結束並清除淡化、{fade} 只改淡化不結束', () => {
    const s1 = yieldStep(YIELD_OFF, true)
    expect(s1).toEqual({ on: true, fade: false })
    const s2 = yieldStep(s1, { fade: true })
    expect(s2).toEqual({ on: true, fade: true })
    expect(yieldStep(s2, { fade: false })).toEqual({ on: true, fade: false })
    expect(yieldStep(s2, false)).toEqual({ on: false, fade: false })
    expect(yieldStep(s2, true)).toEqual({ on: true, fade: false }) // true 等同「開始、沒有淡化」
  })
  it('checkYield:布林或 { fade: 布林 };其他鍵、型別錯誤有說明', () => {
    expect(checkYield(true)).toBe(true)
    expect(checkYield({ fade: false })).toEqual({ fade: false })
    expect(() => checkYield({ fade: 1 })).toThrow('layout.yield.fade')
    expect(() => checkYield({ fade: true, mode: 'x' })).toThrow('「mode」')
    expect(() => checkYield('auto')).toThrow('layout.yield')
    expect(() => checkYield(null)).toThrow('layout.yield')
    expect(() => checkYield([true])).toThrow('layout.yield')
  })
})

describe('yieldProgress:時間軸', () => {
  it('沒有事件(舊腳本)或一直 false:恆為 0', () => {
    expect(yieldProgress([], 5000)).toBe(0)
    expect(yieldProgress([off(0), off(1000)], 5000)).toBe(0)
  })
  it('開:YIELD_MS 內 inOutCubic,之後停在 1;開始之前是 0', () => {
    expect(yieldProgress([on(1000)], 999)).toBe(0)
    expect(yieldProgress([on(1000)], 1000 + YIELD_MS / 2)).toBeCloseTo(0.5, 5)
    expect(yieldProgress([on(1000)], 1000 + YIELD_MS)).toBe(1)
    expect(yieldProgress([on(1000)], 99999)).toBe(1)
  })
  it('關閉還原、動畫中途反向從當下走;seek 一致(與事件給的順序無關)', () => {
    const ev = [on(0), off(5000)]
    expect(yieldProgress(ev, 4999)).toBe(1)
    expect(yieldProgress(ev, 5000 + YIELD_MS / 2)).toBeCloseTo(0.5, 5)
    expect(yieldProgress(ev, 5000 + YIELD_MS)).toBe(0)
    const rev = [on(0), off(YIELD_MS / 2)]
    expect(yieldProgress(rev, YIELD_MS / 2 + 1)).toBeLessThan(0.5)
    const a = [on(1000), off(4000), on(6000)]
    const b = [on(6000), on(1000), off(4000)]
    for (const ms of [0, 999, 1100, 1200, 3999, 4100, 4300, 5000, 6000, 6100, 9999]) expect(yieldProgress(b, ms)).toBe(yieldProgress(a, ms))
  })
  it('prefers-reduced-motion:直接到終點', () => {
    expect(yieldProgress([on(1000)], 1001, true)).toBe(1)
    expect(yieldProgress([on(0), off(5000)], 5001, true)).toBe(0)
    expect(yieldProgress([on(0, true)], 1, true, 'fade')).toBe(1)
  })
  it('動畫長度沿用 ENTER_MS', () => {
    expect(YIELD_MS).toBe(ENTER_MS)
  })
})

describe('淡化開關:退避中另外演過渡,不結束退避', () => {
  const ev = yieldEvents([{ start: 1000, yield: true }, { start: 5000, yield: { fade: true } }, { start: 9000, yield: { fade: false } }, { start: 12000, yield: false }])
  it('退避不淡化 → 淡化(過渡)→ 關淡化 → 結束', () => {
    expect(yieldProgress(ev, 3000)).toBe(1)
    expect(pf(ev, 3000)).toBe(0)
    expect(yieldProgress(ev, 5000 + YIELD_MS / 2)).toBe(1) // 淡化期間退避不變
    expect(pf(ev, 5000 + YIELD_MS / 2)).toBeCloseTo(0.5, 5)
    expect(pf(ev, 7000)).toBe(1)
    expect(pf(ev, 9000 + YIELD_MS)).toBe(0)
    expect(yieldProgress(ev, 10000)).toBe(1)
    expect(yieldProgress(ev, 12000 + YIELD_MS)).toBe(0)
  })
  it('false 結束時淡化一起清除;尚未退避時的 { fade: true } 不產生效果', () => {
    const e2 = yieldEvents([{ start: 0, yield: true }, { start: 100, yield: { fade: true } }, { start: 5000, yield: false }, { start: 6000, yield: true }])
    expect(pf(e2, 5500)).toBe(0)
    expect(pf(e2, 7000)).toBe(0) // 重新 true 是「沒有淡化」的開始
    expect(pf(yieldEvents([{ start: 0, yield: { fade: true } }]), 5000)).toBe(0)
  })
  it('seek 一致:同一個 ms 結果只由輸入決定', () => {
    for (const ms of [0, 5100, 5200, 9100, 11999, 12100]) expect(pf(ev, ms)).toBe(pf([...ev].reverse(), ms))
  })
})

describe('起訖:所屬 checkpoint 場景結束時自動結束', () => {
  it('邊界一律結束退避並清除淡化,不洩漏到後面的場景', () => {
    const ev = yieldEvents([{ start: 1000, yield: true }, { start: 2000, yield: { fade: true } }], [8000])
    expect(yieldProgress(ev, 7000)).toBe(1)
    expect(pf(ev, 7000)).toBe(1)
    expect(yieldProgress(ev, 8000 + YIELD_MS)).toBe(0)
    expect(pf(ev, 8000 + YIELD_MS)).toBe(0)
  })
  it('同一時間邊界先於步驟:邊界上的 true 仍然生效', () => {
    const ev = yieldEvents([{ start: 8000, yield: true }], [8000])
    expect(yieldProgress(ev, 8000 + YIELD_MS)).toBe(1)
  })
  it('沒有 yield 步驟的腳本不受影響', () => {
    expect(yieldProgress(yieldEvents([], [8000]), 9000)).toBe(0)
  })
})

describe('示範/回應(react)寫的 yield:以經過時間換算(start = −age、ms = 0)', () => {
  const at = (ys: { on: boolean; fade?: boolean; age: number }[], key: 'on' | 'fade' = 'on') => yieldProgress(ys.map((y) => ({ start: Math.max(-1e9, -y.age), on: y.on, fade: y.fade })), 0, false, key)
  it('剛寫 0、半途 0.5、重演的舊步驟(Infinity)直接是終點', () => {
    expect(at([{ on: true, age: 0 }])).toBe(0)
    expect(at([{ on: true, age: YIELD_MS / 2 }])).toBeCloseTo(0.5, 5)
    expect(at([{ on: true, age: Infinity }])).toBe(1)
    expect(at([{ on: true, age: Infinity }, { on: false, age: Infinity }])).toBe(0)
    expect(at([{ on: true, age: Infinity }, { on: false, age: YIELD_MS / 2 }])).toBeCloseTo(0.5, 5)
  })
  it('淡化:退避滿了之後才開淡化的過渡', () => {
    expect(at([{ on: true, age: Infinity }, { on: true, fade: true, age: YIELD_MS / 2 }], 'fade')).toBeCloseTo(0.5, 5)
    expect(at([{ on: true, age: Infinity }, { on: true, fade: true, age: YIELD_MS / 2 }])).toBe(1)
  })
})

describe('退避中面板自己演出時復原(workShare × 旗標)', () => {
  const chat = (local: number, dur = 5000) => ({ panel: true, local, dur })
  const work = (local: number, dur = 5000) => ({ panel: false, local, dur })
  const eff = (flag: number, ev: Parameters<typeof workShare>[0]) => effectiveYield(flag, workShare(ev))
  it('沒有任何演員動作:照旗標退避', () => {
    expect(workShare([])).toBe(1)
    expect(eff(1, [])).toBe(1)
  })
  it('基底在演 → 退避;面板在演 → 復原(退避與淡化同一個係數)', () => {
    expect(eff(1, [work(5000)])).toBe(1)
    expect(eff(1, [chat(5000)])).toBe(0)
    expect(eff(1, [work(9000), chat(5000)])).toBe(0)
    expect(eff(1, [chat(9000), work(5000)])).toBe(1)
    const w = workShare([chat(9000), work(EXIT_MS / 2)])
    expect(w).toBeGreaterThan(0)
    expect(w).toBeLessThan(1)
    expect(effectiveYield(1, w)).toBe(effectiveYield(1, w)) // 淡化用同一個 w
    expect(workShare([work(9000), chat(ENTER_MS)])).toBe(0)
    expect(workShare([chat(0), chat(10)])).toBe(0)
  })
  it('旗標關(0)一律 0;與 awayOf 整合:面板在演不滑開也不退避,基底在演退避而不是整個滑走;沒寫 yield 時滑開不變', () => {
    expect(eff(0, [work(5000)])).toBe(0)
    const front = [chat(5000)]
    expect(awayWhileYield(awayOf(true, true, front), eff(1, front))).toBe(0)
    const back = [work(5000)]
    expect(awayOf(true, true, back)).toBe(1)
    expect(awayWhileYield(awayOf(true, true, back), eff(1, back))).toBe(0)
    expect(awayWhileYield(awayOf(true, true, back), eff(0, back))).toBe(1)
  })
})

describe('layout.yield 的檢查與狀態', () => {
  it('預設 false、沒淡化;認 true / false / { fade }', () => {
    expect(DEFAULT_LAYOUT.yield).toBe(false)
    expect(DEFAULT_LAYOUT.yieldFade).toBe(false)
    expect(checkLayout({ yield: true })).toEqual({ yield: true })
    expect(checkLayout({ yield: false })).toEqual({ yield: false })
    expect(checkLayout({ yield: { fade: true } })).toEqual({ yield: { fade: true } })
    expect(() => checkLayout({ yield: 'auto' })).toThrow('layout.yield')
    expect(() => checkLayout({ yield: { fade: 'x' } })).toThrow('fade')
    expect(() => checkLayout({ yield: { opacity: 1 } })).toThrow('「opacity」')
  })
  it('沒寫的沿用前一個;{fade} 不結束退避;false 清除淡化', () => {
    const s = mergeLayout(DEFAULT_LAYOUT, { yield: true })
    expect(mergeLayout(s, { rail: false })).toMatchObject({ yield: true, yieldFade: false })
    const f = mergeLayout(s, { yield: { fade: true } })
    expect(f).toMatchObject({ yield: true, yieldFade: true })
    expect(mergeLayout(f, { yield: false })).toMatchObject({ yield: false, yieldFade: false })
    expect(layoutAt([{ start: 0, set: { rail: false } }], 100)).toMatchObject({ yield: false, yieldFade: false })
    expect(layoutAt([{ start: 100, set: { yield: true } }, { start: 900, set: { yield: false } }], 500).yield).toBe(true)
  })
})

describe('面板「演出」的分類:逐字稿等被動更新不算', () => {
  it('ai-assistant:對話型與成果呈現算演出;逐字稿、通知、分頁切換、asksOn 等被動', () => {
    expect(isPanelAttention(true, 'ai', { ai: { say: 'x' } })).toBe(true)
    expect(isPanelAttention(true, 'ai', { ai: { user: 'x' } })).toBe(true)
    expect(isPanelAttention(true, 'aiOpen', { aiOpen: true })).toBe(true)
    expect(isPanelAttention(true, 'aiOpen', { aiOpen: 'decide_demo' })).toBe(false) // 帶代號 = 語音帶入提示詞,被動
    expect(isPanelAttention(true, 'aiSend', { aiSend: true })).toBe(true)
    expect(isPanelSoft(true, 'aiSend')).toBe(true) // 只退出淡化
    expect(isPanelSoft(true, 'aiChoose')).toBe(false)
    expect(isPanelSoft(false, 'aiSend')).toBe(false)
    expect(isPanelAttention(true, 'ai', { ai: { meetWork: {} } })).toBe(true)
    expect(isPanelAttention(true, 'ai', { ai: { meetDoc: {} } })).toBe(true)
    for (const k of ['transcript', 'meetNotice', 'meetSide', 'meetAdd', 'meetHome', 'meet']) expect(isPanelAttention(true, 'ai', { ai: { [k]: 1, who: 'x' } })).toBe(false)
    expect(isPanelAttention(true, 'asksOn', { asksOn: ['a'] })).toBe(false)
  })
  it('其他有 toolState 的演員(非 ai-assistant)所有動作都算演出;沒列的 ai 內容保守算演出', () => {
    expect(isPanelAttention(false, 'x', { transcript: 'y' })).toBe(true)
    expect(isPanelAttention(true, 'ai', { ai: { somethingNew: 1 } })).toBe(true)
  })
})

describe('真實腳本 tech-news/1.2 k5 的時間軸(被動更新不打斷退避)', () => {
  // k5 demo.do 依 at 排序(只留演員動作):[at, 演員, 種類, ai 內容鍵];as = ai-assistant(面板),其餘是基底(work)
  const TL: [number, string, string, string?][] = [
    [0, 'as', 'ai', 'meetHome'], [0, 'as', 'ai', 'meet'], [0, 'as', 'ai', 'meetSide'], [0, 'as', 'asksOn'], [0, 'mc', 'speaker'],
    [13010, 'pm', 'say'], [13310, 'mc', 'speaker'], [15010, 'mc', 'speaker'], [15110, 'mc', 'claude'], [15710, 'mc', 'claude'],
    [16910, 'pc', 'say'], [17010, 'mc', 'claude'], [17010, 'as', 'aiOpen'], [17110, 'as', 'ai', 'meetSide'], [17110, 'as', 'ai', 'say'],
    [17210, 'mc', 'speaker'], [17210, 'as', 'ai', 'transcript'], [17910, 'as', 'ai', 'meetNotice'],
    [18970, 'pb', 'say'], [19150, 'as', 'ai', 'meetSide'], [19270, 'mc', 'speaker'], [19270, 'as', 'ai', 'transcript'],
    [22010, 'pm', 'say'], [22310, 'mc', 'speaker'], [22310, 'as', 'ai', 'transcript'], [24180, 'pb', 'say'], [24480, 'mc', 'speaker'], [24480, 'as', 'ai', 'transcript'],
  ]
  // 退避:17010 true、22010 { fade: true }(同 1.2 草稿的寫法)
  const Y = yieldEvents([{ start: 17010, yield: true }, { start: 22010, yield: { fade: true } }])
  const catsAt = (ms: number, extra: [number, string, string, string?][] = []): CatEvent[] =>
    [...TL, ...extra].filter((r) => r[0] <= ms).sort((a, b) => a[0] - b[0]).map(([at, who, kind, key]) => ({
      panel: who === 'as', local: ms - at, dur: 1500, attn: isPanelAttention(who === 'as', kind, kind === 'ai' ? { ai: { [key!]: 1 } } : kind === 'aiOpen' ? { aiOpen: key ?? true } : {}), soft: isPanelSoft(who === 'as', kind),
    }))
  const at = (ms: number, extra: [number, string, string, string?][] = []) => {
    const w = workShare(catsAt(ms, extra))
    return { move: effectiveYield(yieldProgress(Y, ms), w), fade: effectiveYield(yieldProgress(Y, ms, false, 'fade'), w) }
  }
  it('面板剛說完話:復原(退避進度 0);基底一開口就退避', () => {
    expect(at(17150).move).toBe(0) // aiOpen、say 之後還沒有基底接手
    expect(at(17500).move).toBe(1) // 17210 基底(Claude 發言標示)接手
  })
  it('基底說話後面板被動寫逐字稿/切分頁:不拉回前面,維持退避(fade 還沒開 = 0)', () => {
    expect(at(19400)).toEqual({ move: 1, fade: 0 })
    expect(at(18990).move).toBeGreaterThan(0) // 18970 基底開口,過渡中
    expect(at(19160).move).toBe(1) // 19150 被動 meetSide 不影響
    expect(at(19300).move).toBe(1) // 19270 逐字稿
  })
  it('fade 開了、基底說話中:退避 + 淡化', () => {
    expect(at(23000)).toEqual({ move: 1, fade: 1 })
    expect(at(24600)).toEqual({ move: 1, fade: 1 }) // 24480 被動逐字稿之後仍然
  })
  it('之後面板對話(aiSend / say)一出現就復原,基底再開口又退避;seek 同一格結果一致', () => {
    const talk: [number, string, string, string?][] = [[25000, 'as', 'aiSend'], [25200, 'as', 'ai', 'say']]
    expect(at(26000, talk)).toEqual({ move: 0, fade: 0 })
    const back: [number, string, string, string?][] = [...talk, [27000, 'pm', 'say']]
    expect(at(28000, back)).toEqual({ move: 1, fade: 1 })
    expect(at(28000, back)).toEqual(at(28000, back))
  })
  it('沒有 yield 步驟的舊腳本:不論面板怎麼演,退避與淡化都是 0', () => {
    const none = yieldEvents([])
    for (const ms of [17150, 19400, 23000]) {
      const w = workShare(catsAt(ms))
      expect(effectiveYield(yieldProgress(none, ms), w)).toBe(0)
    }
  })
})

describe('真實腳本 tech-news/1.2:k5 → k6 的整段事件(k6 起點 = k5 起點 + 28300,k5 最後動作 mc speaker null 剛好落在 k6 起點)', () => {
  // 示範項目長度由旁白決定(k5 = 28300),k6.do 的 at 加上 K6 才是時間軸上的時間
  const K6 = 28300
  type Row = [number, string, string, string?]
  const TL5: Row[] = [
    [0, 'as', 'ai', 'meetSide'], [0, 'as', 'asksOn'], [0, 'mc', 'speaker'],
    [13010, 'pm', 'say'], [13310, 'mc', 'speaker'], [15010, 'mc', 'speaker'], [15110, 'mc', 'claude'], [15710, 'mc', 'claude'],
    [16910, 'pc', 'say'], [17010, 'mc', 'claude'], [17010, 'as', 'aiOpen'], [17110, 'as', 'ai', 'meetSide'], [17110, 'as', 'ai', 'say'],
    [17210, 'mc', 'speaker'], [17210, 'as', 'ai', 'transcript'], [17910, 'as', 'ai', 'meetNotice'],
    [18970, 'pb', 'say'], [19150, 'as', 'ai', 'meetSide'], [19270, 'mc', 'speaker'], [19270, 'as', 'ai', 'transcript'],
    [22010, 'pm', 'say'], [22310, 'mc', 'speaker'], [22310, 'as', 'ai', 'transcript'], [24180, 'pb', 'say'], [24480, 'mc', 'speaker'], [24480, 'as', 'ai', 'transcript'],
    [25790, 'pm', 'say'], [26090, 'mc', 'speaker'], [26090, 'as', 'ai', 'transcript'], [28300, 'mc', 'speaker'],
  ]
  const TL6: Row[] = ([
    [0, 'as', 'ai', 'meetSide'], [4850, 'as', 'aiOpen', 'decide_demo'], [5050, 'pm', 'say'], [5350, 'mc', 'speaker'], [5450, 'as', 'aiSend'],
    [7800, 'mc', 'speaker'], [7870, 'mc', 'claude'], [8470, 'mc', 'claude'], [9470, 'pc', 'say'], [9770, 'mc', 'claude'], [9770, 'mc', 'speaker'], [9770, 'as', 'ai', 'say'],
  ] as Row[]).map(([t, ...r]) => [t + K6, ...r] as Row)
  const TL = [...TL5, ...TL6]
  // 腳本的退避:scenes.ask.initial 先 false(場景開頭),k5 17010 true,22010 { fade: true }
  const Y = yieldEvents([{ start: 0, yield: false }, { start: 17010, yield: true }, { start: 22010, yield: { fade: true } }])
  const at = (k6local: number, classify = true) => {
    const ms = K6 + k6local
    const cats: CatEvent[] = TL.filter((r) => r[0] <= ms).sort((a, b) => a[0] - b[0]).map(([t, who, kind, key]) => ({
      panel: who === 'as', local: ms - t, dur: who === 'as' ? 150 : 1500, ...(classify ? { attn: isPanelAttention(who === 'as', kind, kind === 'ai' ? { ai: { [key!]: 1 } } : kind === 'aiOpen' ? { aiOpen: key ?? true } : {}), soft: isPanelSoft(who === 'as', kind) } : {}),
    }))
    return { move: effectiveYield(yieldProgress(Y, ms), workShare(cats)), fade: effectiveYield(yieldProgress(Y, ms, false, 'fade'), fadeShare(cats)) }
  }
  it('k6 前段(旗標已開,基底在演,面板只做被動更新):退避、沒淡化;舊分類(被動也算演出)會被拉回前面', () => {
    for (const k of [0, 2000, 3500, 4500, 4800]) expect(at(k)).toEqual({ move: 1, fade: 1 }) // 22010 起淡化已開
    expect(at(4500, false).move).toBe(0) // 修正前:k6 開頭的 meetSide 被動更新算面板演出,面板回到前面
  })
  it('aiOpen decide_demo(4850,帶代號 = 語音帶入)不打斷退避;基底 pm 說話(5050)續退避;aiSend(5450)前一直退避+淡化', () => {
    for (const k of [4000, 4900, 5000, 5100, 5400]) expect(at(k)).toEqual({ move: 1, fade: 1 })
  })
  it('aiSend(5450)= 只退出淡化:位移維持退避(move 1),fade 過渡後回 0;基底再開口(7800)fade 回 1;Claude 回話(9770)完整復原', () => {
    expect(at(5450 + 50).move).toBe(1)
    expect(at(5450 + 50).fade).toBeGreaterThan(0)
    expect(at(5450 + 50).fade).toBeLessThan(1)
    for (const k of [5450 + 300, 6500, 7000, 7799]) expect(at(k)).toEqual({ move: 1, fade: 0 })
    expect(at(7800 + 300)).toEqual({ move: 1, fade: 1 })
    expect(at(9770 + 300)).toEqual({ move: 0, fade: 0 })
  })
})
