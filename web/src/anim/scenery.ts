// 佈景物件:給「長相 + 動法」與散佈規則,算出某一刻看得到的每一份。
// 不依賴角色與場景(只用 parallax),同一組 (規則, 鏡頭, ms) 一定得到同一個結果:位置全由 seed 雜湊與時間算出,不逐格累積。
import spec from '../../../server/internal/scriptcheck/scenespec/spec.json' with { type: 'json' }
import { factor, layerMatrix, MIN_DEPTH, project, VIEW, visibleX, type Camera, type Matrix, type View } from '../parallax/parallax.ts'

export type Range = number | [number, number]
export type Motion =
  /** 水平飄移(px/秒,負值往左),出畫面從另一邊回來 */
  | { do: 'drift'; speed: Range }
  /** 以支點(svg 原點)左右搖,angle 度、period 毫秒 */
  | { do: 'sway'; angle?: number; period?: number }
  /** 上下浮 */
  | { do: 'bob'; amp?: number; period?: number }
  /** 從 y[0] 落到 y[1] 再重來;speed px/秒、wobble 左右擺幅 px、spin 度/秒 */
  | { do: 'fall'; speed?: number; wobble?: number; spin?: number }

export interface SceneryObject {
  /** 原點:地面物件是底部中心(腳踩地),空中物件是中心 */
  svg: string
  /** 大約寬度(px),決定多靠近畫面邊緣還要畫;預設 600 */
  width?: number
  motion?: Motion[]
}

export interface Scatter {
  /** objects 裡的名稱;給陣列就每份隨機挑一個 */
  object: string | string[]
  /** 總數(分散在 x 範圍);和 every 擇一 */
  count?: number
  /** 間距;沒寫 x 就左右無限鋪 */
  every?: number
  /** 預設 [-800, 2720] */
  x?: [number, number]
  /** 不寫 = 地面物件;寫了 = 空中物件(鏡頭在原位時的畫面座標)。fall 可寫 [高度, "ground"] 落到地上 */
  y?: [number, number | 'ground']
  depth?: Range
  scale?: Range
  /** 位置亂數 0(等距)–1,預設 0.6 */
  jitter?: number
  seed?: number
  /** 一半左右翻面 */
  flip?: boolean
}

export interface Scenery {
  objects?: Record<string, SceneryObject>
  scatter?: Scatter[]
}

export interface Placed {
  depth: number
  /** 空中物件:座標同背景層,不淡化 */
  air: boolean
  svg: string
  /** 同一份在各時間點的固定代號(給要沿用 DOM 節點的畫法);transform / opacity / body 就是 svg 拆開的三段 */
  key: string
  transform: string
  opacity: number
  body: string
}

const DOMAIN: [number, number] = [-800, 2720]
const WIDTH = 600
export const MAX_COUNT: number = spec.maxCount
export const MIN_EVERY: number = spec.minEvery
const MAX_TOTAL = 600

export const mergeScenery = (...list: (Scenery | undefined)[]): Required<Scenery> => ({
  objects: Object.assign({}, ...list.map((s) => s?.objects)),
  scatter: list.flatMap((s) => s?.scatter ?? []),
})

/** 0–1 的固定亂數 */
function rand(seed: number, i: number, salt: number): number {
  let h = Math.imul(seed | 0, 0x9e3779b1) ^ Math.imul(i | 0, 0x85ebca6b) ^ Math.imul(salt, 0xc2b2ae35)
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d)
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
const span = (r: Range | undefined, fallback: number): [number, number] => (r === undefined ? [fallback, fallback] : typeof r === 'number' ? [r, r] : r)
const lerp = (r: [number, number], p: number): number => r[0] + (r[1] - r[0]) * p
const vary = (p: number, by: number): number => 1 - by + 2 * by * p
const f = (n: number): string => (Math.round(n * 1000) / 1000).toString()
const TAU = Math.PI * 2
/** 落下佔循環的比例,剩下的時間躺在地上淡出 */
const LAND = 0.85

