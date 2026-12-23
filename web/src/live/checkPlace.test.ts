// @ts-expect-error 專案沒有裝 node 的型別;vitest 在 node 裡跑,這裡真的執行檢查工具
import { execFileSync } from 'node:child_process'
// @ts-expect-error 同上
import { mkdtempSync, writeFileSync } from 'node:fs'
// @ts-expect-error 同上
import { tmpdir } from 'node:os'
// @ts-expect-error 同上
import path from 'node:path'
import { describe, expect, it } from 'vitest'

// 檢查工具要擋下「載入時才會丟錯」的位置與互動點寫法(cast.place、move、show/hide、stage.with、demo 項目的動作)
const check = (script: Record<string, unknown>): { code: number; out: string } => {
  const file = path.join(mkdtempSync(path.join(tmpdir(), 'place-')), 's.json')
  writeFileSync(file, JSON.stringify({ title: 't', ...script }))
  try {
    return { code: 0, out: execFileSync('node', ['scripts/check-script-interface.mjs', '--file', file], { encoding: 'utf8' }) }
  } catch (e) {
    return { code: (e as { status: number }).status, out: String((e as { stdout: string }).stdout) }
  }
}
const cast = (place?: unknown) => ({ a: { actor: 'arch-map', ...(place === undefined ? {} : { place }) }, b: { actor: 'arch-map', hidden: true } })

describe('cast.place', () => {
  it('合法寫法:語意名稱、矩形(可只寫一部分、h 可為 null)、{ landscape, portrait }', () => {
    for (const place of ['full', 'window', { x: 0, y: '10%', w: 100, h: null }, { w: '50%' }, { landscape: 'left', portrait: 'full' }, { landscape: { x: 1, y: 2, w: 3, h: 4 } }]) {
      expect(check({ cast: cast(place), steps: [] }).code, JSON.stringify(place)).toBe(0)
    }
  })
  it('舞台版位 slot(base、panel…)不能當 cast.place,訊息指向 layout.place', () => {
    const r = check({ cast: cast('base'), steps: [] })
    expect(r.code).toBe(1)
    expect(r.out).toMatch(/\[違規\/bad-place\] \S+ cast\.a\.place 不認得的位置「base」/)
    expect(r.out).toMatch(/layout\.place 的 \{ "slot": "base" \}/)
  })
  it('其他錯寫法都報 bad-place:方向裡的名稱、矩形欄位與值、混欄位、不是物件', () => {
    for (const place of [{ landscape: 'base' }, { x: 'a' }, { foo: 1 }, { landscape: 'full', x: 1 }, 5, [], { w: Number.NaN }]) {
      const r = check({ cast: cast(place), steps: [] })
      expect(r.out, JSON.stringify(place)).toMatch(/bad-place/)
    }
  })
  it('語意名稱表直接讀 place.ts 的 PLACES,不另存名單', () => {
    const r = check({ cast: cast('nope'), steps: [] })
    expect(r.out).toMatch(/只認 window、full、left、right、center/)
  })
})

describe('move / show / hide', () => {
  it('合法的 move(單一演員、多位演員)與 show/hide 0 違規', () => {
    expect(check({ cast: cast(), steps: [{ move: 'a', to: 'left' }, { move: { a: 'left', b: { x: 0, y: 0, w: 10, h: 10 } } }, { show: 'b' }, { hide: 'a' }] }).code).toBe(0)
  })
  it('move 沒有 to、到 slot、指到不存在的演員、單位置寫法混用、show/hide 不存在的演員都報違規', () => {
    const r = check({ cast: cast(), steps: [{ move: 'a' }, { move: 'a', to: 'base' }, { move: { z: 'left' } }, { move: { a: 'left' }, to: 'left' }, { show: 'zz' }, { hide: 'zz' }] })
    expect(r.code).toBe(1)
    expect(r.out).toMatch(/steps\[0\] move 只寫一位演員時要有 "to"/)
    expect(r.out).toMatch(/steps\[1\]\.move\.a|bad-place\] \S+ steps\[1\]/)
    expect(r.out).toMatch(/move 指到不存在的 cast 代號「z」/)
    expect(r.out).toMatch(/不用 "to"/)
    expect(r.out).toMatch(/show 指到不存在的 cast 代號「zz」/)
    expect(r.out).toMatch(/hide 指到不存在的 cast 代號「zz」/)
  })
})

