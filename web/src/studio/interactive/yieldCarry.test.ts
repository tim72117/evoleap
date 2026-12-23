// @ts-expect-error 專案沒有裝 node 的型別;vitest 在 node 裡跑
import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { checkLayout, DEFAULT_LAYOUT, mergeLayout, type LayoutState } from '../../live/stageLayout'
import type { ScriptStep } from '../../live/types'
import { checkDemo, checkScenes, planDemo, planScenes, sceneScreen, screenOf, stageCarry, type DemoItem } from './demoEngine'

// 迴歸:示範引擎重送步驟(stageCarry / sceneScreen / screenOf)給 stage.react,react 會把每個 layout 步驟再丟給 checkLayout。
// 內部合併過的欄位(曾經是 yield.on)不能出現在重送的步驟裡,否則載入就報「layout.yield 不認得「on」」。
const layoutsOf = (steps: ScriptStep[]) => steps.filter((s) => s && typeof s === 'object' && 'layout' in s).map((s) => (s as { layout: unknown }).layout)
const loadAndFold = (steps: ScriptStep[]): LayoutState => layoutsOf(steps).reduce<LayoutState>((st, l) => mergeLayout(st, checkLayout(l)), DEFAULT_LAYOUT) // checkLayout 丟錯就是迴歸

const items: DemoItem[] = [
  { id: 'a1', segment: 'one', ms: 1000, do: [{ at: 0, layout: { place: { as: { x: '36%', y: '8%', w: '62%', h: '84%', z: 10, show: true } } } }, { at: 0, layout: { yield: true } }] as never },
  { id: 'a2', ms: 1000, do: [{ at: 100, layout: { yield: { fade: true } } }] as never },
  { id: 'b1', segment: 'two', ms: 1000, do: [{ at: 0, layout: { yield: false } }] as never },
  { id: 'c1', segment: 'three', ms: 1000 },
]

describe('重送的 layout 步驟都能通過 checkLayout,yield 狀態不丟', () => {
  it('stageCarry:yield:true → { fade:true } 重送成獨立步驟,載入不丟錯,最後 on+fade', () => {
    checkDemo(items, 't')
    const plan = planDemo(items, () => 0)
    // 大段 two 重設時,前面的舞台狀態(true 再 fade)要原樣帶過去
    const carried = stageCarry(plan, 2)
    const st = loadAndFold(carried)
    expect([st.yield, st.yieldFade]).toEqual([true, true])
    // 之後 yield:false 結束
    const after = loadAndFold(stageCarry(plan, 3))
    expect([after.yield, after.yieldFade]).toEqual([false, false])
  })
  it('sceneScreen / screenOf 每個時間點的步驟都過 checkLayout', () => {
    checkDemo(items, 't')
    const plan = planDemo(items, () => 0)
    plan.scenes = planScenes(plan, checkScenes([{ id: 's', from: 'a1', to: 'a2', initial: [{ layout: { yield: false } }] }], items, 't'))
    for (let ms = 0; ms < plan.total; ms += 50) {
      expect(() => loadAndFold(sceneScreen(plan, ms).steps), `sceneScreen ${ms}`).not.toThrow()
      expect(() => loadAndFold(screenOf(plan, ms).steps), `screenOf ${ms}`).not.toThrow()
    }
  })
  it('使用者寫 { yield: { on: true } } 仍然報錯(規格不變)', () => {
    expect(() => checkLayout({ yield: { on: true } })).toThrow(/不認得「on」/)
  })
})

// 真實腳本(本機有才跑):整條 demo 每個動作時間點的重送步驟都要能載入
const REAL = '/private/tmp/claude-501/s/337333739533/scratchpad/tn/1.2.json'
describe.skipIf(!existsSync(REAL))('真實腳本 tech-news/1.2 的 react 重送路徑', () => {
  it('每個 50ms 的 sceneScreen / screenOf 步驟載入不丟錯;k6 起點狀態 yield+fade', () => {
    const script = JSON.parse(readFileSync(REAL, 'utf8'))
    const st = script.steps.find((s: { demo?: unknown }) => s.demo)
    checkDemo(st.demo, 't')
    const plan = planDemo(st.demo, (t: string) => 800 + t.length * 190)
    plan.scenes = planScenes(plan, checkScenes(st.scenes, st.demo, 't'))
    for (let ms = 0; ms < plan.total; ms += 50) {
      expect(() => loadAndFold(sceneScreen(plan, ms).steps), `sceneScreen ${ms}`).not.toThrow()
      expect(() => loadAndFold(screenOf(plan, ms).steps), `screenOf ${ms}`).not.toThrow()
    }
    const k6 = plan.starts[st.demo.findIndex((x: { id: string }) => x.id === 'k6')]
    const state = loadAndFold(sceneScreen(plan, k6 + 3500).steps)
    expect([state.yield, state.yieldFade]).toEqual([true, true])
  })
})
