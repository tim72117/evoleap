// 泥灘的狀態與規則(純函式)。位置都是工作區的比例座標(0–1),直式、橫式共用。
import type { ScriptStep } from '../../types'

/** 胎生苗可以插的位置(根部);右上角留給保留區 */
export const SLOTS: readonly (readonly [number, number])[] = [
  [0.22, 0.56], [0.53, 0.7], [0.82, 0.74], [0.1, 0.76], [0.39, 0.52], [0.66, 0.88],
  [0.31, 0.72], [0.9, 0.62], [0.18, 0.91], [0.5, 0.88], [0.09, 0.57], [0.74, 0.69],
  [0.42, 0.69], [0.61, 0.54], [0.93, 0.87], [0.34, 0.9], [0.17, 0.43], [0.64, 0.72],
  [0.78, 0.91], [0.49, 0.45], [0.06, 0.9], [0.32, 0.42], [0.84, 0.55], [0.22, 0.74],
]
export const MAX = SLOTS.length
/** 到這個株數,招潮蟹就一隻也不剩 */
export const FULL = 16
export const CRABS = 8
/** 每次漲潮帶來幾株 */
export const TIDE = 3

export const KINDS = ['drop', 'grow', 'pull', 'clear', 'tug', 'keep', 'tide', 'again'] as const
export type Kind = (typeof KINDS)[number]
export type Step = {
  drop?: number
  grow?: number
  /** 位置編號;true = 最前面那一株 */
  pull?: number | true
  clear?: number
  tug?: number
  keep?: boolean
  tide?: boolean
  again?: boolean
  ms?: number
}
export type MudProps = { seeds?: number }
export type Note = '' | 'pulled' | 'tug' | 'keep' | 'tide'
export type MudState = {
  /** 長著小苗的位置 */
  seeds: number[]
  /** 拔過、還留著坑的位置 */
  holes: number[]
  pulled: number
  note: Note
  /** 最後一次拉一下沒拔起來的位置 */
  tugged: number | null
  start: number
}

export const crabsOf = (count: number): number => Math.round(CRABS * (1 - Math.min(count, FULL) / FULL))
/** 泥灘恢復的程度 0–1 */
export const openness = (count: number): number => 1 - Math.min(count, FULL) / FULL

const countOk = (v: unknown, name: string): number => {
  const n = Number(v)
  if (!Number.isInteger(n) || n < 0 || n > MAX) throw new Error(`${name} 要是 0 到 ${MAX} 的整數,現在是 ${v}`)
  return n
}

function add(st: MudState, n: number): MudState {
  const free = SLOTS.map((_, i) => i).filter((i) => !st.seeds.includes(i)).slice(0, n)
  return { ...st, seeds: [...st.seeds, ...free], holes: st.holes.filter((i) => !free.includes(i)) }
}

/** 最前面(畫面最下方)的那一株 */
const front = (seeds: number[]): number => seeds.reduce((a, b) => (SLOTS[b][1] > SLOTS[a][1] ? b : a))

function pull(st: MudState, id: number): MudState {
  return { ...st, seeds: st.seeds.filter((i) => i !== id), holes: [...st.holes, id], pulled: st.pulled + 1, note: 'pulled' }
}

const has = (st: MudState, v: unknown): number => {
  const id = Number(v)
  if (!st.seeds.includes(id)) throw new Error(`位置 ${v} 沒有小苗`)
  return id
}

export function initState(props: MudProps): MudState {
  const start = countOk(props.seeds ?? 0, 'seeds')
  return add({ seeds: [], holes: [], pulled: 0, note: '', tugged: null, start }, start)
}

export function applyStep(st: MudState, kind: Kind, step: Step): MudState {
  switch (kind) {
    case 'drop':
      return { ...add(st, countOk(step.drop, 'drop')), note: '' }
    case 'grow':
      return { ...add(st, countOk(step.grow, 'grow')), note: '' }
    case 'pull':
      if (!st.seeds.length) throw new Error('泥灘上沒有小苗可以拔')
      return pull(st, step.pull === true ? front(st.seeds) : has(st, step.pull))
    case 'clear': {
      let next = st
      for (let n = countOk(step.clear, 'clear'); n > 0 && next.seeds.length; n--) next = pull(next, front(next.seeds))
      return next
    }
    case 'tug':
      return { ...st, note: 'tug', tugged: has(st, step.tug) }
    case 'keep':
      return { ...st, note: 'keep' }
    case 'tide':
      return { ...add(st, TIDE), note: 'tide' }
    case 'again':
      return initState({ seeds: st.start })
  }
}

const TIPS = ['啵！整株拔起來了', '陽光照到泥地了', '胎生苗會漂走生根，要持續清', '招潮蟹喜歡開闊的泥地']

export function messageOf(st: MudState): string {
  if (st.note === 'keep') return '這裡是保留的紅樹林，不能拔'
  if (st.note === 'tug') return '泥巴吸住了，再往上拉高一點'
  if (st.note === 'tide') return '潮水帶來新的胎生苗'
  if (st.note === 'pulled') return TIPS[(st.pulled - 1) % TIPS.length]
  return st.seeds.length ? '按住小苗，往上拖' : '開闊的泥灘'
}

/** 學員做了 target 這個操作時要演的步驟;不能做回傳 null */
export function pressSteps(st: MudState, target: string): ScriptStep[] | null {
  const one = (step: Step) => [step as ScriptStep]
  const [what, arg] = target.split(':')
  const id = Number(arg)
  switch (what) {
    case 'pull':
      return st.seeds.includes(id) ? one({ pull: id }) : null
    case 'tug':
      return st.seeds.includes(id) ? one({ tug: id }) : null
    case 'keep':
      return one({ keep: true })
    case 'tide':
      return st.seeds.length < MAX ? one({ tide: true }) : null
    case 'again':
      return one({ again: true })
  }
  return null
}
