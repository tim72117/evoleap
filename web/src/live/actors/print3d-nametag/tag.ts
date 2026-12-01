// print3d-nametag 的規則與狀態:名牌吊飾的尺寸、檢查(模擬)、切片層數、估計時間、列印與取件的順序。純函式,不碰畫面。
import { printSeconds } from '../../../shapes/mesh'
import type { CommonStepFields, ScriptStep } from '../../types'
import { fileName, readFile, upsert, type SavedFile } from './folder'

export const MODES = ['make', 'check', 'slice', 'print', 'pickup'] as const
export type Mode = (typeof MODES)[number]
export const MODE_NAMES: Record<Mode, string> = { make: '做吊牌', check: '檢查', slice: '切片', print: '列印', pickup: '取件' }
export const TAGS = ['rect', 'round', 'circle'] as const
export type TagShape = (typeof TAGS)[number]
export const TAG_NAMES: Record<TagShape, string> = { rect: '長方', round: '圓角', circle: '圓' }
export const SIDES = ['left', 'top'] as const
export type Side = (typeof SIDES)[number]
export const SIDE_NAMES: Record<Side, string> = { left: '左邊', top: '上面' }

/** 底板厚、字凸出的高、每層厚、掛繩孔半徑(mm) */
export const BASE = 3
export const RAISE = 1.6
export const LAYER = 0.2
export const HOLE_R = 2
export const LAYERS = Math.round((BASE + RAISE) / LAYER)
const BASE_LAYERS = Math.round(BASE / LAYER)
/** 模擬的檢查門檻 */
export const STROKE_MIN = 0.7
export const EDGE_MIN = 2
/** 中文最多幾個字、英數最多幾個 */
export const MAX_WIDE = 3
export const MAX_NARROW = 8
/** 熱床降溫的幾個階段;低於 SAFE 才能拿 */
export const TEMPS = [60, 45, 35, 28] as const
export const SAFE = 30

export type Range = { min: number; max: number; step: number }
export const RANGES = { size: { min: 4, max: 12, step: 1 }, inset: { min: 0.5, max: 6, step: 0.5 }, layer: { min: 1, max: LAYERS, step: 1 } } as const

export const isWide = (c: string): boolean => c.codePointAt(0)! > 0x2e7f
const anyWide = (name: string) => [...name].some(isWide)
export const limitOf = (name: string): number => (anyWide(name) ? MAX_WIDE : MAX_NARROW)
/** 打太多字時切掉後面的 */
export const clip = (name: string): string => [...name].slice(0, limitOf(name)).join('')
/** 每個字佔幾個「字的大小」寬 */
export const advance = (c: string): number => (isWide(c) ? 1.05 : 0.68)

export type Design = { name: string; tag: TagShape; size: number; side: Side; inset: number }

export type Layout = {
  /** 吊牌的寬、深 mm(圓形兩者相同) */
  width: number
  depth: number
  hole: [number, number]
  /** 名字中心與寬度 mm */
  text: [number, number]
  textWidth: number
}

/** 吊牌跟著字數、字的大小、孔的位置長大,字和孔不會疊在一起 */
export function layoutOf({ name, tag, size, side, inset }: Design): Layout {
  const textWidth = name ? [...name].reduce((w, c) => w + advance(c) * size, 0) : size * 2
  const pad = 3
  const zone = inset + HOLE_R * 2 + 1.5
  const left = side === 'left'
  let width: number
  let depth: number
  if (tag === 'circle') {
    const corner = left ? Math.hypot((zone + textWidth) / 2, size / 2) : Math.hypot(textWidth / 2, (zone + size) / 2)
    width = depth = Math.max(28, corner * 2 + 3, (left ? textWidth : size) + zone + 1)
  } else {
    width = Math.max(24, left ? zone + textWidth + pad : textWidth + pad * 2)
    depth = Math.max(16, left ? size + pad * 2 : zone + size + pad)
  }
  const shift = tag === 'circle' ? zone / 2 : (zone - pad) / 2
  return {
    width,
    depth,
    hole: left ? [-width / 2 + inset + HOLE_R, 0] : [0, depth / 2 - inset - HOLE_R],
    text: left ? [shift, 0] : [0, -shift],
    textWidth,
  }
}

