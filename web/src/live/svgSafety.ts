// svgSafety.ts — 佈景 svg 的白名單檢查(svg 是直接塞進頁面的)。清單在 scenespec/spec.json,和後端讀同一份;寫法與訊息和後端 rule_scenery.go 相同。
import spec from '../../../server/internal/scriptcheck/scenespec/spec.json' with { type: 'json' }

/** 佈景的 svg 是直接塞進頁面的:只收畫圖用的元素 */
export const SVG_TAGS: readonly string[] = spec.svgTags
/** 可用的屬性(小寫比對):只有畫圖用的;沒有事件屬性、href、data-*、class。後端 rule_scenery.go 讀同一份清單 */
export const SVG_ATTRS: readonly string[] = spec.svgAttrs
/** style 屬性裡可用的 CSS 屬性 */
export const SVG_STYLE_PROPS: readonly string[] = spec.svgStyleProps
/** 值裡可用的函式;url() 另外限定只能是頁內參照 url(#id) */
export const SVG_FUNCS: readonly string[] = spec.svgFuncs
/** 一個屬性值裡最多幾個左括號 */
const SVG_MAX_PARENS: number = spec.svgMaxParens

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

/** value 在 at 之前結尾的函式名(小寫)。只往回看名字本身(同後端 funcBefore),括號很多時才不會是平方時間 */
function funcBefore(value: string, at: number): string {
  let end = at
  while (end > 0 && '\t\n\f\r '.includes(value[end - 1]!)) end--
  let start = end
  while (start > 0 && /[A-Za-z-]/.test(value[start - 1]!)) start--
  return end - start > 32 ? '' : value.slice(start, end).toLowerCase()
}

/** 引用進錯誤訊息的內容截短 */
const shorten = (s: string): string => (s.length > 40 ? `${s.slice(0, 40)}…` : s)

const EXTERNAL = '不能有事件屬性、連結或外部資源'
const MALFORMED = 'svg 寫法不完整(屬性之間要空格、引號要成對;文字裡的 < 請寫 &lt;)'

function badValue(name: string, value: string): string | null {
  const why = (m: string) => `屬性「${name}」${m}(${EXTERNAL})`
  if (BAD_VALUE.test(value)) return why('的值不能用 &、反斜線、@、註解或控制字元')
  if (value.split('(').length - 1 > SVG_MAX_PARENS) return why('的括號太多')
  for (let at = value.indexOf('('); at >= 0; at = value.indexOf('(', at + 1)) {
    const fn = funcBefore(value, at)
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
  const badTag = (tag: string) => (SVG_TAGS.includes(tag.toLowerCase()) ? null : `不能用 <${shorten(tag)}>(只能用畫圖的元素)`)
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
      if (!SVG_ATTRS.includes(name)) return `不能用屬性「${shorten(attr[1]!)}」(${EXTERNAL})`
      const wrong = badValue(name, attr[2] ?? attr[3] ?? attr[4] ?? '')
      if (wrong) return wrong
    }
    const end = read(TAG_END, at)
    if (!end) return MALFORMED
    at += end[0].length
  }
  return null
}
