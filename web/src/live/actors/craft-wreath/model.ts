// 花圈手作的狀態與操作(純函式):紙盤底圈 → 黏土葉片 → 裝飾 → 組裝上膠 → 掛繩。學員做的形狀一路帶到成品。
import { kit } from '../../kit'
import type { CommonStepFields } from '../../types'
import {
  ballCm, CM, DECO_KINDS, DECOS, FORMS, inside, keepClay, LEAF_KINDS, LEAVES, N, PLATE, pinchClay, RAD, berrySpots, SIZE, softenClay, clayArea,
  type DecoKind, type Finger, type Form, type ItemKind, type LeafKind,
} from './clay'

export type Edge = 'round' | 'wave'
export type Ring = { outer: number; inner: number; amp: number; waves: number; edge: Edge }
export type Cut = 'flip' | 'draw' | 'poke' | 'cut' | 'punch' | 'tie'
/** 紙盤底圈的順序:翻面、照碗邊畫圓、戳洞剪開、剪下中間、打兩個洞、穿掛繩打結 */
export const CUTS: readonly Cut[] = ['flip', 'draw', 'poke', 'cut', 'punch', 'tie']
export type Leaf = { kind: LeafKind; r: readonly number[]; color: string; color2: string; veins: number }
export type Deco = { r: readonly number[]; color: string }
export type Piece = { id: number; kind: ItemKind; /** 時鐘方向,0 在正上方 */ deg: number; /** 0 內緣 – 1 外緣 */ depth: number; rot: number; size: number; tone: 0 | 1 | 2; glued: boolean; /** 學員放的或動過的:腳本示範不去動它 */ mine?: true }
export type Cord = { type: 'ribbon' | 'yarn'; color: string; length: number }
export type Layer = 'plate' | 'leaves' | 'deco' | 'bow'
export const LAYERS: readonly Layer[] = ['plate', 'leaves', 'deco', 'bow']
export type Place = 'door' | 'wall' | 'night'

/** 可以復原的部分:學員的設計 */
export type Design = { ring: Ring; leaf: Leaf; decos: Record<DecoKind, Deco>; pieces: readonly Piece[]; cord: Cord }
export type State = {
  step: number
  design: Design
  past: readonly Design[]
  future: readonly Design[]
  nextId: number
  /** 腳本最後放上去、拿起來的那一個:示範搬動、轉向時動的是它,不是學員拿著的 */
  demo: number | null
  /** 學員自己改過的部分(ring、cord、leaf、各種裝飾):腳本示範不再蓋掉 */
  mine: readonly string[]
  cut: Cut
  form: Form
  boom: boolean
  peek: Layer | null
  pick: DecoKind
  finger: Finger
  /** 選色時換哪一種綠 */
  tint: 'color' | 'color2'
  held: number | null
  /** 拿著膠刷:手指劃過哪片就黏哪片 */
  brush: boolean
  hung: boolean
  place: Place
  lights: boolean
  list: boolean
  /** 學員轉過的視角;null = 這一步預設的角度 */
  eye: Eye | null
}

/** 視角(度):yaw 水平轉、tilt 往下斜看(掛起來時是上下看)、zoom 放大幾倍 */
export type Eye = { yaw: number; tilt: number; zoom: number }
export type Spot = { deg: number; depth: number; rot?: number }
export type RingChange = Partial<Ring>
type Fields = {
  go?: number
  boom?: boolean
  peek?: Layer | false
  cut?: Cut
  ring?: RingChange
  form?: Form
  leaf?: LeafKind
  veins?: number
  pinch?: { deg: number; by: number; finger?: Finger }
  finger?: Finger
  soften?: true
  remake?: true
  tint?: 'color' | 'color2'
  paint?: string
  pick?: DecoKind
  put?: ItemKind
  spot?: Spot
  hold?: number | 'last' | false
  carry?: Spot
  turn?: number
  front?: true
  remove?: true
  clear?: true
  arrange?: 'leaves' | 'deco'
  glue?: 'all' | 'held' | number[]
  unglue?: 'all' | 'held'
  brush?: boolean
  cord?: Partial<Cord>
  tug?: true
  hang?: boolean
  place?: Place
  lights?: boolean
  list?: boolean
  look?: Partial<Eye> | false
  undo?: true
  redo?: true
  /** 學員自己做的:true 是用手拖出來的(畫面已經跟著手到位,不再播一次動畫),'button' 是按按鈕。腳本不寫 */
  byHand?: true | 'button'
}
export type Step = CommonStepFields & Fields
export const KINDS = [
  'go', 'boom', 'peek', 'cut', 'ring', 'form', 'leaf', 'veins', 'pinch', 'finger', 'soften', 'remake', 'tint', 'paint', 'pick', 'put', 'hold', 'carry', 'turn',
  'front', 'remove', 'clear', 'arrange', 'glue', 'unglue', 'brush', 'cord', 'tug', 'hang', 'place', 'lights', 'list', 'look', 'undo', 'redo',
] as const
export type Kind = (typeof KINDS)[number]

export type Props = { step?: number; ring?: RingChange; leaf?: LeafKind; leafColor?: string; leafColor2?: string; ready?: boolean }

