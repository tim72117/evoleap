// print3d-design 的設計規則:每種形狀有哪些滑桿、停在哪些值,以及狀態怎麼推算。純函式,不碰畫面。
// 幾何在 shapes/mesh.ts(和研發基地的繪圖工具共用)。
import { DEFAULTS, type ShapeKind, type ShapeParams } from '../../../shapes/mesh'
import type { CommonStepFields, ScriptStep } from '../../types'
import { parseWork } from './files'

export const SHAPES = ['box', 'prism', 'cone', 'sphere', 'vase', 'twist', 'star'] as const satisfies readonly ShapeKind[]
export const SHAPE_NAMES: Record<ShapeKind, string> = { box: '方塊', prism: '多邊形柱', cone: '錐台', sphere: '球', vase: '花瓶', twist: '扭轉柱', star: '星星柱' }

export type Key = 'width' | 'depth' | 'height' | 'radius' | 'sides' | 'taper' | 'wave' | 'waves' | 'twist' | 'inner' | 'wall' | 'scale'
export type Slider = { key: Key; label: string; min: number; max: number; step: number }

const s = (key: Key, label: string, min: number, max: number, step: number): Slider => ({ key, label, min, max, step })
/** 各形狀的滑桿;值只能停在 min 起每 step 一格 */
export const SLIDERS: Record<ShapeKind, Slider[]> = {
  box: [s('width', '寬', 5, 80, 5), s('depth', '深', 5, 80, 5), s('height', '高', 5, 80, 5)],
  prism: [s('sides', '邊數', 3, 32, 1), s('radius', '半徑', 5, 40, 5), s('height', '高', 5, 80, 5)],
  cone: [s('sides', '邊數', 3, 32, 1), s('radius', '底半徑', 5, 40, 5), s('taper', '頂部大小', 0.2, 1.6, 0.2), s('height', '高', 5, 80, 5)],
  sphere: [s('radius', '半徑', 5, 40, 5), s('height', '高', 5, 80, 5)],
  vase: [s('radius', '底半徑', 10, 40, 5), s('height', '高', 10, 100, 5), s('taper', '頂部大小', 0.4, 1.6, 0.2), s('wave', '波浪大小', 0, 10, 1), s('waves', '波浪幾圈', 0, 5, 0.5)],
  twist: [s('sides', '邊數', 3, 12, 1), s('radius', '半徑', 5, 40, 5), s('height', '高', 10, 100, 5), s('twist', '扭轉', 0, 360, 30)],
  star: [s('sides', '尖角數', 3, 12, 1), s('radius', '半徑', 5, 40, 5), s('inner', '內圈大小', 0.2, 0.9, 0.1), s('height', '高', 5, 80, 5), s('twist', '扭轉', 0, 360, 30)],
}
export const WALL = s('wall', '壁厚', 1, 5, 0.5)
export const SCALE = s('scale', '整體縮放', 0.5, 2, 0.25)
/** 打開挖空時的預設壁厚 mm */
const FIRST_WALL = 2
export const PITCH_LIMIT = [0, 90] as const

/** 視角按鈕:立體、上面、前面、側面(右側) */
export const VIEWS = {
  iso: { label: '立體', yaw: 35, pitch: 28 },
  top: { label: '上面', yaw: 0, pitch: 90 },
  front: { label: '前面', yaw: 0, pitch: 0 },
  side: { label: '側面', yaw: -90, pitch: 0 },
} as const
export type ViewName = keyof typeof VIEWS
export const VIEW_NAMES = Object.keys(VIEWS) as ViewName[]

/** 轉到 to 最近的那一圈(不要繞遠路) */
const nearest = (from: number, to: number) => from + ((((to - from) % 360) + 540) % 360) - 180

/** 現在正好是哪個視角;不是任何一個回傳 null */
export const viewOf = (yaw: number, pitch: number): ViewName | null =>
  VIEW_NAMES.find((n) => Math.abs(nearest(yaw, VIEWS[n].yaw) - yaw) < 1e-6 && Math.abs(VIEWS[n].pitch - pitch) < 1e-6) ?? null

