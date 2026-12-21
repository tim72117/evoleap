import { describe, expect, it } from 'vitest'
// @ts-expect-error 專案沒有裝 node 的型別;vitest 在 node 裡跑,讀 CSS 原始碼檢查用
import { readFileSync } from 'node:fs'


// 依載入順序接起來:共用的 screen.css 在前,mac-screen 自己的在後
const css: string = ['../iphone-screen/screen.css', './actor.css'].map((f) => readFileSync(new URL(f, import.meta.url), 'utf8')).join('\n')

describe('mac-screen 字級上限', () => {
  it('每個 font-size 都有上限:用 min()、clamp() 或 --ms-*-max 變數', () => {
    const bad = [...css.matchAll(/font-size:\s*([^;}]+)[;}]/g)].map((m) => m[1].trim()).filter((v) => !/^(min|clamp)\(/.test(v))
    expect(bad).toEqual([])
  })
  it('上限變數都有定義', () => {
    for (const v of ['--ms-font-max', '--ms-menu-max', '--ms-label-max', '--ms-ui-max', '--ms-page-max']) expect(css).toMatch(new RegExp(`${v}:\\s*\\d+px`))
  })
  it('視窗裡的網頁(browser 行內字級)也被 --ms-page-max 限制', () => {
    expect(css).toMatch(/\.ms-wbody\.A-browser\s*\{\s*font-size:\s*min\(1em,\s*var\(--ms-page-max\)\)\s*!important/)
  })
})

describe('手機大小(容器 ≤ 640px)仍畫瀏覽器視窗', () => {
  const desktopWin = css.indexOf('.A-mac-screen .ms-win { position: absolute;')
  const phoneWin = css.search(/@container macscreen \(max-width: 640px\) \{\s*\.A-mac-screen \.ms-win \{[^}]*\}\s*\}/)
  it('沒有把視窗藏起來', () => {
    expect(css).not.toMatch(/\.ms-win\s*\{\s*display:\s*none;\s*\}/)
  })
  it('手機版 .ms-win 規則排在桌面 .ms-win 之後(同特異性,後者勝),且只有一處定義 left/right/bottom 的手機值', () => {
    expect(desktopWin).toBeGreaterThan(-1)
    expect(phoneWin).toBeGreaterThan(desktopWin)
    expect(css.match(/left:\s*0\.7em/g)?.length).toBe(1)
  })
  it('窄畫面的視窗幾乎滿版、層級(4)高於 .ms-phone(3)', () => {
    const rule = /@container macscreen \(max-width: 640px\) \{\s*\.A-mac-screen \.ms-win \{([^}]*)\}/.exec(css)?.[1] ?? ''
    expect(rule).toMatch(/z-index:\s*4;[^}]*left:\s*0\.7em;[^}]*right:\s*0\.7em;[^}]*top:\s*3\.4em;[^}]*bottom:\s*8\.6em/)
    expect(Number(/\.ms-phone \{[^}]*z-index:\s*(\d+)/.exec(css)?.[1])).toBe(3)
  })
  it('演員自成層疊情境(isolation),內部 z-index 不外漏去蓋播放器字幕', () => {
    expect(css).toMatch(/\.A-mac-screen \{\s*isolation:\s*isolate/)
  })
})

describe('播放器字幕層級', () => {
  const shell: string = readFileSync(new URL('../../shell.css', import.meta.url), 'utf8')
  it('.vp-caption 有 z-index,高於手機層(3 以下的演員內部層不會蓋它),低於練習點 .vp-stop', () => {
    const cap = Number(/\n\.vp-caption \{[^}]*z-index:\s*(\d+)/.exec(shell)?.[1])
    const stop = Number(/\.vp-stop \{[^}]*z-index:\s*(\d+)/.exec(shell)?.[1])
    expect(cap).toBeGreaterThanOrEqual(2)
    expect(cap).toBeLessThan(stop)
  })
})
