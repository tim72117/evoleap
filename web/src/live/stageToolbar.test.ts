import { describe, expect, it } from 'vitest'
import { DEFAULT_LAYOUT, layoutAt, type LayoutSpec } from './stageLayout'
import { atBase, checkToolSpec, dockedIn, toolButtonLook, paneOf, paneOfStep, panePress, resolveTools, toggledTool, toggleSteps, toolbarHtml, toolbarModel, toolIdOf, toolPressName, TOOL_ICON_NAMES, type ToolItem, type ToolState } from './stageToolbar'

const ai = { label: '交給 AI', icon: 'spark', press: 'af:open' }

describe('resolveTools:cast → 按鈕', () => {
  it('順序照 cast;演員預設按鈕與 cast 的 tool 都算,沒有的沒有按鈕', () => {
    const items = resolveTools(['pl', 'ed', 'as'], { ed: { tool: { label: '編輯器', icon: 'code' } } }, { as: ai })
    expect(items.map((t) => t.id)).toEqual(['ed', 'as'])
    expect(items[0]).toMatchObject({ label: '編輯器', icon: 'code', press: undefined, bar: true })
    expect(items[1]).toMatchObject({ label: '交給 AI', icon: 'spark', press: 'af:open' })
  })
  it('cast 的 tool 蓋過預設;tool: false 關掉預設;bar: false 不畫按鈕', () => {
    expect(resolveTools(['as'], { as: { tool: { label: '問 AI' } } }, { as: ai })[0]).toMatchObject({ label: '問 AI', icon: 'spark', press: 'af:open' })
    expect(resolveTools(['as'], { as: { tool: false } }, { as: ai })).toEqual([])
    expect(resolveTools(['ed'], { ed: { tool: { bar: false } } }, {})[0].bar).toBe(false)
  })
})

describe('checkToolSpec', () => {
  it('合法的寫法', () => {
    expect(checkToolSpec('ed', false)).toBe(false)
    expect(checkToolSpec('ed', { label: '編輯器', icon: 'code', bar: true })).toEqual({ label: '編輯器', icon: 'code', bar: true })
    for (const n of TOOL_ICON_NAMES) expect(() => checkToolSpec('x', { icon: n })).not.toThrow()
  })
  it('壞的寫法丟錯,帶代號與欄位', () => {
    expect(() => checkToolSpec('ed', true)).toThrow(/ed.*tool/)
    expect(() => checkToolSpec('ed', { nope: 1 })).toThrow(/不認得「nope」/)
    expect(() => checkToolSpec('ed', { icon: 'chevron' })).toThrow(/tool.icon/)
    expect(() => checkToolSpec('ed', { label: '' })).toThrow(/tool.label/)
    expect(() => checkToolSpec('ed', { bar: 'no' })).toThrow(/tool.bar/)
  })
})

describe('按鈕名稱', () => {
  it('演員自己處理的用演員給的名稱,舞台處理的用 bar:tool:代號,可以反查', () => {
    expect(toolPressName({ id: 'as', press: 'af:open' })).toBe('af:open')
    expect(toolPressName({ id: 'ed' })).toBe('bar:tool:ed')
    expect(toolIdOf('bar:tool:ed')).toBe('ed')
    expect(toolIdOf('af:open')).toBeNull()
  })
})

