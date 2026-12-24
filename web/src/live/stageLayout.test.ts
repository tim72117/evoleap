import { describe, expect, it } from 'vitest'
import { checkLayout, effectivePlace, stackFloats, checkSpotlight, computeSlots, DEFAULT_LAYOUT, DEFAULT_LAYOUT_MS, layoutAt, mergeLayout, mergeSpec, resolvePlacement, SLOT_NAMES, spotlightAt, type LayoutSpec, type LayoutState } from './stageLayout'

describe('computeSlots', () => {
  it('桌機:rail 在 base 右邊、不重疊,overlay 涵蓋兩者', () => {
    const s = computeSlots({ safe: { w: 800, h: 600 }, rail: 62, narrow: false })
    expect(s.rects.base).toEqual({ x: 0, y: 0, w: 800, h: 600 })
    expect(s.rects.rail).toEqual({ x: 800, y: 0, w: 62, h: 600 })
    expect(s.rects.overlay.w).toBe(862)
    expect(s.drawer).toBe(false)
  })
  it('窄畫面:rail 浮在 base 右緣上面、不佔位,panel 是抽屜', () => {
    const s = computeSlots({ safe: { w: 375, h: 600 }, rail: 62, narrow: true })
    expect(s.rects.rail).toEqual({ x: 313, y: 0, w: 62, h: 600 })
    expect(s.rects.overlay.w).toBe(375)
    expect(s.drawer).toBe(true)
  })
  it('panel:寬畫面是靠右的浮動面板區(寬 min(608、62%)、上下留 16),窄畫面整個 base', () => {
    const wide = computeSlots({ safe: { w: 1000, h: 600 }, rail: 62, narrow: false }).rects.panel
    expect(wide).toEqual({ x: 1000 - 608 - 16, y: 16, w: 608, h: 568 })
    const mid = computeSlots({ safe: { w: 800, h: 600 }, rail: 62, narrow: false }).rects.panel
    expect(mid.w).toBeCloseTo(496)
    expect(mid.x + mid.w + 16).toBe(800)
    expect(computeSlots({ safe: { w: 375, h: 600 }, rail: 62, narrow: true }).rects.panel).toEqual({ x: 0, y: 0, w: 375, h: 600 })
  })
  it('full:沒量到頁面就等於 overlay;量到就照給的矩形(安全區外是負數)', () => {
    const base = computeSlots({ safe: { w: 800, h: 600 }, rail: 62, narrow: false })
    expect(base.rects.full).toEqual(base.rects.overlay)
    const f = { x: -12, y: -56, w: 900, h: 800 }
    const s = computeSlots({ safe: { w: 800, h: 600 }, rail: 62, narrow: false, full: f })
    expect(s.rects.full).toEqual(f)
    expect(s.rects.full).not.toBe(f)
    expect(s.rects.base).toEqual({ x: 0, y: 0, w: 800, h: 600 })
  })
  it('沒有 rail(關閉):寬度 0,所有版位都在', () => {
    const s = computeSlots({ safe: { w: 800, h: 600 }, rail: 0, narrow: false })
    expect(s.rects.rail.w).toBe(0)
    for (const n of SLOT_NAMES) expect(s.rects[n]).toBeDefined()
  })
  it('負數與過寬的 rail 不會讓矩形壞掉', () => {
    const s = computeSlots({ safe: { w: 40, h: 100 }, rail: 200, narrow: true })
    expect(s.rects.rail.w).toBe(40)
    expect(s.rects.rail.x).toBe(0)
    expect(computeSlots({ safe: { w: -5, h: 10 }, rail: -3, narrow: false }).rects.base.w).toBe(0)
  })
})

describe('layout.toolbar:工具列顯示', () => {
  it('預設顯示;依時間決定,回溯正確;沒寫的沿用前一個', () => {
    const ev = [{ start: 0, set: { toolbar: false as const } }, { start: 4000, set: { toolbar: true as const } }, { start: 6000, set: { rail: false } }]
    expect(layoutAt([], 100).toolbar).toBe(true)
    expect(layoutAt(ev, 100).toolbar).toBe(false)
    expect(layoutAt(ev, 3999).toolbar).toBe(false)
    expect(layoutAt(ev, 4000).toolbar).toBe(true)
    expect(layoutAt(ev, 7000).toolbar).toBe(true)
    expect(layoutAt(ev, 100).toolbar).toBe(false)
  })
  it('"used" 是第三種狀態', () => {
    expect(layoutAt([{ start: 0, set: { toolbar: 'used' } }], 1).toolbar).toBe('used')
    expect(mergeLayout(DEFAULT_LAYOUT, { toolbar: 'used' }).toolbar).toBe('used')
  })
  it('檢查:只有 true、false、"used"', () => {
    expect(checkLayout({ toolbar: false })).toEqual({ toolbar: false })
    expect(checkLayout({ toolbar: 'used' })).toEqual({ toolbar: 'used' })
    expect(() => checkLayout({ toolbar: 'yes' })).toThrow('layout.toolbar')
    expect(() => checkLayout({ toolbar: 1 })).toThrow('layout.toolbar')
  })
  it('互動頁觸發式回應合併:後者蓋前者', () => {
    expect(mergeSpec({ toolbar: false }, { toolbar: true }).toolbar).toBe(true)
  })
})

