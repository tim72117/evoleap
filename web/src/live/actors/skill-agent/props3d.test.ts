import { describe, expect, it } from 'vitest'
import { docHeadAnchor, docPose, fitDistance, mixHex, parseHex, propColors, type DocFrame } from './props3d'

const doc: DocFrame = { label: '行銷文案', tag: '行銷', color: '#e9a23b', icon: 'megaphone' }

describe('skill-agent 立體道具:顏色', () => {
  it('parseHex 接受 #rgb、#rrggbb,其他回傳 null', () => {
    expect(parseHex('#fff')).toEqual([255, 255, 255])
    expect(parseHex('#2b3a67')).toEqual([43, 58, 103])
    expect(parseHex('red')).toBeNull()
    expect(parseHex('#12345')).toBeNull()
  })

  it('mixHex 兩端與中間', () => {
    expect(mixHex('#000000', '#ffffff', 0)).toBe('#000000')
    expect(mixHex('#000000', '#ffffff', 1)).toBe('#ffffff')
    expect(mixHex('#000000', '#ffffff', 0.5)).toBe('#808080')
    // 超出範圍夾住
    expect(mixHex('#000000', '#ffffff', 3)).toBe('#ffffff')
  })

  it('propColors:紙面比主色亮、側面比主色暗;壞顏色退回灰色', () => {
    const lum = (h: string): number => parseHex(h)!.reduce((s, v) => s + v, 0)
    const c = propColors('#e4694f')
    expect(lum(c.paper)).toBeGreaterThan(lum(c.main))
    expect(lum(c.side)).toBeLessThan(lum(c.main))
    expect(lum(c.deep)).toBeLessThan(lum(c.main))
    expect(propColors('nope').main).toBe('#888888')
  })
})

describe('skill-agent 立體道具:文件姿勢', () => {
  it('同樣的參數得到同樣的姿勢', () => {
    const f = { ...doc, cut: 0.7, tilt: 0.3, spin: 0.2, lift: 0.5 }
    expect(docPose(f)).toEqual(docPose({ ...f }))
  })

  it('沒切、沒位移時是一整張;一開始切就分成兩塊', () => {
    expect(docPose(doc).whole).toBe(true)
    expect(docPose({ ...doc, cut: 0.01 }).whole).toBe(false)
    expect(docPose({ ...doc, part: 'body' }).whole).toBe(false)
    expect(docPose({ ...doc, head: { y: 0.1 } }).whole).toBe(false)
  })

  it('cut:前半畫剪線、後半掀開標題頭', () => {
    const a = docPose({ ...doc, cut: 0.25 })
    expect(a.sweep).toBeCloseTo(0.5)
    expect(a.apart).toBe(0)
    expect(a.head.y).toBe(0)
    const b = docPose({ ...doc, cut: 1 })
    expect(b.sweep).toBe(1)
    expect(b.apart).toBe(1)
    expect(b.head.y).toBeGreaterThan(0)
    expect(b.head.rot).toBeGreaterThan(0)
  })

  it('head 位移疊在切開的位移上', () => {
    const base = docPose({ ...doc, cut: 1 })
    const moved = docPose({ ...doc, cut: 1, head: { x: 0.5, y: -0.2, rot: 10, scale: 0.5, opacity: 0.3 } })
    expect(moved.head.x).toBeGreaterThan(base.head.x)
    expect(moved.head.y).toBeLessThan(base.head.y)
    expect(moved.head.rot).toBeGreaterThan(base.head.rot)
    expect(moved.head.scale).toBe(0.5)
    expect(moved.head.opacity).toBe(0.3)
  })

  it('lift 浮起放大、影子變小變淡;glow 夾在 0~1;壞數字不會變 NaN', () => {
    const lo = docPose(doc)
    const hi = docPose({ ...doc, lift: 1, glow: 5 })
    expect(hi.scale).toBeGreaterThan(lo.scale)
    expect(hi.rise).toBeGreaterThan(lo.rise)
    expect(hi.shadow.scale).toBeLessThan(lo.shadow.scale)
    expect(hi.shadow.opacity).toBeLessThan(lo.shadow.opacity)
    expect(hi.glow).toBe(1)
    const bad = docPose({ ...doc, cut: NaN, spin: NaN, tilt: NaN, lift: NaN })
    for (const v of [bad.yaw, bad.roll, bad.scale, bad.sweep, bad.head.x]) expect(Number.isFinite(v)).toBe(true)
  })

  it('spin 加在預設斜角上、tilt 只影響左右傾', () => {
    expect(docPose({ ...doc, spin: 0.3 }).yaw - docPose(doc).yaw).toBeCloseTo(0.3)
    expect(docPose({ ...doc, tilt: 1 }).roll).toBeGreaterThan(0)
    expect(docPose({ ...doc, tilt: -1 }).roll).toBeLessThan(0)
  })
})

describe('skill-agent 立體道具:取景', () => {
  it('fitDistance:寬畫布由高決定、窄畫布由寬決定', () => {
    const wide = fitDistance(2, 2, 4, 30)
    const tall = fitDistance(2, 2, 0.25, 30)
    expect(tall).toBeGreaterThan(wide)
    expect(fitDistance(2, 2, 1, 30)).toBeCloseTo(1 / Math.tan(Math.PI / 12))
  })

  it('docHeadAnchor:標題頭在畫布上半部、切開後往上移,寬度合理', () => {
    const a = docHeadAnchor(doc, 400, 440)
    const b = docHeadAnchor({ ...doc, cut: 1 }, 400, 440)
    expect(a.y).toBeLessThan(0.5)
    expect(b.y).toBeLessThan(a.y)
    expect(a.x).toBeGreaterThan(0.3)
    expect(a.x).toBeLessThan(0.7)
    expect(a.w).toBeGreaterThan(0.2)
    expect(a.w).toBeLessThan(0.8)
    // 浮起時整份往上
    expect(docHeadAnchor({ ...doc, lift: 1 }, 400, 440).y).toBeLessThan(a.y)
  })
})