export const GREENS = [['#2f6b4f', '松綠'], ['#1f4535', '墨綠'], ['#4f8a5b', '草綠'], ['#8bb56a', '淺綠'], ['#a8b98a', '灰綠'], ['#f4efe4', '雪白']] as const
export const CLAYS = [['#c2413b', '紅'], ['#e8b33a', '黃'], ['#d99a2b', '金'], ['#f4efe4', '白'], ['#8a5a3b', '咖啡'], ['#2f6b4f', '深綠'], ['#8bb56a', '淺綠']] as const
export const CORDS = [['#c2413b', '莓紅'], ['#2f6b4f', '松綠'], ['#e8b33a', '金黃'], ['#f4efe4', '米白'], ['#b98d5f', '麻色']] as const
export const LENGTHS = [[120, '短'], [200, '中'], [280, '長']] as const
export const ITEM_NAMES: Record<ItemKind, string> = { leaf: '葉子', berry: '紅果', star: '星星', cone: '松果', bell: '鈴鐺', bow: '蝴蝶結' }
const HEX = /^#[0-9a-f]{6}$/i
const MAX_PIECES = 90
/** 圈最窄要留幾公分,才貼得住葉子 */
export const MIN_WIDTH = 2.5

export const ringWidth = (g: Ring): number => (g.outer - g.inner - (g.edge === 'wave' ? g.amp : 0)) / CM
const MIN_UNITS = MIN_WIDTH * CM
/** 掛繩的兩個洞:離外緣 2 公分、相隔 3 公分 */
export const HOLE_IN = 2 * CM
export const HOLE_X = 1.5 * CM
const r1 = (n: number): number => Math.round(n * 10) / 10

function fitRing(base: Ring, change: RingChange): Ring {
  for (const [k, v] of Object.entries(change)) {
    if (!(k in base)) throw new Error(`ring 沒有「${k}」(只有 outer、inner、amp、waves、edge)`)
    if (k === 'edge' ? v !== 'round' && v !== 'wave' : typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`ring.${k} 的值不對`)
  }
  const g = { ...base, ...change }
  if (![8, 12, 16].includes(g.waves)) throw new Error('ring.waves 只能是 8、12、16')
  // 不管拉哪一個圓點,最窄的地方都留 MIN_WIDTH:拉外圈時停在外圈,改波浪時先減波浪,其他情況洞縮小
  const wave = g.edge === 'wave'
  let amp = r1(kit.clamp(g.amp, 8, 70))
  let outer = r1(kit.clamp(g.outer, 250, PLATE))
  if (change.outer !== undefined && change.inner === undefined) outer = Math.min(PLATE, Math.max(outer, Math.ceil((base.inner + MIN_UNITS + (wave ? amp : 0)) * 10) / 10))
  else if (wave && change.inner === undefined) amp = Math.max(8, Math.min(amp, Math.floor((outer - g.inner - MIN_UNITS) * 10) / 10))
  const inner = Math.min(r1(Math.max(90, g.inner)), Math.floor((outer - MIN_UNITS - (wave ? amp : 0)) * 10) / 10)
  return { outer, inner, amp, waves: g.waves, edge: g.edge }
}

/** 花圈上的位置(方向、內外)和座標互換;圈改大小時,上面的東西跟著走 */
const bounds = (g: Ring): [number, number] => {
  const lo = g.inner + 14
  return [lo, Math.max(lo + 1, g.outer - (g.edge === 'wave' ? g.amp * 0.6 : 0) - 14)]
}
export function spotXY(g: Ring, s: { deg: number; depth: number }): [number, number] {
  const [lo, hi] = bounds(g)
  const r = kit.lerp(lo, hi, s.depth)
  return [Math.sin(s.deg * RAD) * r, -Math.cos(s.deg * RAD) * r]
}
export function spotAt(g: Ring, x: number, y: number): { deg: number; depth: number } {
  const [lo, hi] = bounds(g)
  const deg = Math.atan2(x, -y) / RAD
  return { deg: r1((deg + 360) % 360), depth: Math.round(kit.clamp((Math.hypot(x, y) - lo) / (hi - lo)) * 1000) / 1000 }
}

const DECO_COLOR: Record<DecoKind, string> = { berry: '#c2413b', star: '#e8b33a', cone: '#8a5a3b', bell: '#d99a2b', bow: '#c2413b' }
const freshDecos = (): Record<DecoKind, Deco> =>
  Object.fromEntries(DECO_KINDS.map((k) => [k, { r: DECOS[k], color: DECO_COLOR[k] }])) as unknown as Record<DecoKind, Deco>

