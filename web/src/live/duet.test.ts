import { describe, expect, it } from 'vitest'
import stageSource from './stage.ts?raw'
import { checkLayout, effectivePlace, layoutAt } from './stageLayout'
import { duetGroups, duetLayout, fitBase, fitPanel, holdSlide, onRight, slideDx, mapInto, type DuetActor } from './duet'

const ai: DuetActor = { id: 'as', ai: true, open: true, shown: true }
const lab: DuetActor = { id: 'lab', ai: false, open: false, shown: true, place: { slot: 'base', z: 0 } }
const overlap = (a: { x: number; y: number; w: number; h: number }, b: typeof a): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

describe('浮動時基底平移', () => {
  it('右側面板蓋到才左移,只移到左邊界為止;沒面板不動', () => {
    expect(slideDx({ l: 200, r: 1000 }, 900)).toBe(112)
    expect(slideDx({ l: 40, r: 1000 }, 660)).toBe(28)
    expect(slideDx({ l: 200, r: 700 }, 900)).toBe(0)
    expect(slideDx({ l: 200, r: 1000 }, null)).toBe(0)
  })
  it('左下角、置中、滿版的面板不算右側', () => {
    expect([onRight(16, 350, 1300), onRight(400, 500, 1300), onRight(0, 1300, 1300), onRight(850, 430, 1300)]).toEqual([false, false, false, true])
  })
  it('同一段內面板收起仍停在左邊;換段或倒回移動前回中', () => {
    const a = holdSlide(null, 'c1', 1000, 80)
    expect(holdSlide(a, 'c1', 2000, 0)?.dx).toBe(80)
    expect(holdSlide(a, 'c1', 500, 0)).toBeNull()
    expect(holdSlide(a, 'c2', 3000, 0)).toBeNull()
  })
})

describe('layout.beside', () => {
  it('預設不並排;寫了才開,之後沿用到寫 false;型別錯誤擋下', () => {
    const events = [{ start: 100, set: checkLayout({ beside: true }) }, { start: 200, set: checkLayout({ rail: false }) }, { start: 300, set: checkLayout({ beside: false }) }]
    expect([0, 150, 250, 350].map((ms) => layoutAt(events, ms).beside)).toEqual([false, true, true, false])
    expect(() => checkLayout({ beside: 'yes' })).toThrow('layout.beside')
  })
  it('互動接手時保留 base 版位的指定,初始排版蓋過它,其他排位照舊丟掉', () => {
    const place = { fin: { slot: 'base' as const, show: true }, ws: { slot: 'base' as const, show: false }, code: { slot: 'panel' as const, show: true } }
    expect(effectivePlace(place, {}, true)).toEqual({ fin: place.fin, ws: place.ws })
    expect(effectivePlace({ fin: { slot: 'base', show: false, initial: { slot: 'base', show: true } } }, {}, true).fin.show).toBe(true)
  })
})

describe('duetGroups', () => {
  it('AI 開著、基底在演:基底讓位(只寫 slot base 不算指定位置)', () => {
    expect(duetGroups([ai, lab])).toEqual({ base: ['lab'], panel: [] })
  })
  it('藏著的基底不列入:換基底時決定會變', () => {
    expect(duetGroups([ai, { ...lab, shown: false }, { ...lab, id: 'fin' }])).toEqual({ base: ['fin'], panel: [] })
  })
  it('AI 收起或被擠掉:不排', () => {
    expect(duetGroups([{ ...ai, open: false }, lab])).toBeNull()
  })
  it('腳本把 AI 排進 panel、dock 或矩形:照腳本', () => {
    for (const place of [{ slot: 'panel' as const }, { slot: 'dock' as const }, { x: '1%', y: '1%', w: '30%', h: '30%' }]) expect(duetGroups([{ ...ai, place }, lab])).toBeNull()
  })
  it('排進 panel 的工具(Finder…)另外一組讓位;沒有基底也照排', () => {
    const code: DuetActor = { id: 'code', ai: false, open: true, shown: true, place: { slot: 'panel' } }
    expect(duetGroups([ai, lab, code])).toEqual({ base: ['lab'], panel: ['code'] })
    expect(duetGroups([ai, { ...lab, shown: false }, code])).toEqual({ base: [], panel: ['code'] })
    expect(duetGroups([ai, { ...lab, shown: false }])).toBeNull()
  })
  it('有用矩形擺在基底上的演員(launch 0.3 的瀏覽器放在 Mac 畫面裡):基底不動', () => {
    expect(duetGroups([ai, lab, { id: 'news', ai: false, open: false, shown: true, place: { x: '6%', y: '8%', w: '88%', h: '73%' } }])).toBeNull()
  })
})