export type Check = { ok: boolean; message: string }
/** 模擬的檢查:字的筆畫太細、孔太靠邊 */
export function checksOf({ name, size, inset }: Design): { text: Check; hole: Check } {
  const stroke = size * (anyWide(name) ? 0.09 : 0.14)
  const text = !name
    ? { ok: false, message: '還沒打名字。' }
    : stroke < STROKE_MIN
      ? { ok: false, message: `筆畫大約 ${stroke.toFixed(1)} mm，太細會印不清楚：把字調大。` }
      : { ok: true, message: `筆畫大約 ${stroke.toFixed(1)} mm，看得清楚。` }
  const hole = inset < EDGE_MIN ? { ok: false, message: `孔離邊只有 ${inset} mm，一拉就斷：把孔往裡面移。` } : { ok: true, message: `孔離邊 ${inset} mm，夠牢固。` }
  return { text, hole }
}

/** 估計的列印分鐘數(粗估:塑料體積 ÷ 擠出速度,再加每層幾秒) */
export function minutesOf(d: Design): number {
  const { width, depth, textWidth } = layoutOf(d)
  const outline = d.tag === 'circle' ? (Math.PI * width ** 2) / 4 : width * depth
  const volume = (outline - Math.PI * HOLE_R ** 2) * BASE + (d.name ? textWidth * d.size * 0.4 * RAISE : 0)
  return Math.max(1, Math.round((printSeconds(volume) + LAYERS * 8) / 60))
}

export const layerKind = (layer: number): string => (layer <= BASE_LAYERS ? '這一層是底板' : '這一層只印名字')

export type TagProps = Partial<Design> & { mode?: Mode; layer?: number; yaw?: number; pitch?: number }
export type TagState = Design & {
  mode: Mode
  /** 切片看到第幾層 */
  layer: number
  /** 列印三步:裝好料、選好檔、印好了 */
  loaded: boolean
  filed: boolean
  printed: boolean
  /** 熱床降到第幾個溫度(TEMPS) */
  cooled: number
  /** 太燙時想拿:提醒一次 */
  tooHot: boolean
  taken: boolean
  /** 腳本存進虛擬檔案夾的檔 */
  files: SavedFile[]
  /** 檔案夾畫面:關著、打檔名、剛存好、等著選檔 */
  folder: '' | 'save' | 'saved' | 'open'
  /** 剛存的、列印時選的檔名 */
  saved: string
  picked: string
  yaw: number
  pitch: number
}

export const VIEWS = { iso: { label: '立體', yaw: 20, pitch: 45 }, top: { label: '上面', yaw: 0, pitch: 90 } } as const
export type ViewName = keyof typeof VIEWS
export const PITCH_LIMIT = [12, 90] as const

export const KINDS = ['mode', 'name', 'tag', 'size', 'hole', 'inset', 'layer', 'load', 'file', 'start', 'again', 'cool', 'take', 'view', 'turn', 'tilt', 'naming', 'save', 'browse', 'close'] as const
export type Kind = (typeof KINDS)[number]
export type Step = CommonStepFields & {
  mode?: Mode
  name?: string
  tag?: TagShape
  size?: number
  hole?: Side
  inset?: number
  layer?: number | 'all'
  load?: boolean
  file?: boolean
  start?: boolean
  again?: boolean
  cool?: boolean | 'all'
  take?: boolean
  view?: ViewName
  turn?: number
  tilt?: number
  /** 打開存檔視窗打檔名、存檔(字串是檔名,true 用預設檔名)、打開檔案夾選檔、關掉檔案夾 */
  naming?: boolean
  save?: boolean | string
  browse?: boolean
  close?: boolean
  /** 和 file 一起:選到的檔案裡的設計,印的就是檔案裡的設計 */
  design?: Record<string, unknown>
}

const oneOf = <T extends string>(v: unknown, list: readonly T[], name: string): T => {
  if (!list.includes(v as T)) throw new Error(`${name} 要是 ${list.join('、')}`)
  return v as T
}
const inRange = (v: unknown, r: Range, name: string): number => {
  const n = Number(v)
  const k = (n - r.min) / r.step
  if (!(n >= r.min && n <= r.max) || Math.abs(k - Math.round(k)) > 1e-6) throw new Error(`${name} 要在 ${r.min} 到 ${r.max}、每格 ${r.step},現在是 ${v}`)
  return n
}
const nameOk = (v: unknown): string => {
  const name = String(v ?? '').trim()
  if ([...name].length > limitOf(name)) throw new Error(`名字「${name}」太長:中文最多 ${MAX_WIDE} 個字,英數最多 ${MAX_NARROW} 個`)
  return name
}
const angle = (v: number, name: string) => {
  if (!Number.isFinite(v)) throw new Error(`${name} 要是數字(度)`)
  return v
}
const pitchOk = (v: number) => {
  if (!(v >= PITCH_LIMIT[0] && v <= PITCH_LIMIT[1])) throw new Error(`俯角要在 ${PITCH_LIMIT[0]} 到 ${PITCH_LIMIT[1]} 度之間(現在是 ${v})`)
  return v
}