type Loose = Omit<Piece, 'id' | 'glued'>
/** 鋪葉子:外圈一層往外斜、內圈一層往內斜、上面再補一層淺綠,全部朝順時針;從底部開始排,接縫藏在蝴蝶結下面 */
export function leafRing(): Loose[] {
  const rnd = kit.rand('wreath-leaves')
  const jitter = (n: number): number => (rnd() - 0.5) * 2 * n
  const row = (count: number, from: number, depth: number, tilt: number, size: number, tones: Piece['tone'][]): Loose[] =>
    Array.from({ length: count }, (_, i) => {
      const deg = (((from + (i * 360) / count + jitter(3)) % 360) + 360) % 360
      return { kind: 'leaf', deg: r1(deg), depth: Math.round(kit.clamp(depth + jitter(0.06)) * 1000) / 1000, rot: r1(deg + 90 + tilt + jitter(10)), size: Math.round(size * (1 + jitter(0.09)) * 100) / 100, tone: tones[i % tones.length] }
    })
  return [...row(14, 185, 0.84, -36, 1.12, [2, 0, 0]), ...row(12, 198, 0.2, 30, 1.02, [0, 2]), ...row(13, 190, 0.52, -6, 1.06, [1])]
}
/** 配裝飾:焦點蝴蝶結偏左下,旁邊聚一群,其他地方零星幾簇,疏密不平均 */
export function decoGroup(): Loose[] {
  const put = (kind: DecoKind, deg: number, depth: number, rot = 0, size = 1): Loose => ({ kind, deg, depth, rot, size, tone: 0 })
  return [
    put('cone', 226, 0.3, 24), put('cone', 166, 0.42, -28, 0.92), put('bell', 243, 0.66, 18), put('berry', 213, 0.02, 12), put('berry', 178, 0.95, -8, 0.95),
    put('star', 148, 0.7, 14, 0.9), put('bow', 200, 0.56, 14), put('berry', 262, 0.24, 40, 0.92), put('berry', 316, 0.6, 20), put('star', 338, 0.3, -10, 0.72), put('star', 288, 0.8, 22, 0.8),
    put('berry', 34, 0.42, 65, 0.95), put('berry', 58, 0.78, 5, 0.78), put('berry', 108, 0.3, 30, 0.88),
  ]
}
export type Band = 'base' | 'top' | 'deco' | 'bow'
export const BANDS: readonly Band[] = ['base', 'top', 'deco', 'bow']
/** 底層深綠葉子要幾片 */
const BASE_LEAVES = 26
/** 疊在哪一層:底層葉子(深綠)、上層葉子(淺綠)、裝飾、最後放的蝴蝶結 */
export const bandOf = (p: Pick<Piece, 'kind' | 'tone'>): Band => (p.kind === 'bow' ? 'bow' : p.kind !== 'leaf' ? 'deco' : p.tone === 1 ? 'top' : 'base')
/** 一律照層疊放:拆成爆炸圖再合起來,才會和成品一模一樣 */
const stacked = (list: readonly Piece[]): Piece[] => BANDS.flatMap((b) => list.filter((p) => bandOf(p) === b))
const stock = (list: Loose[], from: number, glued: boolean): Piece[] => list.map((p, i) => ({ ...p, id: from + i, glued }))
/** 還沒開始組裝時,第一步示範用的成品 */
const SAMPLE = [...stock(leafRing(), 1, true), ...stock(decoGroup(), 101, true)]
const isLeaf = (p: Pick<Piece, 'kind'>): boolean => p.kind === 'leaf'
/** 兩個東西靠得太近,算同一個位置 */
const near = (g: Ring, a: Loose | Piece, b: Loose | Piece): boolean => {
  const [[ax, ay], [bx, by]] = [spotXY(g, a), spotXY(g, b)]
  return Math.hypot(ax - bx, ay - by) < (isLeaf(a) ? 55 : 75)
}
/** 照示範的排法補還空著的地方;自己排的留著 */
function missing(d: Design, what: 'leaves' | 'deco'): Loose[] {
  const mine = d.pieces.filter((p) => isLeaf(p) === (what === 'leaves'))
  return (what === 'leaves' ? leafRing() : decoGroup())
    .filter((x) => !mine.some((p) => near(d.ring, p, x) || (x.kind === 'bow' && p.kind === 'bow')))
    .slice(0, Math.max(0, MAX_PIECES - d.pieces.length))
}
/** 排到這麼多才算學員自己的作品;還不到的,成品畫面用示範的排法補齊 */
const ENOUGH = { leaves: 20, deco: 5 } as const
const enough = (d: Design, what: 'leaves' | 'deco'): boolean => d.pieces.filter((p) => isLeaf(p) === (what === 'leaves')).length >= ENOUGH[what]
const filled = new WeakMap<readonly Piece[], { ring: Ring; out: readonly Piece[] }>()
/** 結構、成品畫面上的花圈:學員組好的;還沒排完的部分補上示範的排法(形狀、顏色都是學員的) */
export function shownPieces(d: Design): readonly Piece[] {
  if (!d.pieces.length) return SAMPLE
  const had = filled.get(d.pieces)
  if (had?.ring === d.ring) return had.out
  const add = (['leaves', 'deco'] as const).flatMap((what, i) => (enough(d, what) ? [] : stock(missing(d, what), 9001 + i * 100, true)))
  const out = add.length ? stacked([...d.pieces, ...add]) : d.pieces
  filled.set(d.pieces, { ring: d.ring, out })
  return out
}

