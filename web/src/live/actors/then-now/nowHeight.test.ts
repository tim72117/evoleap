import { describe, expect, it } from 'vitest'
// @ts-expect-error node 型別不在前端 tsconfig
import { readFileSync } from 'node:fs'

const css = (readFileSync('src/live/actors/then-now/actor.css', 'utf8') as string).replace(/\r\n/g, '\n')

// jsdom 不排版:直接檢查規則。write 型的提示是藏起來的,「現在」的工作區若仍是 flex 會多佔一列 + gap,
// 預覽比「以前」「AI 很會寫」矮一截(畫面上是瀏覽器換段時上下跳)
describe('then-now:現在段的預覽高度和前兩段一致', () => {
  it('write 型的工作區在「現在」不顯示', () => {
    const flex = css.split('\n').filter((l) => l.includes('[data-mode="now"][data-solo="1"]') && l.includes('.tn-work') && l.includes('display: flex'))
    expect(flex).toHaveLength(1)
    expect(flex[0]).toContain(':not([data-task="write"]) .tn-work')
  })
})