export function initState(props: TagProps): TagState {
  return {
    mode: oneOf(props.mode ?? 'make', MODES, 'mode'),
    name: nameOk(props.name),
    tag: oneOf(props.tag ?? 'round', TAGS, 'tag'),
    size: inRange(props.size ?? 8, RANGES.size, 'size'),
    side: oneOf(props.side ?? 'left', SIDES, 'side'),
    inset: inRange(props.inset ?? 2.5, RANGES.inset, 'inset'),
    layer: inRange(props.layer ?? 1, RANGES.layer, 'layer'),
    loaded: false,
    filed: false,
    printed: false,
    cooled: 0,
    tooHot: false,
    taken: false,
    files: [],
    folder: '',
    saved: '',
    picked: '',
    yaw: angle(props.yaw ?? VIEWS.iso.yaw, 'yaw'),
    pitch: pitchOk(props.pitch ?? VIEWS.iso.pitch),
  }
}

/** 存下來的內容 → 設計。缺的用預設,超出範圍的夾回合法值 */
export function readDesign(data: Record<string, unknown>): { design: Design; clamped: boolean } {
  if (typeof data.name !== 'string') throw new Error('這個檔案裡沒有吊牌的資料，打不開。')
  const base = initState({})
  let clamped = false
  const fix = <T>(v: unknown, fixed: T): T => {
    if (v !== fixed) clamped = true
    return fixed
  }
  const pick = <T extends string>(v: unknown, list: readonly T[], fallback: T) => fix(v, list.includes(v as T) ? (v as T) : fallback)
  const snap = (v: unknown, r: Range, fallback: number) => {
    const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback
    return fix(v, r.min + Math.round((Math.min(r.max, Math.max(r.min, n)) - r.min) / r.step) * r.step)
  }
  const design: Design = {
    name: fix(data.name, clip(data.name.trim()).trim()),
    tag: pick(data.tag, TAGS, base.tag),
    size: snap(data.size, RANGES.size, base.size),
    side: pick(data.side, SIDES, base.side),
    inset: snap(data.inset, RANGES.inset, base.inset),
  }
  return { design, clamped }
}

/** 改了設計:之前選的檔和印好的東西都不算了 */
function redesign(st: TagState, change: Partial<Design>): TagState {
  if ((Object.keys(change) as (keyof Design)[]).every((k) => st[k] === change[k])) return st
  return { ...st, ...change, folder: '', filed: false, printed: false, cooled: 0, tooHot: false, taken: false }
}

