import { describe, expect, it, vi } from 'vitest'
import type { ScriptStep } from '../../live/types'
import { chaptersOfPlan, checkDemo, checkScenes, planDemo, planScenes, sceneScreen, screenOf, type DemoItem, type DemoScene } from './demoEngine'

// 假資料:動作只是標記(x1、x2…),場景機制不認得演員
const st = (n: string): ScriptStep => ({ [n]: true }) as unknown as ScriptStep
const items: DemoItem[] = [
  { id: 'i1', segment: 'one', ms: 1000, do: st('p1') },
  { id: 'i2', ms: 1000, do: st('p2') },
  { id: 'i3', segment: 'two', reset: false, ms: 1000, do: [{ ...st('p3') } as never, { ...st('p3b'), at: 500 } as never] },
  { id: 'i4', ms: 1000, do: st('p4') },
  { id: 'i5', segment: 'three', ms: 1000 },
]
const keys = (steps: ScriptStep[]) => steps.map((s) => Object.keys(s).filter((k) => k !== 'ms')[0])
const build = (scenes: DemoScene[]) => {
  checkDemo(items, 't')
  const plan = planDemo(items, () => 0)
  plan.scenes = planScenes(plan, checkScenes(scenes, items, 't'))
  return plan
}

describe('場景寫法檢查', () => {
  const bad = (scenes: unknown, msg: RegExp) => expect(() => checkScenes(scenes, items, 't')).toThrow(msg)
  it('合法寫法通過', () => {
    expect(checkScenes([{ id: 'a', from: 'i1', to: 'i2', interact: true, initial: { p9: true } }, { id: 'b', title: 'B', from: 'i3', to: 'i3' }], items, 't')).toHaveLength(2)
  })
  it('不存在的項目、from 在 to 後面、重疊、id 重複、不認得的欄位都報錯', () => {
    bad([{ id: 'a', from: 'nope', to: 'i2' }], /from「nope」不是/)
    bad([{ id: 'a', from: 'i1', to: 'zz' }], /to「zz」不是/)
    bad([{ id: 'a', from: 'i3', to: 'i2' }], /在 to「i2」後面/)
    bad([{ id: 'a', from: 'i1', to: 'i3' }, { id: 'b', from: 'i3', to: 'i4' }], /重疊/)
    bad([{ id: 'a', from: 'i1', to: 'i1' }, { id: 'a', from: 'i2', to: 'i2' }], /id 重複/)
    bad([{ id: 'a', from: 'i1', to: 'i1', foo: 1 }], /不認得的欄位 foo/)
    bad([{ id: 'a', from: 'i1', to: 'i1', interact: 'yes' }], /interact 要是 true 或 false/)
    bad([{ id: 'a', from: 'i1', to: 'i1', title: '' }], /title/)
    bad([], /至少一項/)
  })
  it('緊鄰(不重疊)可以', () => {
    expect(() => checkScenes([{ id: 'a', from: 'i1', to: 'i2' }, { id: 'b', from: 'i3', to: 'i4' }], items, 't')).not.toThrow()
  })
})

describe('觸發互動的按鈕(trigger)', () => {
  const bad = (scenes: unknown, msg: RegExp) => expect(() => checkScenes(scenes, items, 't')).toThrow(msg)
  it('字串、字串清單、空清單(沒有按鈕會觸發)都合法', () => {
    expect(() => checkScenes([{ id: 'a', from: 'i1', to: 'i1', interact: true, trigger: '.af-chip' }], items, 't')).not.toThrow()
    expect(() => checkScenes([{ id: 'a', from: 'i1', to: 'i1', interact: true, trigger: ['.af-fab', '[data-t="x"]'] }], items, 't')).not.toThrow()
    expect(() => checkScenes([{ id: 'a', from: 'i1', to: 'i1', interact: true, trigger: [] }], items, 't')).not.toThrow()
  })
  it('空字串、非字串、清單裡有空字串都報錯', () => {
    bad([{ id: 'a', from: 'i1', to: 'i1', trigger: '' }], /trigger/)
    bad([{ id: 'a', from: 'i1', to: 'i1', trigger: 3 }], /trigger/)
    bad([{ id: 'a', from: 'i1', to: 'i1', trigger: ['.ok', ' '] }], /trigger/)
  })
  it('換算後帶進場景:寫了是清單(字串會轉成單一元素),沒寫是 undefined', () => {
    const p = build([{ id: 'a', from: 'i1', to: 'i1', interact: true, trigger: '.x' }, { id: 'b', from: 'i2', to: 'i2', interact: true, trigger: [] }, { id: 'c', from: 'i3', to: 'i3', interact: true }])
    expect(p.scenes!.map((s) => s.trigger)).toEqual([['.x'], [], undefined])
  })
})

