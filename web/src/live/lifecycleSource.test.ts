// 清理協定的原始碼檢查:print3d 三個演員掛在 document/window 的監聽要有 destroy 清掉,shell.destroy 要還原 mediaSession。
import { describe, expect, it } from 'vitest'
// @ts-expect-error 專案沒有裝 node 的型別;vitest 在 node 裡跑
import { readFileSync } from 'node:fs'

const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8')

describe('print3d 演員的全域監聽可清除', () => {
  for (const name of ['print3d-design', 'print3d-layers', 'print3d-nametag']) {
    it(`${name}:document/window 監聽都帶 signal,destroy 會 abort`, () => {
      const src = read(`./actors/${name}/actor.ts`)
      const globals = src.split('\n').filter((l: string) => /\b(document|window)\.addEventListener\(/.test(l) || /^\s*\}\)\s*$/.test(l) === false && /window\.addEventListener\(type/.test(l))
      expect(globals.length).toBeGreaterThan(0)
      expect(src).toContain('const ac = new AbortController()')
      expect(src).toMatch(/destroy\(\) \{\s*ac\.abort\(\)/)
      // 每一個 document/window 監聽的結尾都有 signal
      const calls = [...src.matchAll(/\b(?:document|window)\.addEventListener\(/g)].length
      expect([...src.matchAll(/signal: ac\.signal/g)].length).toBe(calls)
    })
  }
})

describe('shell.destroy', () => {
  it('清掉 tapTimer 並把 mediaSession 動作處理器設回 null', () => {
    const src = read('./shell.ts')
    const body = src.slice(src.indexOf('    destroy() {'))
    expect(body).toContain('clearTimeout(tapTimer)')
    for (const act of ['play', 'pause', 'seekbackward', 'seekforward', 'seekto']) expect(body).toContain(`'${act}'`)
    expect(body).toContain('setActionHandler(act, null)')
  })
})
