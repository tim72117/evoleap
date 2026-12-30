import { describe, expect, it } from 'vitest'
import actor from './actor'
import md from './INTERFACE.md?raw'
import { clayArea, DECO_KINDS, DECOS, LEAVES, pinchClay } from './clay'
import { decoParts, leafSolid, plateSolid, volume } from './solid'
import { bandOf, fanOut, LEAF_WIDE, makeList, pieceAt, pressSteps, ringWidth, shownPieces, spotAt, spotXY, type Kind, type Props, type State, type Step } from './model'

const start = (props: Props = {}): State => actor.init!(props)
const run = (st: State, ...steps: Step[]): State => steps.reduce((s, x) => actor.apply!(s, actor.kinds.find((k) => k in x) as Kind, x), st)
const press = (st: State, name: string): State | null => {
  const steps = pressSteps(st, name)
  return steps && run(st, ...steps)
}

describe('craft-wreath', () => {
  it('捏黏土:往外拉那一邊變長,黏土總量不變', () => {
    for (const r of [...Object.values(LEAVES), ...Object.values(DECOS)]) {
      const out = pinchClay(r, 90, 80)
      expect(out[20]).toBeGreaterThan(r[20])
      expect(clayArea(out) / clayArea(r)).toBeCloseTo(1, 2)
    }
  })

  it('立體:面都朝外(體積是正的),捏過體積不變', () => {
    const v = (r: readonly number[]): number => volume(leafSolid(r, 32, 0, 0))
    expect(v(pinchClay(LEAVES.point, 45, 70, 'palm')) / v(LEAVES.point)).toBeCloseTo(1, 1)
    for (const k of DECO_KINDS) for (const part of decoParts(k, DECOS[k])) expect(volume(part.solid)).toBeGreaterThan(0)
    const g = start().design.ring
    const [ring, dish] = [volume(plateSolid(g, g.inner)), volume(plateSolid(g, 0))]
    expect(ring).toBeGreaterThan(0)
    expect(dish).toBeGreaterThan(ring)
  })

  it('轉視角:有上下限,換步驟回到預設', () => {
    const st = run(start(), { look: { tilt: 200 } })
    expect(st.eye?.tilt).toBe(84)
    expect(press(st, 'home')?.eye).toBeNull()
    expect(run(st, { go: 2 }).eye).toBeNull()
  })

  it('剪圈照順序;圈的大小有上下限,太細看得出來', () => {
    const st = run(start({ step: 2 }), { cut: 'flip' })
    expect(() => run(st, { cut: 'cut', byHand: true })).toThrow()
    expect(run(st, { cut: 'draw' }, { cut: 'poke' }, { cut: 'cut' }, { cut: 'punch' }, { cut: 'tie' }).cut).toBe('tie')
    // 不管怎麼拉,最窄的地方都有 2.5 公分
    const wave = run(st, { ring: { edge: 'wave', amp: 60 } })
    for (const from of [st, wave]) for (const ring of [{ inner: 999 }, { outer: 0 }, { amp: 999, edge: 'wave' as const }, { inner: 0 }]) {
      const g = run(from, { ring })
      expect(ringWidth(g.design.ring)).toBeGreaterThanOrEqual(2.5)
      expect(ringWidth(run(g, { ring: { edge: 'wave' } }, { ring: { inner: 400 } }).design.ring)).toBeGreaterThanOrEqual(2.5)
    }
  })

  it('自己捏的葉子一路帶到成品;復原、重做', () => {
    let st = run(start(), { go: 3 }, { pinch: { deg: 0, by: 60 } })
    const { r } = st.design.leaf
    expect(r).not.toEqual(LEAVES.holly)
    st = run(st, { go: 5 }, { arrange: 'leaves' }, { arrange: 'deco' }, { glue: 'all' }, { go: 6 }, { hang: true })
    expect(st.design.leaf.r).toBe(r)
    expect(st.design.pieces.every((p) => p.glued)).toBe(true)
    // 沒有空位可以補:不丟錯、按鈕變淡;拿掉一片又可以補
    const full = run(st, { go: 5 })
    expect(run(full, { arrange: 'leaves', byHand: true })).toBe(full)
    expect(pressSteps(full, 'arrange:leaves')).toBeNull()
    const gap = run(full, { hold: full.design.pieces[4].id, byHand: true }, { remove: true, byHand: true })
    expect(press(gap, 'arrange:leaves')?.design.pieces).toHaveLength(full.design.pieces.length)
    const back = run(st, { undo: true })
    expect(back.design.pieces.some((p) => p.glued)).toBe(false)
    expect(run(back, { redo: true }).design).toBe(st.design)
    expect(makeList(st.design).length).toBe(8)
  })

  it('搬、轉、黏住就不能動;層的順序固定', () => {
    let st = run(start({ step: 5 }), { put: 'bow' }, { put: 'leaf', spot: { deg: 90, depth: 0.5 } })
    expect(st.design.pieces.map((p) => p.kind)).toEqual(['leaf', 'bow'])
    st = run(st, { carry: { deg: 120, depth: 0.2 } }, { turn: 15 })
    expect(st.design.pieces[0]).toMatchObject({ deg: 120, depth: 0.2, rot: 225 })
    const [x, y] = spotXY(st.design.ring, st.design.pieces[0])
    expect(pieceAt(st.design, x, y)?.kind).toBe('leaf')
    expect(spotAt(st.design.ring, x, y).deg).toBeCloseTo(120, 0)
    st = run(st, { glue: 'held' })
    expect(() => run(st, { turn: 15 })).toThrow()
    expect(press(st, 'unglue:held')?.design.pieces[0].glued).toBe(false)
  })

  it('爆炸圖:底層深綠、上層淺綠分開,每片攤開後不重疊', () => {
    const pieces = shownPieces(start().design)
    expect(pieces.filter((p) => bandOf(p) === 'base')).toHaveLength(26)
    expect(pieces.filter((p) => bandOf(p) === 'top')).toHaveLength(13)
    const count = (k: string): number => pieces.filter((p) => p.kind === k).length
    expect(['berry', 'star', 'cone', 'bell', 'bow'].map(count)).toEqual([7, 3, 2, 1, 1])
    const fan = fanOut(pieces)
    for (const band of ['base', 'top']) {
      const row = pieces.filter((p) => bandOf(p) === band).map((p) => fan.get(p.id)!)
      row.forEach((a, i) => row.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(LEAF_WIDE * a.scale)))
    }
  })

  it('示範不動學員的作品:改過的形狀、排過的東西都留著,走錯步驟會先回去', () => {
    const hand = <T extends Step>(s: T): Step => ({ ...s, byHand: true })
    let st = run(start(), { go: 2 }, hand({ ring: { inner: 160 } }), { ring: { inner: 215, edge: 'wave' } })
    expect(st.design.ring).toMatchObject({ inner: 160, edge: 'round' })
    st = run(st, { go: 5 }, { put: 'leaf', spot: { deg: 185, depth: 0.9 } }, hand({ put: 'leaf', spot: { deg: 90, depth: 0.5 } }))
    const mine = st.design.pieces.find((p) => p.deg === 90)!
    // 搬的是示範自己放的那一片
    const after = run(st, { carry: { deg: 200, depth: 0.8 } }, { turn: 15 })
    expect(after.design.pieces.find((p) => p.id === mine.id)).toEqual(mine)
    expect(after.design.pieces.some((p) => p.deg === 200)).toBe(true)
    // 學員已經放了蝴蝶結、那個位置已經有東西:不再疊一個
    const bow = run(st, hand({ put: 'bow', spot: { deg: 20, depth: 0.5 } }), { put: 'bow', spot: { deg: 200, depth: 0.5 } }, { put: 'leaf', spot: { deg: 91, depth: 0.5 } })
    expect(bow.design.pieces.filter((p) => p.kind === 'bow')).toHaveLength(1)
    expect(bow.design.pieces).toHaveLength(st.design.pieces.length + 1)
    // 學員跑到別的步驟:示範先回到該在的那一步
    expect(run(bow, hand({ go: 1 }), { arrange: 'deco' })).toMatchObject({ step: 5 })
  })

  it('排到一半:成品補齊示範的排法,學員排的都在', () => {
    const st = run(start({ step: 5 }), { put: 'leaf', spot: { deg: 90, depth: 0.5 } }, { put: 'star', spot: { deg: 10, depth: 0.5 } })
    const all = shownPieces(st.design)
    for (const p of st.design.pieces) expect(all).toContain(p)
    expect(all.filter((p) => p.kind === 'leaf').length).toBeGreaterThan(30)
    expect(new Set(all.map((p) => p.id)).size).toBe(all.length)
  })

  it('按鈕:做不到的不回應', () => {
    const st = start()
    expect(pressSteps(st, 'undo')).toBeNull()
    expect(pressSteps(st, 'pick:star')).toBeNull()
    expect(press(st, 'layer:leaves')).toMatchObject({ boom: true, peek: 'leaves' })
    expect(press(run(st, { go: 4 }), 'do:[{"pinch":{"deg":0,"by":40},"byHand":true}]')?.past).toHaveLength(1)
  })

  it('INTERFACE.md 列的動作和演員一致', () => {
    const spec = JSON.parse(/```interface-spec\r?\n([\s\S]*?)```/.exec(md)![1]) as { kinds: object }
    expect(Object.keys(spec.kinds).sort()).toEqual([...actor.kinds].sort())
  })
})
