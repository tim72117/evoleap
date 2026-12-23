import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ScriptStep } from '../../live/types'
import { ENTRY_WAIT_MS, createAttend } from './attend'
import { checkDemo, checkScenes, normalizeEntry, planDemo, planScenes, sceneScreen, type DemoItem, type DemoScene } from './demoEngine'
import { areasFromPlans } from './playMode'

const st = (n: string): ScriptStep => ({ [n]: true }) as unknown as ScriptStep
const items: DemoItem[] = [
  { id: 'i1', segment: 'one', ms: 1000, do: st('p1') },
  { id: 'i2', ms: 1000, do: st('p2') },
  { id: 'i3', segment: 'two', ms: 1000, do: st('p3') },
]
const keys = (steps: ScriptStep[]) => steps.map((s) => Object.keys(s).filter((k) => k !== 'ms')[0])
const build = (scenes: DemoScene[]) => {
  checkDemo(items, 't')
  const plan = planDemo(items, () => 0)
  plan.scenes = planScenes(plan, checkScenes(scenes, items, 't'))
  return plan
}

describe('entry 遷移', () => {
  it('舊場景:initial → flow、trigger → css 目標(legacy),trigger 原樣', () => {
    const n = normalizeEntry({ id: 'a', from: 'i1', to: 'i1', interact: true, initial: [{ x: 1 } as never], trigger: ['.b', '.c'] })
    expect(n.flow).toEqual([{ x: 1 }])
    expect(n.entry).toEqual({ target: ['css:.b', 'css:.c'], legacy: true })
    expect(n.trigger).toEqual(['.b', '.c'])
  })
  it('舊場景沒寫 trigger:沒有 entry、trigger 維持 undefined(任何互動按鈕都算)', () => {
    const n = normalizeEntry({ id: 'a', from: 'i1', to: 'i1', interact: true, initial: [] })
    expect(n.entry).toBeUndefined()
    expect(n.trigger).toBeUndefined()
  })
  it('trigger: [] 保持空(沒有按鈕會觸發),不產生 entry', () => {
    const n = normalizeEntry({ id: 'a', from: 'i1', to: 'i1', interact: true, trigger: [] })
    expect(n.trigger).toEqual([])
    expect(n.entry).toBeUndefined()
  })
  it('新場景:entry.flow / target;沒寫 trigger 時預設由 target 換算', () => {
    const n = normalizeEntry({ id: 'a', from: 'i1', to: 'i1', interact: true, entry: { flow: [{ y: 1 } as never], target: ['as:ask:changes', 'css:.z'] } })
    expect(n.flow).toEqual([{ y: 1 }])
    expect(n.entry).toEqual({ target: ['as:ask:changes', 'css:.z'], legacy: false })
    expect(n.trigger).toEqual(['[data-t$=":ask:changes"]', '.z'])
    expect(normalizeEntry({ id: 'a', from: 'i1', to: 'i1', entry: { target: 'ws:attend' } }).trigger).toBeUndefined()
  })
  it('舊腳本與等價新寫法產生同樣的 initial 與 trigger', () => {
    const old = build([{ id: 'a', from: 'i2', to: 'i2', interact: true, initial: st('init'), trigger: ['.go'] }]).scenes![0]
    const neu = build([{ id: 'a', from: 'i2', to: 'i2', interact: true, entry: { flow: st('init'), target: 'css:.go' } }]).scenes![0]
    expect(neu.initial).toEqual(old.initial)
    expect(neu.trigger).toEqual(old.trigger)
    expect(neu.declared).toBe(true)
  })
})

describe('entry 檢查', () => {
  const bad = (scenes: unknown, msg: RegExp) => expect(() => checkScenes(scenes, items, 't')).toThrow(msg)
  it('寫法錯誤報錯', () => {
    bad([{ id: 'a', from: 'i1', to: 'i1', entry: { flow: [] } }], /entry\.target/)
    bad([{ id: 'a', from: 'i1', to: 'i1', entry: { target: 'nocolon' } }], /entry\.target/)
    bad([{ id: 'a', from: 'i1', to: 'i1', entry: { target: 'a:b', foo: 1 } }], /entry 有不認得的欄位 foo/)
    bad([{ id: 'a', from: 'i1', to: 'i1', entry: 'x' }], /entry/)
  })
  it('合法;舊互動場景只警告不報錯', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(() => checkScenes([{ id: 'a', from: 'i1', to: 'i1', interact: true, entry: { flow: [], target: ['as:ask:x', 'css:.y'] } }], items, 't')).not.toThrow()
    expect(warn).not.toHaveBeenCalled()
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    checkScenes([{ id: 'a', from: 'i1', to: 'i1', interact: true, initial: [] }], items, 't')
    expect(info.mock.calls.some((c) => String(c[0]).includes('entry'))).toBe(true)
    warn.mockRestore()
    info.mockRestore()
  })
})

