// @ts-expect-error 專案沒有裝 node 的型別;vitest 在 node 裡跑,這裡真的執行檢查工具
import { execFileSync } from 'node:child_process'
// @ts-expect-error 同上
import { mkdtempSync, writeFileSync } from 'node:fs'
// @ts-expect-error 同上
import { tmpdir } from 'node:os'
// @ts-expect-error 同上
import path from 'node:path'
import { describe, expect, it } from 'vitest'

// 檢查工具對包覆演員 inner 動作的巢狀驗證(device 包 player、player 的基底)
const check = (steps: unknown[]): { code: number; out: string } => {
  const file = path.join(mkdtempSync(path.join(tmpdir(), 'inner-')), 's.json')
  const cast = { pl: { actor: 'device', props: { actor: 'player', props: { base: { actor: 'arch-map' } } } } }
  writeFileSync(file, JSON.stringify({ title: 't', cast, steps }))
  try {
    return { code: 0, out: execFileSync('node', ['scripts/check-script-interface.mjs', '--file', file], { encoding: 'utf8' }) }
  } catch (e) {
    return { code: (e as { status: number }).status, out: String((e as { stdout: string }).stdout) }
  }
}

describe('check-script-interface 的 inner 巢狀檢查', () => {
  it('device → player → 基底(arch-map)三層都合法:0 違規', () => {
    const r = check([{ on: 'pl', inner: { inner: { appear: true } } }, { on: 'pl', inner: { demoOpen: true } }])
    expect(r.code).toBe(0)
  })
  it('基底演員沒有的動作、多餘欄位、inner 不是物件、player 沒有的動作都報違規', () => {
    const r = check([
      { on: 'pl', inner: { inner: { nope: 1 } } },
      { on: 'pl', inner: { inner: { appear: true, zzz: 1 } } },
      { on: 'pl', inner: { inner: 'x' } },
      { on: 'pl', inner: { bogus: true } },
    ])
    expect(r.code).toBe(1)
    expect(r.out).toMatch(/steps\[0\]\.inner\.inner arch-map 沒有這個動作/)
    expect(r.out).toMatch(/arch-map\.appear 沒有欄位「zzz」/)
    expect(r.out).toMatch(/inner 要寫成被包覆/)
    expect(r.out).toMatch(/player 沒有這個動作/)
  })
})
