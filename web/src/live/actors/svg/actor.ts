// 演員 svg:資料驅動的向量畫板。腳本用資料描述形狀,再用動作移動、旋轉、縮放、變色、變形;不需要寫程式。
// 規格見 ../../README.md「演員」(2A.1)、「動作要是操作」(2A.4)、「init/apply」(2A.5)。
//
// 設計重點:畫面是「時間的函式」(狀態 prev → state 之間依動作進度內插),所以能拖進度條、截圖、錄影;
// 所有輸入都過白名單(形狀種類、屬性、顏色、路徑字元、數量上限),寫錯就丟錯,不會畫出任意 HTML/CSS。
//
// props(登場設定):
//   viewBox     [x, y, w, h],預設 [0, 0, 1600, 900]
//   background  背景色,預設透明
//   shapes      一開始就有的形狀(格式同 draw)
//
// 形狀(draw 的一筆;id 必填,英數、底線、連字號、點,最長 64 字;不能用 __proto__、constructor、prototype、toString 這類保留名稱):
//   { "id": "ball", "type": "circle", "cx": 200, "cy": 450, "r": 60, "fill": "#e8590c" }
//   type:rect(x y width height rx)、circle(cx cy r)、ellipse(cx cy rx ry)、line(x1 y1 x2 y2)、polygon(points: "x,y x,y …")、
//         path(d: SVG 路徑)、text(x y text font-size text-anchor font-weight)、g(群組;別的形狀用 parent 放進來)
//   屬性名稱用標準 SVG 寫法(width、height、stroke-width、stroke-linecap、stroke-linejoin、stroke-dasharray、font-size、font-weight(bold、normal 或 100–900)、text-anchor、class);舊簡寫(w、h、strokeWidth、linecap、linejoin、dash、size、weight、anchor、cls)仍可用。
//   刻意不照標準的:transform 用 tx ty rotate scale scaleX scaleY origin;filter 用 blur;style 用 cls 加 props.css。
//   通用:fill、stroke、strokeWidth、opacity(0–1)、tx、ty(平移)、rotate(度)、scale、scaleX、scaleY、origin(旋轉縮放的中心)、parent
//
// 動作:
//   { "draw": [形狀, …] }                           畫出形狀(淡入);同 id 再畫等於整個取代
//   { "tween": { "ball": { "tx": 900, "rotate": 360, "fill": "#2f9e44" } }, "ms": 1200, "ease": "inOutCubic" }
//                                                   讓一個或多個形狀,在這一步的時間內補間到新的屬性值
//   { "snap": { "ball": { "tx": 0 } } }             立刻改屬性(不補間)
//   { "undraw": ["ball", "box"] }                   移除形狀(淡出;群組連同裡面的)
//   { "define": { "robot": [形狀, …] } }            定義角色範本(一組形狀,座標相對於角色自己;可再用 use 放別的範本)
//   { "draw": [{ "id": "r1", "type": "use", "ref": "robot", "tx": 300, "ty": 400, "scale": 0.8 }] }
//                                                   放一個角色:變成群組 r1,裡面的形狀 id 是 r1.<原 id>(例如 r1.head),可以對群組或零件做 tween
//   形狀可以帶 "onClick": { "tween": { … } }(或 snap、draw、undraw):學員點它就演這一步,例如點機器人讓它揮手。
//   svg 是 selfPress 演員,舞台一律把它標成可自由操作(stage.ts 的 data-free),cast 不用寫 free: true 就能點。
//   onClick 在畫出形狀時就檢查:tween、snap、undraw 的目標要是當時已經存在的形狀,draw 會先試畫一次。
//
// 規則與上限:
//   群組的 parent 不能形成環(不能把群組放進自己或自己的後代);重畫既有形狀並把 parent 換到較晚畫的群組時,
//   這個形狀(連同它的後代)會移到最上層(order 最後),確保父群組永遠比子形狀先畫。
//   形狀最多 200 個;一次 init/apply 最多處理 2000 個形狀(含 use 逐層展開、define 試畫、onClick 試演),超過就丟錯。
// 補間:數字、顏色(#rrggbb、rgb())線性內插;path 的 d 在指令結構相同時逐數字內插(變形),結構不同時過半才切換;文字過半才切換。
// 目標:window、shape:<id>
import { compileCss } from './css'
import { kit } from '../../kit'
import { defineActor, type CommonStepFields } from '../../types'
import './actor.css'

type SvgKind = 'draw' | 'tween' | 'snap' | 'undraw' | 'define'
type Attrs = Record<string, number | string>
interface Shape {
  type: ShapeType
  parent: string | null
  attrs: Attrs
  /** 學員點這個形狀時演的步驟(只能是 svg 自己的動作) */
  click?: Record<string, unknown>
}
interface SvgState {
  shapes: Record<string, Shape>
  /** 畫出的先後(決定上下層) */
  order: string[]
  /** props.gradients 定義的漸層名稱 */
  grads: string[]
  /** 角色範本(define):名稱 → 形狀清單;draw 一個 { type: "use", ref: 名稱 } 就複製一份 */
  defs: Record<string, unknown[]>
}
export type SvgStep = CommonStepFields & { draw?: unknown; tween?: unknown; snap?: unknown; undraw?: unknown; define?: unknown; ease?: string }
interface SvgProps {
  viewBox?: [number, number, number, number]
  background?: string
  shapes?: unknown
  /** 漸層:{ 名稱: { type: "linear"|"radial", stops: [[0, "#fff"], [1, "#000"]], x1 y1 x2 y2(線性,0–1) 或 cx cy r(放射,0–1) } },形狀的 fill、stroke 寫 "grad:名稱" 引用 */
  gradients?: unknown
  /** 受限 CSS:只有 .類別 選擇器(可接 :hover、:active)與白名單屬性(fill、stroke、filter、mix-blend-mode…;不開放 transition),形狀用 cls 引用 */
  css?: unknown
  /** 角色範本(格式同 define) */
  defs?: unknown
}
type SvgTarget = 'window' | `shape:${string}`