describe('layout 步驟', () => {
  it('沒有步驟:rail 開著', () => {
    expect(layoutAt([], 5000).rail).toBe(true)
  })
  it('依時間決定,回溯正確', () => {
    const ev = [{ start: 1000, set: { rail: false } }, { start: 3000, set: { rail: true } }]
    expect(layoutAt(ev, 500).rail).toBe(true)
    expect(layoutAt(ev, 1000).rail).toBe(false)
    expect(layoutAt(ev, 2999).rail).toBe(false)
    expect(layoutAt(ev, 3000).rail).toBe(true)
    expect(layoutAt(ev, 2000).rail).toBe(false)
  })
  it('事件順序不影響結果', () => {
    const ev = [{ start: 3000, set: { rail: true } }, { start: 1000, set: { rail: false } }]
    expect(layoutAt(ev, 2000).rail).toBe(false)
  })
  it('檢查:非物件、未知欄位、非布林都丟錯', () => {
    expect(() => checkLayout(null)).toThrow('物件')
    expect(() => checkLayout([])).toThrow('物件')
    expect(() => checkLayout({ panel: 1 })).toThrow('不認得')
    expect(() => checkLayout({ rail: 'no' })).toThrow('true')
    expect(checkLayout({ rail: false })).toEqual({ rail: false })
  })
  it('inset:逐邊檢查,負數、過大、非數字、未知邊都丟錯', () => {
    expect(checkLayout({ inset: { bottom: 120, left: 0 }, ms: 500 })).toEqual({ inset: { bottom: 120, left: 0 }, ms: 500 })
    expect(() => checkLayout({ inset: 5 })).toThrow('物件')
    expect(() => checkLayout({ inset: { middle: 1 } })).toThrow('不認得')
    expect(() => checkLayout({ inset: { top: -1 } })).toThrow('top')
    expect(() => checkLayout({ inset: { top: 99999 } })).toThrow('top')
    expect(() => checkLayout({ inset: { top: '1' } })).toThrow('top')
    expect(() => checkLayout({ ms: -1 })).toThrow('ms')
    expect(() => checkLayout({ ms: 99999 })).toThrow('ms')
  })
  it('預設 inset 全 0、ms 是預設值', () => {
    const st = layoutAt([], 0)
    expect(st.inset).toEqual({ top: 0, right: 0, bottom: 0, left: 0 })
    expect(st.ms).toBe(DEFAULT_LAYOUT_MS)
  })
  it('inset 逐邊疊、沒寫的邊沿用、依時間可回溯', () => {
    const ev = [
      { start: 1000, set: { inset: { bottom: 100 }, ms: 600 } },
      { start: 2000, set: { inset: { right: 50 } } },
      { start: 3000, set: { inset: { bottom: 0, right: 0 } } },
    ]
    expect(layoutAt(ev, 999).inset.bottom).toBe(0)
    expect(layoutAt(ev, 1500)).toMatchObject({ inset: { bottom: 100, right: 0 }, ms: 600 })
    expect(layoutAt(ev, 2500).inset).toEqual({ top: 0, right: 50, bottom: 100, left: 0 })
    expect(layoutAt(ev, 3000).inset).toEqual({ top: 0, right: 0, bottom: 0, left: 0 })
    expect(layoutAt(ev, 1500).inset.right).toBe(0) // 回溯
    expect(layoutAt(ev, 1500).rail).toBe(true)
  })
  it('yield 照步驟走:true 之後的 { fade } 接在後面(on 保留),{ fade } 沒開退避無效果', () => {
    const fold = (...specs: LayoutSpec[]) => specs.reduce<LayoutState>((st, sp) => mergeLayout(st, sp), DEFAULT_LAYOUT)
    const steps: LayoutSpec[] = [{ yield: true }, { yield: { fade: true } }]
    expect([fold(...steps).yield, fold(...steps).yieldFade]).toEqual([true, true])
    expect(fold({ yield: { fade: true } }).yield).toBe(false) // 沒開退避:淡化無效果
    expect(fold(...steps, { yield: false }).yieldFade).toBe(false)
    // 使用者寫 { on } 仍是錯
    expect(() => checkLayout({ yield: { on: true } })).toThrow(/不認得「on」/)
    expect(() => checkLayout({ yield: { fade: true, on: true } })).toThrow(/不認得「on」/)
  })
  it('mergeLayout / mergeSpec 不改原物件', () => {
    const base = layoutAt([], 0)
    const next = mergeLayout(base, { inset: { top: 10 } })
    expect(base.inset.top).toBe(0)
    expect(next.inset.top).toBe(10)
    const a = { inset: { top: 1 } }
    expect(mergeSpec(a, { inset: { left: 2 }, rail: false })).toEqual({ inset: { top: 1, left: 2 }, rail: false })
    expect(a).toEqual({ inset: { top: 1 } })
  })
})

