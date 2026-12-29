// 即時腳本截圖(MCP 的 live_screenshot)的 DOM 版:scope = stage(整個舞台)與 actor:<代號>(單一演員)。
// 沒有加函式庫:同步階段把目標元素深複製,把「算好的樣式」逐一寫進複本(複本離開頁面後不再吃 CSS),
// 非同步階段把圖片、背景圖轉成 data URL,包成 <svg><foreignObject> 交給 <img> 解碼,再畫進 canvas 輸出 PNG。
// 同步階段要在舞台畫到想截的時間之後、再畫回去之前呼叫(和 captureSvg 的 serializeBoards 一樣)。
// shadow root(open)會展開;限制:網頁字型不會嵌進去(退回系統字型);伪元素只處理有文字內容的 ::before/::after;捲動位置不保留(browser 演員的網頁內容只截到捲動頂端)、video、跨來源 iframe 截不到(跨來源 iframe 畫成灰底)。
// 外部資源只抓 data:/blob: 與同源素材白名單(isCapturableAsset),且不帶憑證;其餘畫成空白圖。
import { visibleAlpha } from './captureSvg'

export const CAPTURE_MAX_SIDE = 1280

export type CaptureTarget = { kind: 'svg' } | { kind: 'stage' } | { kind: 'actor'; id: string }

/** 解析 scope:省略 = svg、stage、actor:<代號>;其他回 error(說明可用的寫法) */
export function parseScope(scope: string | undefined): CaptureTarget | { error: string } {
  const s = (scope ?? '').trim()
  if (s === '' || s === 'svg') return { kind: 'svg' }
  if (s === 'stage') return { kind: 'stage' }
  const m = /^actor:(.*)$/.exec(s)
  if (m) {
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(m[1])) return { error: `截圖範圍「${s}」的演員代號不合法(只能是英數、底線、連字號,例如 actor:b)` }
    return { kind: 'actor', id: m[1] }
  }
  return { error: `截圖範圍「${s}」不認得(可用:svg、stage、actor:<代號>)` }
}

/** 輸出尺寸:長邊不超過 max(只縮小、不放大);寬高至少 1 */
export function fitSize(w: number, h: number, max = CAPTURE_MAX_SIDE): { width: number; height: number; scale: number } {
  const side = Math.max(w, h)
  const scale = side > max ? max / side : 1
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)), scale }
}

/** 序列化好、等著畫成圖的一塊 DOM */
export interface DomShot {
  /** 版面尺寸(未被舞台縮放的 CSS 像素) */
  w: number
  h: number
  root: HTMLElement
  /** 需要轉成 data URL 的外部資源;轉完呼叫 apply */
  assets: { url: string; apply: (dataUrl: string) => void }[]
  /** 截不到、已略過的東西(跨來源 iframe 等) */
  skipped: string[]
}