describe('toolbarModel:這一格工具列的畫法', () => {
  const items: ToolItem[] = [
    { id: 'ed', key: 'ed', label: '編輯器', icon: 'code', bar: true },
    { id: 'as', key: 'as', label: '交給 AI', icon: 'spark', press: 'af:open', bar: true },
  ]
  const ctx = (o: Partial<Parameters<typeof toolbarModel>[1]> = {}, states: Record<string, ToolState> = {}) => ({
    mode: true as boolean | 'used',
    shown: () => true,
    state: (t: ToolItem) => states[t.id] ?? null,
    placed: () => false,
    docked: () => false,
    ...o,
  })
  it('預設全部顯示,沒開著', () => {
    const m = toolbarModel(items, ctx())
    expect(m.hidden).toBe(false)
    expect(m.buttons.map((b) => [b.id, b.hidden, b.open])).toEqual([['ed', false, false], ['as', false, false]])
  })
  it('內容演員看排位判斷開關,自己回報狀態的演員看他的狀態', () => {
    const m = toolbarModel(items, ctx({ placed: (t) => t.id === 'ed' }, { as: { open: true } }))
    expect(m.buttons.map((b) => b.open)).toEqual([true, true])
  })
  it('輪到用它:沒開著才呼吸;開著就不呼吸;小圓點照演員', () => {
    expect(toolbarModel(items, ctx({}, { as: { open: false, attend: true, dot: true } })).buttons[1]).toMatchObject({ attend: true, dot: true })
    expect(toolbarModel(items, ctx({}, { as: { open: true, attend: true } })).buttons[1].attend).toBe(false)
  })
  it('layout.toolbar:false 整條藏起來(按鈕狀態照算,位置由 CSS 留);true 顯示', () => {
    expect(toolbarModel(items, ctx({ mode: false })).hidden).toBe(true)
    expect(toolbarModel(items, ctx({ mode: true })).hidden).toBe(false)
  })
  it('layout.toolbar:"used":用過(開著、聊過)才出現', () => {
    expect(toolbarModel(items, ctx({ mode: 'used' })).hidden).toBe(true)
    expect(toolbarModel(items, ctx({ mode: 'used' }, { as: { open: false, used: true } })).hidden).toBe(false)
    expect(toolbarModel(items, ctx({ mode: 'used', placed: (t) => t.id === 'ed' })).hidden).toBe(false)
  })
  it('演員退場(shown 為 false)按鈕不出現;全部不出現整條藏起來', () => {
    const m = toolbarModel(items, ctx({ shown: (t) => t.id !== 'as' }))
    expect(m.buttons.map((b) => b.hidden)).toEqual([false, true])
    expect(m.hidden).toBe(false)
    expect(toolbarModel(items, ctx({ shown: () => false })).hidden).toBe(true)
  })
  it('bar: false 的按鈕不畫;只剩它整條藏起來', () => {
    const m = toolbarModel([{ id: 'ed', key: 'ed', label: 'x', icon: 'box', bar: false }], ctx())
    expect(m.buttons[0].hidden).toBe(true)
    expect(m.hidden).toBe(true)
  })
  it('停靠中(docked):按鈕標停靠、一定算開著;沒停靠或按鈕看不到就不標', () => {
    const m = toolbarModel(items, ctx({ docked: (t) => t.id === 'ed' }))
    expect(m.buttons.map((b) => [b.id, b.docked, b.open])).toEqual([['ed', true, true], ['as', false, false]])
    expect(toolbarModel(items, ctx({ docked: () => true, shown: (t) => t.id !== 'ed' })).buttons[0]).toMatchObject({ hidden: true, docked: false })
  })
  it('停靠算用過:layout.toolbar:"used" 時有停靠的就出現', () => {
    expect(toolbarModel(items, ctx({ mode: 'used', docked: (t) => t.id === 'ed' })).hidden).toBe(false)
  })
  it('同樣的輸入同樣的結果(seek 回溯一致)', () => {
    const c = ctx({ mode: 'used' }, { as: { open: false, used: true, attend: true } })
    expect(toolbarModel(items, c)).toEqual(toolbarModel(items, c))
  })
})

