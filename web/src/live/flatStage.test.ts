import { effectivePlace } from './stageLayout'
import { describe, expect, it, vi } from 'vitest'
import { checkFlatSpec, FLAT, flatVars, isAllCard, isCompactWidth, isNarrowWidth, toolsReserved, usesFlatStage } from './flatStage'
import type { StageScript } from './types'

const script = (extra: Partial<StageScript>): StageScript => ({ title: 't', cast: { a: { actor: 'x' } }, steps: [], ...extra })

describe('usesFlatStage', () => {
  it('明寫優先;沒寫時只有展示操作畫面的互動腳本走 flat', () => {
    expect(usesFlatStage(script({ stage: 'flat' }))).toBe(true)
    expect(usesFlatStage(script({ stage: 'scaled', steps: [{ checkpoint: 'c', live: true } as never] }))).toBe(false)
    expect(usesFlatStage(script({}))).toBe(false)
    expect(usesFlatStage(script({ steps: [{ checkpoint: 'c', live: true } as never] }))).toBe(true)
    expect(usesFlatStage(script({ steps: [{ checkpoint: 'c', demo: [] } as never] }))).toBe(true)
    expect(usesFlatStage(script({ steps: [{ checkpoint: 'c' } as never] }))).toBe(false)
    expect(usesFlatStage(null)).toBe(false)
    // 浮動 AI 一律 flat(除非明寫 scaled)
    expect(usesFlatStage(script({ cast: { ws: { actor: 'ai-assistant' } } }))).toBe(true)
    expect(usesFlatStage(script({ stage: 'scaled', cast: { ws: { actor: 'ai-assistant' } } }))).toBe(false)
  })
  it('整課都是 look: card 才算(沒有演員時不算)', () => {
    expect(isAllCard(script({ cast: { a: { actor: 'x', props: { look: 'card' } } } }))).toBe(true)
    expect(isAllCard(script({ cast: { a: { actor: 'x', props: { look: 'card' } }, b: { actor: 'y' } } }))).toBe(false)
  })
})

describe('checkFlatSpec', () => {
  it('沒寫與合法的寫法不丟錯', () => {
    expect(() => checkFlatSpec(script({}))).not.toThrow()
    expect(() => checkFlatSpec(script({ stage: 'flat' }))).not.toThrow()
    expect(() => checkFlatSpec(script({ stage: 'flat', safeArea: { maxWidth: 1100, inset: { top: 8 } } }))).not.toThrow()
    expect(() => checkFlatSpec(script({ stage: 'flat', safeArea: { maxWidth: 'none' } }))).not.toThrow()
  })
  it('寫錯就丟錯', () => {
    expect(() => checkFlatSpec(script({ stage: 'wide' as never }))).toThrow(/stage/)
    expect(() => checkFlatSpec(script({ safeArea: { maxWidth: 1000 } }))).toThrow(/flat/)
    expect(() => checkFlatSpec(script({ stage: 'flat', safeArea: { maxWidth: -1 } }))).toThrow(/maxWidth/)
    expect(() => checkFlatSpec(script({ stage: 'flat', safeArea: { inset: { middle: 1 } as never } }))).toThrow(/middle/)
    expect(() => checkFlatSpec(script({ stage: 'flat', safeArea: { reserve: 1 } as never }))).toThrow(/reserve/)
    expect(() => checkFlatSpec(script({ stage: 'flat', safeArea: { reserve: { tools: 'left' } as never } }))).toThrow(/tools/)
    expect(() => checkFlatSpec(script({ stage: 'flat', safeArea: { reserve: { left: 'none' } as never } }))).toThrow(/left/)
  })
  it('reserve.tools 合法值', () => {
    expect(() => checkFlatSpec(script({ stage: 'flat', safeArea: { reserve: { tools: 'none' } } }))).not.toThrow()
    expect(() => checkFlatSpec(script({ stage: 'flat', safeArea: { reserve: { tools: 'auto' } } }))).not.toThrow()
    expect(() => checkFlatSpec(script({ stage: 'flat', safeArea: { reserve: {} } }))).not.toThrow()
  })
})

describe('flatVars', () => {
  it('沒寫就沒有變數(用 CSS 預設)', () => {
    expect(flatVars(undefined)).toEqual({})
  })
  it('寫了才輸出', () => {
    expect(flatVars({ maxWidth: 900, inset: { top: 6, left: 4 } })).toEqual({ '--fs-max-w': '900px', '--fs-inset-top': '6px', '--fs-inset-left': '4px' })
    expect(flatVars({ maxWidth: 'none' })['--fs-max-w']).toBe('100000px')
  })
  it('reserve.tools: "none" 才輸出 --fs-tools-on;auto 用預設', () => {
    expect(flatVars({ reserve: { tools: 'none' } })).toEqual({ '--fs-tools-on': '0' })
    expect(flatVars({ reserve: { tools: 'auto' } })).toEqual({})
  })
})