describe('場景換算成時間軸', () => {
  it('起訖 = from 項目開頭到 to 項目結尾,依時間排序', () => {
    const p = build([{ id: 'b', from: 'i4', to: 'i5' }, { id: 'a', from: 'i2', to: 'i3', interact: true }])
    expect(p.scenes!.map((x) => [x.id, x.from, x.to, x.interact])).toEqual([['a', 1000, 3000, true], ['b', 3000, 5000, false]])
  })
})

describe('章節來源', () => {
  it('有場景:以有 title 的場景為準,不用 segment', () => {
    const p = build([{ id: 'a', title: '第一', from: 'i1', to: 'i2' }, { id: 'b', from: 'i3', to: 'i3' }, { id: 'c', title: '第三', from: 'i4', to: 'i5' }])
    expect(chaptersOfPlan(p, 100)).toEqual([{ at: 100, label: '第一' }, { at: 3100, label: '第三' }])
  })
  it('沒有場景:退回 segment(相容)', () => {
    const p = planDemo(items, () => 0)
    expect(chaptersOfPlan(p, 0)).toEqual([{ at: 0, label: 'one' }, { at: 2000, label: 'two' }, { at: 4000, label: 'three' }])
  })
})

describe('場景起始配置(含拉進度落點)', () => {
  const p = build([{ id: 'a', from: 'i2', to: 'i3', initial: [st('init1'), st('init2')] }])
  it('沒有 initial 的場景或場景外:和 screenOf 一樣', () => {
    const plain = build([{ id: 'a', from: 'i2', to: 'i3' }])
    expect(sceneScreen(plain, 1500)).toEqual(screenOf(plain, 1500))
    expect(sceneScreen(p, 500)).toEqual(screenOf(p, 500))
    expect(sceneScreen(p, 4500)).toEqual(screenOf(p, 4500))
  })
  it('場景開頭:場景前的時間軸狀態 + initial(蓋在上面),initial 之後才是場景內的動作', () => {
    const r = sceneScreen(p, 1000)
    expect(keys(r.steps)).toEqual(['p1', 'init1', 'init2', 'p2'])
  })
  it('拖進度落在場景中間:同樣先套 initial,再接場景內已做的動作', () => {
    const r = sceneScreen(p, 2700)
    expect(keys(r.steps)).toEqual(['p1', 'init1', 'init2', 'p2', 'p3', 'p3b'])
    expect(r.key).toContain('scene:a')
  })
  it('播放連續走進場景與拖進度到同一點,畫面一樣', () => {
    expect(sceneScreen(p, 2700)).toEqual(sceneScreen(p, 2700))
    expect(sceneScreen(p, 1000).from).toBe(3)
  })
})