// ---------- 白名單 ----------

type ShapeType = 'rect' | 'circle' | 'ellipse' | 'line' | 'polygon' | 'path' | 'text' | 'g'
const NUM = 'number'
const STR = 'string'
type Kind = typeof NUM | typeof STR
const COMMON: Record<string, Kind> = { fill: STR, stroke: STR, strokeWidth: NUM, linecap: STR, linejoin: STR, dash: STR, blur: NUM, opacity: NUM, tx: NUM, ty: NUM, rotate: NUM, scale: NUM, scaleX: NUM, scaleY: NUM, origin: STR, cls: STR }
const BY_TYPE: Record<ShapeType, Record<string, Kind>> = {
  rect: { x: NUM, y: NUM, w: NUM, h: NUM, rx: NUM },
  circle: { cx: NUM, cy: NUM, r: NUM },
  ellipse: { cx: NUM, cy: NUM, rx: NUM, ry: NUM },
  line: { x1: NUM, y1: NUM, x2: NUM, y2: NUM },
  polygon: { points: STR },
  path: { d: STR },
  text: { x: NUM, y: NUM, text: STR, size: NUM, anchor: STR, weight: NUM },
  g: {},
}
const TYPES = Object.keys(BY_TYPE) as ShapeType[]
const ORIGINS = ['center', 'top', 'bottom', 'left', 'right', 'top left', 'top right', 'bottom left', 'bottom right']
const ANCHORS: Record<string, string> = { start: 'start', middle: 'middle', end: 'end' }
const NAMED = new Set(['none', 'black', 'white', 'red', 'green', 'blue', 'yellow', 'orange', 'purple', 'pink', 'gray', 'grey', 'brown', 'cyan', 'magenta', 'transparent'])
const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i
const RGB = /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*(0|1|0?\.\d+)\s*)?\)$/i
const ID = /^[A-Za-z0-9_.-]{1,64}$/
const PATH_CHARS = /^[MmLlHhVvCcSsQqTtAaZz0-9eE+\-., \n\t]*$/
const POINTS_CHARS = /^[0-9eE+\-., \n\t]*$/
const MAX_SHAPES = 200
const MAX_TEXT = 200
const MAX_D = 4000
const LIMIT = 100000
const MAX_STEP_MS = 60000
/** 一次 init/apply 最多處理幾個形狀(含 use 逐層展開、define 試畫、onClick 試演),避免巢狀 use 讓運算量逐層相乘凍住分頁 */
const MAX_WORK = 2000
/** 會和物件原型衝突的名稱,不能當 id、範本名稱、漸層名稱 */
const RESERVED = new Set(['__proto__', 'constructor', 'prototype', 'toString', 'toLocaleString', 'valueOf', 'hasOwnProperty', 'isPrototypeOf', 'propertyIsEnumerable', '__defineGetter__', '__defineSetter__', '__lookupGetter__', '__lookupSetter__'])

const fail = (m: string): never => {
  throw new Error(`svg:${m}`)
}

const validId = (s: unknown): s is string => typeof s === 'string' && ID.test(s) && !RESERVED.has(s)
/** 只取自己的屬性(不會拿到原型上的 toString 之類) */
const own = <T>(obj: Record<string, T>, k: string): T | undefined => (Object.hasOwn(obj, k) ? obj[k] : undefined)

/** 這次 init/apply 已經處理了幾個形狀 */
let work = 0
function spend(where: string): void {
  if (++work > MAX_WORK) fail(`${where}:這一步要處理的形狀太多(一次最多 ${MAX_WORK} 個,包含角色範本 use 逐層展開、define 試畫與 onClick 試演);請減少巢狀 use 或每層的形狀數`)
}

/** 目前這次 init/apply 可以引用的漸層名稱(props.gradients 定義的) */
let knownGradients = new Set<string>()

function checkColor(key: string, v: unknown): string {
  if (typeof v !== 'string') return fail(`${key} 要寫顏色字串(#rrggbb、rgb()、none、red 這類名稱,或 grad:<漸層名稱>)`)
  const c = v.trim()
  if (c.startsWith('grad:')) {
    if (key === 'background') return fail('background 不能用漸層')
    return knownGradients.has(c.slice(5)) ? c : fail(`${key}:找不到漸層「${c.slice(5)}」(props.gradients 有:${[...knownGradients].join('、') || '沒有'})`)
  }
  if (HEX.test(c) || RGB.test(c) || NAMED.has(c.toLowerCase())) return c
  return fail(`${key}:不接受「${v}」,只能用 #rrggbb、rgb()、none 或基本顏色名稱`)
}