describe('toolsReserved', () => {
  it('預設保留;頁面根節點寫 --fs-tools-on: 0 就不保留', () => {
    const vars: Record<string, string> = {}
    vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: (k: string) => vars[k] ?? '' }))
    expect(toolsReserved({} as Element)).toBe(true)
    vars['--fs-tools-on'] = ' 0'
    expect(toolsReserved({} as Element)).toBe(false)
    vi.unstubAllGlobals()
  })
})

describe('isNarrowWidth', () => {
  it('窄版只有 FLAT.narrowPx 一個門檻', () => {
    expect(isNarrowWidth(FLAT.narrowPx - 1)).toBe(true)
    expect(isNarrowWidth(FLAT.narrowPx)).toBe(false)
  })
  it('isCompactWidth 含門檻(同 @container max-width):右側工具列保留與 ai-assistant 抽屜用', () => {
    expect(isCompactWidth(FLAT.narrowPx)).toBe(true)
    expect(isCompactWidth(FLAT.narrowPx + 1)).toBe(false)
  })
})

describe('舞台的可顯示單位樣式(CSS 結構):面板、抽屜、停靠', () => {
  const css = async (): Promise<string> => ((await import(/* @vite-ignore */ `${'node:'}fs`)) as { readFileSync(p: URL, enc: string): string }).readFileSync(new URL('./flatStage.css', import.meta.url), 'utf8')
  it('手機:AI 面板近滿高(基底高度減 3.5em,圓角、離底 0.5em)、工具面板 82%;抽屜門檻只有 FLAT.narrowPx', async () => {
    const c = await css()
    expect(c).toMatch(/\[data-unit="chat"\] \{ bottom: 0\.5em; height: calc\(100% - 3\.5em\);[^}]*border-radius: 1\.6em;[^}]*box-shadow/)
    expect(c).toMatch(/\[data-slot="panel"\]\[data-unit\] \{ top: auto; left: calc\(-1 \* var\(--st-ext-l, 0px\)\);[^}]*width: auto; height: 82%/)
    const maxes = [...c.matchAll(/@container \(max-width: (\d+)px\)/g)].map((m) => Number(m[1]))
    expect(maxes.length).toBeGreaterThan(0)
    for (const w of maxes) expect(w).toBe(FLAT.narrowPx)
    expect(c).toMatch(/data-slot="frame"\] \{[^}]*container-type: size/)
    // 沒有人再畫的單位(舊 ai-float 的工具面板、基底容器、session 側欄、1920×1080 固定縮放)不留規則
    const bare = c.replace(/\/\*[\s\S]*?\*\//g, '')
    expect(bare).not.toMatch(/data-unit="tool"|panel-close|data-slot="base|data-fit|data-sessions-on|data-docked/)
  })
  /** 選擇器的權重(這份 CSS 只用屬性選擇器、class、:has,數 [ 與 . 的個數就夠) */
  const weight = (sel: string): number => (sel.match(/\[|\.|:has/g) ?? []).length
  const rulesOf = (block: string): { sel: string; body: string }[] => [...block.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }))
  it('窄畫面(≤ 640):面板寬度是抽屜的 width:auto,權重不輸給桌機寬度規則(手機面板不能只剩一半寬)', async () => {
    const c = (await css()).replace(/\/\*[\s\S]*?\*\//g, '')
    const at = c.indexOf('@container (max-width: 640px) {')
    expect(at).toBeGreaterThan(-1)
    const drawer = c.slice(at, c.indexOf('\n}', at))
    const base = c.slice(0, at).replace(/@container[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '')
    const drawerWidth = rulesOf(drawer.replace(/^@container[^{]*\{/, '')).filter((r) => /(^|;|\s)width:\s*auto/.test(r.body))
    expect(drawerWidth.length).toBe(1)
    const need = Math.max(...rulesOf(base).filter((r) => /data-slot="panel"\]/.test(r.sel) && /(^|;|\s)width:/.test(r.body)).flatMap((r) => r.sel.split(',').map(weight)))
    for (const sel of drawerWidth[0].sel.split(',')) expect(weight(sel)).toBeGreaterThanOrEqual(need)
  })
  it.each([375, 390, 430, 639, 640, 641])('寬 %i px:抽屜與否照 FLAT.narrowPx(CSS 的 640 門檻同一個數字)', (w) => {
    expect(isCompactWidth(w)).toBe(w <= 640)
  })
})

describe('工具列(舞台擁有):CSS 與接線', () => {
  const read = async (name: string): Promise<string> => ((await import(/* @vite-ignore */ `${'node:'}fs`)) as { readFileSync(p: URL, enc: string): string }).readFileSync(new URL(name, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  it('工具列在舞台的 CSS:層級在面板(5)之上、虛擬滑鼠(10)之下;按鈕外包的 .slot 不佔版面', async () => {
    const c = await read('./stage.css')
    const rule = c.match(/\.live-stage \.st-bar \{([^}]*)\}/)![1]
    const z = Number(rule.match(/z-index:\s*(\d+)/)![1])
    expect(z).toBeGreaterThan(5)
    expect(z).toBeLessThan(10)
    expect(c).toMatch(/\.live-stage \.st-bar \.st-tool \{ display: contents; \}/)
  })
  it('停靠中的按鈕有綠色樣式(不可點、沒有 hover 效果),規則權重蓋過一般的開著樣式', async () => {
    const c = await read('./stage.css')
    expect(c).toMatch(/\.st-bar \.af-tool\[data-docked="true"\]\[aria-expanded="true"\]:not\(\.af-bar-toggle\):hover \{[^}]*var\(--af-docked/)
    // 蓋過一般「開著」樣式(同樣的選擇器結構、寫在後面)
    expect(c.indexOf('[data-docked="true"]')).toBeGreaterThan(c.indexOf('.af-tool[aria-expanded="true"]:not(.af-bar-toggle)'))
  })
  it('接線:窄畫面工具列避開基底按鈕、停靠中的按鈕不處理按下、學員的開關演出時才記', async () => {
    const ts = await read('./stage.ts')
    expect(ts).toContain('avoidObstacles(bar, safe, baseButtonRects(')
    // 按下去(press)不改 learnerTools:只在演出(react,或寫了 afterPrev 的輪到它演時)據步驟記;停靠中的按鈕回 null
    expect((ts.match(/learnerTools\[[^\]]+\]\s*=[^=]/g) ?? []).length).toBe(2)
    expect(ts).toMatch(/if \(tool && !later\) learnerTools\[tool\.id\] = tool\.open/)
    expect(ts).toMatch(/toolDocked\[toolId\]\) return null/)
  })
  it('player 的假工具列自成一套:不帶 data-slot="rail"、不沿用舞台工具列的 class,CSS 也不引用', async () => {
    const ts = await read('./actors/player/actor.ts')
    const css = await read('./actors/player/actor.css')
    expect(ts).not.toMatch(/data-slot="rail"|class="[^"]*\b(aa-bar|aa-tool|af-tool|af-fab|af-bar-toggle|st-bar)\b/)
    expect(ts).toContain('class="pl-tools"')
    expect(css).not.toMatch(/\.(aa-bar|aa-tool|af-tool|af-fab|st-bar)\b|data-slot="rail"/)
    // 舞台的工具列規則都以 .live-stage .st-bar 開頭,選不到 .A-player 內的元素
    const stage = await read('./stage.css')
    const sel = stage.split('\n').filter((l: string) => /\.st-bar|\.af-tool/.test(l) && /\{/.test(l)).map((l: string) => l.split('{')[0].trim())
    expect(sel.length).toBeGreaterThan(5)
    for (const x of sel.join(',').split(',').map((v: string) => v.trim()).filter(Boolean)) expect(x.startsWith('.live-stage .st-bar')).toBe(true)
    // flatStage 的 rail 規則靠 [data-slot="rail"],player 不帶這個屬性
    expect(css).not.toContain('data-slot')
  })
  it('演員不再自帶工具列:ai-assistant 沒有 .aa-bar / .af-fab 的 DOM 與樣式', async () => {
    const css = await read('./actors/ai-assistant/actor.css')
    const ts = await read('./actors/ai-assistant/actor.ts')
    expect(css).not.toMatch(/aa-bar|aa-tool|af-dot/)
    expect(ts).not.toMatch(/class="aa-bar"|class="[^"]*af-fab/)
    expect(ts).toMatch(/toolbar:/)
    expect(ts).toMatch(/toolState\(\)/)
  })
  it('rail 版位只剩舞台的工具列用:flatStage.css 的 rail 規則仍在', async () => {
    const c = await read('./flatStage.css')
    expect(c).toMatch(/\.fs-root:has\(\[data-slot="rail"\]\)/)
    expect(c).toMatch(/data-slot-hidden="true"/)
  })
})

describe('互動期間的停靠(dock)排位', () => {
  const dockBase = { slot: 'dock', z: 1 } as const
  it('影片期間:照時間軸原樣', () => {
    const place = { ws: dockBase, as: { slot: 'panel', show: true } } as const
    expect(effectivePlace(place as never, { ed: true }, false)).toBe(place)
  })
  it('互動期間:保留 dock 且沒藏的演員(它就是基底),其餘排位回預設', () => {
    const place = { ws: dockBase, as: { slot: 'panel', show: true }, big: { x: 0, y: 0, w: 1, h: 1 } }
    expect(effectivePlace(place as never, {}, true)).toEqual({ ws: dockBase })
  })
  it('互動期間:dock 但 show:false 的不保留', () => {
    expect(effectivePlace({ ws: { slot: 'dock', show: false } } as never, {}, true)).toEqual({})
  })
  it('互動期間:學員自己開的面板排進 panel 版位(開/關各一),並蓋過同一位的腳本排位', () => {
    const out = effectivePlace({ ed: { slot: 'dock' } } as never, { ed: true, term: false }, true)
    expect(out.ed).toEqual({ slot: 'panel', show: true, z: 6 })
    expect(out.term).toEqual({ slot: 'panel', show: false, z: 6 })
  })
})
