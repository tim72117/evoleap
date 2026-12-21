import { describe, expect, it } from 'vitest'
// @ts-expect-error 專案沒有裝 node 的型別;vitest 在 node 裡跑
import { readFileSync } from 'node:fs'
import stage from './stage.ts?raw'

const css = (readFileSync('src/live/flatStage.css', 'utf8') as string).replace(/\r\n/g, '\n')

describe('被擠掉、藏起來的面板不留在畫面上', () => {
  it('data-panel-off 蓋得過 layout.place 的 data-place-show=on(選擇器權重更高)', () => {
    expect(css).toContain('.fs-root .slot[data-panel-off][data-place-show] { opacity: 0 !important; visibility: hidden !important;')
  })
  it('裡面自己寫 visible / pointer-events:auto 的元素一起關掉', () => {
    expect(css).toMatch(/\.fs-root \[data-panel-off\] \*,\n\.fs-root \.slot\[data-place-show='off'\] \* \{ visibility: hidden !important; pointer-events: none !important; \}/)
  })
})

describe('renderAt 的順序', () => {
  it('演員排位之後才叫演員畫(演員量到的是排位後的大小)', () => {
    const place = stage.indexOf("renderPlacements(fsRoot, layout.place, ms, layout.ms, 'actor'")
    const render = stage.indexOf('.inst.render({ events: byActor[id]')
    expect(place).toBeGreaterThan(0)
    expect(render).toBeGreaterThan(place)
  })
})