/** 檢查並整理一筆屬性值;partial 為 true 時(tween、snap)不要求必填 */
function checkAttr(type: ShapeType, key: string, v: unknown): number | string {
  const kind = own(COMMON, key) ?? own(BY_TYPE[type], key)
  if (!kind) return fail(`${type} 沒有屬性「${key}」(可用:${[...Object.keys(BY_TYPE[type]), ...Object.keys(COMMON)].map((k) => stdName(type, k)).join('、')})`)
  if (kind === NUM) {
    if (typeof v !== 'number' || !Number.isFinite(v)) return fail(`${key} 要是數字`)
    if (Math.abs(v) > LIMIT) return fail(`${key} 超出範圍(±${LIMIT})`)
    if (key === 'opacity') return Math.min(1, Math.max(0, v))
    if (key === 'blur') return Math.min(60, Math.max(0, v))
    if (key === 'weight') return Math.min(900, Math.max(100, v))
    if (key === 'size') return Math.min(2000, Math.max(1, v))
    if (['r', 'rx', 'ry', 'w', 'h', 'strokeWidth'].includes(key)) return Math.max(0, v)
    return v
  }
  if (key === 'fill' || key === 'stroke') return checkColor(key, v)
  if (typeof v !== 'string') return fail(`${key} 要是字串`)
  if (key === 'linecap') return ['butt', 'round', 'square'].includes(v) ? v : fail('linecap 只能是 butt、round、square')
  if (key === 'linejoin') return ['miter', 'round', 'bevel'].includes(v) ? v : fail('linejoin 只能是 miter、round、bevel')
  if (key === 'dash') return v.length <= 40 && POINTS_CHARS.test(v) ? v : fail('dash 只能放數字與空格,例如 "8 6"')
  if (key === 'cls') {
    const names = v.split(/\s+/).filter(Boolean)
    return names.length <= 6 && names.every((n) => /^[A-Za-z0-9_-]{1,40}$/.test(n)) ? names.join(' ') : fail('cls 最多 6 個類別名稱,只能用英數、底線、連字號,用空格分開')
  }
  if (key === 'origin') return ORIGINS.includes(v) ? v : fail(`origin 只能是 ${ORIGINS.join('、')}`)
  if (key === 'anchor') return ANCHORS[v] ?? fail('anchor 只能是 start、middle、end')
  if (key === 'd') return v.length <= MAX_D && PATH_CHARS.test(v) ? v : fail(`d 只能放路徑指令與數字,長度不超過 ${MAX_D}`)
  if (key === 'points') return v.length <= MAX_D && POINTS_CHARS.test(v) ? v : fail(`points 只能放數字與逗號空格,長度不超過 ${MAX_D}`)
  if (key === 'text') return v.length <= MAX_TEXT ? v : fail(`text 不超過 ${MAX_TEXT} 字`)
  return fail(`${key} 不認得`)
}

/**
 * 標準 SVG 名稱 → 內部名稱。標準寫法是主要寫法;舊的簡寫(w、h、dash、size…)仍可用。
 * 刻意不照標準的(有風險或要解析字串的):transform(用 tx、ty、rotate、scale、origin)、filter(用 blur)、style(用 cls 加 props.css)。
 */
const STD_ALIAS: Record<string, { to: string; only?: ShapeType }> = {
  width: { to: 'w', only: 'rect' },
  height: { to: 'h', only: 'rect' },
  'stroke-width': { to: 'strokeWidth' },
  'stroke-linecap': { to: 'linecap' },
  'stroke-linejoin': { to: 'linejoin' },
  'stroke-dasharray': { to: 'dash' },
  'font-size': { to: 'size', only: 'text' },
  'font-weight': { to: 'weight', only: 'text' },
  'text-anchor': { to: 'anchor', only: 'text' },
  class: { to: 'cls' },
}
/** 內部名稱 → 標準名稱(錯誤訊息的可用清單顯示標準寫法) */
function stdName(type: ShapeType, key: string): string {
  for (const [std, a] of Object.entries(STD_ALIAS)) if (a.to === key && (!a.only || a.only === type)) return std
  return key
}
/** font-weight 的標準值:bold、normal 與數字字串,轉成 100–900 的數字 */
function weightValue(v: unknown): unknown {
  if (typeof v !== 'string') return v
  const t = v.trim().toLowerCase()
  if (t === 'bold') return 700
  if (t === 'normal') return 400
  return /^[1-9]00$/.test(t) ? Number(t) : v
}

function checkAttrs(type: ShapeType, raw: Record<string, unknown>, skip: string[]): Attrs {
  const out: Attrs = {}
  for (const [k, v0] of Object.entries(raw)) {
    if (skip.includes(k)) continue
    const alias = Object.hasOwn(STD_ALIAS, k) ? STD_ALIAS[k] : undefined
    const key = alias && (!alias.only || alias.only === type) ? alias.to : k
    if (key !== k && Object.hasOwn(raw, key)) fail(`${type} 的「${k}」和「${key}」是同一個屬性,只能寫一個(建議用 ${k})`)
    out[key] = checkAttr(type, key, key === 'weight' ? weightValue(v0) : v0)
  }
  return out
}

/** 一個形狀的預設值(畫出時補上,補間才有起點) */
function defaults(type: ShapeType): Attrs {
  const base: Attrs = { opacity: 1, tx: 0, ty: 0, rotate: 0, scale: 1, scaleX: 1, scaleY: 1, origin: 'center', cls: '' }
  if (type === 'line') return { ...base, stroke: '#333333', strokeWidth: 4, linecap: 'round' }
  if (type === 'g') return base
  if (type === 'text') return { ...base, fill: '#222222', size: 40, anchor: 'start', weight: 400 }
  return { ...base, fill: '#4c6ef5', stroke: 'none', strokeWidth: 0, linecap: 'butt', linejoin: 'miter', dash: '', blur: 0 }
}

