import { describe, expect, it } from 'vitest'

const fs = (await import(/* @vite-ignore */ `${'node:'}fs`)) as { readFileSync(p: URL, enc: string): string }
const css = fs.readFileSync(new URL('./stage.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const rule = (sel: string): string => {
  const m = css.match(new RegExp(`${sel.replace(/[.]/g, '\\.')}\\s*\\{([^}]*)\\}`))
  if (!m) throw new Error(`找不到 ${sel}`)
  return m[1]
}
const z = (sel: string): number => Number(rule(sel).match(/z-index:\s*(-?\d+)/)?.[1])

describe('舞台層級:工具列永遠在所有演員之上', () => {
  it('演員層自成層疊情境(z-index + isolation),演員 z 再大也出不了這層', () => {
    const r = rule('.live-stage .st-cast')
    expect(r).toMatch(/isolation:\s*isolate/)
    expect(z('.live-stage .st-cast')).toBe(0)
  })
  it('階層:演員層 < 頁籤 < 工具列 < 效果(游標/泡泡/聚光)< 疊加', () => {
    const order = [z('.live-stage .st-cast'), z('.live-stage .st-tabs'), z('.live-stage .st-bar'), z('.live-stage .st-fx'), z('.live-stage .st-over')]
    expect(order).toEqual([...order].sort((a, b) => a - b))
    expect(new Set(order).size).toBe(order.length)
  })
})