describe('spotlight 步驟', () => {
  it('檢查:字串或 null,其他丟錯', () => {
    expect(checkSpotlight('web:send')).toBe('web:send')
    expect(checkSpotlight(' web ')).toBe('web')
    expect(checkSpotlight(null)).toBeNull()
    expect(() => checkSpotlight('')).toThrow('spotlight')
    expect(() => checkSpotlight(5)).toThrow('spotlight')
    expect(() => checkSpotlight(undefined)).toThrow('spotlight')
  })
  it('依時間決定、可回溯,沒有步驟就沒有聚光', () => {
    const ev = [{ start: 1000, target: 'a:x' }, { start: 2000, target: null }, { start: 3000, target: 'b' }]
    expect(spotlightAt([], 5000)).toBeNull()
    expect(spotlightAt(ev, 999)).toBeNull()
    expect(spotlightAt(ev, 1500)).toBe('a:x')
    expect(spotlightAt(ev, 2500)).toBeNull()
    expect(spotlightAt(ev, 3000)).toBe('b')
    expect(spotlightAt(ev, 1500)).toBe('a:x')
  })
})

describe('排位(layout.place)', () => {
  const slots = computeSlots({ safe: { w: 800, h: 600 }, rail: 62, narrow: false, full: { x: -12, y: -44, w: 890, h: 700 } })
  const safe = { w: 800, h: 600 }
  it('檢查:slot、矩形、z、show、null;壞值丟出說明', () => {
    expect(checkLayout({ place: { 'ws:player': { slot: 'base', z: 10 }, 'ws:base': null, 'ws:x': { x: 0, y: '50%', w: 100, h: '30%', show: false } } }).place).toEqual({
      'ws:player': { slot: 'base', z: 10 }, 'ws:base': null, 'ws:x': { x: 0, y: '50%', w: 100, h: '30%', show: false },
    })
    // 演員本身(只寫代號)也是排位單位
    expect(checkLayout({ place: { pl: { slot: 'full', z: 10 }, ed: { show: false } } }).place).toEqual({ pl: { slot: 'full', z: 10 }, ed: { show: false } })
    expect(() => checkLayout({ place: { 'a:b:c': {} } })).toThrow('演員代號:層')
    expect(() => checkLayout({ place: { 'a:b': { slot: 'nope' } } })).toThrow('slot')
    expect(() => checkLayout({ place: { 'a:b': { slot: 'base', x: 0, y: 0, w: 1, h: 1 } } })).toThrow('擇一')
    expect(() => checkLayout({ place: { 'a:b': { x: 0, y: 0 } } })).toThrow('四個都寫')
    expect(() => checkLayout({ place: { 'a:b': { z: 99 } } })).toThrow('z')
    expect(() => checkLayout({ place: { 'a:b': { z: 1.5 } } })).toThrow('z')
    expect(() => checkLayout({ place: { 'a:b': { show: 1 } } })).toThrow('show')
    expect(() => checkLayout({ place: { 'a:b': { x: 0, y: 0, w: -1, h: 1 } } })).toThrow('w')
    expect(() => checkLayout({ place: { 'a:b': { foo: 1 } } })).toThrow('不認得')
    expect(() => checkLayout({ place: [] })).toThrow('物件')
  })
  it('依時間算狀態:後面的排位蓋前面、幾何整組換、z/show 沿用、null 移除', () => {
    const ev = [
      { start: 1000, set: { place: { 'ws:p': { slot: 'base' as const, z: 10 } } } },
      { start: 3000, set: { place: { 'ws:p': { x: 0, y: 0, w: 100, h: 50 } } } },
      { start: 5000, set: { place: { 'ws:p': null } } },
    ]
    expect(layoutAt(ev, 0).place).toEqual({})
    expect(layoutAt(ev, 1000).place).toEqual({ 'ws:p': { slot: 'base', z: 10 } })
    expect(layoutAt(ev, 3500).place).toEqual({ 'ws:p': { x: 0, y: 0, w: 100, h: 50, z: 10 } })
    // 回溯:拖回去狀態跟著回去
    expect(layoutAt(ev, 2000).place).toEqual({ 'ws:p': { slot: 'base', z: 10 } })
    expect(layoutAt(ev, 5000).place).toEqual({})
  })
  it('mergeSpec(carry、互動頁回應):place 逐層疊,null 保留', () => {
    const m = mergeSpec({ place: { 'a:b': { slot: 'base', z: 5 } } }, { place: { 'a:b': { show: false }, 'a:c': null } })
    expect(m.place).toEqual({ 'a:b': { slot: 'base', z: 5, show: false }, 'a:c': null })
    expect(mergeLayout({ ...layoutAt([], 0), place: { 'a:c': { slot: 'base' } } }, m).place).toEqual({ 'a:b': { slot: 'base', z: 5, show: false } })
  })
  it('版位名、矩形(px 與 %)、預設 z 與 show;窄畫面照版位的窄版規則', () => {
    expect(resolvePlacement({ slot: 'base', z: 10 }, slots, safe)).toEqual({ rect: { x: 0, y: 0, w: 800, h: 600 }, z: 10, show: true })
    expect(resolvePlacement({}, slots, safe).rect).toEqual({ x: 0, y: 0, w: 800, h: 600 })
    expect(resolvePlacement({ slot: 'full' }, slots, safe).rect).toEqual({ x: -12, y: -44, w: 890, h: 700 })
    expect(resolvePlacement({ x: '10%', y: 20, w: '50%', h: '25%', show: false }, slots, safe)).toEqual({ rect: { x: 80, y: 20, w: 400, h: 150 }, z: 1, show: false })
    const narrow = computeSlots({ safe: { w: 360, h: 600 }, rail: 62, narrow: true })
    expect(resolvePlacement({ slot: 'rail' }, narrow, { w: 360, h: 600 }).rect).toEqual({ x: 298, y: 0, w: 62, h: 600 })
  })
})