const REQUIRED: Record<ShapeType, string[]> = {
  rect: ['x', 'y', 'w', 'h'],
  circle: ['cx', 'cy', 'r'],
  ellipse: ['cx', 'cy', 'rx', 'ry'],
  line: ['x1', 'y1', 'x2', 'y2'],
  polygon: ['points'],
  path: ['d'],
  text: ['x', 'y', 'text'],
  g: [],
}

/**
 * 畫一批形狀。depth 是 use 展開的層數;checkClicks 為 false 時(define 試畫)不檢查 onClick 的目標,
 * 因為範本裡的 onClick 要等放到畫板上(draw use)時才知道有哪些形狀。
 */
function drawShapes(st: SvgState, raw: unknown, where: string, depth = 0, checkClicks = true): SvgState {
  if (depth > 4) fail(`${where}:角色範本巢狀太深(最多 4 層)`)
  const list = Array.isArray(raw) ? raw : [raw]
  const before = st.shapes
  let shapes = { ...st.shapes }
  let order = [...st.order]
  for (const item of list) {
    spend(where)
    if (!item || typeof item !== 'object' || Array.isArray(item)) fail(`${where}:每個形狀要是物件`)
    const o = item as Record<string, unknown>
    const id = o.id
    if (!validId(id)) return fail(`${where}:形狀要有 id(英數、底線、連字號、點,最長 64 字;不能用 ${[...RESERVED].slice(0, 4).join('、')} 這類保留名稱):「${String(id)}」`)
    if (o.type === 'use') {
      st = useDef({ shapes, order, defs: st.defs, grads: st.grads }, id, o, where, depth)
      shapes = { ...st.shapes }
      order = st.order
      continue
    }
    const type = o.type as ShapeType
    if (!TYPES.includes(type)) fail(`${where}:形狀「${id}」的 type 要是 ${TYPES.join('、')}`)
    const parent = o.parent == null ? null : String(o.parent)
    if (parent === id) fail(`${where}:形狀「${id}」的 parent 不能是自己`)
    if (parent !== null && own(shapes, parent)?.type !== 'g') fail(`${where}:形狀「${id}」的 parent「${parent}」要是先畫好的群組(type: "g")`)
    const existing = own(shapes, id)
    if (parent !== null && existing) {
      // 重畫既有的形狀:沿 parent 鏈往上走,遇到自己就是環(把群組放進自己的後代)
      for (let p: string | null = parent, n = 0; p !== null && n <= MAX_SHAPES; p = own(shapes, p)?.parent ?? null, n++) {
        if (p === id) fail(`${where}:形狀「${id}」的 parent「${parent}」是它自己的子孫,群組不能放進自己裡面`)
      }
    }
    const attrs = { ...defaults(type), ...checkAttrs(type, o, ['id', 'type', 'parent', 'onClick']) }
    const click = checkClick(o.onClick, where)
    for (const need of REQUIRED[type]) if (!(need in attrs)) fail(`${where}:${type}「${id}」要寫 ${need}`)
    if (!existing) {
      if (order.length >= MAX_SHAPES) fail(`形狀最多 ${MAX_SHAPES} 個`)
      order.push(id)
    } else if (existing.type === 'g' && type !== 'g') {
      // 群組被換成別的種類:底下的形狀先移除
      const gone = new Set(descendants(shapes, id))
      for (const g of gone) delete shapes[g]
      order = order.filter((x) => !gone.has(x))
    }
    shapes[id] = { type, parent, attrs, ...(click ? { click } : {}) }
    // 父群組一定要比子形狀先畫(render 依 order 建立元素):parent 換到較晚畫的群組時,把這個形狀連同後代移到最上層
    if (existing && parent !== null && order.indexOf(parent) > order.indexOf(id)) {
      const moving = new Set([id, ...descendants(shapes, id)])
      order = [...order.filter((x) => !moving.has(x)), ...order.filter((x) => moving.has(x))]
    }
  }
  const next: SvgState = { shapes, order, defs: st.defs, grads: st.grads }
  // 最外層才檢查這次新畫(或重畫)形狀的 onClick:目標要在畫完之後的畫板上
  if (depth === 0 && checkClicks) {
    for (const id of order) {
      const s = shapes[id]
      if (s.click && s !== own(before, id)) checkClickTargets(next, s.click, `${where} 形狀「${id}」的 onClick`)
    }
  }
  return next
}

const CLICK_KINDS = ['draw', 'tween', 'snap', 'undraw']
/** onClick 只能是 svg 自己的動作(一個),不能放別的演員的動作 */
function checkClick(raw: unknown, where: string): Record<string, unknown> | undefined {
  if (raw === undefined) return undefined
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return fail(`${where}:onClick 要是一個動作物件,例如 { "tween": { … } }`)
  const o = raw as Record<string, unknown>
  const kinds = CLICK_KINDS.filter((k) => Object.hasOwn(o, k))
  if (kinds.length !== 1) return fail(`${where}:onClick 要剛好有一個動作(${CLICK_KINDS.join('、')})`)
  for (const k of Object.keys(o)) if (!CLICK_KINDS.includes(k) && !['ms', 'ease'].includes(k)) fail(`${where}:onClick 不能有「${k}」`)
  if (o.ease !== undefined && !EASES.includes(o.ease as string)) fail(`${where}:onClick 的 ease 只能是 ${EASES.join('、')}`)
  if (o.ms !== undefined && !(typeof o.ms === 'number' && o.ms >= 0 && o.ms <= MAX_STEP_MS)) fail(`${where}:onClick 的 ms 要在 0–${MAX_STEP_MS} 之間`)
  return o
}