const MM: Key[] = ['width', 'depth', 'height', 'radius', 'wave', 'wall']
/** 滑桿旁邊的數字 */
export const valueText = (key: Key, v: number): string => {
  const n = +v.toFixed(2)
  if (key === 'scale' || key === 'taper' || key === 'inner') return `${Math.round(v * 100)}%`
  if (key === 'twist') return `${Math.round(v)}°`
  return MM.includes(key) ? `${n} mm` : `${n}`
}

/** 停在最近的一格 */
const snap = (v: number, r: Slider) => +(r.min + Math.round((Math.min(r.max, Math.max(r.min, v)) - r.min) / r.step) * r.step).toFixed(4)

export type DesignProps = Partial<Record<Key, number>> & {
  /** 一開始的形狀(預設 box) */
  shape?: ShapeKind
  /** 面板上可以選的形狀(預設全部) */
  shapes?: ShapeKind[]
  /** 一開始的視角:iso(立體,預設)、top、front、side;或直接寫角度 yaw、pitch */
  view?: ViewName
  yaw?: number
  pitch?: number
  /** 一開始就開線框 */
  wire?: boolean
}

export type DesignState = {
  p: ShapeParams
  /** 登場時的設計(reset 回到這裡) */
  first: ShapeParams
  shapes: readonly ShapeKind[]
  /** 上次挖空的壁厚:關掉再打開時沿用 */
  wall: number
  past: ShapeParams[]
  future: ShapeParams[]
  /** 正在拖的那一次滑桿(同一次拖曳只留一步復原) */
  drag: string | null
  yaw: number
  pitch: number
  wire: boolean
}

export const KINDS = ['shape', 'adjust', 'hollow', 'undo', 'redo', 'reset', 'turn', 'tilt', 'view', 'wire', 'restore'] as const
export type Kind = (typeof KINDS)[number]
export type Step = CommonStepFields & {
  shape?: ShapeKind
  adjust?: Partial<Record<Key, number>>
  /** 和上一步同一個 gesture 的 adjust 併成一步復原(滑桿拖曳用,腳本不用寫) */
  gesture?: string
  hollow?: boolean
  undo?: boolean
  redo?: boolean
  reset?: boolean
  turn?: number
  tilt?: number
  view?: ViewName
  wire?: boolean
  /** 讀回作品檔(內容同 workData) */
  restore?: Record<string, unknown>
}

export const sliderOf = (kind: ShapeKind, key: string): Slider | null => (key === 'wall' ? WALL : key === 'scale' ? SCALE : (SLIDERS[kind].find((r) => r.key === key) ?? null))

/** 這個形狀可以設定這個值嗎;不行就丟錯 */
function checked(kind: ShapeKind, key: string, value: number): number {
  const r = sliderOf(kind, key)
  if (!r) throw new Error(`${SHAPE_NAMES[kind]}沒有「${key}」,可以調整:${[...SLIDERS[kind].map((x) => x.key), 'wall', 'scale'].join('、')}`)
  if (key === 'wall' && value === 0) return 0
  if (!(value >= r.min && value <= r.max) || Math.abs(snap(value, r) - value) > 1e-6) throw new Error(`${key} 要在 ${r.min} 到 ${r.max}、每格 ${r.step}${key === 'wall' ? '(0 是實心)' : ''},現在是 ${value}`)
  return snap(value, r)
}

/** 換形狀:新形狀的滑桿放不下的值,移到最近的一格 */
function reshape(p: ShapeParams, kind: ShapeKind): ShapeParams {
  const next = { ...p, kind }
  for (const r of SLIDERS[kind]) next[r.key] = snap(next[r.key], r)
  return next
}

const same = (a: ShapeParams, b: ShapeParams) => (Object.keys(a) as (keyof ShapeParams)[]).every((k) => a[k] === b[k])