describe('基底保留區(overlay):工具列壓在安全區右緣內時,內容版位讓開', () => {
  it('寬畫面:base、panel、dock 少一條,rail 在讓出的那一條上', () => {
    const s = computeSlots({ safe: { w: 800, h: 600 }, rail: 0, narrow: false, overlay: 62 })
    expect(s.rects.base).toEqual({ x: 0, y: 0, w: 738, h: 600 })
    expect(s.rects.dock).toEqual({ x: 0, y: 0, w: 738, h: 600 })
    expect(s.rects.rail).toEqual({ x: 738, y: 0, w: 62, h: 600 })
    expect(s.rects.panel.x + s.rects.panel.w + 16).toBe(738)
  })
  it('沒有 overlay(保留條已讓過、工具列藏起來):base 與 dock 是整個安全區', () => {
    const s = computeSlots({ safe: { w: 800, h: 600 }, rail: 62, narrow: false })
    expect(s.rects.base.w).toBe(800)
    expect(s.rects.dock).toEqual(s.rects.base)
  })
  it('窄畫面不讓(rail 本來就浮在 base 上);過大的 overlay 夾在安全區寬', () => {
    expect(computeSlots({ safe: { w: 375, h: 600 }, rail: 62, narrow: true, overlay: 62 }).rects.base.w).toBe(375)
    expect(computeSlots({ safe: { w: 40, h: 100 }, rail: 0, narrow: false, overlay: 200 }).rects.base.w).toBe(0)
  })
})

describe('layout.ms 有沒有明寫(dock 過渡的預設)', () => {
  it('沒寫過 ms:msSet 不存在;寫過之後一直沿用', () => {
    expect(layoutAt([{ start: 0, set: { rail: true } }], 10).msSet).toBeUndefined()
    const ev = [{ start: 0, set: { ms: 400 } }, { start: 100, set: { rail: false } }]
    expect(layoutAt(ev, 200).msSet).toBe(true)
  })
})

