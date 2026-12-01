import { describe, expect, it } from 'vitest'
import actor from './actor'
import { cubeFaces, dimensions, boxOf, viewFor } from './scene'
import { pressSteps, viewOf, type DesignProps, type DesignState, type Kind, type Step } from './shape'

const start = (props: DesignProps = {}) => actor.init!(props) as DesignState
const run = (st: DesignState, kind: Kind, step: Step) => actor.apply!(st, kind, step) as DesignState
const press = (st: DesignState, name: string) => {
  const step = pressSteps(st, name)?.[0] as Step | undefined
  if (!step) return null
  return run(st, Object.keys(step)[0] as Kind, step)
}

describe('print3d-design', () => {
  it('改尺寸、復原、重做、重新開始', () => {
    const a = start()
    const b = run(a, 'adjust', { adjust: { width: 50, height: 20 } })
    expect([b.p.width, b.p.height, a.p.width]).toEqual([50, 20, 40])
    const c = run(b, 'undo', { undo: true })
    expect(c.p).toEqual(a.p)
    expect(run(c, 'redo', { redo: true }).p).toEqual(b.p)
    expect(run(b, 'reset', { reset: true }).p).toEqual(a.p)
    expect(() => run(a, 'undo', { undo: true })).toThrow()
    expect(() => run(a, 'redo', { redo: true })).toThrow()
  })

  it('對不上形狀或不在格子上就報錯', () => {
    expect(() => run(start(), 'adjust', { adjust: { radius: 20 } })).toThrow()
    expect(() => run(start(), 'adjust', { adjust: { width: 42 } })).toThrow()
    expect(() => start({ shape: 'box', width: 500 })).toThrow()
    expect(() => run(start(), 'shape', { shape: 'cube' as never })).toThrow()
  })

  it('換形狀時放不下的尺寸移到最近的一格', () => {
    const st = run(start({ shape: 'prism', sides: 32 }), 'shape', { shape: 'star' })
    expect([st.p.kind, st.p.sides]).toEqual(['star', 12])
  })

  it('挖空記得壁厚', () => {
    let st = run(start(), 'hollow', { hollow: true })
    expect(st.p.wall).toBe(2)
    st = run(run(st, 'adjust', { adjust: { wall: 3 } }), 'hollow', { hollow: false })
    expect(st.p.wall).toBe(0)
    expect(run(st, 'hollow', { hollow: true }).p.wall).toBe(3)
  })

  it('同一次拖滑桿只留一步復原;沒變化的點擊不算', () => {
    let st = press(start(), 'set:width=45#1')!
    st = press(st, 'set:width=50#1')!
    expect(st.past).toHaveLength(1)
    expect(press(st, 'set:width=50#2')).toBeNull()
    expect(press(st, 'set:width=55#2')!.past).toHaveLength(2)
    expect(press(st, 'undo')!.p.width).toBe(40)
    expect(press(start(), 'undo')).toBeNull()
    expect(press(start(), 'reset')).toBeNull()
    expect(press(start({ shapes: ['box'] }), 'shape:vase')).toBeNull()
  })

  it('視角與線框:轉到最近的那一圈;舊寫法的 view、pitch 都能用', () => {
    const a = start()
    expect(viewOf(a.yaw, a.pitch)).toBe('iso')
    const top = run(run(a, 'turn', { turn: 360 }), 'view', { view: 'top' })
    expect([top.yaw, top.pitch, viewOf(top.yaw, top.pitch)]).toEqual([360, 90, 'top'])
    expect(run(a, 'wire', { wire: true }).wire).toBe(true)
    expect(press(press(a, 'wire')!, 'wire')!.wire).toBe(false)
    expect(press(a, 'view:front')!.pitch).toBe(0)
    expect(() => run(a, 'view', { view: 'back' as never })).toThrow()
    expect(start({ view: 'side' }).yaw).toBe(-90)
  })

  it('尺寸線量的是模型外框,換邊跟著鏡頭;視角方塊只畫看得到的面', () => {
    const box = boxOf(start().p)
    const front = dimensions(viewFor(35, 28, box, 800, 600), box)
    expect(front.map((d) => [d.axis, Math.round(d.mm)])).toEqual([['width', 40], ['depth', 25], ['height', 30]])
    const back = dimensions(viewFor(215, 28, box, 800, 600), box)
    expect(back[0].out[1]).toBe(-front[0].out[1])
    expect(cubeFaces(0, 90, 10).map((f) => f.name)).toEqual(['上'])
    expect(cubeFaces(0, 0, 10).map((f) => f.name)).toEqual(['前'])
    expect(cubeFaces(-90, 0, 10).map((f) => f.name)).toEqual(['右'])
  })
})