const finite = (v: number, name: string) => {
  if (!Number.isFinite(v)) throw new Error(`${name} 要是數字(度)`)
  return v
}
const pitchOk = (v: number) => {
  if (!(v >= PITCH_LIMIT[0] && v <= PITCH_LIMIT[1])) throw new Error(`俯角要在 ${PITCH_LIMIT[0]} 到 ${PITCH_LIMIT[1]} 度之間(現在是 ${v})`)
  return v
}

const viewName = (v: unknown): ViewName => {
  if (!VIEW_NAMES.includes(v as ViewName)) throw new Error(`view 要是 ${VIEW_NAMES.join('、')}`)
  return v as ViewName
}

export function initState(props: DesignProps): DesignState {
  const shapes = props.shapes ?? SHAPES
  const kind = props.shape ?? shapes[0]
  for (const k of [...shapes, kind]) if (!SHAPES.includes(k)) throw new Error(`形狀要是 ${SHAPES.join('、')}`)
  const p = reshape({ ...DEFAULTS }, kind)
  for (const r of [...SLIDERS[kind], WALL, SCALE]) {
    const v = props[r.key]
    if (v !== undefined) p[r.key] = checked(kind, r.key, v)
  }
  const at = VIEWS[viewName(props.view ?? 'iso')]
  return { p, first: p, shapes, wall: p.wall || FIRST_WALL, past: [], future: [], drag: null, yaw: finite(props.yaw ?? at.yaw, 'yaw'), pitch: pitchOk(props.pitch ?? at.pitch), wire: !!props.wire }
}

/** 設計改成 p:記一步復原(沒有變就不記) */
function edit(st: DesignState, p: ShapeParams, drag: string | null = null): DesignState {
  if (same(st.p, p)) return st
  const merged = drag !== null && drag === st.drag
  return { ...st, p, wall: p.wall || st.wall, drag, future: [], past: merged ? st.past : [...st.past.slice(-49), st.p] }
}

/** 存進作品檔的內容 */
export const workData = (st: DesignState) => ({ shape: st.p, wall: st.wall, yaw: st.yaw, pitch: st.pitch, wire: st.wire })

/**
 * 作品檔的內容 → 狀態。缺的用預設,超出範圍的夾回最近的一格;clamped 表示有改過值。
 * 讀回是一次編輯,可以復原。
 */
export function restore(st: DesignState, data: Record<string, unknown>): { state: DesignState; clamped: boolean } {
  const raw = (data.shape && typeof data.shape === 'object' ? data.shape : {}) as Record<string, unknown>
  if (!SHAPES.includes(raw.kind as ShapeKind)) throw new Error('這個作品檔的形狀認不得，打不開。')
  const kind = raw.kind as ShapeKind
  let clamped = false
  const number = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)
  const p: ShapeParams = { ...DEFAULTS, kind }
  for (const key of Object.keys(DEFAULTS) as (keyof ShapeParams)[]) {
    if (key !== 'kind') p[key] = Math.min(400, Math.max(0, number(raw[key], DEFAULTS[key])))
  }
  for (const r of [...SLIDERS[kind], SCALE, WALL]) {
    const v = raw[r.key]
    // 壁厚沒寫或是 0 就是實心,不能夾成最薄的挖空
    const fixed = r.key === 'wall' && !(typeof v === 'number' && v > 0) ? 0 : snap(number(v, p[r.key]), r)
    if (typeof v !== 'number' || Math.abs(fixed - v) > 1e-6) clamped = true
    p[r.key] = fixed
  }
  const wall = p.wall || snap(number(data.wall, FIRST_WALL), WALL)
  const next = edit(st, p)
  const pitch = Math.min(PITCH_LIMIT[1], Math.max(PITCH_LIMIT[0], number(data.pitch, st.pitch)))
  return { state: { ...next, wall, drag: null, yaw: number(data.yaw, st.yaw) % 360, pitch, wire: data.wire === true }, clamped }
}

