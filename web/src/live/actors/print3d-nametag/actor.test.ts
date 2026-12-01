import { describe, expect, it } from 'vitest'
import actor from './actor'
import { extrude } from './glyph'
import { LAYERS, checksOf, clip, layoutOf, pressSteps, type Kind, type Step, type TagProps, type TagState } from './tag'

const start = (props: TagProps = {}) => actor.init!(props) as TagState
const run = (st: TagState, kind: Kind, step: Step) => actor.apply!(st, kind, step) as TagState

describe('print3d-nametag', () => {
  it('只寫 cast 時停在做吊牌;中文最多 3 個字、英數 8 個', () => {
    expect(start().mode).toBe('make')
    expect(clip('王小明明')).toBe('王小明')
    expect(clip('abcdefghij')).toBe('abcdefgh')
    expect(() => run(start(), 'name', { name: '王小明明' })).toThrow()
    expect((pressSteps(start(), 'name:Amy:1')![0] as Step).name).toBe('Amy:1')
  })

  it('檢查:字太小、孔太靠邊;調回來就好', () => {
    const st = start({ name: '小明', size: 6, inset: 1 })
    expect([checksOf(st).text.ok, checksOf(st).hole.ok]).toEqual([false, false])
    const fixed = run(run(st, 'size', { size: 9 }), 'inset', { inset: 3 })
    expect([checksOf(fixed).text.ok, checksOf(fixed).hole.ok]).toEqual([true, true])
  })

  it('最長的名字也放得進 80 mm 的熱床,字不蓋到孔', () => {
    for (const tag of ['rect', 'round', 'circle'] as const) {
      for (const side of ['left', 'top'] as const) {
        for (const name of ['王小明', 'abcdefgh']) {
          const l = layoutOf({ name, tag, side, size: 12, inset: 6 })
          expect(Math.max(l.width, l.depth)).toBeLessThanOrEqual(81)
          if (side === 'left') expect(l.text[0] - l.textWidth / 2).toBeGreaterThan(l.hole[0] + 2)
          else expect(l.text[1] + 6).toBeLessThan(l.hole[1] - 2)
        }
      }
    }
  })

  it('列印照順序,涼了才拿得起來;改設計就要重印', () => {
    let st = start()
    expect(() => run(st, 'file', { file: true })).toThrow()
    expect(() => run(st, 'take', { take: true })).toThrow()
    expect(pressSteps(st, 'start')).toBeNull()
    st = run(run(run(st, 'load', { load: true }), 'file', { file: true }), 'start', { start: true })
    st = run(st, 'take', { take: true })
    expect([st.taken, st.tooHot]).toEqual([false, true])
    st = run(run(st, 'cool', { cool: 'all' }), 'take', { take: true })
    expect([st.taken, st.tooHot]).toEqual([true, false])
    st = run(st, 'name', { name: '小美' })
    expect([st.loaded, st.filed, st.printed, st.taken]).toEqual([true, false, false, false])
  })

  it('切片層數;凸字擠出的三角形包住每個格子', () => {
    expect(LAYERS).toBe(23)
    expect(run(start(), 'layer', { layer: 'all' }).layer).toBe(23)
    expect(() => run(start(), 'layer', { layer: 24 })).toThrow()
    // 兩格連在一起:頂面 1 片 + 上下各 1 + 左右各 1 = 5 片 × 2 個三角形 × 9 個數
    expect(extrude({ cells: new Uint8Array([1, 1]), width: 2, height: 1 })).toHaveLength(90)
  })
})