describe('多顆按鈕(tool 清單)', () => {
  const spec = [
    { label: '終端機', icon: 'terminal', pane: 'term', when: '.hint', show: '.site', panelShow: '.panel-ok' },
    { label: '檔案', icon: 'folder', pane: 'files' },
  ]
  it('checkToolSpec 接受清單;每顆要 label 與 pane、pane 不重複、清單不能空', () => {
    expect(checkToolSpec('ws', spec)).toEqual(spec)
    expect(() => checkToolSpec('ws', [])).toThrow(/空的/)
    expect(() => checkToolSpec('ws', [{ label: 'a' }])).toThrow(/要寫 pane/)
    expect(() => checkToolSpec('ws', [{ pane: 'a' }])).toThrow(/要寫 label/)
    expect(() => checkToolSpec('ws', [{ label: 'a', pane: 'a' }, { label: 'b', pane: 'a' }])).toThrow(/重複/)
    expect(() => checkToolSpec('ws', [{ label: 'a', pane: 'a b' }])).toThrow(/pane/)
    expect(() => checkToolSpec('ws', [1])).toThrow(/物件/)
  })
  it('選擇器欄位:when、show、panelShow 要寫字串;單顆按鈕也能寫', () => {
    expect(checkToolSpec('ed', { label: 'x', show: '.a', panelShow: '.b', when: '.c' })).toEqual({ label: 'x', show: '.a', panelShow: '.b', when: '.c' })
    expect(() => checkToolSpec('ed', { when: '' })).toThrow(/when/)
    expect(() => checkToolSpec('ed', { show: 3 })).toThrow(/show/)
    expect(() => checkToolSpec('ed', { panelShow: false })).toThrow(/panelShow/)
  })
  it('resolveTools:清單一顆一個按鈕(key = 代號#pane,按下去交給演員的 tool:pane:<pane>),順序照清單', () => {
    const items = resolveTools(['ws', 'ed'], { ws: { tool: spec as never }, ed: { tool: { label: 'E' } } }, {})
    expect(items.map((t) => [t.id, t.key, t.press, t.pane])).toEqual([['ws', 'ws#term', 'tool:pane:term', 'term'], ['ws', 'ws#files', 'tool:pane:files', 'files'], ['ed', 'ed', undefined, undefined]])
    expect(items[0]).toMatchObject({ when: '.hint', show: '.site', panelShow: '.panel-ok' })
    expect(toolPressName(items[0])).toBe('tool:pane:term')
    expect(paneOf('tool:pane:term')).toBe('term')
    expect(paneOf('bar:tool:ed')).toBeNull()
    expect(panePress('files')).toBe('tool:pane:files')
  })
  it('單顆按鈕寫 pane 也走演員的 pane 按鈕', () => {
    expect(resolveTools(['ws'], { ws: { tool: { label: 'T', pane: 'term' } } }, {})[0]).toMatchObject({ key: 'ws#term', press: 'tool:pane:term' })
  })
  it('toolbarHtml:按鈕的 data-tool 是 key,data-cast 是演員代號', () => {
    const html = toolbarHtml(resolveTools(['ws'], { ws: { tool: spec as never } }, {}))
    expect(html).toContain('data-cast="ws" data-free data-tool-wrap')
    expect(html).toContain('data-tool="ws#term"')
    expect(html).toContain('data-t="tool:pane:files"')
  })
})

describe('每顆按鈕的 when、show、panelShow(基底畫面看得到選擇器)', () => {
  const t = (o: Partial<ToolItem>): ToolItem => ({ id: 'ws', key: 'ws#term', label: 'T', icon: 'terminal', bar: true, press: 'tool:pane:term', pane: 'term', ...o })
  const model = (item: ToolItem, seen: string[], st: ToolState | null = null) =>
    toolbarModel([item], { mode: true, shown: () => true, state: () => st, placed: () => false, docked: () => false, seen: (sel) => seen.includes(sel) }).buttons[0]
  it('show:看不到就不顯示按鈕;沒寫一直顯示', () => {
    expect(model(t({ show: '.site' }), []).hidden).toBe(true)
    expect(model(t({ show: '.site' }), ['.site']).hidden).toBe(false)
    expect(model(t({}), []).hidden).toBe(false)
  })
  it('panelShow:看不到面板就不畫(按鈕照 show);沒寫 panelShow 跟 show 一樣', () => {
    expect(model(t({ panelShow: '.p' }), []).panelHidden).toBe(true)
    expect(model(t({ panelShow: '.p' }), ['.p']).panelHidden).toBe(false)
    expect(model(t({ panelShow: '.p' }), []).hidden).toBe(false)
    expect(model(t({ show: '.s' }), []).panelHidden).toBe(true)
    expect(model(t({ show: '.s', panelShow: '.p' }), ['.s']).panelHidden).toBe(true)
    expect(model(t({}), []).panelHidden).toBe(false)
  })
  it('when:看得到就呼吸(沒開著、按鈕看得到才算);開著不呼吸', () => {
    expect(model(t({ when: '.hint' }), ['.hint']).attend).toBe(true)
    expect(model(t({ when: '.hint' }), []).attend).toBe(false)
    expect(model(t({ when: '.hint' }), ['.hint'], { open: true }).attend).toBe(false)
    expect(model(t({ when: '.hint', show: '.s' }), ['.hint']).attend).toBe(false)
  })
})