/** 讀到的檔案文字 → 要送出的步驟名稱與提示(壞檔丟中文錯誤) */
export function openWork(st: DesignState, text: string): { press: string; message: string } {
  const data = parseWork(text, 'design')
  const { clamped } = restore(st, data)
  return { press: `restore:${JSON.stringify(data)}`, message: clamped ? '讀回來了；有些數值超出範圍，已經調回可以用的值。' : '讀回你的作品了。' }
}

export function applyStep(st: DesignState, kind: Kind, step: Step): DesignState {
  if (kind === 'restore') return restore(st, step.restore ?? {}).state
  if (kind === 'turn') return { ...st, yaw: finite(st.yaw + Number(step.turn), 'turn') }
  if (kind === 'tilt') return { ...st, pitch: pitchOk(st.pitch + Number(step.tilt)) }
  if (kind === 'view') {
    const at = VIEWS[viewName(step.view)]
    return { ...st, yaw: nearest(st.yaw, at.yaw), pitch: at.pitch }
  }
  if (kind === 'wire') return { ...st, wire: step.wire !== false }
  if (kind === 'shape') {
    if (!SHAPES.includes(step.shape as ShapeKind)) throw new Error(`shape 要是 ${SHAPES.join('、')}`)
    return edit(st, reshape(st.p, step.shape as ShapeKind))
  }
  if (kind === 'adjust') {
    const entries = Object.entries(step.adjust ?? {})
    if (!entries.length) throw new Error('adjust 要寫改哪個尺寸,例如 { "height": 40 }')
    const p = { ...st.p }
    for (const [key, v] of entries) p[key as Key] = checked(st.p.kind, key, Number(v))
    return edit(st, p, step.gesture ?? null)
  }
  if (kind === 'hollow') return edit(st, { ...st.p, wall: step.hollow === false ? 0 : st.p.wall || st.wall })
  if (kind === 'reset') return edit(st, st.first)
  const [from, to] = kind === 'undo' ? [st.past, st.future] : [st.future, st.past]
  if (!from.length) throw new Error(kind === 'undo' ? '沒有可以復原的步驟' : '沒有可以重做的步驟')
  const rest = from.slice(0, -1)
  const pushed = [...to, st.p]
  const p = from[from.length - 1]
  return { ...st, p, wall: p.wall || st.wall, drag: null, past: kind === 'undo' ? rest : pushed, future: kind === 'undo' ? pushed : rest }
}

/** 學員點了 name(data-t)時要演的步驟;不能點回傳 null */
export function pressSteps(st: DesignState, name: string): ScriptStep[] | null {
  const one = (step: Step) => [step as ScriptStep]
  if (name.startsWith('restore:')) {
    try {
      const data = JSON.parse(name.slice(8)) as Record<string, unknown>
      restore(st, data)
      return one({ restore: data })
    } catch {
      return null
    }
  }
  if (name.startsWith('shape:')) {
    const kind = name.slice(6) as ShapeKind
    return st.shapes.includes(kind) && kind !== st.p.kind ? one({ shape: kind }) : null
  }
  if (name.startsWith('set:')) {
    // set:<欄位>=<值>#<第幾次拖曳>
    const [, key, value, drag] = /^set:(\w+)=([\d.]+)#(\d+)$/.exec(name) ?? []
    if (!key || !sliderOf(st.p.kind, key) || st.p[key as Key] === Number(value)) return null
    return one({ adjust: { [key]: Number(value) }, gesture: `${key}#${drag}`, ms: 200 })
  }
  if (name.startsWith('view:')) {
    const view = name.slice(5) as ViewName
    return VIEW_NAMES.includes(view) ? one({ view }) : null
  }
  if (name === 'wire') return one({ wire: !st.wire })
  if (name === 'hollow') return one({ hollow: !st.p.wall })
  if (name === 'undo') return st.past.length ? one({ undo: true }) : null
  if (name === 'redo') return st.future.length ? one({ redo: true }) : null
  if (name === 'reset') return same(st.p, st.first) ? null : one({ reset: true })
  return null
}