import { baseOverlay } from './stageLayout'
describe('baseOverlay:工具列壓在安全區內時基底讓開的寬', () => {
  const on = { narrow: false, reserved: false, railOn: true, barShown: true, railW: 62 }
  it('寬畫面、沒保留、rail 開、工具列看得到:讓開 rail 寬', () => {
    expect(baseOverlay(on)).toBe(62)
  })
  it('保留條已讓過、窄畫面、工具列藏起來、rail 關閉:基底拿到整個空間(0)', () => {
    expect(baseOverlay({ ...on, reserved: true })).toBe(0)
    expect(baseOverlay({ ...on, narrow: true })).toBe(0)
    expect(baseOverlay({ ...on, barShown: false })).toBe(0)
    expect(baseOverlay({ ...on, railOn: false })).toBe(0)
    expect(baseOverlay({ ...on, railW: -4 })).toBe(0)
  })
})

describe('stackFloats:浮動工具的外框 z 由舞台算', () => {
  it('在所有基底(含層)最大 z 之上,基底 z 比 AI 大也一樣', () => {
    const place = { ph: { slot: 'base', z: 30 }, 'web:bar': { slot: 'base', z: 12 }, as: { slot: 'panel', z: 20 } } as LayoutState['place']
    expect(stackFloats(place, place, ['as'])).toEqual({ as: 31 })
  })
  it('沒有基底排位也在預設層(0)之上;沒寫 z 的基底算 1', () => {
    expect(stackFloats({}, {}, ['as'])).toEqual({ as: 1 })
    expect(stackFloats({ web: { slot: 'base' } }, { web: { slot: 'base' } }, ['as'])).toEqual({ as: 2 })
  })
  it('多個浮動工具:腳本 z 排順序,同 z 依演員表順序', () => {
    const place = { web: { slot: 'base', z: 5 }, a: { slot: 'panel', z: 9 }, b: { slot: 'panel', z: 3 }, c: { slot: 'panel', z: 3 } } as LayoutState['place']
    expect(stackFloats(place, place, ['a', 'b', 'c'])).toEqual({ b: 6, c: 7, a: 8 })
  })
  it('互動模式:effectivePlace 丟掉浮動工具的排位,仍在基底之上,順序仍用腳本的 z', () => {
    const raw = { ph: { slot: 'base', z: 30 }, a: { slot: 'panel', z: 20 }, b: { slot: 'panel', z: 10 } } as LayoutState['place']
    const eff = effectivePlace(raw, {}, true)
    expect(eff.a).toBeUndefined()
    expect(stackFloats(eff, raw, ['a', 'b'])).toEqual({ b: 31, a: 32 })
  })
  it('stack: "free" 的不處理(照腳本 z),也不佔順序', () => {
    const place = { ph: { slot: 'base', z: 30 }, a: { slot: 'panel', z: 20 }, b: { slot: 'panel', z: 10 } } as LayoutState['place']
    expect(stackFloats(place, place, ['a', 'b'], new Set(['a']))).toEqual({ b: 31 })
  })
  it('停靠中(排在 base)的浮動工具演員算基底,不抬高', () => {
    const place = { web: { slot: 'base', z: 5 }, as: { slot: 'base', z: 0 } } as LayoutState['place']
    expect(stackFloats(place, place, ['as'])).toEqual({})
    const hidden = { web: { slot: 'base', z: 5 }, as: { slot: 'base', z: 0, show: false } } as LayoutState['place']
    expect(stackFloats(hidden, hidden, ['as'])).toEqual({ as: 6 })
  })
  it('層級殘留回歸:浮動→停靠/free 時 stackFloats 不再回傳它,舞台改寫的是排位項目的腳本 z(renderPlacements 對每個排位項目一律 style.zIndex = 腳本 z),不是先前的高 z', () => {
    const floating = { web: { slot: 'base', z: 5 }, as: { slot: 'panel', z: 2 } } as LayoutState['place']
    expect(stackFloats(floating, floating, ['as'])).toEqual({ as: 6 })
    const docked = { web: { slot: 'base', z: 5 }, as: { slot: 'dock', z: 3 } } as LayoutState['place']
    expect(stackFloats(docked, docked, ['as'])).toEqual({})
    expect(resolvePlacement(docked.as, computeSlots({ safe: { w: 800, h: 600 }, rail: 62, narrow: false }), { w: 1920, h: 1080 }).z).toBe(3)
    expect(stackFloats(floating, floating, ['as'], new Set(['as']))).toEqual({})
  })
})