describe('每個場景都該定義開場(initial)', () => {
  const warnOf = (scenes: DemoScene[]): string[] => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      checkScenes(scenes, items, 't')
      return spy.mock.calls.map((c) => String(c[0]))
    } finally {
      spy.mockRestore()
    }
  }
  it('沒寫 initial 的場景警告(不是錯誤),點名是哪些場景', () => {
    const w = warnOf([{ id: 'a', from: 'i1', to: 'i2' }, { id: 'b', from: 'i3', to: 'i3', initial: st('x') as never }, { id: 'c', from: 'i4', to: 'i5', interact: true }])
    expect(w).toHaveLength(1)
    expect(w[0]).toMatch(/「a」、「c」/)
    expect(w[0]).not.toMatch(/「b」/)
  })
  it('initial 寫 [] 表示確認不用額外動作:不警告,但算已定義', () => {
    expect(warnOf([{ id: 'a', from: 'i1', to: 'i2', initial: [] }])).toEqual([])
    const p = build([{ id: 'a', from: 'i2', to: 'i3', initial: [] }])
    expect(p.scenes![0].declared).toBe(true)
    expect(sceneScreen(p, 1500)).toEqual(screenOf(p, 1500))
  })
  it('沒寫 initial:declared 為 false,畫面退回時間軸狀態', () => {
    const p = build([{ id: 'a', from: 'i2', to: 'i3' }])
    expect(p.scenes![0].declared).toBe(false)
  })
  it('非互動場景的 initial 也套用:開場先於場景內動作(含 at 0)', () => {
    const p = build([{ id: 'a', from: 'i2', to: 'i3', interact: false, initial: [st('init1')] }])
    expect(p.scenes![0].interact).toBe(false)
    expect(keys(sceneScreen(p, 1000).steps)).toEqual(['p1', 'init1', 'p2'])
    expect(keys(sceneScreen(p, 2700).steps)).toEqual(['p1', 'init1', 'p2', 'p3', 'p3b'])
  })
})

describe('凍結在區間開場(settle):送出類動作還沒開始', () => {
  const send = [
    { id: 's1', segment: 'one', ms: 1000, do: { x1: true } },
    { id: 's2', ms: 1000, do: [{ aiOpen: true } as never, { aiSend: 'q', at: 0 } as never, { x3: true, at: 500 } as never] },
  ] as unknown as DemoItem[]
  const mk = (initial?: DemoScene['initial']) => {
    const plan = planDemo(send, () => 0)
    plan.scenes = planScenes(plan, checkScenes([{ id: 'a', from: 's2', to: 's2', interact: true, ...(initial ? { initial } : {}) }], send, 't'))
    return plan
  }
  it('一般播放(settle=false)落在區間開頭:送出照演,和以前一樣', () => {
    expect(keys(sceneScreen(mk([st('init')]), 1000).steps)).toEqual(['x1', 'init', 'aiOpen', 'aiSend'])
    expect(keys(screenOf(mk(), 1000).steps)).toEqual(['x1', 'aiOpen', 'aiSend'])
  })
  it('凍結在區間開頭(settle):這一刻開始的 aiSend 不算,其他動作照舊', () => {
    expect(keys(sceneScreen(mk([st('init')]), 1000, true).steps)).toEqual(['x1', 'init', 'aiOpen'])
    expect(keys(sceneScreen(mk(), 1000, true).steps)).toEqual(['x1', 'aiOpen'])
  })
  it('凍結在區間開頭:擺設類動作(aiOpen/base…)直接演完,其他動作(tool…)留在第 0 格', () => {
    const items2 = [{ id: 'a1', segment: 'one', ms: 1000, do: [{ aiOpen: true } as never, { base: { go: 1 } } as never, { tool: { t: 1 } } as never] }] as unknown as DemoItem[]
    const plan = planDemo(items2, () => 0)
    const r = sceneScreen(plan, 0, true)
    expect(keys(r.steps)).toEqual(['aiOpen', 'base', 'tool'])
    expect((r.steps[0] as { ms?: number }).ms).toBe(1)
    expect((r.steps[1] as { ms?: number }).ms).toBe(1)
    expect((r.steps[2] as { ms?: number }).ms).toBeUndefined()
    expect(r.from).toBe(2)
  })
  it('區間中間(不是剛好開頭)的 aiSend 不受影響', () => {
    expect(keys(sceneScreen(mk([st('init')]), 1200, true).steps)).toEqual(['x1', 'init', 'aiOpen', 'aiSend'])
  })
})