const INHERITED = new Set([
  'color', 'cursor', 'direction', 'font', 'font-family', 'font-size', 'font-style', 'font-variant', 'font-weight', 'font-stretch',
  'font-kerning', 'font-feature-settings', 'font-variation-settings', 'letter-spacing', 'line-height', 'list-style', 'list-style-type',
  'list-style-position', 'text-align', 'text-indent', 'text-transform', 'text-shadow', 'text-rendering', 'white-space', 'word-break',
  'word-spacing', 'overflow-wrap', 'word-wrap', 'visibility', 'fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width',
  'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-miterlimit',
  'paint-order', 'text-anchor', 'dominant-baseline', 'writing-mode', 'tab-size', 'quotes', 'caret-color', 'color-scheme',
  '-webkit-text-fill-color', '-webkit-text-stroke-color', '-webkit-text-stroke-width', '-webkit-font-smoothing',
])
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'LINK', 'META', 'TEMPLATE', 'NOSCRIPT'])
const XHTML = 'http://www.w3.org/1999/xhtml'
const URL_RE = /url\((["']?)(.*?)\1\)/g
// 不寫進複本的屬性(互動、動畫與位置由我們自己決定)
const DROP_PROPS = new Set(['transition', 'animation', 'cursor', 'pointer-events', 'perspective-origin', 'transform-origin'])

type Win = Window & typeof globalThis

const defaultsCache = new WeakMap<Document, Map<string, Map<string, string>>>()

/** 同一種標籤在沒有任何樣式時的算出值(比對「非繼承」屬性,一樣就不必寫進複本) */
function defaultsOf(el: Element, win: Win): Map<string, string> {
  const doc = el.ownerDocument
  let byTag = defaultsCache.get(doc)
  if (!byTag) defaultsCache.set(doc, (byTag = new Map()))
  const key = `${el.namespaceURI}|${el.localName}`
  let m = byTag.get(key)
  if (m) return m
  m = new Map()
  const host = doc.createElement('div')
  host.style.cssText = 'position:fixed;left:-99999px;top:0;width:0;height:0;overflow:hidden;visibility:hidden'
  const probe = doc.createElementNS(el.namespaceURI, el.localName)
  host.appendChild(probe)
  ;(doc.body ?? doc.documentElement).appendChild(host)
  const cs = win.getComputedStyle(probe)
  for (let i = 0; i < cs.length; i++) m.set(cs[i], cs.getPropertyValue(cs[i]))
  host.remove()
  byTag.set(key, m)
  return m
}

function cleanText(s: string): string {
  // XML 不容許的控制字元
  // eslint-disable-next-line no-control-regex
  return s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
}

function inlineStyle(src: Element, dst: Element, win: Win, parent: CSSStyleDeclaration | null, shot: DomShot, forceAll = false): CSSStyleDeclaration {
  const cs = win.getComputedStyle(src)
  const defs = defaultsOf(src, win)
  let css = ''
  for (let i = 0; i < cs.length; i++) {
    const n = cs[i]
    if (DROP_PROPS.has(n)) continue
    const v = cs.getPropertyValue(n)
    if (INHERITED.has(n)) {
      if (!forceAll && parent && parent.getPropertyValue(n) === v) continue
    } else if (defs.get(n) === v) continue
    css += `${n}:${v};`
  }
  const withAssets = css.replace(URL_RE, (all, _q: string, u: string) => {
    if (!u || u.startsWith('data:') || u.startsWith('#')) return all
    const abs = new URL(u, src.ownerDocument.baseURI).href
    return `url("__asset:${abs}")`
  })
  // 背景圖等 url(...) 先放佔位,非同步階段換成 data URL
  const placeholders = [...withAssets.matchAll(/url\("__asset:([^"]*)"\)/g)].map((m) => m[1])
  if (placeholders.length) {
    let cur = withAssets
    const write = () => (dst as HTMLElement).setAttribute('style', cur.replace(/url\("__asset:([^"]*)"\)/g, 'url("$1")'))
    write()
    for (const url of new Set(placeholders)) {
      shot.assets.push({
        url,
        apply: (data) => {
          cur = cur.split(`url("__asset:${url}")`).join(`url("${data}")`)
          ;(dst as HTMLElement).setAttribute('style', cur.replace(/url\("__asset:([^"]*)"\)/g, 'url("none")'))
        },
      })
    }
  } else {
    dst.setAttribute('style', withAssets)
  }
  return cs
}

function pseudoNode(src: Element, which: '::before' | '::after', win: Win): HTMLElement | null {
  const cs = win.getComputedStyle(src, which)
  const m = /^"([\s\S]*)"$/.exec(cs.content)
  if (!m || cs.display === 'none') return null
  const span = src.ownerDocument.createElementNS(XHTML, 'span') as HTMLElement
  let css = ''
  for (let i = 0; i < cs.length; i++) css += `${cs[i]}:${cs.getPropertyValue(cs[i])};`
  span.setAttribute('style', css)
  span.textContent = cleanText(m[1])
  return span
}

function cloneInto(src: Node, win: Win, parentCs: CSSStyleDeclaration | null, shot: DomShot, forceAll = false): Node | null {
  if (src.nodeType === Node.TEXT_NODE) return src.ownerDocument!.createTextNode(cleanText(src.nodeValue ?? ''))
  if (src.nodeType !== Node.ELEMENT_NODE) return null
  const el = src as Element
  if (SKIP_TAGS.has(el.tagName.toUpperCase())) return null
  const tag = el.localName.toLowerCase()
  const outDoc = document

  if (tag === 'iframe') {
    const f = el as HTMLIFrameElement
    const box = outDoc.createElementNS(XHTML, 'div') as HTMLElement
    inlineStyle(el, box, win, parentCs, shot, forceAll)
    let inner: Document | null = null
    try {
      inner = f.contentDocument
    } catch {
      inner = null
    }
    if (!inner || !inner.documentElement) {
      shot.skipped.push('跨來源或尚未載入的 iframe(畫成灰底)')
      box.style.background = '#e5e7eb'
      return box
    }
    const iw = (inner.defaultView ?? win) as Win
    const innerRoot = outDoc.createElementNS(XHTML, 'div') as HTMLElement
    const html = inner.documentElement
    const body = inner.body ?? html
    const bodyCs = inlineStyle(body, innerRoot, iw, null, shot, true)
    // 頁面背景常寫在 html 上
    const htmlBg = iw.getComputedStyle(html).backgroundColor
    if (htmlBg && htmlBg !== 'rgba(0, 0, 0, 0)' && innerRoot.style.backgroundColor === '') innerRoot.style.backgroundColor = htmlBg
    innerRoot.style.width = `${f.clientWidth}px`
    innerRoot.style.height = `${f.clientHeight}px`
    innerRoot.style.overflow = 'hidden'
    innerRoot.style.margin = '0'
    for (const c of Array.from(body.childNodes)) {
      const k = cloneInto(c, iw, bodyCs, shot)
      if (k) innerRoot.appendChild(k)
    }
    box.appendChild(innerRoot)
    return box
  }

  const out = el.cloneNode(false) as Element
  // 舊的屬性(class/id/事件)在複本裡沒有用,留著無妨;但 style 一律改成算好的樣式
  out.removeAttribute('style')
  for (const a of Array.from(out.attributes)) if (/^on/i.test(a.name)) out.removeAttribute(a.name)
  const cs = inlineStyle(el, out, win, parentCs, shot, forceAll)

  if (tag === 'canvas') {
    const c = el as HTMLCanvasElement
    const img = outDoc.createElementNS(XHTML, 'img') as HTMLImageElement
    img.setAttribute('style', out.getAttribute('style') ?? '')
    try {
      img.setAttribute('src', c.toDataURL('image/png'))
    } catch {
      shot.skipped.push('讀不到內容的 canvas')
    }
    return img
  }
  if (tag === 'img') {
    const i = el as HTMLImageElement
    const src2 = i.currentSrc || i.src
    out.removeAttribute('srcset')
    out.removeAttribute('loading')
    if (src2 && !src2.startsWith('data:')) {
      out.setAttribute('src', '')
      shot.assets.push({ url: src2, apply: (d) => out.setAttribute('src', d) })
    }
    return out
  }
  if (tag === 'video' || tag === 'audio') {
    shot.skipped.push('video/audio')
    return out
  }
  if (tag === 'input') {
    const inp = el as HTMLInputElement
    out.setAttribute('value', inp.value)
    if (inp.checked) out.setAttribute('checked', 'checked')
    else out.removeAttribute('checked')
  }
  if (tag === 'textarea') out.textContent = cleanText((el as HTMLTextAreaElement).value)

  if (tag !== 'textarea') {
    const before = pseudoNode(el, '::before', win)
    if (before) out.appendChild(before)
    // 開啟的 shadow root(browser 演員的網頁內容就放在 .bw-frame 的 shadow 裡):內容取代 light DOM 子節點
    for (const c of childNodesOf(el)) {
      const k = cloneInto(c, win, cs, shot)
      if (k) out.appendChild(k)
    }
    const after = pseudoNode(el, '::after', win)
    if (after) out.appendChild(after)
  }
  return out
}

function describeNotVisible(what: string): Error {
  return new Error(`${what}目前看不到(未登場、已退場或完全透明):請用 live_seek / at_ms 選一個它在場的時間點再截`)
}

/** 同步階段:把目標元素複製成可以序列化的一塊(目標 = 整個舞台或單一演員的 .slot) */
export function serializeDom(stageEl: HTMLElement, target: Exclude<CaptureTarget, { kind: 'svg' }>): DomShot {
  let el: HTMLElement
  if (target.kind === 'stage') {
    el = stageEl
    if (!stageEl.isConnected) throw new Error('編輯器的預覽舞台不在頁面上(編輯器頁面不在前景?):請把頁面切到影片編輯器再截')
  } else {
    const found = stageEl.querySelector<HTMLElement>(`.slot[data-cast="${CSS.escape(target.id)}"]`)
    if (!found) throw new Error(`舞台上找不到演員「${target.id}」(代號不在 cast 裡,或這個時間點它還沒出場/已經退場而被移出舞台)`)
    if (visibleAlpha(found) <= 0) throw describeNotVisible(`演員「${target.id}」`)
    el = found
  }
  const win = (el.ownerDocument.defaultView ?? window) as Win
  const w = el.offsetWidth || el.getBoundingClientRect().width
  const h = el.offsetHeight || el.getBoundingClientRect().height
  if (!(w > 0 && h > 0)) {
    if (target.kind === 'actor') throw describeNotVisible(`演員「${target.id}」`)
    throw new Error('預覽舞台的尺寸是 0(編輯器頁面不在前景、或預覽被收起來了):請把頁面切到影片編輯器再截')
  }
  const shot: DomShot = { w, h, root: null as unknown as HTMLElement, assets: [], skipped: [] }
  const parentCs = el.parentElement ? win.getComputedStyle(el.parentElement) : null
  const root = cloneInto(el, win, parentCs, shot, true) as HTMLElement
  // 根元素擺在 (0,0),不吃舞台的縮放與位移
  root.style.position = 'relative'
  root.style.left = '0'
  root.style.top = '0'
  root.style.right = 'auto'
  root.style.bottom = 'auto'
  root.style.margin = '0'
  root.style.transform = 'none'
  root.style.translate = 'none'
  root.style.scale = 'none'
  root.style.rotate = 'none'
  root.style.width = `${w}px`
  root.style.height = `${h}px`
  shot.root = root
  return shot
}

const ASSET_PREFIXES = ['/assets/', '/art/', '/brand/', '/local/', '/src/']
const ASSET_EXT_RE = /\.(png|jpe?g|gif|webp|svg|avif|ico)$/i

/** 截圖時允許抓成 data URL 的網址:data:/blob:,或同源且屬於素材白名單(靜態資源路徑、圖片副檔名且不在 /api/ 底下)。其他一律略過(畫成空白圖),避免內容指定同源 API 路徑把受保護資料讀進圖裡 */
export function isCapturableAsset(url: string, origin: string): boolean {
  if (/^(data|blob):/i.test(url)) return true
  let u: URL
  try {
    u = new URL(url, origin)
  } catch {
    return false
  }
  if (u.origin !== origin) return false
  const p = u.pathname
  if (p === '/api' || p.startsWith('/api/')) return false
  if (p.includes('..')) return false
  return ASSET_PREFIXES.some((x) => p.startsWith(x)) || ASSET_EXT_RE.test(p)
}

/** 複製時要走訪的子節點:開啟的 shadow root 內容取代 light DOM 子節點 */
export function childNodesOf(el: Element): Node[] {
  return Array.from(el.shadowRoot ? el.shadowRoot.childNodes : el.childNodes)
}

async function toDataUrl(url: string): Promise<string> {
  if (!isCapturableAsset(url, location.origin)) throw new Error('不在可截圖的素材範圍')
  const res = await fetch(url, { credentials: 'omit' })
  if (!res.ok) throw new Error(String(res.status))
  const blob = await res.blob()
  return await new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })
}

const loadImg = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('舞台內容轉不成圖(瀏覽器解碼 foreignObject 失敗,內容可能含不合法的標記)'))
    img.src = src
  })

/** 非同步階段:載入資源、轉成 PNG(長邊不超過 1280) */
export async function rasterizeDom(shot: DomShot): Promise<{ image: string; width: number; height: number }> {
  const urls = [...new Set(shot.assets.map((a) => a.url))]
  const data = new Map<string, string>()
  await Promise.all(
    urls.map(async (u) => {
      try {
        data.set(u, await toDataUrl(u))
      } catch {
        // 跨來源或讀不到:該圖留空白
      }
    }),
  )
  for (const a of shot.assets) {
    const d = data.get(a.url)
    if (d) a.apply(d)
    else a.apply('data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==')
  }
  const xhtml = new XMLSerializer().serializeToString(shot.root)
  const w = Math.ceil(shot.w)
  const h = Math.ceil(shot.h)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><foreignObject x="0" y="0" width="${w}" height="${h}">${xhtml}</foreignObject></svg>`
  const img = await loadImg(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`)
  const { width, height } = fitSize(w, h)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)
  ctx.drawImage(img, 0, 0, width, height)
  try {
    return { image: canvas.toDataURL('image/png').split(',')[1], width, height }
  } catch {
    throw new Error('截圖被瀏覽器擋下(畫面含跨來源內容,canvas 被汙染而讀不出來):改截 actor:<代號> 避開該演員,或換成同來源的素材')
  }
}