export function placeScenery(scenery: Scenery, cam: Camera, ms: number, ground = 900, screen: View = VIEW): Placed[] {
  const out: Placed[] = []
  const t = ms / 1000
  for (const [r, rule] of (scenery.scatter ?? []).entries()) {
    const names = [rule.object].flat()
    const objects = names.map((name) => {
      const o = scenery.objects?.[name]
      if (!o) throw new Error(`scatter[${r}]:找不到物件「${name}」(有:${Object.keys(scenery.objects ?? {}).join('、') || '無,先寫 objects'})`)
      return o
    })
    const seed = rule.seed ?? r * 1009 + 1
    const depths = span(rule.depth, 0)
    const scales = span(rule.scale, 1)
    const jitter = rule.jitter ?? 0.6
    const land = rule.y?.[1] === 'ground'
    const air = !!rule.y && !land
    const viewOf = (depth: number): Matrix => (air ? layerMatrix(cam, depth, screen) : project(cam, depth, screen))
    const margin = Math.max(...objects.map((o) => (o.width ?? WIDTH) + Math.max(0, ...(o.motion ?? []).map((m) => (m.do === 'fall' ? (m.wobble ?? 40) : 0))))) * Math.max(...scales)
    const domain = rule.x ?? DOMAIN
    const period = domain[1] - domain[0]
    const drifting = objects.some((o) => o.motion?.some((m) => m.do === 'drift'))
    const endless = !drifting && !rule.x && rule.every !== undefined
    const n = Math.min(MAX_COUNT, rule.count ?? (rule.every ? (drifting ? Math.max(1, Math.round(period / rule.every)) : Math.floor(period / rule.every)) : 0))
    const slot = endless ? rule.every! : period / n
    let first = 0
    let last = n - 1
    if (endless) {
      // 遠近不同看得到的範圍不同,取聯集;超過上限時留中間那一段
      const seen = depths.map((d) => visibleX(viewOf(d), screen))
      first = Math.floor((Math.min(...seen.map((v) => v[0])) - margin) / slot) - 1
      last = Math.ceil((Math.max(...seen.map((v) => v[1])) + margin) / slot) + 1
      const extra = last - first + 1 - MAX_COUNT * 2
      if (extra > 0) [first, last] = [first + Math.ceil(extra / 2), last - Math.ceil(extra / 2)]
    }
    let drawn = 0
    for (let i = first; i <= last && drawn < MAX_COUNT && out.length < MAX_TOTAL; i++) {
      const R = (salt: number) => rand(seed, i, salt)
      const which = Math.floor(R(1) * objects.length)
      const object = objects[which]!
      const depth = Math.max(MIN_DEPTH, lerp(depths, R(2)))
      const scale = lerp(scales, R(3))
      let x = (endless ? 0 : domain[0]) + (i + 0.5 + (R(4) - 0.5) * jitter) * slot
      let y = rule.y ? lerp([rule.y[0], land ? ground : (rule.y[1] as number)], R(5)) : ground
      let angle = 0
      let opacity = 1
      for (const [k, m] of (object.motion ?? []).entries()) {
        const salt = 10 + k * 4
        if (m.do === 'drift') x += (typeof m.speed === 'number' ? m.speed * vary(R(salt), 0.2) : lerp(m.speed, R(salt))) * t
        else if (m.do === 'sway' || m.do === 'bob') {
          const wave = Math.sin(TAU * (ms / ((m.period ?? (m.do === 'sway' ? 3000 : 2500)) * vary(R(salt), 0.15)) + R(salt + 1)))
          if (m.do === 'sway') angle += (m.angle ?? 3) * wave
          else y += (m.amp ?? 12) * wave
        } else if (m.do === 'fall' && rule.y) {
          const top = rule.y[0]
          const height = (land ? ground : (rule.y[1] as number)) - top
          if (!(height > 0)) continue
          const cycle = height / ((m.speed ?? 90) * vary(R(salt), 0.2)) / LAND
          const p = t / cycle + R(salt + 1)
          const prog = p - Math.floor(p)
          const airTime = Math.min(prog, LAND) * cycle
          y = top + (height * Math.min(prog, LAND)) / LAND
          x += (m.wobble ?? 40) * Math.sin(TAU * (airTime / 2.2 + R(salt + 2)))
          angle += (m.spin ?? 60) * airTime * (R(salt + 3) < 0.5 ? -1 : 1) + R(salt + 3) * 360
          opacity = Math.min(1, prog / 0.06, (1 - prog) / 0.08)
        }
      }
      const view = viewOf(depth)
      const [left, right] = visibleX(view, screen)
      const flip = rule.flip && R(6) < 0.5 ? -1 : 1
      const emit = (at: number, copy = 0) => {
        const transform = `matrix(${view.map(f).join(' ')}) translate(${f(at)} ${f(y)})${angle ? ` rotate(${f(angle)})` : ''}${scale !== 1 || flip < 0 ? ` scale(${f(scale * flip)} ${f(scale)})` : ''}`
        const alpha = opacity < 1 ? Math.max(0, opacity) : 1
        out.push({ depth, air, key: `${names[which]}#${r}.${i}@${copy}`, transform, opacity: alpha, body: object.svg, svg: `<g transform="${transform}"${opacity < 1 ? ` opacity="${f(alpha)}"` : ''} data-scenery="${names[which]}#${r}.${i}">${object.svg}</g>` })
        drawn++
      }
      if (drifting) {
        // 整組每隔 period 重複一次,邊界永遠在畫面外,不會憑空跳出
        const from = Math.ceil((left - margin - x) / period)
        const to = Math.min(from + 30, Math.floor((right + margin - x) / period))
        for (let k = from; k <= to; k++) emit(x + k * period, k - from)
      } else if (x >= left - margin && x <= right + margin) emit(x)
    }
  }
  return out.sort((a, b) => b.depth - a.depth)
}