/** 用畫完之後的畫板試演一次 onClick:tween、snap、undraw 的目標要存在,draw 要畫得出來(結果丟掉) */
function checkClickTargets(st: SvgState, click: Record<string, unknown>, where: string): void {
  if (Object.hasOwn(click, 'tween')) patch(st, click.tween, `${where} tween`)
  else if (Object.hasOwn(click, 'snap')) patch(st, click.snap, `${where} snap`)
  else if (Object.hasOwn(click, 'undraw')) undraw(st, click.undraw, `${where} undraw`)
  else drawShapes(st, click.draw, `${where} draw`)
}

/** 放一個角色:ref 指向範本,變成以 id 為名的群組,範本裡的形狀改名成 <id>.<原 id> */
function useDef(st: SvgState, id: string, o: Record<string, unknown>, where: string, depth = 0): SvgState {
  const ref = o.ref
  const def = typeof ref === 'string' && !RESERVED.has(ref) ? own(st.defs, ref) : undefined
  if (!def) return fail(`${where}:use「${id}」的 ref 要是已經 define 的範本(目前有:${Object.keys(st.defs).join('、') || '沒有'})`)
  const group: Record<string, unknown> = { ...o, type: 'g' }
  delete group.ref
  let next = drawShapes(st, [group], where, depth + 1)
  const kids = def.map((k) => {
    const c = { ...(k as Record<string, unknown>) }
    c.id = `${id}.${String(c.id)}`
    c.parent = c.parent == null ? id : `${id}.${String(c.parent)}`
    return c
  })
  next = drawShapes(next, kids, where, depth + 1)
  return next
}

/** id 底下所有的子孫(不含自己);parent 不會成環(畫的時候擋掉),仍用 seen 防止意外 */
function descendants(shapes: Record<string, Shape>, id: string): string[] {
  const out: string[] = []
  const seen = new Set([id])
  const queue = [id]
  while (queue.length) {
    const cur = queue.shift()!
    for (const [k, s] of Object.entries(shapes)) {
      if (s.parent === cur && !seen.has(k)) {
        seen.add(k)
        out.push(k)
        queue.push(k)
      }
    }
  }
  return out
}

function patch(st: SvgState, raw: unknown, what: string): SvgState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return fail(`${what} 要寫成 { "<形狀id>": { 屬性… } }`)
  const shapes = { ...st.shapes }
  for (const [id, props] of Object.entries(raw as Record<string, unknown>)) {
    const s = own(shapes, id)
    if (!s) return fail(`${what}:找不到形狀「${id}」(目前有:${st.order.join('、') || '沒有'})`)
    if (!props || typeof props !== 'object' || Array.isArray(props)) fail(`${what}:「${id}」的值要是物件`)
    shapes[id] = { ...s, attrs: { ...s.attrs, ...checkAttrs(s.type, props as Record<string, unknown>, []) } }
  }
  return { shapes, order: st.order, defs: st.defs, grads: st.grads }
}

/** 移除形狀:先收集全部要刪的 id 與它們的子孫再一次刪;已經被群組帶走的 id 不算錯,只有畫板上本來就沒有的 id 才丟錯 */
function undraw(st: SvgState, raw: unknown, what = 'undraw'): SvgState {
  const ids = Array.isArray(raw) ? raw : [raw]
  const gone = new Set<string>()
  for (const id of ids) {
    if (typeof id !== 'string' || !own(st.shapes, id)) return fail(`${what}:找不到形狀「${String(id)}」(目前有:${st.order.join('、') || '沒有'})`)
    if (gone.has(id)) continue
    gone.add(id)
    for (const d of descendants(st.shapes, id)) gone.add(d)
  }
  const shapes = { ...st.shapes }
  for (const g of gone) delete shapes[g]
  return { shapes, order: st.order.filter((x) => !gone.has(x)), defs: st.defs, grads: st.grads }
}

function define(st: SvgState, raw: unknown): SvgState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return fail('define 要寫成 { "<範本名稱>": [形狀, …] }')
  const defs = { ...st.defs }
  for (const [name, list] of Object.entries(raw as Record<string, unknown>)) {
    if (!validId(name)) fail(`define:範本名稱「${name}」只能用英數、底線、連字號、點(最長 64 字,不能用 __proto__、constructor 這類保留名稱)`)
    if (!Array.isArray(list)) fail(`define:「${name}」要是形狀的陣列`)
    // 先試畫一次,有錯現在就報;範本裡的 use 要引用已經定義好的範本。onClick 的目標等放到畫板上才檢查
    drawShapes({ shapes: {}, order: [], defs, grads: st.grads }, list, `define ${name}`, 0, false)
    defs[name] = list as unknown[]
  }
  return { ...st, defs }
}

// ---------- 漸層 ----------

interface Gradient {
  type: 'linear' | 'radial'
  stops: [number, string][]
  box: number[]
}
const GRAD_BOX: Record<Gradient['type'], string[]> = { linear: ['x1', 'y1', 'x2', 'y2'], radial: ['cx', 'cy', 'r'] }
const GRAD_DEFAULT: Record<Gradient['type'], number[]> = { linear: [0, 0, 0, 1], radial: [0.5, 0.5, 0.5] }