export function applyStep(st: TagState, kind: Kind, step: Step): TagState {
  switch (kind) {
    case 'mode':
      return { ...st, mode: oneOf(step.mode, MODES, 'mode'), tooHot: false, folder: '' }
    case 'name':
      return redesign(st, { name: nameOk(step.name) })
    case 'tag':
      return redesign(st, { tag: oneOf(step.tag, TAGS, 'tag') })
    case 'size':
      return redesign(st, { size: inRange(step.size, RANGES.size, 'size') })
    case 'hole':
      return redesign(st, { side: oneOf(step.hole, SIDES, 'hole') })
    case 'inset':
      return redesign(st, { inset: inRange(step.inset, RANGES.inset, 'inset') })
    case 'layer':
      return { ...st, layer: step.layer === 'all' ? LAYERS : inRange(step.layer, RANGES.layer, 'layer') }
    case 'load':
      return { ...st, loaded: true }
    case 'file':
      if (!st.loaded) throw new Error('要先裝料(load)才能選檔')
      {
        // 腳本沒指定是哪個檔:示範剛存的那個;一個都沒存過就沿用目前的設計
        const chosen = step.design ? readFile(step.design) : st.files.find((f) => f.file === st.saved)
        if (!chosen) return { ...st, folder: '', filed: true, picked: fileName('', st) }
        const { file, ...design } = chosen
        return { ...st, ...design, folder: '', picked: file, filed: true, printed: false, cooled: 0, tooHot: false, taken: false }
      }
    case 'naming':
      return { ...st, folder: 'save' }
    case 'save': {
      const { name, tag, size, side, inset } = st
      const file = fileName(typeof step.save === 'string' ? step.save : '', st)
      return { ...st, files: upsert(st.files, { name, tag, size, side, inset, file }), folder: 'saved', saved: file }
    }
    case 'browse':
      if (!st.loaded) throw new Error('要先裝料(load)才能打開檔案夾選檔')
      return { ...st, folder: 'open' }
    case 'close':
      return { ...st, folder: '' }
    case 'start':
      if (!st.loaded || !st.filed) throw new Error('要先裝料(load)、選檔(file)才能開始')
      if (st.printed) throw new Error('已經印好了;要重印先 again')
      return { ...st, folder: '', printed: true, cooled: 0, taken: false }
    case 'again':
      return { ...st, folder: '', loaded: false, filed: false, printed: false, cooled: 0, tooHot: false, taken: false }
    case 'cool':
      if (!st.printed) throw new Error('還沒印好,熱床不用降溫')
      return { ...st, cooled: step.cool === 'all' ? TEMPS.length - 1 : Math.min(TEMPS.length - 1, st.cooled + 1), tooHot: false }
    case 'take':
      if (!st.printed) throw new Error('還沒印好,沒有東西可以拿')
      return TEMPS[st.cooled] > SAFE ? { ...st, tooHot: true } : { ...st, tooHot: false, taken: true }
    case 'view': {
      const at = VIEWS[oneOf(step.view, Object.keys(VIEWS) as ViewName[], 'view')]
      // 轉到最近的那一圈,不繞遠路
      return { ...st, yaw: st.yaw + ((((at.yaw - st.yaw) % 360) + 540) % 360) - 180, pitch: at.pitch }
    }
    case 'turn':
      return { ...st, yaw: angle(st.yaw + Number(step.turn), 'turn') }
    case 'tilt':
      return { ...st, pitch: pitchOk(st.pitch + Number(step.tilt)) }
  }
}

/** 學員點了 name(data-t)時要演的步驟;不能點回傳 null */
export function pressSteps(st: TagState, target: string): ScriptStep[] | null {
  const one = (step: Step) => [step as ScriptStep]
  const colon = target.indexOf(':')
  const what = colon < 0 ? target : target.slice(0, colon)
  const arg = colon < 0 ? '' : target.slice(colon + 1)
  switch (what) {
    case 'mode':
      return MODES.includes(arg as Mode) && arg !== st.mode ? one({ mode: arg as Mode }) : null
    case 'name': {
      const name = clip(arg.trim())
      return name === st.name ? null : one({ name, ms: 120 })
    }
    case 'tag':
      return TAGS.includes(arg as TagShape) && arg !== st.tag ? one({ tag: arg as TagShape }) : null
    case 'hole':
      return SIDES.includes(arg as Side) && arg !== st.side ? one({ hole: arg as Side }) : null
    case 'set': {
      const [key, value] = arg.split('=')
      if (key !== 'size' && key !== 'inset' && key !== 'layer') return null
      return st[key] === Number(value) ? null : one({ [key]: Number(value), ms: 120 })
    }
    case 'view':
      return arg in VIEWS ? one({ view: arg as ViewName }) : null
    case 'save':
      // 只點「存成 STL」是打開存檔視窗;save:檔名 才是存
      return colon < 0 ? one({ naming: true }) : one({ save: arg })
    case 'close':
      return st.folder ? one({ close: true }) : null
    case 'load':
      return st.loaded ? null : one({ load: true })
    case 'file':
      // 只點按鈕是打開檔案夾;選到檔案(file:內容)才算選好
      if (!st.loaded || st.printed) return null
      if (!arg) return one({ browse: true })
      try {
        const data = JSON.parse(arg) as Record<string, unknown>
        readDesign(data)
        return one({ file: true, design: data })
      } catch {
        return null
      }
    case 'start':
      return st.filed && !st.printed ? one({ start: true }) : null
    case 'again':
      return st.printed ? one({ again: true }) : null
    case 'cool':
      return st.printed && !st.taken && st.cooled < TEMPS.length - 1 ? one({ cool: true }) : null
    case 'take':
      return st.printed && !st.taken ? one({ take: true }) : null
  }
  return null
}