describe('fitBase(寬畫面基底)', () => {
  it('沒蓋到就不動;放得下只往左移、大小不變;放不下才縮到剛好', () => {
    expect(fitBase({ l: 0, r: 800 }, 850, 1300)).toEqual({ x: 0, w: 1300 })
    expect(fitBase({ l: 250, r: 1050 }, 850, 1300)).toEqual({ x: -200, w: 1300 })
    // 放不下:內距 40(右邊多出來的是 maxWidth 的空白),內容正好落在 12–850
    expect(fitBase({ l: 40, r: 1000 }, 850, 1300)).toEqual({ x: -28, w: 918 })
    expect(fitBase(null, 850, 1300)).toEqual({ x: 0, w: 1300 })
  })
  it('renderAt 第二次套用不再移基底(不然會縮兩次)', () => {
    expect(stageSource).toContain('else applyDuet(drawn, duetIds, false)')
  })
})

describe('fitPanel(寬畫面工具面板)', () => {
  it('放得下只左移,放不下才縮,右緣不超過可用寬', () => {
    expect(fitPanel(900, 400, 850)).toEqual({ left: 450, width: 400 })
    expect(fitPanel(100, 1200, 850)).toEqual({ left: 12, width: 838 })
  })
})

describe('duetLayout', () => {
  it('寬畫面:基底可用區在左、AI 在右,不重疊,基底高度不變', () => {
    for (const [w, h] of [[1340, 600], [1850, 800], [700, 500]]) {
      const l = duetLayout(w, h, false)
      expect(overlap(l.base, l.ai)).toBe(false)
      expect(l.base.x).toBe(0)
      expect([l.base.y, l.base.h]).toEqual([0, h])
      expect(l.ai.x + l.ai.w).toBeLessThanOrEqual(w)
      expect(l.base.w).toBeGreaterThan(w / 2 - 12)
    }
  })
  it('窄畫面:基底在上、AI 在左下,不重疊;放不下就縮放', () => {
    const l = duetLayout(360, 540, true)
    expect(overlap(l.base, l.ai)).toBe(false)
    expect(l.ai.x).toBeLessThan(20)
    expect(l.ai.y + l.ai.h).toBeLessThanOrEqual(540)
    expect(l.ai.k).toBeLessThan(1)
  })
})

describe('mapInto', () => {
  it('% 與 px 都映射進基底區域,auto 不動', () => {
    expect(mapInto('0%', 1000, 0, 600, false)).toBe('0.00px')
    expect(mapInto('100%', 1000, 0, 600, true)).toBe('600.00px')
    expect(mapInto('500px', 1000, 40, 600, false)).toBe('340.00px')
    expect(mapInto('auto', 1000, 40, 600, true)).toBe('auto')
  })
})

describe('換腳本重置量測快取', () => {
  it('load() 清掉上一份腳本量到的寬與保持中的位移;淡出用這一格的出場狀態', () => {
    const src = (stageSource as string).replace(/\r\n/g, '\n')
    expect(src).toMatch(/spanCache\.clear\(\)\n\s+slideHold = null\n\s+slideMs = -1\n\s+duetIds = null/)
    expect(src).toContain('drawn.map((id) => [id, vis[id].shown])')
    expect(src).not.toContain('fadesAt(changes, Object.fromEntries(drawn.map((id) => [id, !cast[id].hidden])))')
  })
})

describe('瞬間重播的步驟派送出去的結果', () => {
  it('react 把 ms: 1 傳給派送的步驟,示範往下走時不重演前面的結果', () => {
    expect((stageSource as string).replace(/\r\n/g, '\n')).toContain('if (s.ms === 1) extra = extra.map((x) => ({ ...x, ms: 1 }) as Step)')
  })
})