export function init(props: Props): State {
  const step = props.step ?? 1
  if (!Number.isInteger(step) || step < 1 || step > 6) throw new Error('craft-wreath:step 只能是 1 到 6')
  const kind = props.leaf ?? 'holly'
  if (!LEAF_KINDS.includes(kind)) throw new Error(`craft-wreath:leaf 只能是 ${LEAF_KINDS.join('、')}`)
  const color = props.leafColor ?? '#2f6b4f'
  const color2 = props.leafColor2 ?? '#8bb56a'
  for (const c of [color, color2]) if (!HEX.test(c)) throw new Error('craft-wreath:leafColor、leafColor2 要寫 #rrggbb')
  const pieces = props.ready ? SAMPLE : []
  return {
    step,
    design: {
      ring: fitRing({ outer: PLATE, inner: 237, amp: 30, waves: 12, edge: 'round' }, props.ring ?? {}),
      leaf: { kind, r: LEAVES[kind], color, color2, veins: 3 },
      decos: freshDecos(),
      pieces,
      cord: { type: 'yarn', color: '#c2413b', length: 200 },
    },
    past: [], future: [], nextId: 201, demo: null, mine: [], cut: 'tie', form: 'vein', boom: false, peek: null, pick: 'berry', finger: 'tip', tint: 'color',
    held: null, brush: false, hung: !!props.ready && step === 6, place: 'door', lights: false, list: false, eye: null,
  }
}

/** 這一步預設的角度 */
export const homeEye = (st: State): Eye =>
  st.step === 6 ? { yaw: -14, tilt: 5, zoom: 1 } : st.boom ? { yaw: 18, tilt: st.peek === 'leaves' ? 50 : 68, zoom: 1 } : { yaw: 0, tilt: [30, 24, 32, 32, 16][st.step - 1], zoom: 1 }
/** 不讓鏡頭跑到桌子底下或牆後面 */
export const fitEye = (st: State, e: Eye): Eye => ({
  yaw: r1(st.step === 6 ? kit.clamp(e.yaw, -55, 55) : (((e.yaw + 180) % 360) + 360) % 360 - 180),
  tilt: r1(st.step === 6 ? kit.clamp(e.tilt, -30, 45) : kit.clamp(e.tilt, 0, 84)),
  zoom: Math.round(kit.clamp(e.zoom, 0.6, 2.5) * 100) / 100,
})

/** 現在在捏哪一個 */
export const working = (st: State): ItemKind => (st.step === 4 ? st.pick : 'leaf')
export const shapeOf = (d: Design, kind: ItemKind): readonly number[] => (kind === 'leaf' ? d.leaf.r : d.decos[kind].r)

/** 裝飾、葉子還可以放哪裡:離現有的東西最遠的方向 */
function freeSpot(d: Design, kind: ItemKind): Spot {
  const same = d.pieces.filter((p) => (kind === 'leaf' ? p.kind === 'leaf' : p.kind !== 'leaf')).map((p) => p.deg).sort((a, b) => a - b)
  if (!same.length) return { deg: 200, depth: 0.5 }
  let best = { gap: -1, deg: 0 }
  same.forEach((a, i) => {
    const gap = i + 1 < same.length ? same[i + 1] - a : same[0] + 360 - a
    if (gap > best.gap) best = { gap, deg: (a + gap / 2) % 360 }
  })
  return { deg: r1(best.deg), depth: [0.35, 0.65, 0.5][same.length % 3] }
}

/** 這個動作要在哪一步做;捏黏土在第 3、4 步都可以 */
function placeOf(st: State, kind: Kind, s: Step): number | null {
  switch (kind) {
    case 'boom': return 1
    case 'peek': return s.peek ? 1 : null
    case 'cut': case 'ring': case 'cord': return 2
    case 'form': case 'leaf': case 'veins': case 'tint': return 3
    case 'pinch': case 'soften': case 'remake': case 'paint': return st.step === 4 ? 4 : 3
    case 'pick': return 4
    case 'put': case 'hold': case 'carry': case 'turn': case 'front': case 'remove': case 'clear': case 'arrange': case 'glue': case 'unglue': case 'brush': return 5
    case 'tug': case 'hang': case 'place': case 'lights': case 'list': return 6
    default: return null
  }
}
/** 這個動作會改掉作品的哪一部分(花圈上的東西各自記在 Piece.mine) */
const partOf = (st: State, kind: Kind): string | null =>
  kind === 'ring' || kind === 'cord' ? kind : kind === 'leaf' || kind === 'veins' ? 'leaf' : ['pinch', 'soften', 'remake', 'paint'].includes(kind) ? working(st) : null

/** 演一個動作。腳本示範時學員可能已經動過手:先回到該在的那一步,學員改過的部分不蓋掉(狀態原樣回傳) */
export function apply(st: State, kind: Kind, s: Step): State {
  if (!s.byHand) {
    const step = placeOf(st, kind, s)
    const at = step === null || step === st.step ? st : act(st, 'go', { go: step })
    const part = partOf(at, kind)
    return part && at.mine.includes(part) ? at : act(at, kind, s)
  }
  const next = act(st, kind, s)
  const part = partOf(st, kind)
  return part && !st.mine.includes(part) ? { ...next, mine: [...st.mine, part] } : next
}

