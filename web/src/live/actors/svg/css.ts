// svg 演員的受限 CSS:腳本可以寫 props.css(類別選擇器 + 白名單屬性),編譯成只作用在這塊畫板的樣式。
// 安全做法:先把可用字元限縮到一小組(沒有反斜線、@、斜線星號、引號、=、<、>),
// 再逐條規則、逐個宣告用嚴格格式比對;輸出的字串全由比對通過的片段重新組成,不會原樣轉貼使用者的文字。
// 沒有 url()、@import、@keyframes、animation、position,所以連不出去、也不會蓋住舞台其他東西。
// 也不開放 transition:畫面是時間的函式(見 actor.css),瀏覽器自己跑的過渡會讓逐格截圖、錄影、拖進度條的結果不穩定。

const OK_CHARS = /^[A-Za-z0-9 .,:;#%(){}\-+\n\r\t]*$/
const MAX_CSS = 8000
const MAX_RULES = 60

const NUM = '-?\\d{1,4}(?:\\.\\d{1,3})?'
const HEX = '#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})'
const RGBA = 'rgba?\\(\\s*\\d{1,3}\\s*,\\s*\\d{1,3}\\s*,\\s*\\d{1,3}\\s*(?:,\\s*(?:0|1|0?\\.\\d+)\\s*)?\\)'
const NAME = '(?:none|transparent|black|white|red|green|blue|yellow|orange|purple|pink|gray|grey|brown|cyan|magenta)'
const COLOR = `(?:${HEX}|${RGBA}|${NAME})`
const COLOR_RE = new RegExp(`^${COLOR}$`)
const NUM_RE = new RegExp(`^${NUM}$`)
const FILTER_ITEM = new RegExp(
  `(?:blur\\(${NUM}px\\)|(?:brightness|contrast|saturate|grayscale|sepia)\\(${NUM}\\)|hue-rotate\\(${NUM}deg\\)|drop-shadow\\(${NUM}(?:px)?\\s+${NUM}(?:px)?\\s+${NUM}(?:px)?\\s+${COLOR}\\))`,
  'g',
)
const BLENDS = new Set(['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'color-dodge', 'color-burn', 'hard-light', 'soft-light', 'difference', 'exclusion'])
/** 和時間有關、刻意不開放的屬性:給專門的說明 */
const TIMED = /^(transition|animation)(-[a-z-]+)?$/

const fail = (m: string): never => {
  throw new Error(`svg:css ${m}`)
}

type Check = (v: string, grads: Set<string>, uid: string) => string

const num = (min: number, max: number): Check => (v) => (NUM_RE.test(v) && +v >= min && +v <= max ? v : fail(`數字要在 ${min}–${max}:「${v}」`))
const paint: Check = (v, grads, uid) => {
  const g = /^grad\(([A-Za-z0-9_-]{1,40})\)$/.exec(v)
  if (g) return grads.has(g[1]) ? `url(#${uid}-${g[1]})` : fail(`找不到漸層「${g[1]}」`)
  return COLOR_RE.test(v) ? v : fail(`顏色不接受「${v}」(可用 #rrggbb、rgb()、基本顏色名稱、grad(名稱))`)
}
const oneOf = (...list: string[]): Check => (v) => (list.includes(v) ? v : fail(`只能是 ${list.join('、')}:「${v}」`))

/** 可用的屬性與各自的值檢查 */
const PROPS: Record<string, Check> = {
  fill: paint,
  stroke: paint,
  opacity: num(0, 1),
  'stroke-width': num(0, 200),
  'stroke-dashoffset': num(-5000, 5000),
  'stroke-dasharray': (v) => (/^\d{1,4}(?:\.\d{1,2})?(?:[ ,]+\d{1,4}(?:\.\d{1,2})?){0,5}$/.test(v) ? v : fail(`stroke-dasharray 只能放數字:「${v}」`)),
  'stroke-linecap': oneOf('butt', 'round', 'square'),
  'stroke-linejoin': oneOf('miter', 'round', 'bevel'),
  'paint-order': oneOf('normal', 'stroke', 'stroke fill'),
  'mix-blend-mode': (v) => (BLENDS.has(v) ? v : fail(`mix-blend-mode 不接受「${v}」`)),
  cursor: oneOf('pointer', 'grab', 'default', 'help', 'crosshair'),
  'font-weight': num(100, 900),
  'font-style': oneOf('normal', 'italic'),
  'letter-spacing': (v) => (new RegExp(`^${NUM}px$`).test(v) && Math.abs(parseFloat(v)) <= 40 ? v : fail(`letter-spacing 要寫成 數字px:「${v}」`)),
  filter: (v) => {
    const items = v.match(FILTER_ITEM) ?? []
    if (!items.length || items.length > 4 || v.replace(FILTER_ITEM, '').trim() !== '') return fail(`filter 只能用 blur、drop-shadow、brightness、contrast、saturate、grayscale、sepia、hue-rotate(最多 4 個):「${v}」`)
    for (const n of v.replace(new RegExp(COLOR, 'g'), '').match(new RegExp(NUM, 'g')) ?? []) if (Math.abs(+n) > 100) return fail('filter 的數字不要超過 100')
    return items.join(' ')
  },
}

const SEL_PART = '\\.[A-Za-z0-9_-]{1,40}(?::hover|:active)?'
const SELECTOR = new RegExp(`^${SEL_PART}(?: ${SEL_PART}){0,3}$`)

/** 編譯 props.css:回傳可直接放進畫板 <style> 的文字(沒有 css 就是空字串);不合法就丟錯 */
export function compileCss(raw: unknown, uid: string, grads: Set<string>): string {
  if (raw === undefined || raw === '') return ''
  if (typeof raw !== 'string') return fail('css 要寫成字串')
  if (raw.length > MAX_CSS) return fail(`css 不超過 ${MAX_CSS} 字`)
  if (!OK_CHARS.test(raw)) return fail('css 含有不允許的字元(不能用反斜線、@、斜線、星號、引號、等號、角括號)')
  const scope = `svg.sv-board[data-uid="${uid}"] `
  const out: string[] = []
  const rules = raw.split('}')
  if (rules.pop()?.trim()) return fail('最後一條規則少了 }')
  if (rules.length > MAX_RULES) return fail(`規則最多 ${MAX_RULES} 條`)
  for (const rule of rules) {
    const open = rule.indexOf('{')
    if (open < 0 || rule.indexOf('{', open + 1) >= 0) return fail(`規則格式要是「選擇器 { 屬性: 值; }」:「${rule.trim().slice(0, 40)}」`)
    const sels = rule
      .slice(0, open)
      .split(',')
      .map((s) => s.trim().replace(/\s+/g, ' '))
    for (const s of sels) if (!SELECTOR.test(s)) return fail(`選擇器只能是 .類別、.類別:hover、.類別:active,可用空格接後代:「${s}」`)
    const decls: string[] = []
    for (const d of rule.slice(open + 1).split(';')) {
      if (!d.trim()) continue
      const colon = d.indexOf(':')
      if (colon < 0) return fail(`宣告要是「屬性: 值」:「${d.trim()}」`)
      const prop = d.slice(0, colon).trim()
      const val = d.slice(colon + 1).trim().replace(/\s+/g, ' ')
      if (TIMED.test(prop)) return fail(`不開放「${prop}」:畫面要能逐格截圖與拖進度條,瀏覽器自己跑的過渡、動畫會不穩定;要動請用 tween 動作`)
      const check = Object.hasOwn(PROPS, prop) ? PROPS[prop] : undefined
      if (!check) return fail(`不開放屬性「${prop}」(可用:${Object.keys(PROPS).join('、')})`)
      decls.push(`${prop}: ${check(val, grads, uid)}`)
    }
    out.push(`${sels.map((s) => scope + s).join(', ')} { ${decls.join('; ')} }`)
  }
  return out.join('\n')
}