function checkGradients(raw: unknown): Record<string, Gradient> {
  if (raw === undefined) return {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return fail('gradients 要寫成 { "<名稱>": { type, stops } }')
  const out: Record<string, Gradient> = {}
  const entries = Object.entries(raw as Record<string, unknown>)
  if (entries.length > 20) fail('漸層最多 20 個')
  for (const [name, g] of entries) {
    if (!validId(name)) fail(`漸層名稱「${name}」只能用英數、底線、連字號、點(不能用 __proto__、constructor 這類保留名稱)`)
    const o = g as Record<string, unknown>
    const type = o?.type
    if (type !== 'linear' && type !== 'radial') return fail(`漸層「${name}」的 type 要是 linear 或 radial`)
    if (!Array.isArray(o.stops) || o.stops.length < 2 || o.stops.length > 8) return fail(`漸層「${name}」的 stops 要有 2–8 個 [位置 0–1, 顏色]`)
    const stops = o.stops.map((st): [number, string] => {
      if (!Array.isArray(st) || typeof st[0] !== 'number' || st[0] < 0 || st[0] > 1) return fail(`漸層「${name}」的 stops 每個要寫 [位置 0–1, 顏色]`)
      const c = String(st[1])
      if (c.startsWith('grad:')) return fail('漸層的顏色不能再引用漸層')
      return [st[0], checkColor('stops', c)]
    })
    const box = GRAD_BOX[type].map((k, i) => {
      const v = o[k] ?? GRAD_DEFAULT[type][i]
      return typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 10 ? v : fail(`漸層「${name}」的 ${k} 要是 0–1 的數字`)
    })
    out[name] = { type, stops, box }
  }
  return out
}

let boardCounter = 0
function gradientDefs(uid: string, grads: Record<string, Gradient>): string {
  return Object.entries(grads)
    .map(([name, g]) => {
      const box = GRAD_BOX[g.type].map((k, i) => `${k}="${n3(g.box[i])}"`).join(' ')
      const stops = g.stops.map(([o, c]) => `<stop offset="${n3(o)}" stop-color="${kit.esc(c)}"/>`).join('')
      return g.type === 'linear' ? `<linearGradient id="${uid}-${name}" ${box}>${stops}</linearGradient>` : `<radialGradient id="${uid}-${name}" ${box}>${stops}</radialGradient>`
    })
    .join('')
}

// ---------- 內插 ----------

function parseColor(c: string): [number, number, number, number] | null {
  const s = c.trim().toLowerCase()
  let m = /^#([0-9a-f]{3})$/.exec(s)
  if (m) return [...[...m[1]].map((x) => parseInt(x + x, 16)), 1] as [number, number, number, number]
  m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/.exec(s)
  if (m) return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16), m[2] ? parseInt(m[2], 16) / 255 : 1]
  m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(s)
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])]
  const named: Record<string, [number, number, number, number]> = {
    black: [0, 0, 0, 1], white: [255, 255, 255, 1], red: [255, 0, 0, 1], green: [0, 128, 0, 1], blue: [0, 0, 255, 1], yellow: [255, 255, 0, 1],
    orange: [255, 165, 0, 1], purple: [128, 0, 128, 1], pink: [255, 192, 203, 1], gray: [128, 128, 128, 1], grey: [128, 128, 128, 1],
    brown: [165, 42, 42, 1], cyan: [0, 255, 255, 1], magenta: [255, 0, 255, 1],
  }
  return named[s] ?? null
}
const NUMBER = /-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi
function lerpColor(a: string, b: string, t: number): string {
  const ca = parseColor(a)
  const cb = parseColor(b)
  if (!ca || !cb) return t < 0.5 ? a : b
  const m = ca.map((x, i) => kit.lerp(x, cb[i], t))
  return `rgb(${Math.round(m[0])} ${Math.round(m[1])} ${Math.round(m[2])} / ${m[3].toFixed(3)})`
}
/** 把 d 或 points 拆成「結構(數字換成佔位)」與數字清單;結構相同才能逐數字內插 */
function splitNumbers(s: string): { skeleton: string; nums: number[] } {
  const nums: number[] = []
  const skeleton = s.replace(NUMBER, (n) => (nums.push(Number(n)), '#'))
  return { skeleton: skeleton.replace(/\s+/g, ' ').trim(), nums }
}
function lerpNumbersText(a: string, b: string, t: number): string {
  const sa = splitNumbers(a)
  const sb = splitNumbers(b)
  if (sa.skeleton !== sb.skeleton || sa.nums.length !== sb.nums.length) return t < 0.5 ? a : b
  let i = 0
  return sb.skeleton.replace(/#/g, () => String(Number(kit.lerp(sa.nums[i], sb.nums[i++], t).toFixed(3)))).replace(/ ?, ?/g, ',')
}

function mix(key: string, a: number | string | undefined, b: number | string, t: number): number | string {
  if (a === undefined || a === b) return b
  if (typeof a === 'number' && typeof b === 'number') return kit.lerp(a, b, t)
  if (typeof a === 'string' && typeof b === 'string') {
    if (key === 'fill' || key === 'stroke') return lerpColor(a, b, t)
    if (key === 'd' || key === 'points') return lerpNumbersText(a, b, t)
  }
  return t < 0.5 ? a : b
}

const EASES = ['linear', 'inQuad', 'outQuad', 'inOutQuad', 'inCubic', 'outCubic', 'inOutCubic', 'outQuart', 'outExpo', 'outBack', 'outElastic']

// ---------- 畫 ----------

const SVGNS = 'http://www.w3.org/2000/svg'
const TAG: Record<ShapeType, string> = { rect: 'rect', circle: 'circle', ellipse: 'ellipse', line: 'line', polygon: 'polygon', path: 'path', text: 'text', g: 'g' }
const NUM_ATTR: Record<string, string> = { x: 'x', y: 'y', w: 'width', h: 'height', rx: 'rx', ry: 'ry', cx: 'cx', cy: 'cy', r: 'r', x1: 'x1', y1: 'y1', x2: 'x2', y2: 'y2' }

const n3 = (v: unknown): string => Number(Number(v).toFixed(3)).toString()

const attrCache = new WeakMap<object, Map<string, string>>()
/** 只有值變了才寫 SVG 屬性 */
function setAttr(el: SVGElement, name: string, value: string): void {
  let c = attrCache.get(el)
  if (!c) attrCache.set(el, (c = new Map()))
  if (c.get(name) === value) return
  c.set(name, value)
  el.setAttribute(name, value)
}

const paintColor = (uid: string, v: unknown): string => (typeof v === 'string' && v.startsWith('grad:') ? `url(#${uid}-${v.slice(5)})` : String(v))

/** 不能是負數的屬性:outBack、outElastic 這類緩動會短暫衝過頭,補間到 0 附近時可能變負,SVG 會整個不畫或畫錯 */
const NON_NEG = ['r', 'rx', 'ry', 'w', 'h', 'strokeWidth', 'size', 'blur']

function paint(el: SVGElement, type: ShapeType, raw: Attrs, fade: number, uid: string): void {
  const a: Attrs = { ...raw }
  for (const k of NON_NEG) if (typeof a[k] === 'number') a[k] = Math.max(0, a[k] as number)
  if (typeof a.opacity === 'number') a.opacity = Math.min(1, Math.max(0, a.opacity))
  if (typeof a.weight === 'number') a.weight = Math.min(900, Math.max(100, a.weight))
  for (const [k, attr] of Object.entries(NUM_ATTR)) if (k in a) setAttr(el, attr, n3(a[k]))
  if (type === 'path') setAttr(el, 'd', String(a.d))
  if (type === 'polygon') setAttr(el, 'points', String(a.points))
  if (type === 'text') {
    kit.setIf(el, 'text', String(a.text))
    setAttr(el, 'font-size', n3(a.size))
    setAttr(el, 'font-weight', n3(a.weight))
    setAttr(el, 'text-anchor', String(a.anchor))
  }
  if (type !== 'g') {
    setAttr(el, 'fill', type === 'line' ? 'none' : paintColor(uid, a.fill))
    setAttr(el, 'stroke', paintColor(uid, a.stroke ?? 'none'))
    setAttr(el, 'stroke-width', n3(a.strokeWidth ?? 0))
    setAttr(el, 'stroke-linecap', String(a.linecap ?? 'butt'))
    setAttr(el, 'stroke-linejoin', String(a.linejoin ?? 'miter'))
    setAttr(el, 'stroke-dasharray', a.dash ? String(a.dash) : 'none')
    kit.setIf(el, 'filter', Number(a.blur) > 0 ? `blur(${n3(a.blur)}px)` : '')
  }
  setAttr(el, 'class', String(a.cls ?? ''))
  setAttr(el, 'opacity', n3(Number(a.opacity) * fade))
  const sx = Number(a.scale) * Number(a.scaleX)
  const sy = Number(a.scale) * Number(a.scaleY)
  // CSS 的 transform 會蓋過 transform 屬性,所以平移、旋轉、縮放全放在一起;transform-box: fill-box(見 actor.css)讓中心是形狀自己的中心
  kit.setIf(el, 'transform', `translate(${n3(a.tx)}px, ${n3(a.ty)}px) rotate(${n3(a.rotate)}deg) scale(${n3(sx)}, ${n3(sy)})`)
  kit.setIf(el, 'transformOrigin', String(a.origin))
}

const actor = defineActor<SvgKind, SvgStep, SvgProps, SvgState, SvgTarget>({
  name: 'svg',
  kinds: ['draw', 'tween', 'snap', 'undraw', 'define'],

  // 學員點形狀:有 onClick 的形狀演它的步驟。selfPress 演員舞台一律標成可自由操作(stage.ts 的 data-free),cast 不用寫 free: true
  selfPress: true,
  hotspots(state) {
    return Object.entries(state.shapes)
      .filter(([, s]) => s.click)
      .map(([id, s]) => ({ target: `shape:${id}`, label: id, step: s.click as SvgStep }))
  },

  duration(kind) {
    if (kind === 'tween') return 800
    if (kind === 'draw') return 400
    if (kind === 'undraw') return 300
    return 50 // snap、define
  },
  autoFocus() {
    return false
  },

  init(props) {
    const vb = props.viewBox
    work = 0
    // 寬高 < 1 會在輸出時四捨五入成 0(整塊畫板消失),所以要求至少 1
    if (vb !== undefined && !(Array.isArray(vb) && vb.length === 4 && vb.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= LIMIT) && vb[2] >= 1 && vb[3] >= 1)) {
      fail(`viewBox 要寫 [x, y, 寬, 高](數字,寬高至少 1,不超過 ${LIMIT})`)
    }
    if (props.background !== undefined) checkColor('background', props.background)
    const grads = checkGradients(props.gradients)
    knownGradients = new Set(Object.keys(grads))
    compileCss(props.css, 'v', knownGradients)
    const empty: SvgState = { shapes: {}, order: [], defs: {}, grads: Object.keys(grads) }
    const withDefs = props.defs === undefined ? empty : define(empty, props.defs)
    return props.shapes === undefined ? withDefs : drawShapes(withDefs, props.shapes, 'props.shapes')
  },

  apply(st, kind, step) {
    knownGradients = new Set(st.grads)
    work = 0
    if (step.ease !== undefined && !EASES.includes(step.ease)) fail(`ease 只能是 ${EASES.join('、')}`)
    if (typeof step.ms === 'number' && (step.ms < 0 || step.ms > MAX_STEP_MS)) fail(`ms 要在 0–${MAX_STEP_MS} 之間`)
    if (kind === 'define') return define(st, step.define)
    if (kind === 'draw') return drawShapes(st, step.draw, 'draw')
    if (kind === 'tween') return patch(st, step.tween, 'tween')
    if (kind === 'snap') return patch(st, step.snap, 'snap')
    return undraw(st, step.undraw)
  },

  mount(root, props) {
    root.classList.add('A-svg')
    const vb = props.viewBox ?? [0, 0, 1600, 900]
    const uid = `sv${++boardCounter}`
    const gradDefs = gradientDefs(uid, checkGradients(props.gradients))
    const css = compileCss(props.css, uid, new Set(Object.keys(checkGradients(props.gradients))))
    const bg = props.background ? checkColor('background', props.background) : 'none'
    root.innerHTML = `<svg class="sv-board" data-uid="${uid}" viewBox="${vb.map(n3).join(' ')}" preserveAspectRatio="xMidYMid meet"><rect class="sv-bg" x="${n3(vb[0])}" y="${n3(vb[1])}" width="${n3(vb[2])}" height="${n3(vb[3])}" fill="${kit.esc(bg)}"/><defs>${gradDefs}</defs>${css ? `<style>${css}</style>` : ''}<g class="sv-layer"></g></svg>`
    const board = root.querySelector<SVGSVGElement>('.sv-board')!
    const layer = root.querySelector<SVGGElement>('.sv-layer')!
    const els = new Map<string, SVGElement>()
    let last: SvgState = { shapes: {}, order: [], defs: {}, grads: [] }

    /** 依目前要畫的形狀清單整理元素:缺的建立、多的移除、順序與父子關係對齊 */
    const sync = (shapes: Record<string, Shape>, order: string[]): void => {
      for (const [id, el] of els) {
        if (!shapes[id] || el.dataset.type !== shapes[id].type) {
          el.remove()
          els.delete(id)
        }
      }
      for (const id of order) {
        const s = shapes[id]
        let el = els.get(id)
        if (!el) {
          el = document.createElementNS(SVGNS, TAG[s.type]) as SVGElement
          el.dataset.type = s.type
          el.dataset.id = id
          els.set(id, el)
        }
        const host = s.parent ? els.get(s.parent) : layer
        // 父元素一定在 order 前面(畫的時候檢查過);順序與位置對齊
        if (host && el.parentNode !== host) host.appendChild(el)
      }
      // 同一層裡依 order 排前後
      for (const id of order) {
        const el = els.get(id)
        if (el?.parentNode) el.parentNode.appendChild(el)
      }
    }

    return {
      render(frame) {
        const view = frame.view
        if (!view) return
        const ev = view.ev && ['draw', 'tween', 'snap', 'undraw', 'define'].includes(view.ev.kind) ? view.ev : null
        const step = (ev?.step ?? {}) as SvgStep
        const p = ev ? kit.progress(ev.local, 0, ev.dur) : 1
        const easeName = ev?.kind === 'tween' ? (step.ease ?? 'inOutCubic') : 'outCubic'
        const e = (kit.ease as unknown as Record<string, (x: number) => number>)[easeName](p)
        const cur = view.state
        last = cur
        const prev = view.prev
        // 進行中的 undraw:被移除的形狀還在 prev 裡,淡出
        const leaving = ev?.kind === 'undraw' ? prev.order.filter((id) => !cur.shapes[id]) : []
        const order = [...cur.order, ...leaving]
        const shapes: Record<string, Shape> = { ...cur.shapes }
        for (const id of leaving) shapes[id] = prev.shapes[id]
        // 被移除形狀的父群組可能同時被移除:依 prev 的順序排,父的在前
        const ordered = ev?.kind === 'undraw' ? prev.order.filter((id) => shapes[id]).concat(cur.order.filter((id) => !prev.shapes[id])) : order
        sync(shapes, ordered)
        for (const id of ordered) {
          const s = shapes[id]
          const before = ev?.kind === 'tween' ? prev.shapes[id] : undefined
          const a: Attrs = {}
          for (const [k, v] of Object.entries(s.attrs)) a[k] = before && before.type === s.type ? mix(k, before.attrs[k], v, e) : v
          let fade = 1
          if (ev?.kind === 'draw' && !prev.shapes[id]) fade = e
          if (leaving.includes(id)) fade = 1 - e
          const el = els.get(id)!
          paint(el, s.type, a, fade, uid)
          if (s.click) {
            el.setAttribute('data-click', '1')
            el.setAttribute('data-t', `shape:${id}`)
          } else {
            el.removeAttribute('data-click')
            el.removeAttribute('data-t')
          }
        }
      },

      press(name) {
        // 點到零件時,往上找最近一個有 onClick 的形狀(整個角色的 onClick 寫在群組上)
        let id: string | null | undefined = /^shape:(.+)$/.exec(name)?.[1]
        let click: Record<string, unknown> | undefined
        for (let n = 0; id && n < 8 && !click; n++) {
          const sh: Shape | undefined = own(last.shapes, id)
          click = sh?.click
          id = sh?.parent
        }
        return click ? [{ ...click } as never] : null
      },

      target(name) {
        if (name === 'window') return board as unknown as HTMLElement
        const m = /^shape:(.+)$/.exec(name)
        return (m && (els.get(m[1]) as unknown as HTMLElement | undefined)) || null
      },
    }
  },
})

export default actor

// 開發時引擎的程式一改就整頁重新載入(見 ../index.ts 的說明)。
if (import.meta.hot) import.meta.hot.accept(() => location.reload())