function act(st: State, kind: Kind, s: Step): State {
  const hand = !!s.byHand
  const d = st.design
  const need = (ok: unknown, why: string): void => {
    if (!ok) throw new Error(why)
  }
  const design = (next: Partial<Design>, extra: Partial<State> = {}): State => ({ ...st, ...extra, design: { ...d, ...next }, past: [...st.past.slice(-59), d], future: [] })
  const oneOf = <T,>(v: T, list: readonly T[], what: string): T => {
    need(list.includes(v), `${what} 只能是 ${list.join('、')}`)
    return v
  }
  const flag = (v: unknown, now: boolean, what: string): boolean => {
    need(typeof v === 'boolean', `${what} 要寫 true 或 false`)
    need(v !== now, `${what} 已經是 ${now}`)
    return v as boolean
  }
  const held = (): Piece => {
    const p = (hand ? undefined : d.pieces.find((x) => x.id === st.demo)) ?? d.pieces.find((x) => x.id === st.held)
    if (!p) throw new Error(`${kind}:沒有拿著花圈上的東西(先 hold)`)
    return p
  }
  const loose = (): Piece => {
    const p = held()
    // 示範不搬學員的東西(舞台會略過這一步)
    need(hand || !p.mine, `${kind}:這是學員自己排的`)
    need(!p.glued, `${kind}:已經黏住了,先擦掉膠(unglue)`)
    return p
  }
  const own = hand ? { mine: true as const } : {}
  const swap = (p: Piece): readonly Piece[] => d.pieces.map((x) => (x.id === p.id ? p : x))
  const spot = (v: Spot | undefined, what: string): Spot => {
    if (!v || typeof v.deg !== 'number' || typeof v.depth !== 'number') throw new Error(`${what} 要寫 { deg, depth }`)
    return { ...v, deg: ((v.deg % 360) + 360) % 360, depth: kit.clamp(v.depth) }
  }
  const reshape = (r: readonly number[]): State => {
    const what = working(st)
    return what === 'leaf'
      ? design({ leaf: { ...d.leaf, r } }, st.form === 'vein' || st.form === 'tip' ? {} : { form: 'vein' })
      : design({ decos: { ...d.decos, [what]: { ...d.decos[what], r } } })
  }
  const bench = (): void => need(st.step === 3 || st.step === 4, `${kind}:要在葉片(3)或裝飾(4)這一步才能捏`)

  switch (kind) {
    case 'go': {
      const step = s.go!
      need(Number.isInteger(step) && step >= 1 && step <= 6, 'go 只能是 1 到 6')
      return { ...st, step, boom: false, peek: null, held: null, brush: false, list: false, eye: null }
    }
    case 'boom':
      need(st.step === 1, 'boom:在結構(1)這一步才能拆開')
      return { ...st, boom: flag(s.boom, st.boom, 'boom'), peek: null, eye: null }
    case 'peek':
      if (s.peek === false) return { ...st, peek: null }
      need(st.step === 1, 'peek:在結構(1)這一步才能看分層')
      return { ...st, boom: true, peek: oneOf(s.peek!, LAYERS, 'peek'), eye: st.boom ? st.eye : null }
    case 'cut': {
      need(st.step === 2, 'cut:在底圈(2)這一步才能剪')
      const to = CUTS.indexOf(oneOf(s.cut!, CUTS, 'cut'))
      // 示範可以從任何一格接著演(學員可能按過別的、或拖了時間軸)
      need(!hand || to === 0 || to === CUTS.indexOf(st.cut) + 1, `cut:順序是 ${CUTS.join(' → ')}`)
      return { ...st, cut: s.cut! }
    }
    case 'ring':
      need(st.step === 2, 'ring:在底圈(2)這一步才能修')
      need(s.ring && Object.keys(s.ring).length, 'ring 要寫改哪裡')
      return design({ ring: fitRing(d.ring, s.ring!) })
    case 'form':
      need(st.step === 3, 'form:在葉片(3)這一步')
      return { ...st, form: oneOf(s.form!, FORMS, 'form') }
    case 'leaf':
      need(st.step === 3, 'leaf:在葉片(3)這一步')
      return design({ leaf: { ...d.leaf, kind: oneOf(s.leaf!, LEAF_KINDS, 'leaf'), r: LEAVES[s.leaf!] } }, { form: 'vein' })
    case 'veins':
      need(st.step === 3, 'veins:在葉片(3)這一步')
      return design({ leaf: { ...d.leaf, veins: oneOf(s.veins!, [0, 3, 5], 'veins') } }, { form: 'vein' })
    case 'pinch': {
      bench()
      const p = s.pinch
      if (!p || typeof p.deg !== 'number' || typeof p.by !== 'number') throw new Error('pinch 要寫 { deg, by }')
      return reshape(pinchClay(shapeOf(d, working(st)), p.deg, kit.clamp(p.by, -260, 260), p.finger ?? st.finger))
    }
    case 'finger':
      return { ...st, finger: oneOf(s.finger!, ['tip', 'palm'], 'finger') }
    case 'soften':
      bench()
      return reshape(softenClay(shapeOf(d, working(st))))
    case 'remake': {
      bench()
      const what = working(st)
      return reshape(what === 'leaf' ? LEAVES[d.leaf.kind] : DECOS[what])
    }
    case 'tint':
      return { ...st, tint: oneOf(s.tint!, ['color', 'color2'], 'tint') }
    case 'paint': {
      bench()
      need(typeof s.paint === 'string' && HEX.test(s.paint), 'paint 要寫 #rrggbb')
      const what = working(st)
      return what === 'leaf' ? design({ leaf: { ...d.leaf, [st.tint]: s.paint } }) : design({ decos: { ...d.decos, [what]: { ...d.decos[what], color: s.paint! } } })
    }
    case 'pick':
      need(st.step === 4, 'pick:在裝飾(4)這一步')
      return { ...st, pick: oneOf(s.pick!, DECO_KINDS, 'pick') }
    case 'put': {
      need(st.step === 5, 'put:在組裝(5)這一步才能放上去')
      const what = oneOf<ItemKind>(s.put!, ['leaf', ...DECO_KINDS], 'put')
      need(d.pieces.length < MAX_PIECES, '花圈已經放滿了')
      const at = s.spot ? spot(s.spot, 'spot') : freeSpot(d, what)
      if (!hand) {
        // 學員已經在那裡放了:示範不再疊一個上去
        const there = d.pieces.find((p) => (what === 'bow' ? p.kind === 'bow' : isLeaf(p) === (what === 'leaf') && near(d.ring, p, { kind: what, ...at, rot: 0, size: 1, tone: 0 })))
        if (there) return { ...st, demo: there.id }
      }
      // 前二十六片是底層,之後的疊在上層
      const base = d.pieces.filter((p) => bandOf(p) === 'base').length
      const tone: Piece['tone'] = what !== 'leaf' ? 0 : base >= BASE_LEAVES ? 1 : base % 3 === 2 ? 2 : 0
      const piece: Piece = { id: st.nextId, kind: what, deg: at.deg, depth: at.depth, rot: at.rot ?? (what === 'leaf' ? at.deg + 90 : 0), size: 1, tone, glued: false, ...(hand ? { mine: true as const } : {}) }
      return design({ pieces: stacked([...d.pieces, piece]) }, { nextId: st.nextId + 1, held: piece.id, ...(hand ? { brush: false } : { demo: piece.id }) })
    }
    case 'hold': {
      if (s.hold === false) return { ...st, held: null }
      need(st.step === 5, 'hold:在組裝(5)這一步')
      const p = s.hold === 'last' ? d.pieces.at(-1) : d.pieces.find((x) => x.id === s.hold)
      if (!p) throw new Error('hold:花圈上沒有這一個')
      return { ...st, held: p.id, ...(hand ? {} : { demo: p.id }) }
    }
    case 'carry': {
      const p = loose()
      const at = spot(s.carry, 'carry')
      // 葉子搬到別的方向,跟著圈轉,維持和圈的夾角
      return design({ pieces: swap({ ...p, ...own, deg: at.deg, depth: at.depth, rot: at.rot ?? (p.kind === 'leaf' ? p.rot + at.deg - p.deg : p.rot) }) })
    }
    case 'turn':
      need(typeof s.turn === 'number', 'turn 要寫轉幾度')
      return design({ pieces: swap({ ...loose(), ...own, rot: r1(held().rot + s.turn!) }) })
    case 'front': {
      const p = loose()
      const next = stacked([...d.pieces.filter((x) => x !== p), p])
      need(next.some((x, i) => x !== d.pieces[i]), 'front:已經在最上面')
      return design({ pieces: next })
    }
    case 'remove': {
      const p = held()
      need(hand || !p.mine, 'remove:這是學員自己排的')
      return design({ pieces: d.pieces.filter((x) => x !== p) }, { held: null })
    }
    case 'clear':
      need(st.step === 5 && d.pieces.length, 'clear:花圈上沒有東西')
      return design({ pieces: [] }, { held: null })
    case 'arrange': {
      need(st.step === 5, 'arrange:在組裝(5)這一步')
      const what = oneOf(s.arrange!, ['leaves', 'deco'] as const, 'arrange')
      // 示範時學員已經排得夠多:照他的樣子,不再加
      if (!hand && enough(d, what)) return st
      const add = stock(missing(d, what), st.nextId, false).map((p) => ({ ...p, ...own }))
      // 沒有空位:什麼都不改(按鈕會變淡)
      if (!add.length) return st
      return design({ pieces: stacked([...d.pieces, ...add]) }, { nextId: st.nextId + add.length, held: null })
    }
    case 'glue': {
      need(st.step === 5, 'glue:在組裝(5)這一步')
      const ids = s.glue === 'all' ? d.pieces.map((p) => p.id) : s.glue === 'held' ? [held().id] : s.glue
      need(Array.isArray(ids), 'glue 要寫 "all"、"held" 或編號清單')
      need(d.pieces.some((p) => !p.glued && (ids as number[]).includes(p.id)), 'glue:沒有要上膠的東西')
      return design({ pieces: d.pieces.map((p) => ((ids as number[]).includes(p.id) ? { ...p, glued: true } : p)) })
    }
    case 'unglue': {
      need(st.step === 5, 'unglue:在組裝(5)這一步')
      const only = s.unglue === 'all' ? null : held().id
      need(d.pieces.some((p) => p.glued && (only === null || p.id === only)), 'unglue:沒有上膠的東西')
      return design({ pieces: d.pieces.map((p) => (only === null || p.id === only ? { ...p, glued: false } : p)) })
    }
    case 'brush':
      need(st.step === 5, 'brush:在組裝(5)這一步')
      return { ...st, brush: flag(s.brush, st.brush, 'brush'), held: null }
    case 'cord': {
      need(st.step === 2, 'cord:在底圈(2)這一步')
      const c = { ...d.cord, ...s.cord }
      need(c.type === 'ribbon' || c.type === 'yarn', 'cord.type 只能是 ribbon、yarn')
      need(HEX.test(c.color), 'cord.color 要寫 #rrggbb')
      return design({ cord: { type: c.type, color: c.color, length: kit.clamp(c.length, 80, 280) } })
    }
    case 'tug':
      need(st.step === 6 && !st.hung, 'tug:掛起來之前才拉(第 6 步)')
      return { ...st, eye: null }
    case 'hang':
      need(st.step === 6, 'hang:在完成(6)這一步')
      return { ...st, hung: flag(s.hang, st.hung, 'hang') }
    case 'place':
      need(st.step === 6, 'place:在完成(6)這一步')
      return { ...st, place: oneOf(s.place!, ['door', 'wall', 'night'], 'place') }
    case 'lights':
      need(st.step === 6, 'lights:在完成(6)這一步')
      return { ...st, lights: flag(s.lights, st.lights, 'lights') }
    case 'list':
      need(st.step === 6, 'list:在完成(6)這一步')
      return { ...st, list: flag(s.list, st.list, 'list') }
    case 'look': {
      if (s.look === false) return { ...st, eye: null }
      const e = { ...homeEye(st), ...st.eye, ...s.look }
      need([e.yaw, e.tilt, e.zoom].every(Number.isFinite), 'look 要寫 { yaw, tilt, zoom }')
      return { ...st, eye: fitEye(st, e) }
    }
    case 'undo': {
      const back = st.past.at(-1)
      if (!back) throw new Error('undo:沒有可以復原的')
      return { ...st, design: back, past: st.past.slice(0, -1), future: [d, ...st.future], held: back.pieces.some((p) => p.id === st.held) ? st.held : null }
    }
    case 'redo': {
      const next = st.future[0]
      if (!next) throw new Error('redo:沒有可以重做的')
      return { ...st, design: next, past: [...st.past, d], future: st.future.slice(1), held: next.pieces.some((p) => p.id === st.held) ? st.held : null }
    }
  }
}