export const RULE_KEYS: readonly string[] = spec.ruleKeys
export const OBJECT_KEYS: readonly string[] = spec.objectKeys
export const MOTION_KEYS: Record<string, string[]> = spec.motionKeys

/** 寫錯的地方,一條一句;沒問題回空陣列 */
export function sceneryErrors(scenery: Scenery): string[] {
  const out: string[] = []
  const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
  const range = (v: unknown): boolean => num(v) || (Array.isArray(v) && v.length === 2 && v.every(num) && v[0] <= v[1])
  const isObject = (v: unknown): v is object => !!v && typeof v === 'object' && !Array.isArray(v)
  const fallsIn = (o: SceneryObject | undefined): boolean => Array.isArray(o?.motion) && o.motion.some((m) => m?.do === 'fall')
  const unknown = (where: string, given: object, allowed: readonly string[]) => {
    for (const k of Object.keys(given)) if (!allowed.includes(k)) out.push(`${where}:不認得的參數「${k}」(有:${allowed.join('、')})`)
  }
  const objects = scenery.objects ?? {}
  for (const [name, o] of Object.entries(objects)) {
    const where = `物件「${name}」`
    if (!isObject(o)) {
      out.push(`${where}:要是物件`)
      continue
    }
    unknown(where, o, OBJECT_KEYS)
    if (typeof o.svg !== 'string' || !o.svg) out.push(`${where}:要有 svg 字串`)
    if (o.width !== undefined && !(o.width > 0)) out.push(`${where}:width 要大於 0`)
    const motion: unknown = o.motion
    if (motion != null && !Array.isArray(motion)) out.push(`${where}:motion 要是陣列`)
    for (const raw of Array.isArray(motion) ? motion : []) {
      const m = (isObject(raw) ? raw : {}) as Motion
      const keys = typeof m.do === 'string' && Object.hasOwn(MOTION_KEYS, m.do) ? MOTION_KEYS[m.do] : undefined
      if (!keys) {
        out.push(`${where}:不認得的動法「${m.do}」(有:${Object.keys(MOTION_KEYS).join('、')})`)
        continue
      }
      unknown(`${where} ${m.do}`, m, ['do', ...keys])
      for (const [k, v] of Object.entries(m)) {
        if (k === 'do' || !keys.includes(k)) continue
        if (m.do === 'drift' ? !range(v) : !num(v)) out.push(`${where} ${m.do}:${k} 要是數字${m.do === 'drift' ? '或 [最小,最大]' : ''}`)
        else if ((k === 'period' || (k === 'speed' && m.do === 'fall')) && !((v as number) > 0)) out.push(`${where} ${m.do}:${k} 要大於 0`)
      }
      if (m.do === 'drift' && m.speed === undefined) out.push(`${where} drift:要給 speed(px/秒)`)
    }
  }
  for (const [i, rule] of (scenery.scatter ?? []).entries()) {
    const where = `scatter[${i}]`
    if (!isObject(rule)) {
      out.push(`${where}:要是物件`)
      continue
    }
    unknown(where, rule, RULE_KEYS)
    const names = [rule.object].flat()
    if (!names.length || names.some((n) => typeof n !== 'string')) out.push(`${where}:object 要寫物件名稱`)
    else for (const n of names) if (!(Object.hasOwn(objects, n as string) && objects[n as string])) out.push(`${where}:找不到物件「${n}」(有:${Object.keys(objects).join('、') || '無,先寫 objects'})`)
    if ((rule.count === undefined) === (rule.every === undefined)) out.push(`${where}:count 和 every 要給其中一個`)
    if (rule.count !== undefined && !(Number.isInteger(rule.count) && rule.count >= 1 && rule.count <= MAX_COUNT)) out.push(`${where}:count 要是 1–${MAX_COUNT} 的整數`)
    if (rule.every !== undefined && !(rule.every >= MIN_EVERY)) out.push(`${where}:every 至少 ${MIN_EVERY}`)
    if (rule.x !== undefined && !(Array.isArray(rule.x) && range(rule.x) && rule.x[0] < rule.x[1])) out.push(`${where}:x 要是 [左,右]`)
    const falls = names.some((n) => fallsIn(objects[n as string]))
    if (rule.y !== undefined) {
      const [a, b] = Array.isArray(rule.y) ? rule.y : []
      if (!num(a) || !(num(b) ? a <= b : b === 'ground')) out.push(`${where}:y 要是 [上,下],落下的物件可寫 [高度,"ground"]`)
      else if (b === 'ground' && !falls) out.push(`${where}:只有 fall 的物件能用 "ground";地面物件不要寫 y`)
    } else if (falls) out.push(`${where}:fall 的物件要給 y(例 [300,"ground"])`)
    if (rule.depth !== undefined && (!range(rule.depth) || span(rule.depth, 0)[0] < MIN_DEPTH)) out.push(`${where}:depth 要是數字或 [近,遠],最小 ${MIN_DEPTH}`)
    if (rule.scale !== undefined && (!range(rule.scale) || !(span(rule.scale, 1)[0] > 0))) out.push(`${where}:scale 要是大於 0 的數字或 [最小,最大]`)
    if (rule.jitter !== undefined && !(rule.jitter >= 0 && rule.jitter <= 1)) out.push(`${where}:jitter 要在 0–1`)
    if (rule.seed !== undefined && !Number.isInteger(rule.seed)) out.push(`${where}:seed 要是整數`)
  }
  return out
}

/** 飄移物件的重複週期比看得到的範圍窄時,同一份會同時出現兩次 */
export function sceneryHints(scenery: Scenery): string[] {
  return (scenery.scatter ?? []).flatMap((rule, i) => {
    const drifting = [rule.object].flat().some((n) => scenery.objects?.[n]?.motion?.some((m) => m.do === 'drift'))
    if (!drifting) return []
    const period = (rule.x ?? DOMAIN)[1] - (rule.x ?? DOMAIN)[0]
    const k = rule.y && rule.y[1] !== 'ground' ? 1 : factor(span(rule.depth, 0)[1])
    return period * k < 1920 ? [`scatter[${i}]:x 範圍太窄,畫面上會同時看到重複的同一批,至少寬 ${Math.ceil(1920 / k)}`] : []
  })
}