describe('closable:浮動面板的 ✕', () => {
  const item: ToolItem = { id: 'ed', key: 'ed', label: 'E', icon: 'code', bar: true }
  const m = (o: { open?: boolean; docked?: boolean; panel?: boolean; panelHidden?: boolean }) =>
    toolbarModel([item], { mode: true, shown: () => true, state: () => null, placed: () => !!o.open, docked: () => !!o.docked, panel: () => o.panel ?? true, seen: () => !o.panelHidden }).buttons[0].closable
  it('開著、在 panel 版位、沒停靠才有', () => {
    expect(m({ open: true })).toBe(true)
    expect(m({ open: false })).toBe(false)
    expect(m({ open: true, docked: true })).toBe(false)
    expect(m({ open: true, panel: false })).toBe(false)
  })
})

describe('toggleSteps:舞台處理的按鈕', () => {
  it('關著就開(排進 panel 版位、顯示),開著就關', () => {
    expect(toggleSteps('ed', false)).toEqual([{ layout: { place: { ed: { slot: 'panel', show: true, z: 6 } } }, toolToggle: 'ed' }])
    expect(toggleSteps('ed', true)[0].layout.place.ed.show).toBe(false)
  })
  it('toolToggle 記著學員的開關:演出時才據此記狀態(toggledTool 只看步驟,不看現在開著沒),別的步驟不是', () => {
    expect(toggledTool(toggleSteps('ed', false)[0])).toEqual({ id: 'ed', open: true })
    expect(toggledTool(toggleSteps('ed', true)[0])).toEqual({ id: 'ed', open: false })
    expect(toggledTool({ ...toggleSteps('ed', false)[0], on: 'ed' })).toEqual({ id: 'ed', open: true })
    expect(toggledTool({ layout: { place: { ed: { slot: 'panel', show: true } } } })).toBeNull()
    expect(toggledTool(null)).toBeNull()
  })
})

describe('dockedIn:排位在 dock 版位', () => {
  it('演員本身或他的某一層排在 dock、而且看得到才算;沒寫 show 看出場狀態', () => {
    expect(dockedIn({ ed: { slot: 'dock' } }, 'ed', true)).toBe(true)
    expect(dockedIn({ ed: { slot: 'dock' } }, 'ed', false)).toBe(false)
    expect(dockedIn({ ed: { slot: 'dock', show: true } }, 'ed', false)).toBe(true)
    expect(dockedIn({ ed: { slot: 'dock', show: false } }, 'ed', true)).toBe(false)
    expect(dockedIn({ 'ed:main': { slot: 'dock' } }, 'ed', true)).toBe(true)
    expect(dockedIn({ ed: { slot: 'panel', show: true } }, 'ed', true)).toBe(false)
    expect(dockedIn({ edit: { slot: 'dock' } }, 'ed', true)).toBe(false)
  })
})

describe('toolbarHtml', () => {
  it('展開/收合鈕加每個按鈕;按鈕包在帶演員代號的 .slot(display: contents)裡,點擊才找得到演員', () => {
    const html = toolbarHtml([
      { id: 'ed', key: 'ed', label: '編輯器', icon: 'code', bar: true },
      { id: 'as', key: 'as', label: '交給 AI', icon: 'spark', press: 'af:open', bar: true },
    ])
    expect(html).toContain('af-bar-toggle')
    expect(html).toContain('data-cast="ed" data-free data-tool-wrap')
    expect(html).toContain('data-t="bar:tool:ed"')
    expect(html).toContain('data-t="af:open"')
    expect(html.match(/af-fab/g)?.length).toBe(1)
    expect(html).toContain('aria-label="交給 AI"')
  })
  it('文字會跳脫', () => {
    expect(toolbarHtml([{ id: 'a', key: 'a', label: '<b>"x"', icon: 'box', bar: true }])).not.toContain('<b>')
  })
})

describe('ai-assistant 的預設按鈕(演員定義)', () => {
  it('「交給 AI」、可用 props.ai.button 換字;按下去交給演員的 af:open', async () => {
    const { default: actor } = await import('./actors/ai-assistant/actor')
    expect(actor.toolbar?.({})).toEqual({ label: '交給 AI', icon: 'spark', press: 'af:open' })
    expect(actor.toolbar?.({ ai: { button: '問小幫手' } })?.label).toBe('問小幫手')
    expect(resolveTools(['as'], {}, { as: actor.toolbar?.({}) })[0]).toMatchObject({ id: 'as', press: 'af:open' })
  })
})