/** 按鈕名稱 → 步驟 */
export function stepOf(st: State, name: string): Step | null {
  const at = name.indexOf(':')
  const what = at < 0 ? name : name.slice(0, at)
  const v = at < 0 ? '' : name.slice(at + 1)
  switch (what) {
    case 'go': return { go: Number(v) }
    case 'boom': return { boom: !st.boom }
    case 'layer': return { peek: st.peek === v ? false : (v as Layer) }
    case 'cut': return { cut: v as Cut }
    case 'edge': return { ring: { edge: v as Edge } }
    case 'waves': return { ring: { edge: 'wave', waves: Number(v) } }
    case 'form': return { form: v as Form }
    case 'leaf': return { leaf: v as LeafKind }
    case 'veins': return { veins: Number(v) }
    case 'finger': return { finger: v as Finger }
    case 'tint': return { tint: v as 'color' }
    case 'paint': return { paint: v }
    case 'pick': return { pick: v as DecoKind }
    case 'put': return { put: v as ItemKind }
    case 'turn': return { turn: Number(v) }
    case 'arrange': return { arrange: v as 'leaves' }
    case 'glue': return { glue: v as 'all' }
    case 'unglue': return { unglue: v as 'all' }
    case 'brush': return { brush: !st.brush }
    case 'yarn': return { cord: { type: v as 'yarn' } }
    case 'cord': return { cord: { color: v } }
    case 'length': return { cord: { length: Number(v) } }
    case 'hang': return { hang: !st.hung }
    case 'place': return { place: v as Place }
    case 'lights': return { lights: !st.lights }
    case 'home': return st.eye ? { look: false } : null
    case 'list': return { list: !st.list }
    case 'tug': case 'soften': case 'remake': case 'front': case 'remove': case 'clear': case 'undo': case 'redo': return { [what]: true }
    default: return null
  }
}
/** 現在能不能按:試做一次,做不到就不回應。「do:<JSON 清單>」是用手拖出來的(拉圈、捏黏土、搬東西、轉視角),一次可以有好幾步 */
export function pressSteps(st: State, name: string): Step[] | null {
  try {
    const one = name.startsWith('do:') ? null : stepOf(st, name)
    const steps = name.startsWith('do:') ? (JSON.parse(name.slice(3)) as Step[]).map((x) => ({ ...x, byHand: true as const })) : one ? [{ ...one, byHand: 'button' as const }] : []
    let now = st
    for (const step of steps) {
      const kind = KINDS.find((k) => k in step)
      if (!kind) return null
      now = apply(now, kind, step)
    }
    // 按了也不會有變化的(例如沒有空位可以補):不回應
    return steps.length && now !== st ? steps : null
  } catch {
    return null
  }
}

