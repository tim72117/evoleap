import { describe, expect, it } from 'vitest'
import { checkLayout, DEFAULT_LAYOUT, layoutAt, mergeLayout } from './stageLayout'
import { awayOf } from './stagePanels'
import { ENTER_MS } from './stageUnits'
import { awayWhileYield, YIELD_LOOK, YIELD_MS, yieldLook, yieldProgress, yieldTier } from './stageYield'

const on = (start: number) => ({ start, on: true })
const off = (start: number) => ({ start, on: false })

describe('yieldTier:裝置分級', () => {
  it('≤640 手機、641–899 平板、≥900 桌機(門檻由呼叫端給)', () => {
    expect([360, 640, 641, 820, 899, 900, 1200].map((w) => yieldTier(w, 640, 900))).toEqual(['phone', 'phone', 'tablet', 'tablet', 'tablet', 'desktop', 'desktop'])
  })
})

describe('yieldTier:版面還沒排好', () => {
  it('寬度 0、負數、NaN、Infinity 不分級成手機', () => {
    for (const w of [0, -1, NaN, Infinity]) expect(yieldTier(w, 640, 900)).toBe('desktop')
  })
})

describe('yieldLook:三種裝置的終點與中間值', () => {
  it('進度 0 一律不變(舊腳本)', () => {
    for (const t of ['desktop', 'tablet', 'phone'] as const) expect(yieldLook(t, 0)).toEqual({ opacity: 1, shiftPct: 0 })
  })
  it('進度 1 是各裝置的終點', () => {
    expect(yieldLook('desktop', 1)).toEqual({ opacity: 0.85, shiftPct: 0 })
    expect(yieldLook('tablet', 1)).toEqual({ opacity: 0.8, shiftPct: 7 })
    expect(yieldLook('phone', 1)).toEqual({ opacity: 0.55, shiftPct: 50 })
  })
  it('中間值線性內插、進度夾在 0–1', () => {
    expect(yieldLook('phone', 0.5)).toEqual({ opacity: 0.775, shiftPct: 25 })
    expect(yieldLook('phone', 2)).toEqual(YIELD_LOOK.phone)
    expect(yieldLook('phone', -1)).toEqual({ opacity: 1, shiftPct: 0 })
  })
  it('位置:桌機不動、平板小右移、手機最多(越窄越多、越透明)', () => {
    expect(YIELD_LOOK.desktop.shiftPct).toBe(0)
    expect(YIELD_LOOK.tablet.shiftPct).toBeGreaterThan(0)
    expect(YIELD_LOOK.phone.shiftPct).toBeGreaterThan(YIELD_LOOK.tablet.shiftPct)
    expect(YIELD_LOOK.phone.opacity).toBeLessThan(YIELD_LOOK.tablet.opacity)
    expect(YIELD_LOOK.tablet.opacity).toBeLessThan(YIELD_LOOK.desktop.opacity)
  })
})

