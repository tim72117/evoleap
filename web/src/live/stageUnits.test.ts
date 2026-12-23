import { describe, expect, it } from 'vitest'
import { AVOID_STEP, ENTER_MS, EXIT_MS, avoidShift, DOCK_FONT_MAX, DOCK_MS, dockFontPct, dockFontScale, dockRect, leftWithin, panelRightExtend, PANEL_EXT_GAP, panelLeftExtend, panelPose, poseStyle } from './stageUnits'

describe('停靠的矩形', () => {
  const wrap = { x: 0, y: 0, w: 1000, h: 600 }
  it('展示區夾在外框裡,右邊扣掉工具列預留', () => {
    expect(dockRect(wrap, { x: 100, y: 50, w: 700, h: 500 })).toEqual({ x: 100, y: 50, w: 700, h: 500 })
    expect(dockRect(wrap, { x: 100, y: 50, w: 700, h: 500 }, 60)).toEqual({ x: 100, y: 50, w: 640, h: 500 })
    expect(dockRect(wrap, { x: -20, y: -10, w: 1200, h: 900 })).toEqual({ x: 0, y: 0, w: 1000, h: 600 })
    expect(dockRect(wrap, { x: 0, y: 0, w: 30, h: 30 }, 80).w).toBe(1)
  })
  it('字級倍數:寬高比例取小的,跟著停靠程度走', () => {
    const a = { x: 0, y: 0, w: 400, h: 500 }
    const b = { x: 0, y: 0, w: 800, h: 600 }
    expect(dockFontScale(a, b, 1)).toBeCloseTo(1.2)
    expect(dockFontScale(a, b, 0)).toBe(1)
    expect(dockFontScale(a, b, 0.5)).toBeCloseTo(1.1)
  })
})

describe('停靠的字級與過渡', () => {
  it('dockFontPct:照面板到 dock 的比例放大,夾在 1 到 DOCK_FONT_MAX', () => {
    const panel = { x: 0, y: 0, w: 600, h: 500 }
    expect(dockFontPct(panel, { x: 0, y: 0, w: 720, h: 600 })).toBe('120%')
    expect(dockFontPct(panel, { x: 0, y: 0, w: 3000, h: 2500 })).toBe(`${DOCK_FONT_MAX * 100}%`)
    expect(dockFontPct(panel, { x: 0, y: 0, w: 300, h: 250 })).toBe('100%')
    expect(dockFontPct(panel, panel)).toBe('100%')
  })
  it('DOCK_MS 比一般 layout 過渡慢', () => {
    expect(DOCK_MS).toBe(700)
  })
})

describe('面板開關姿態(舞台統一)', () => {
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
  it('poseStyle:hidden 與位移字串由舞台組', () => {
    expect(poseStyle({ shown: 0, lift: 2, slide: 0 })).toEqual({ visibility: 'hidden', opacity: '0.000', transform: 'translateY(2.000em)' })
    expect(poseStyle({ shown: 1, lift: 0, slide: 0 }, 0.5).transform).toBe('translateX(55.00%)')
  })
})

describe('窄畫面工具列避開基底上的按鈕(avoidShift)', () => {
  // 工具列在右緣、垂直置中:y 在 frame 高 800 的中間
  const bar = { x: 330, y: 340, w: 44, h: 120 }
  const H = 800
  const btn = (y: number, x = 340) => ({ x, y, w: 30, h: 30 })
  it('沒蓋到就不挪', () => {
    expect(avoidShift(bar, H, [])).toBe(0)
    expect(avoidShift(bar, H, [btn(100), btn(700)])).toBe(0)
    expect(avoidShift(bar, H, [btn(400, 100)])).toBe(0)
  })
  it('蓋到:先往上挪 frame 高的 AVOID_STEP;上面也蓋到更多就改往下', () => {
    const up = Math.round(H * -AVOID_STEP)
    const down = Math.round(H * AVOID_STEP)
    expect(avoidShift(bar, H, [btn(400)])).toBe(up)
    // 往上(-216)會蓋到 y=150 的兩顆;往下(+216)沒東西:不挪蓋 1 顆、上 2 顆、下 0 顆 → 往下
    expect(avoidShift(bar, H, [btn(400), btn(150), btn(160)])).toBe(down)
  })
  it('往上往下蓋到的一樣多或更多就不動(要比不挪更少才換)', () => {
    // 不挪蓋 1;往上蓋 1(同樣多)→ 不換;往下蓋 1 → 不換
    expect(avoidShift(bar, H, [btn(400), btn(150), btn(560)])).toBe(0)
  })
  it('同樣的輸入同樣的結果', () => {
    const o = [btn(400)]
    expect(avoidShift(bar, H, o)).toBe(avoidShift(bar, H, o))
  })
})

describe('panelLeftExtend:窄版面板左緣延伸到基底左緣 + 間隙', () => {
  it('窄版:往左多伸(外框離左緣 − 間隙),面板左緣停在間隙處', () => {
    expect(PANEL_EXT_GAP).toBe(12)
    expect(panelLeftExtend(true, 140.4)).toBeCloseTo(128.4, 5)
    expect(panelLeftExtend(true, 100, 20)).toBe(80)
  })
  it('外框已在間隙內(≤ 間隙)、負數、非數字:0(不延伸、不會變窄)', () => {
    expect(panelLeftExtend(true, 12)).toBe(0)
    expect(panelLeftExtend(true, 0)).toBe(0)
    expect(panelLeftExtend(true, 5)).toBe(0)
    expect(panelLeftExtend(true, -20)).toBe(0)
    expect(panelLeftExtend(true, NaN)).toBe(0)
  })
  it('寬版一律 0(行為不變)', () => {
    expect(panelLeftExtend(false, 300)).toBe(0)
  })
})

describe('leftWithin:外框離 host 左緣多遠', () => {
  const node = (offsetLeft: number, offsetParent: any = null) => ({ offsetLeft, offsetParent })
  it('沿 offsetParent 累加到 host 為止(host 自己的位置不算)', () => {
    const host = node(50)
    const slot = node(30, host)
    const frame = node(10, slot)
    expect(leftWithin(frame, host)).toBe(40)
    expect(leftWithin(host, host)).toBe(0)
  })
  it('鏈不經過 host、host 為 null:null(不延伸),不會把整條鏈加起來', () => {
    const other = node(500)
    const frame = node(10, node(30, other))
    expect(leftWithin(frame, node(0))).toBeNull()
    expect(leftWithin(frame, null)).toBeNull()
  })
  it('外框已在間隙內:搭配 panelLeftExtend 不延伸', () => {
    const host = node(0)
    expect(panelLeftExtend(true, leftWithin(node(8, host), host) ?? 0)).toBe(0)
  })
})

describe('panelRightExtend:窄版面板右緣對齊基底右緣 − 間隙', () => {
  it('外框貼著基底右緣(距離 0):right = 間隙;外框離右緣 40:right = 間隙 − 40(面板往外伸)', () => {
    expect(panelRightExtend(true, 0)).toBe(12)
    expect(panelRightExtend(true, 40)).toBe(-28)
    expect(panelRightExtend(true, 5, 20)).toBe(15)
  })
  it('距離為負(外框超出基底)當 0;量不到(NaN)與寬版回 null(照原本的 right)', () => {
    expect(panelRightExtend(true, -30)).toBe(12)
    expect(panelRightExtend(true, NaN)).toBeNull()
    expect(panelRightExtend(true, Infinity)).toBeNull()
    expect(panelRightExtend(false, 0)).toBeNull()
  })
})