/** 這個東西在花圈上的倍率 */
export const pieceScale = (p: Pick<Piece, 'kind' | 'size'>): number => SIZE[p.kind].s * p.size

/** 點到花圈上哪一個(最上面的優先) */
export function pieceAt(d: Design, x: number, y: number, pad = 0): Piece | null {
  for (let i = d.pieces.length - 1; i >= 0; i--) {
    const p = d.pieces[i]
    const [px, py] = spotXY(d.ring, p)
    const s = pieceScale(p)
    const r = shapeOf(d, p.kind)
    if (p.kind === 'berry') {
      const c = Math.cos(p.rot * RAD)
      const n = Math.sin(p.rot * RAD)
      if (berrySpots(r).some(([bx, by]) => inside(r, x - px - (bx * c - by * n) * s, y - py - (bx * n + by * c) * s, s, p.rot, pad))) return p
    } else if (inside(r, x - px, y - py, s, p.rot, pad)) return p
  }
  return null
}

/** 一片葉子在花圈上大約多寬 */
export const LEAF_WIDE = 418 * SIZE.leaf.s
/** 爆炸圖裡一片葉子攤開的位置:照原本的順序沿圓周排開、葉尖朝外,彼此不重疊,看得到整片 */
export function fanOut(pieces: readonly Piece[]): Map<number, { x: number; y: number; rot: number; scale: number }> {
  const out = new Map<number, { x: number; y: number; rot: number; scale: number }>()
  for (const band of ['base', 'top'] as const) {
    const row = pieces.filter((p) => bandOf(p) === band).sort((a, b) => a.deg - b.deg)
    const R = band === 'base' ? 480 : 340
    // 每片分到的圓周不夠寬就縮小
    const room = (2 * Math.PI * R) / Math.max(1, row.length)
    row.forEach((p, i) => {
      const deg = row[0].deg + (i * 360) / row.length
      // 角度走最短的路轉過去
      const spin = ((((deg - p.rot) % 360) + 540) % 360) - 180
      out.set(p.id, { x: Math.sin(deg * RAD) * R, y: -Math.cos(deg * RAD) * R, rot: p.rot + spin, scale: Math.min(1, (room * 0.9) / LEAF_WIDE) })
    })
  }
  return out
}