import { toolShown } from './stageToolbar'
describe('工具列顯示只由舞台狀態決定(互動頁靜態層與影片層同一套)', () => {
  it('focus 演員 show:false → 按鈕不出現 → 整條隱藏;show:true 或沒寫(演員在場)→ 出現', () => {
    const items = [{ id: 'as', key: 'as', label: '交給 AI', icon: 'spark' as const, press: 'af:open', bar: true }]
    const hiddenOf = (placeShow: boolean | undefined, actorShown: boolean, mode: boolean | 'used' = true) =>
      toolbarModel(items as never, { mode, shown: () => toolShown(true, placeShow, actorShown), state: () => ({ open: false }), placed: () => false, docked: () => false }).hidden
    expect(hiddenOf(false, true)).toBe(true)
    expect(hiddenOf(true, false)).toBe(false)
    expect(hiddenOf(undefined, true)).toBe(false)
    expect(hiddenOf(undefined, false)).toBe(true)
    // layout.toolbar:false → 隱藏;true → 顯示;同一個狀態每次算結果一樣(seek 回溯不留殘值)
    expect(hiddenOf(undefined, true, false)).toBe(true)
    expect(hiddenOf(undefined, true, true)).toBe(false)
    expect(hiddenOf(undefined, true, false)).toBe(true)
  })
  it('沒有 toolState 的內容演員一律算在場', () => {
    expect(toolShown(false, false, false)).toBe(true)
  })
  it('stage.ts 的 renderToolbar 不再因靜態層(data-static)改寫模式或按鈕顯示', async () => {
    const src = (await import('./stage.ts?raw')).default as string
    const body = src.slice(src.indexOf('function renderToolbar'), src.indexOf('toolOpen = Object.fromEntries'))
    expect(body).toContain('mode: layout.toolbar')
    expect(body).not.toMatch(/mode:\s*isStatic/)
    expect(body).not.toMatch(/isStatic\s*\?\s*undefined/)
  })
  it('stage.ts 的工具列掛上時先藏著,並在 renderAt 結尾 render', async () => {
    const src = (await import('./stage.ts?raw')).default as string
    const mount = src.slice(src.indexOf('function mountToolbar'), src.indexOf('castWatch?.disconnect()'))
    expect(mount).toContain('bar.hidden = true')
    expect(mount).toContain("bar.dataset.slotHidden = 'true'")
    expect(src.slice(src.indexOf('function renderAt'))).toContain('renderToolbar(layout, vis')
  })
  it('學員接手(unreact)後 layout 回預設:toolbar 預設為 true', () => {
    expect(DEFAULT_LAYOUT.toolbar).toBe(true)
  })
})

import { toolbarHidden } from './stageToolbar'
describe('整條工具列藏不藏(影片舞台 + 靜態演員層)', () => {
  it('靜態層存在:影片舞台一律不畫;靜態層自己看 layout 的結果', () => {
    expect(toolbarHidden(false, false, true)).toBe(true)
    expect(toolbarHidden(false, true, true)).toBe(false)
    expect(toolbarHidden(true, true, true)).toBe(true)
  })
  it('沒有靜態層:影片舞台看自己的 layout(toolbar:false 藏、true 顯示)', () => {
    expect(toolbarHidden(true, false, false)).toBe(true)
    expect(toolbarHidden(false, false, false)).toBe(false)
  })
  it('guide:時間軸最前面 layout{toolbar:false,ms:0},示範 o1 的 toolbar:false、s1 才 true', () => {
    const items = [{ id: 'as', key: 'as', label: 'AI', icon: 'spark' as const, press: 'af:open', bar: true }]
    const model = (mode: boolean) => toolbarModel(items as never, { mode, shown: () => true, state: () => ({ open: false }), placed: () => false, docked: () => false }).hidden
    const at = (steps: { start: number; set: LayoutSpec }[], ms: number) => layoutAt(steps, ms).toolbar
    const tl = [{ start: 0, set: { ms: 0, toolbar: false } }, { start: 60000, set: { toolbar: true } }]
    for (const ms of [0, 1, 42000, 59999]) expect(toolbarHidden(model(at(tl, ms) as boolean), false, false)).toBe(true) // 影片舞台:藏
    expect(toolbarHidden(model(at(tl, 60000) as boolean), false, false)).toBe(false)
    expect(toolbarHidden(model(at(tl, 42000) as boolean), false, true)).toBe(true) // 有靜態層:影片舞台不畫
    expect(toolbarHidden(model(at(tl, 60000) as boolean), true, true)).toBe(false) // 靜態層 true 時由它畫
  })
  it('接線:靜態層停放時不標記;stage.ts 用 hidden 屬性', async () => {
    const page = (await import('../studio/interactive/StaticActor.tsx?raw')).default as string
    expect(page).toContain("data-static-layer={parked ? undefined : ''}")
    const src = (await import('./stage.ts?raw')).default as string
    expect(src).toContain('toolBar.hidden = gone')
  })
})