describe('互動點 stage.with 與 demo 項目的動作', () => {
  const moment = (over: Record<string, unknown>) => ({
    checkpoint: '互動點', live: true, id: 'm', stage: { focus: 'a', with: ['b'] }, options: [{ label: 'x', steps: [] }],
    demo: [{ id: 'd1', say: 'hi', ms: 2000, do: [{ at: 0, appear: true }] }],
    ...over,
  })
  it('合法的互動點 0 違規(含 layout 步驟、asksOn、on 指到 with 的演員)', () => {
    const r = check({ cast: cast('full'), steps: [moment({ demo: [{ id: 'd1', say: 'hi', ms: 2000, do: [{ at: 0, layout: { ms: 0, place: { b: { slot: 'base' } } } }, { at: 0, asksOn: [] }, { at: 10, on: 'b', appear: true }] }] })] })
    expect(r.code).toBe(0)
  })
  it('stage.with:重複、含 focus、不在 cast、不是清單都報違規', () => {
    for (const [w, re] of [[['b', 'b'], /重複/], [['a'], /不能包含 stage\.focus/], [['zz'], /不在 cast/], [[], /至少一位/], ['b', /至少一位/]] as const) {
      const r = check({ cast: cast('full'), steps: [moment({ stage: { focus: 'a', with: w } })] })
      expect(r.out, JSON.stringify(w)).toMatch(re)
    }
  })
  it('stage.operable:要是 stage.with 裡的演員、不重複、清單;合法寫法 0 違規', () => {
    expect(check({ cast: cast('full'), steps: [moment({ stage: { focus: 'a', with: ['b'], operable: ['b'] } })] }).code).toBe(0)
    for (const [op, re] of [[['b', 'b'], /重複/], [['a'], /不在 stage\.with/], [['zz'], /不在 stage\.with/], [[], /至少一位/], ['b', /至少一位/]] as const) {
      const r = check({ cast: cast('full'), steps: [moment({ stage: { focus: 'a', with: ['b'], operable: op } })] })
      expect(r.out, JSON.stringify(op)).toMatch(re)
    }
  })
  it('demo 項目的動作:on 不在 focus/with、layout.place 寫錯 slot、演員沒有的動作都報違規', () => {
    const r = check({
      cast: { ...cast('full'), c: { actor: 'arch-map', hidden: true } },
      steps: [moment({ demo: [{ id: 'd1', say: 'hi', ms: 2000, do: [{ at: 0, on: 'c', appear: true }, { at: 0, layout: { place: { b: { slot: 'nope' } } } }, { at: 0, nope: 1 }] }] })],
    })
    expect(r.code).toBe(1)
    expect(r.out).toMatch(/bad-demo-on\] \S+ steps\[0\]\.demo\[d1\]\.do\[0\] on「c」/)
    expect(r.out).toMatch(/slot 要寫 base/)
    expect(r.out).toMatch(/arch-map 沒有欄位「nope」|沒有演員會這個動作|沒有這個動作/)
  })
  it('互動點步驟引用 stage.focus/with 以外的演員(排位、show/hide、move、callout)報 demo-actor-outside-stage', () => {
    const r = check({
      cast: { ...cast('full'), c: { actor: 'arch-map', hidden: true } },
      steps: [moment({ demo: [{ id: 'd1', say: 'hi', ms: 2000, do: [{ at: 0, layout: { place: { c: { slot: 'base' } } } }, { at: 0, show: 'c' }, { at: 0, move: 'c', to: 'left' }] }], scenes: [{ id: 's1', from: 'd1', to: 'd1', initial: [{ layout: { place: { c: { slot: 'base' } } } }] }] })],
    })
    expect(r.code).toBe(1)
    expect(r.out.match(/demo-actor-outside-stage\] /g)?.length).toBe(4)
    expect(r.out).toMatch(/演員「c」.*stage\.with/)
  })
  it('scenes 的 initial 同樣檢查', () => {
    const r = check({ cast: cast('full'), steps: [moment({ scenes: [{ id: 's1', from: 'd1', to: 'd1', initial: [{ nope: 1 }] }] })] })
    expect(r.out).toMatch(/scenes\[s1\]\.initial\[0\]/)
  })
})

describe('互動點 stage.place(初始排版)', () => {
  const at = (stage: unknown) => check({ stage: 'flat', cast: cast(), steps: [{ checkpoint: 'q', id: 'q', options: [{ label: 'ok', steps: [] }], stage }] })
  const half = { x: 0, y: 0, w: '50%', h: '100%' }
  it('合法寫法通過', () => {
    expect(at({ focus: 'a', with: ['b'], place: { a: half, b: { slot: 'panel', z: 2, show: true } } }).code).toBe(0)
  })
  it('不在 focus/with、null、格式錯、不在 cast 都違規', () => {
    for (const place of [{ b: half }, { a: null }, { a: { x: 0 } }, { a: { slot: 'left' } }, { zz: half }, { a: { slot: 'base', initial: {} } }]) {
      const r = at({ focus: 'a', place })
      expect(r.code, JSON.stringify(place)).toBe(1)
      expect(r.out, JSON.stringify(place)).toMatch(/stage\.place/)
    }
  })
})

describe('demo[].do[] 的 afterPrev', () => {
  const script = (afterPrev: unknown) => ({
    cast: cast(),
    steps: [{ checkpoint: 'q', id: 'q', stage: { focus: 'a', with: ['b'] }, demo: [{ id: 'd1', narration: 'n', do: [{ at: 0, layout: { place: { b: { slot: 'panel' } } }, afterPrev }, { at: 0, show: 'b', afterPrev }] }] }],
  })
  it('true / false 可以用', () => {
    for (const v of [true, false]) expect(check(script(v)).code, String(v)).toBe(0)
  })
  it('型別錯報 bad-after-prev', () => {
    expect(check(script('yes')).out).toMatch(/bad-after-prev/)
  })
})

describe('只有共通欄位的步驟', () => {
  it('旁白、pause、chapter 的步驟不報 unknown-kind;真的不認得的動作才報', () => {
    const c = { c: { actor: 'chat', props: { title: '甲' } } }
    expect(check({ cast: c, steps: [{ narration: '旁白' }, { pause: true }, { chapter: '章' }] }).out).not.toMatch(/unknown-kind/)
    expect(check({ cast: c, steps: [{ zzz: 1 }] }).out).toMatch(/unknown-kind/)
  })
})