/** 照設計算出來的製作清單 */
export function makeList(d: Design): { name: string; text: string }[] {
  const cm = (n: number): string => (Math.round(n * 10) / 10).toFixed(1)
  const pieces = shownPieces(d)
  const count = (k: ItemKind): number => pieces.filter((p) => p.kind === k).length
  const colorName = (c: string): string => [...GREENS, ...CLAYS, ...CORDS].find(([hex]) => hex === c)?.[1] ?? '自選色'
  const g = d.ring
  const leaves = pieces.filter((p) => p.kind === 'leaf')
  const second = leaves.filter((p) => p.tone === 1).length
  const [lo, hi] = extent(d.leaf.r)
  const out = [
    { name: '紙盤底圈', text: `外徑 ${cm((g.outer * 2) / CM)} 公分,中間挖 ${cm((g.inner * 2) / CM)} 公分${g.edge === 'wave' ? `,外緣 ${g.waves} 個波浪` : ''}` },
    { name: `葉子 ${leaves.length} 片`, text: `長約 ${cm(((hi - lo) * SIZE.leaf.s) / CM)} 公分、厚 3–4 公釐;${colorName(d.leaf.color)} ${leaves.length - second} 片、${colorName(d.leaf.color2)} ${second} 片;每片搓約 ${cm(ballCm('leaf', d.leaf.r))} 公分的球` },
  ]
  for (const k of DECO_KINDS) {
    const n = count(k)
    // 蝴蝶結用緞帶折
    if (n && k === 'bow') out.push({ name: `蝴蝶結 ${n} 個`, text: `${colorName(d.decos.bow.color)}緞帶:一條當尾巴、一條左右折圈,中間用線綁緊,再包一小段緞帶。沒有緞帶就用黏土長條` })
    else if (n) out.push({ name: k === 'berry' ? `紅果 ${n} 簇` : `${ITEM_NAMES[k]} ${n} 個`, text: `${colorName(d.decos[k].color)};${k === 'berry' ? `${n * 3} 顆,` : ''}每${k === 'berry' ? '顆' : '個'}搓約 ${cm(ballCm(k, d.decos[k].r))} 公分的球` })
  }
  out.push({ name: '掛繩', text: `${colorName(d.cord.color)}${d.cord.type === 'ribbon' ? '緞帶' : '毛線'},剪約 ${Math.round((2 * (d.cord.length + HOLE_IN + HOLE_X)) / CM + 12)} 公分長,穿過背面兩個洞,兩頭打死結` })
  return out
}
/** 形狀最上到最下(編輯台座標) */
const extent = (r: readonly number[]): [number, number] => {
  const ys = r.map((v, i) => -Math.cos((i / N) * 2 * Math.PI) * v)
  return [Math.min(...ys), Math.max(...ys)]
}

/** 兩個形狀之間(動畫用);黏土量跟著補 */
export const mixShape = (a: readonly number[], b: readonly number[], p: number): readonly number[] =>
  p >= 1 || a === b ? b : p <= 0 ? a : keepClay(a.map((v, i) => kit.lerp(v, b[i], p)), kit.lerp(clayArea(a), clayArea(b), p))