describe('yieldProgress:時間軸', () => {
  it('沒有事件(舊腳本)或一直 false:恆為 0', () => {
    expect(yieldProgress([], 5000)).toBe(0)
    expect(yieldProgress([off(0), off(1000)], 5000)).toBe(0)
  })
  it('開:YIELD_MS 內 inOutCubic 單調上升,之後停在 1;開始之前是 0', () => {
    expect(yieldProgress([on(1000)], 999)).toBe(0)
    expect(yieldProgress([on(1000)], 1000)).toBe(0)
    const mid = yieldProgress([on(1000)], 1000 + YIELD_MS / 2)
    expect(mid).toBeCloseTo(0.5, 5)
    const q = yieldProgress([on(1000)], 1000 + YIELD_MS / 4)
    expect(q).toBeGreaterThan(0)
    expect(q).toBeLessThan(mid)
    expect(yieldProgress([on(1000)], 1000 + YIELD_MS)).toBe(1)
    expect(yieldProgress([on(1000)], 99999)).toBe(1)
  })
  it('關閉還原:從 1 走回 0', () => {
    const ev = [on(0), off(5000)]
    expect(yieldProgress(ev, 4999)).toBe(1)
    expect(yieldProgress(ev, 5000 + YIELD_MS / 2)).toBeCloseTo(0.5, 5)
    expect(yieldProgress(ev, 5000 + YIELD_MS)).toBe(0)
  })
  it('動畫中途反向:從當下進度走,不跳', () => {
    const ev = [on(0), off(YIELD_MS / 2)]
    expect(yieldProgress(ev, YIELD_MS / 2)).toBeCloseTo(0.5, 5)
    expect(yieldProgress(ev, YIELD_MS / 2 + 1)).toBeLessThan(0.5)
    expect(yieldProgress(ev, YIELD_MS * 3)).toBe(0)
  })
  it('seek 一致:同一個 ms 不管怎麼走到、事件順序怎麼給,結果一樣', () => {
    const a = [on(1000), off(4000), on(6000)]
    const b = [on(6000), on(1000), off(4000)]
    for (const ms of [0, 999, 1100, 1200, 3999, 4100, 4300, 5000, 6000, 6100, 9999]) {
      expect(yieldProgress(b, ms)).toBe(yieldProgress(a, ms))
      expect(yieldProgress(a, ms)).toBe(yieldProgress(a, ms))
    }
  })
  it('prefers-reduced-motion:直接到終點', () => {
    expect(yieldProgress([on(1000)], 1001, true)).toBe(1)
    expect(yieldProgress([on(1000)], 999, true)).toBe(0)
    expect(yieldProgress([on(0), off(5000)], 5001, true)).toBe(0)
  })
  it('動畫長度沿用 ENTER_MS', () => {
    expect(YIELD_MS).toBe(ENTER_MS)
  })
})

describe('與 awayOf 整合', () => {
  const work = (local: number) => ({ panel: false, local, dur: 5000 })
  it('沒退避(p = 0)時原值逐位元相同', () => {
    for (const a of [0, 0.3, 1]) expect(awayWhileYield(a, 0)).toBe(a)
    expect(awayWhileYield(awayOf(true, true, [work(5000)]), 0)).toBe(1)
  })
  it('退避中:面板的滑出被退避姿態取代(不疊加)', () => {
    expect(awayWhileYield(1, 1)).toBe(0)
    expect(awayWhileYield(1, 0.5)).toBe(0.5)
  })
})

describe('退避邊界 seek:awayOf 乘 (1 − 進度) 與呼叫順序無關', () => {
  const ev = [on(1000)]
  const cats = [{ panel: false, local: 5000, dur: 8000 }]
  it('進度先算或後算,同一個 ms 結果一致;邊界前原值、滿了為 0', () => {
    for (const ms of [999, 1000, 1130, 1000 + YIELD_MS, 5000]) {
      const p = yieldProgress(ev, ms)
      const a = awayWhileYield(awayOf(true, true, cats), p)
      const b = awayOf(true, true, cats) * (1 - yieldProgress(ev, ms))
      expect(a).toBe(b)
    }
    expect(awayWhileYield(awayOf(true, true, cats), yieldProgress(ev, 999))).toBe(1)
    expect(awayWhileYield(awayOf(true, true, cats), yieldProgress(ev, 1000 + YIELD_MS))).toBe(0)
  })
})

describe('layout.yield 的檢查與狀態', () => {
  it('預設 false;只認 true / false', () => {
    expect(DEFAULT_LAYOUT.yield).toBe(false)
    expect(checkLayout({ yield: true })).toEqual({ yield: true })
    expect(checkLayout({ yield: false })).toEqual({ yield: false })
    expect(() => checkLayout({ yield: 'auto' })).toThrow('layout.yield')
    expect(() => checkLayout({ yield: 1 })).toThrow('layout.yield')
  })
  it('沒寫的沿用前一個;與其他欄位並存;舊 layout 不影響', () => {
    const s = mergeLayout(DEFAULT_LAYOUT, { yield: true })
    expect(mergeLayout(s, { rail: false }).yield).toBe(true)
    expect(mergeLayout(s, { yield: false }).yield).toBe(false)
    expect(layoutAt([{ start: 0, set: { rail: false } }], 100).yield).toBe(false)
    expect(layoutAt([{ start: 100, set: { yield: true } }, { start: 900, set: { yield: false } }], 500).yield).toBe(true)
    expect(layoutAt([{ start: 100, set: { yield: true } }, { start: 900, set: { yield: false } }], 900).yield).toBe(false)
  })
})
