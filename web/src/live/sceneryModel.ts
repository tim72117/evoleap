// sceneryModel.ts — 舞台佈景(腳本頂層 scenery)的資料模型:型別、預設值、驗證、合併、解析後的結果。
// 不碰 DOM(畫法在 stageScenery.ts)。這裡會帶進場景組資料,執行期只能由 stageScenery 這類用到才下載的模組 import;其他地方用 import type。
import { mergeScenery, sceneryErrors, type Scenery } from '../anim/scenery.ts'
import { MOODS, SETS } from '../anim/sets.ts'
import type { Mood, SetDef } from '../anim/types.ts'

/** 舞台底層的佈景:場景組(anim/data/sets)和/或自帶的 objects + scatter(格式同 anim) */
export interface StageScenery extends Scenery {
  /** 場景組名稱,例如 "park"、"classroom" */
  set?: string
  /** 色調:"day"(預設)、"dusk"、"night",或場景組自訂的 */
  mood?: string
  /** 調淡 0–1(越大越淡),預設 0.4 */
  fade?: number
  /** 模糊(px),預設 2,0 是不模糊 */
  blur?: number
}

export const DEFAULT_FADE = 0.4
export const DEFAULT_BLUR = 2
export const SCENERY_FIELDS = ['set', 'mood', 'objects', 'scatter', 'fade', 'blur']
/** 佈景的 svg 是直接塞進頁面的:只收畫圖用的元素 */
export const SVG_TAGS = ['g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'text', 'tspan', 'defs', 'lineargradient', 'radialgradient', 'stop', 'clippath', 'mask']
/** 可用的屬性(小寫比對):只有畫圖用的;沒有事件屬性、href、data-*、class。後端 rule_scenery.go 讀同一份清單 */
export const SVG_ATTRS = ['id', 'style', 'd', 'points', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'fx', 'fy', 'dx', 'dy', 'width', 'height', 'transform', 'opacity', 'color', 'fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-opacity', 'stroke-miterlimit', 'vector-effect', 'paint-order', 'offset', 'stop-color', 'stop-opacity', 'gradientunits', 'gradienttransform', 'spreadmethod', 'clip-path', 'clip-rule', 'clippathunits', 'mask', 'maskunits', 'maskcontentunits', 'filter', 'font-family', 'font-size', 'font-weight', 'font-style', 'text-anchor', 'dominant-baseline', 'letter-spacing', 'textlength', 'lengthadjust', 'rotate', 'display', 'visibility', 'shape-rendering']
/** style 屬性裡可用的 CSS 屬性 */
export const SVG_STYLE_PROPS = ['color', 'fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-opacity', 'stroke-miterlimit', 'vector-effect', 'paint-order', 'opacity', 'stop-color', 'stop-opacity', 'clip-path', 'clip-rule', 'mask', 'filter', 'mix-blend-mode', 'transform', 'transform-origin', 'transform-box', 'font-family', 'font-size', 'font-weight', 'font-style', 'text-anchor', 'dominant-baseline', 'letter-spacing', 'display', 'visibility', 'shape-rendering']
/** 值裡可用的函式;url() 另外限定只能是頁內參照 url(#id) */
export const SVG_FUNCS = ['url', 'rgb', 'rgba', 'hsl', 'hsla', 'translate', 'translatex', 'translatey', 'scale', 'scalex', 'scaley', 'rotate', 'skewx', 'skewy', 'matrix', 'blur', 'brightness', 'contrast', 'saturate', 'grayscale', 'sepia', 'hue-rotate', 'drop-shadow']

// 這裡只收一小部分寫得完整的 SVG,確保「這裡讀到的」和「瀏覽器讀到的」一樣;後端 rule_scenery.go 是同一套寫法與訊息
const TAG_OPEN = /<([A-Za-z]+)/y
const TAG_CLOSE = /<\/([A-Za-z]+)[\t\n\f\r ]*>/y
const TAG_ATTR = /[\t\n\f\r ]+([A-Za-z_:][A-Za-z0-9_:.-]*)(?:[\t\n\f\r ]*=[\t\n\f\r ]*(?:"([^"<]*)"|'([^'<]*)'|([^\t\n\f\r "'=<>`]+)))?/y
const TAG_END = /[\t\n\f\r ]*\/?>/y
/** 屬性值裡不准的東西:控制字元、HTML 實體、CSS 跳脫與註解(瀏覽器解碼後會變成別的字) */
const BAD_VALUE = /[\x00-\x08\x0b\x0e-\x1f&\\@]|\/\*/
const LOCAL_URL = /^[\t\n\f\r ]*(?:#[A-Za-z0-9_.:-]+|'#[A-Za-z0-9_.:-]+'|"#[A-Za-z0-9_.:-]+")[\t\n\f\r ]*\)/
const STYLE_PROP = /^[\t\n\f\r ]*([A-Za-z-]+)[\t\n\f\r ]*:/
const BLANK = /^[\t\n\f\r ]*$/

const EXTERNAL = '不能有事件屬性、連結或外部資源'
const MALFORMED = 'svg 寫法不完整(屬性之間要空格、引號要成對;文字裡的 < 請寫 &lt;)'

function badValue(name: string, value: string): string | null {
  const why = (m: string) => `屬性「${name}」${m}(${EXTERNAL})`
  if (BAD_VALUE.test(value)) return why('的值不能用 &、反斜線、@、註解或控制字元')
  for (let at = value.indexOf('('); at >= 0; at = value.indexOf('(', at + 1)) {
    const fn = /([A-Za-z-]+)[\t\n\f\r ]*$/.exec(value.slice(0, at))?.[1]?.toLowerCase() ?? ''
    if (!SVG_FUNCS.includes(fn)) return why('用了不支援的函式')
    if (fn === 'url' && !LOCAL_URL.test(value.slice(at + 1))) return why('的 url() 只能寫 url(#id)')
  }
  if (name === 'id' && !/^[A-Za-z0-9_.:-]*$/.test(value)) return why('只能用英數、底線、連字號、點、冒號')
  if (name === 'style') {
    for (const decl of value.split(';')) {
      if (BLANK.test(decl)) continue
      const prop = STYLE_PROP.exec(decl)?.[1]?.toLowerCase()
      if (!prop || !SVG_STYLE_PROPS.includes(prop)) return why('只能寫畫圖用的樣式')
    }
  }
  return null
}

/** 一段 svg 不能用的原因;沒問題回 null。白名單:元素、屬性、函式都要列在上面 */
export function unsafeSvg(svg: string): string | null {
  const read = (re: RegExp, at: number): RegExpExecArray | null => {
    re.lastIndex = at
    return re.exec(svg)
  }
  const badTag = (tag: string) => (SVG_TAGS.includes(tag.toLowerCase()) ? null : `不能用 <${tag}>(只能用畫圖的元素)`)
  for (let at = svg.indexOf('<'); at >= 0; at = svg.indexOf('<', at)) {
    const close = read(TAG_CLOSE, at)
    const tag = close ?? read(TAG_OPEN, at)
    if (!tag) return MALFORMED
    const bad = badTag(tag[1]!)
    if (bad) return bad
    at += tag[0].length
    if (close) continue
    for (let attr = read(TAG_ATTR, at); attr; attr = read(TAG_ATTR, at)) {
      at += attr[0].length
      const name = attr[1]!.toLowerCase()
      if (!SVG_ATTRS.includes(name)) return `不能用屬性「${attr[1]}」(${EXTERNAL})`
      const wrong = badValue(name, attr[2] ?? attr[3] ?? attr[4] ?? '')
      if (wrong) return wrong
    }
    const end = read(TAG_END, at)
    if (!end) return MALFORMED
    at += end[0].length
  }
  return null
}

export interface ResolvedScenery {
  set: SetDef | undefined
  mood: Mood
  /** 場景組 + 腳本自帶的 objects / scatter */
  merged: Required<Scenery>
  fade: number
  blur: number
}

const isObject = (v: unknown): v is object => !!v && typeof v === 'object' && !Array.isArray(v)

/** 檢查寫法並合併場景組;不對就丟錯(一次列出所有問題) */
export function resolveScenery(spec: StageScenery): ResolvedScenery {
  if (!isObject(spec)) throw new Error('scenery 要寫成物件,例如 { "set": "park" }')
  const errors: string[] = []
  for (const k of Object.keys(spec)) if (!SCENERY_FIELDS.includes(k)) errors.push(`不認得的欄位「${k}」(有:${SCENERY_FIELDS.join('、')})`)
  const set = spec.set === undefined ? undefined : Object.hasOwn(SETS, spec.set) ? SETS[spec.set] : undefined
  if (spec.set !== undefined && !set) errors.push(`找不到場景組「${spec.set}」(有:${Object.keys(SETS).join('、')})`)
  const moods = { ...MOODS, ...set?.moods }
  const name = spec.mood ?? 'day'
  if (!Object.hasOwn(moods, name)) errors.push(`找不到色調「${name}」(有:${Object.keys(moods).join('、')})`)
  const fade = spec.fade ?? DEFAULT_FADE
  const blur = spec.blur ?? DEFAULT_BLUR
  if (!(typeof fade === 'number' && fade >= 0 && fade <= 1)) errors.push('fade 要在 0–1')
  if (!(typeof blur === 'number' && blur >= 0 && blur <= 20)) errors.push('blur 要在 0–20(px)')
  // scatter 寫成單一物件時 mergeScenery 會當成一條規則;字串、數字等不行
  const scatter: unknown = spec.scatter
  if (scatter != null && typeof scatter !== 'object') errors.push('scatter 要是陣列')
  if (spec.set === undefined && !(Array.isArray(scatter) && scatter.length)) errors.push('要寫 set(場景組)或 scatter(散佈物件)')
  const own: unknown = spec.objects
  if (own != null && !isObject(own)) errors.push('objects 要是物件')
  const merged = mergeScenery(set, spec)
  // 場景組不對時 scatter 可能指到它的物件,避免多報一串
  if (!errors.length) errors.push(...sceneryErrors(merged))
  for (const [n, o] of Object.entries(isObject(own) ? (own as NonNullable<Scenery['objects']>) : {})) {
    const bad = typeof o?.svg === 'string' && unsafeSvg(o.svg)
    if (bad) errors.push(`物件「${n}」:${bad}`)
  }
  if (errors.length) throw new Error(`腳本的 scenery:${errors.join(';')}`)
  return { set, mood: moods[name] ?? {}, merged, fade, blur }
}

// ---------- 合併(整課基底 + 步驟的部分覆寫)與步驟換景 ----------

type PatchValue<V> = V extends unknown[] ? V : V extends object ? Patch<V> : V
type Patch<T> = { [K in keyof T]?: PatchValue<T[K]> | null }
/** 部分覆寫:寫了的欄位蓋掉目前的佈景 */
export type SceneryPatch = Patch<StageScenery>
/** 步驟 { "scenery": … } 的值:部分覆寫,或 false = 關掉佈景(之後的步驟從空白疊起) */
export type SceneryChange = SceneryPatch | false

/** 和 live_set_scenery 的 set 同一套:物件深度合併、陣列整個取代、null 刪鍵(回到預設)。不改到傳入的值 */
export function mergeSceneryPatch(base: StageScenery, patch: SceneryPatch): StageScenery {
  const merge = (to: object, from: object): Record<string, unknown> => {
    const out: Record<string, unknown> = { ...to }
    for (const [k, v] of Object.entries(from)) {
      if (v === null) delete out[k]
      else if (isObject(v)) {
        const at = out[k]
        out[k] = merge(isObject(at) ? at : {}, v)
      } else if (v !== undefined) out[k] = v
    }
    return out
  }
  return merge(base, patch) as StageScenery
}

/** 步驟的值寫得對不對(只看型別;合併後的內容由 resolveScenery 檢查) */
export function checkSceneryChange(change: unknown): SceneryChange {
  if (change !== false && !isObject(change)) throw new Error('scenery 要寫成部分覆寫的物件(例如 { "mood": "night" }),或 false 關掉佈景')
  return change as SceneryChange
}

/** 目前的佈景(null = 沒有)套上一個步驟 */
export function applyScenery(state: StageScenery | null, change: SceneryChange): StageScenery | null {
  return change === false ? null : mergeSceneryPatch(state ?? {}, change)
}

/** 一個已經開始的換景:age = 開始後經過的毫秒,dur = 淡化長度(1 以下 = 直接換) */
export interface SceneryCue {
  value: SceneryChange
  age: number
  dur: number
}

/** 某一刻的畫面:from → to 淡化到 p(0–1) */
export interface SceneryFrame {
  from: StageScenery | null
  to: StageScenery | null
  p: number
}

/** 基底依序疊上 cues(照開始順序);只有最後一個可能還在淡化。純函式:跳轉、倒退、錄影結果一致 */
export function sceneryFrame(base: StageScenery | null, cues: readonly SceneryCue[]): SceneryFrame {
  let from = base
  let to = base
  for (const c of cues) {
    from = to
    to = applyScenery(to, c.value)
  }
  const last = cues.at(-1)
  const p = !last || last.dur <= 1 ? 1 : Math.min(1, Math.max(0, last.age / last.dur))
  return { from, to, p }
}