describe('flow 每次進場重跑', () => {
  const plan = build([{ id: 'a', from: 'i2', to: 'i2', interact: true, entry: { flow: [st('f1'), st('f2')], target: 'css:.go' } }])
  it('進場、拖進度、重播都算出同一組 flow(絕對狀態)', () => {
    const first = sceneScreen(plan, 1000, true)
    expect(keys(first.steps)).toContain('f1')
    expect(keys(first.steps).indexOf('f2')).toBe(keys(first.steps).indexOf('f1') + 1)
    // 離開再回來(拖到別處再拖回)、重播:純函式,結果相同
    sceneScreen(plan, 0)
    sceneScreen(plan, 2500)
    expect(sceneScreen(plan, 1000, true)).toEqual(first)
    expect(keys(sceneScreen(plan, 1500).steps)).toEqual(expect.arrayContaining(['f1', 'f2']))
  })
  it('areas 帶出場景代號與進場目標', () => {
    const areas = areasFromPlans({ m: plan as never }, { m: 0 })
    expect(areas[0]).toMatchObject({ id: 'a', entry: { target: ['css:.go'], legacy: false } })
  })
})

// 沒有 DOM 環境:用最小的假元素驗證 attend 的進場目標流程
type Fake = { cls: string; attrs: Record<string, string>; visible: boolean; rect: { left: number; top: number; width: number; height: number }; style: Record<string, string>; ring?: boolean; removed?: boolean }
const fakeEl = (visible: boolean, attrs: Record<string, string> = {}, cls = ''): HTMLElement => {
  const f: Fake = { cls, attrs, visible, rect: { left: 0, top: 0, width: 40, height: 20 }, style: {} }
  const el = {
    _f: f,
    className: cls,
    id: '',
    dataset: {},
    textContent: 't',
    style: f.style,
    matches: (sel: string) => sel === '[data-docked="true"]' && attrs['data-docked'] === 'true',
    getAttribute: (k: string) => attrs[k] ?? null,
    getBoundingClientRect: () => ({ ...f.rect, right: 0, bottom: 0, x: 0, y: 0, toJSON() {} }),
    checkVisibility: () => f.visible,
    contains: (x: unknown) => x === el,
    remove: () => (f.removed = true),
    setAttribute: (k: string, v: string) => (attrs[k] = v),
    removeAttribute: (k: string) => delete attrs[k],
  }
  return el as unknown as HTMLElement
}
const setup = (found: Record<string, HTMLElement[]>) => {
  const rootAttrs: Record<string, string> = {}
  const rings: unknown[] = []
  const root = {
    offsetWidth: 100,
    style: {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
    setAttribute: (k: string, v: string) => (rootAttrs[k] = v),
    removeAttribute: (k: string) => delete rootAttrs[k],
    getAttribute: (k: string) => rootAttrs[k] ?? null,
    append: (r: unknown) => rings.push(r),
  } as unknown as HTMLElement
  vi.stubGlobal('document', {
    createElement: () => ({ style: {}, setAttribute() {}, remove() {}, className: '' }),
    elementFromPoint: (): unknown => null,
  })
  vi.stubGlobal('getComputedStyle', () => ({ position: 'relative', borderTopLeftRadius: '4px' }))
  const all = Object.values(found).flat()
  vi.spyOn(document, 'elementFromPoint').mockImplementation(() => all.find((e) => (e as never as { _f: Fake })._f.visible) ?? null)
  const scope = { querySelectorAll: (sel: string) => Object.entries(found).filter(([k]) => sel.split(',').includes(k)).flatMap(([, v]) => v) }
  return { root, rootAttrs, rings, attend: createAttend(root, () => [scope as unknown as ParentNode]) }
}

describe('attend 進場目標', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })
  it('逾時找不到:標 data-entry=missing、只通報一次;不退回 TARGETS(fallback 關)', () => {
    vi.useFakeTimers()
    const other = fakeEl(true, {}, 'hot')
    const { rootAttrs, rings, attend } = setup({ '.hot:not([data-attend])': [other] })
    const onMissing = vi.fn()
    const aim = { id: 's1', targets: ['css:.nope'], elementOf: () => null, onMissing, fallback: false }
    expect(attend.update(true, undefined, aim)).toBe('waiting')
    expect(rootAttrs['data-entry']).toBeUndefined()
    vi.advanceTimersByTime(ENTRY_WAIT_MS + 10)
    expect(attend.update(true, undefined, aim)).toBe('missing')
    attend.update(true, undefined, aim)
    expect(rootAttrs['data-entry']).toBe('missing')
    expect(onMissing).toHaveBeenCalledTimes(1)
    expect(onMissing).toHaveBeenCalledWith(['css:.nope'])
    expect(rings).toHaveLength(0)
  })
  it('學員頁(fallback 開):逾時後退回共用 TARGETS', () => {
    vi.useFakeTimers()
    const other = fakeEl(true, { 'data-attend': '' }, 'x')
    const { rings, attend } = setup({ '[data-attend]': [other] })
    const aim = { id: 's1', targets: ['css:.nope'], elementOf: () => null, fallback: true }
    attend.update(true, undefined, aim)
    expect(rings).toHaveLength(0)
    vi.advanceTimersByTime(ENTRY_WAIT_MS + 10)
    expect(attend.update(true, undefined, aim)).toBe('missing')
    expect(rings.length).toBeGreaterThan(0)
  })
  it('舊腳本遷移的目標找不到:不標記、不通報,退回 TARGETS(行為同舊版)', () => {
    vi.useFakeTimers()
    const b = fakeEl(true, { 'data-attend': '' })
    const { rootAttrs, rings, attend } = setup({ '[data-attend]': [b] })
    const onMissing = vi.fn()
    const aim = { id: 's', targets: ['css:.nope'], legacy: true, elementOf: () => null, onMissing }
    attend.update(true, undefined, aim)
    expect(rings.length).toBeGreaterThan(0)
    vi.advanceTimersByTime(ENTRY_WAIT_MS + 10)
    attend.update(true, undefined, aim)
    expect(rootAttrs['data-entry']).toBeUndefined()
    expect(onMissing).not.toHaveBeenCalled()
  })
  it('換場景 id 重新計時;離開互動後重新進場再等一次', () => {
    vi.useFakeTimers()
    const { attend } = setup({})
    const mk = (id: string) => ({ id, targets: ['css:.nope'], elementOf: () => null })
    attend.update(true, undefined, mk('a'))
    vi.advanceTimersByTime(ENTRY_WAIT_MS + 10)
    expect(attend.update(true, undefined, mk('a'))).toBe('missing')
    expect(attend.update(true, undefined, mk('b'))).toBe('waiting')
    attend.update(false)
    expect(attend.update(true, undefined, mk('b'))).toBe('waiting')
  })
  it('目標元素後來才出現:waiting → ok(演員目標由 elementOf 解析,只圈目標)', () => {
    const target = fakeEl(false)
    const { rings, attend } = setup({ '.hot:not([data-attend])': [fakeEl(true, {}, 'hot')] })
    const aim = { id: 's', targets: ['as:ask:x'], elementOf: (ref: string) => (ref === 'as:ask:x' ? target : null) }
    expect(attend.update(true, undefined, aim)).toBe('waiting')
    expect(rings).toHaveLength(0)
    ;(target as never as { _f: Fake })._f.visible = true
    vi.spyOn(document, 'elementFromPoint').mockImplementation(() => target)
    expect(attend.update(true, undefined, aim)).toBe('ok')
    expect(rings).toHaveLength(1)
  })
  it('舊腳本(無 entry)行為不變:trigger 圈不到退回 TARGETS', () => {
    const b = fakeEl(true, { 'data-attend': '' })
    const { rings, attend } = setup({ '[data-attend]': [b] })
    expect(attend.update(true, ['.nope'])).toBeNull()
    expect(rings).toHaveLength(1)
  })
})