describe('paneOfStep', () => {
  it('pane 或 env 指定的分頁;看不出來是 undefined', () => {
    expect(paneOfStep({ pane: 'term' })).toBe('term')
    expect(paneOfStep({ env: 'files' })).toBe('files')
    expect(paneOfStep({ run: 'x' })).toBeUndefined()
    expect(paneOfStep(null)).toBeUndefined()
  })
})

describe('停靠判定:版位 = 停靠、矩形/panel/沒排位 = 浮動', () => {
  it('dock/rail/overlay/full 停靠;panel、x/y/w/h 矩形、沒排位浮動', () => {
    for (const slot of ['dock', 'rail', 'overlay', 'full']) expect(dockedIn({ ed: { slot } }, 'ed', true)).toBe(true)
    expect(dockedIn({ ed: { slot: 'panel' } }, 'ed', true)).toBe(false)
    expect(dockedIn({ ed: { x: 10, y: 10, w: 100, h: 100 } } as never, 'ed', true)).toBe(false)
    expect(dockedIn({}, 'ed', true)).toBe(false)
  })
  it('base:整位演員排在 base 且看得到才算(他的某一層排 base 不算)', () => {
    expect(atBase({ ed: { slot: 'base' } }, 'ed', true)).toBe(true)
    expect(atBase({ ed: { slot: 'base' } }, 'ed', false)).toBe(false)
    expect(atBase({ 'ed:main': { slot: 'base' } }, 'ed', true)).toBe(false)
    expect(atBase({}, 'ed', true)).toBe(false)
  })
  it('同一份排位同樣結果(純函式,浮動 → 停靠 → 浮動)', () => {
    const f = { ed: { x: 1, y: 1, w: 9, h: 9 } } as never
    const d = { ed: { slot: 'base' } }
    expect([atBase(f, 'ed', true), atBase(d, 'ed', true), atBase(f, 'ed', true)]).toEqual([false, true, false])
  })
})

describe('toolButtonLook:優先順序 docked > open > attend,停靠有非顏色線索', () => {
  it('狀態與線索', () => {
    expect(toolButtonLook('Claude', { docked: true, open: true, attend: true }, false)).toEqual({ state: 'docked', title: '停靠中', ariaLabel: 'Claude(停靠中)' })
    expect(toolButtonLook('Claude', { docked: true, open: true, attend: false }, true).title).toContain('主畫面')
    expect(toolButtonLook('Claude', { docked: false, open: true, attend: true }, false)).toMatchObject({ state: 'open', title: '', ariaLabel: 'Claude' })
    expect(toolButtonLook('Claude', { docked: false, open: false, attend: true }, false).state).toBe('attend')
    expect(toolButtonLook('Claude', { docked: false, open: false, attend: false }, false).state).toBe('idle')
  })
  it('停靠一定算開著、不呼吸', () => {
    const it0 = { id: 'ed', key: 'ed', label: 'E', icon: 'box', bar: true, when: '.x' } as never
    const b = toolbarModel([it0], { mode: true, shown: () => true, state: () => null, placed: () => false, docked: () => true, seen: () => true }).buttons[0]
    expect(b).toMatchObject({ docked: true, open: true, attend: false })
  })
})
