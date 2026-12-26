// 演員 browser:仿瀏覽器視窗,顯示「AI 做出來的網頁」,可以切換手機/平板/桌面寬度、捲動、點擊。
// 規格見 ../../README.md「演員」(2A.1)、「動作要是操作」(2A.4)、「init/apply」(2A.5)。
//
// 網頁來自 src/content/live/<課程>/site/<版本>/(index.html、styles.css、可選 script.js),放在 Shadow DOM 裡(樣式不會漏出去)。
// 網頁也可以是一個 React 元件:site/<版本>/index.tsx(取代 index.html,styles.css、script.js 照舊),由 scripts/site-to-react.mjs 產生。
// 兩種並存,依版本名稱取用;元件先轉成靜態 HTML 再走同一套(Shadow DOM、script.js、倒轉時重新載入),所以元件裡不能用 state、effect。
// 版本名稱在所有課程之間不能重複(例如 l0 的 v1…v7、l1 的 o1…)。
// 寬度由腳本指定:載入 CSS 時,每段 @media 的寬度條件(min-width、max-width)用「目前的畫面寬度」自己判斷,
// 符合才套用,所以不依賴真的瀏覽器視窗,結果只由時間決定(可拖曳、倒轉、逐格重現)。
// 頁面的捲動位置、點擊後的展開狀態也由本演員依時間設定;script.js 會真的執行(以 Shadow DOM 當作它的 document)。
//
// props(登場設定,只描述起始狀態):
//   site    一開始顯示的版本(預設第一個版本,依名稱排序)
//   width   phone | tablet | desktop(預設 desktop;實際寬度 390 / 768 / 1280。手機、平板高度固定;桌面寬 1280 填滿視窗的寬度,高度跟著視窗比例)
//   look    標準呈現(之後的新課一律用):"card":網頁大小呈現(live):手機上畫成手機(外框、狀態列、網址列),桌機上畫瀏覽器視窗;網頁照這塊畫面的寬度排版(RWD);
//           學員可以直接捲動、點擊(自由操作,README「自由操作」),按播放回到講解的畫面。width 寫 phone／tablet 時寬度不超過該裝置
//           "board":畫板。和 card 一樣照螢幕寬度排版、可以操作,但不畫瀏覽器框、網址列、手機外框,鋪一塊淡格線畫布(示意圖、架構圖用)
//   url     網址列顯示的文字(沒寫就空白;不要用真實使用者路徑)
//
// 動作:
//   { "site": "v3" }                      切換到另一個版本(從頁首開始)
//   { "width": "phone" }                  把視窗縮放成手機/平板/桌面寬度(平滑過渡)
//   { "scroll": "faq" }                   平滑捲到某個區塊(id),也可寫 "top"、"bottom" 或像素數字
//   { "go": "faq" }                       (滑鼠)點導覽裡指向 #faq 的連結,接著平滑捲到那個區塊
//   { "click": "summary" }                (滑鼠)點頁面裡的一個元素(CSS 選擇器,取第一個符合的),例如 "summary"、"#menu"、".menu-btn"
//   { "fill": { "#phone": "0912", "#slot": "evening" } }   填表單:依序把值填進欄位(文字欄位逐字打出,下拉選單與日期直接選好),
//                                         填完觸發 input、change 事件,頁面的 script.js 會照常反應。空字串清空欄位。
//   表單送出(submit)一律不會真的離開頁面;要演「送出後頁面重新整理」就接著寫 reload。
//   { "reload": true }                    重新整理:畫面閃一下,頁面回到剛載入的狀態(點擊造成的展開/收合還原)
//   { "probe": { "items": [{ "at": "list", "ok": true }], "each": 900, "wait": 0, "who": "agent" } }
//                                         畫面測試:游標依序到網頁裡 data-v="at" 的元素(at 是 "bar" = 網址列)打 ✓/✗,跑完停在第一個失敗處;who: "agent" 加遮罩。false 收掉
//   操作對不上(版本不存在、寬度名稱錯誤…)時載入就報錯,並指出第幾步。
//
// 網頁可以在素材裡宣告「瀏覽器以外」的東西(只在 look: card 有作用):
//   data-bw-signal="名稱"            演員收到同名的通知(env-tabs 的 et:signal)時會點它一下
//   data-bw-press="名稱"             學員點了它,等於點同一位演員身上 data-t="名稱" 的按鈕(例如 env-tabs 的切分頁、props.runs);沒有那個按鈕就沒反應
//   data-bw-url="example.com/x"        網址列改顯示這個值(頁面的 script.js 換畫面時改它);沒有就用 props.url
//   data-bw-outside="above"|"below"    這塊不畫在網頁裡,改畫在瀏覽器框的上方/下方(步驟進度、教學說明)。原元素留在頁面裡(隱藏),
//                                      框外是它的鏡像,樣式同一份 styles.css;點框外有 id 的元素等於點頁面裡的那一個
//
// 目標(腳本裡寫成「演員代號:目標」):
//   window、tab、addressbar、content(整個內容區)、viewport(網頁畫面本身)、
//   section:<id>(網頁裡某個 id 的元素)、sel:<css>(網頁裡符合選擇器的第一個元素)
import { createElement, type ComponentType } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { kit } from '../../kit'
import { defineActor, type ActorEvent, type ActorInstance, type AnyActor, type CommonStepFields, type CursorPlan } from '../../types'
import { composeRegions } from './regions'
import { createStageCues, signalClicks } from './stageCues'
import { createFollow } from './follow'
import { chromeHtml, mountShell, type Shell, type ShellSpec } from './shell'
import { createProbeLayer, probeAt, type Probe, type ProbeRun } from '../../probe'
import './actor.css'
import { webSize } from '../../webSize'
import markCss from '../../mark.css?inline'
import { clearMark, setMark } from '../../mark'
import { mountMiniShow, type MiniShow, type MiniShowOpts } from './miniShow'
import { browserLoader, loadRemoteSites } from './siteModules'
import { isForwarded, markHandled, markLive, takeOver, watchSurface } from '../../liveSurface'

// ---------- 網頁素材 ----------

// 網頁很多,一律用到才下載(下面的 load):每個版本各自打包成小檔,不進演員的主包。
const RAW = import.meta.glob('../../../content/live/*/site/*/*.{html,css,js}', { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>
const MODULES = import.meta.glob('../../../content/live/*/site/*/index.tsx') as Record<string, () => Promise<SiteModule>>

const siteName = (path: string): string => path.split('/').at(-2)!
/** 版本名稱 → 下載並登記它(有 index.tsx 的用元件,否則用 index.html 那一組檔案) */
const LOADERS = new Map<string, () => Promise<void>>()
for (const [path, load] of Object.entries(MODULES)) LOADERS.set(siteName(path), async () => addModules({ [path]: await load() }))
for (const path of Object.keys(RAW)) {
  if (!path.endsWith('/index.html') || LOADERS.has(siteName(path))) continue
  const dir = path.slice(0, -'index.html'.length)
  const files = Object.entries(RAW).filter(([p]) => p.startsWith(dir))
  LOADERS.set(siteName(path), async () => addSites(Object.fromEntries(await Promise.all(files.map(async ([p, load]) => [p, await load()] as const)))))
}
const SITE_IDS = [...LOADERS.keys()].sort()

/** 腳本裡任何地方提到的網頁版本(props.site、{ "site": … } 步驟、其他演員帶的設定),還沒載入的先下載 */
async function loadSites(script: unknown): Promise<void> {
  const used = new Set<string>()
  const walk = (v: unknown): void => {
    if (typeof v === 'string') {
      if (LOADERS.has(v) || LIVE_IDS.has(v)) used.add(v)
    } else if (v && typeof v === 'object') Object.values(v).forEach(walk)
  }
  walk(script)
  // 遠端模組清單裡有的用遠端版(siteModules.ts),其他用打包內建的
  const loader = browserLoader()
  const remote = loader ? await loadRemoteSites([...used], (script as { modules?: Record<string, string> } | null)?.modules ?? {}, loader) : null
  await Promise.all(
    [...used].map(async (id) => {
      if (LIVE_IDS.has(id)) return // 即時腳本的素材:setLiveSites 已經放進 SITES
      const found = remote?.get(id)
      if (found) {
        if (SITES[id]?.remote === found.url) return
        const { url, ...files } = found
        SITES[id] = { ...files, remote: url }
        prepared.delete(id)
        return
      }
      if (SITES[id] && !SITES[id].remote) return
      delete SITES[id]
      prepared.delete(id)
      await LOADERS.get(id)!()
    }),
  )
  await null // 確定離開呼叫端(可能在 React 的 effect 裡),下面的 renderHtml 才畫得出來
  for (const id of used) if (SITES[id]?.component) prepare(id)
}

/** React 版網頁(site/<版本>/index.tsx)匯出的內容 */
export interface SiteModule {
  default: ComponentType
  title: string
  css?: string
  js?: string
}

interface SiteFiles {
  html: string
  css: string
  js: string
  /** React 版:有的話畫面由它產生,title 取代 <title> */
  component?: ComponentType
  title?: string
  /** 遠端模組版:它的網址;html 是網頁內容(不是整份 HTML 文件) */
  remote?: string
}
const SITES: Record<string, SiteFiles> = {}
function addSites(raw: Record<string, string>): void {
  for (const [path, text] of Object.entries(raw)) {
    const m = /\/site\/([^/]+)\/([^/]+)$/.exec(path)
    if (!m) continue
    const site = (SITES[m[1]] ??= { html: '', css: '', js: '' })
    if (m[2] === 'index.html') site.html = text
    else if (m[2] === 'styles.css') site.css = text
    else if (m[2] === 'script.js') site.js = text
  }
}
function addModules(modules: Record<string, SiteModule>): void {
  for (const [path, m] of Object.entries(modules)) SITES[siteName(path)] = { html: '', css: m.css ?? '', js: m.js ?? '', component: m.default, title: m.title }
}
/** 即時腳本(研發基地 /studio/live-script)由 MCP 新增的網頁素材:名稱 → 內容。只放記憶體,和打包內建的版本同名時優先 */
export interface LiveAsset {
  title?: string
  html: string
  css?: string
  js?: string
}
const LIVE_IDS = new Set<string>()
export function setLiveSites(assets: Record<string, LiveAsset> | undefined): void {
  const next = assets ?? {}
  for (const id of [...LIVE_IDS]) {
    if (id in next) continue
    LIVE_IDS.delete(id)
    delete SITES[id]
    prepared.delete(id)
  }
  for (const [id, a] of Object.entries(next)) {
    const f: SiteFiles = { html: a.html, css: a.css ?? '', js: a.js ?? '', title: a.title ?? '', remote: 'live' }
    const old = SITES[id]
    if (LIVE_IDS.has(id) && old && old.html === f.html && old.css === f.css && old.js === f.js && old.title === f.title) continue
    LIVE_IDS.add(id)
    SITES[id] = f
    prepared.delete(id)
  }
}
const hasSite = (id: string): boolean => !!(SITES[id]?.html || SITES[id]?.component)

/** CSS 的一段:query 為 null 是一般規則;否則是 @media 裡的內容,依畫面寬度決定要不要套用 */
interface CssPart {
  min: number
  max: number
  css: string
}
interface Prepared {
  title: string
  body: string
  parts: CssPart[]
  js: string
}

// 頁面裡的 html、body、:root 在 Shadow DOM 裡不存在,換成我們放的外框元素;
// h1 換成一般元素([data-h1]):這只是示範畫面,不該讓課程頁多出第二個 h1(搜尋引擎與輔助技術看得到 Shadow DOM 的內容)
const rootSel = (css: string): string =>
  css
    .replace(/:root\b/g, '.bw-doc')
    .replace(/(^|[}\s,>+~])(html|body|h1)(?=[\s,{.:#[>+~])/g, (_m, pre: string, tag: string) => `${pre}${tag === 'html' ? '.bw-doc' : tag === 'body' ? '.bw-body' : '[data-h1]'}`)
const demoteH1 = (html: string): string => html.replace(/<h1(?=[\s>])/gi, '<div data-h1').replace(/<\/h1>/gi, '</div>')

/** 解析 @media 的寬度條件:只支援 (min-width: Npx)、(max-width: Npx),用 and 連接 */
function widthRange(query: string, site: string): { min: number; max: number } {
  let min = 0
  let max = Infinity
  for (const part of query.split(/\band\b/)) {
    const m = /^\s*\(\s*(min|max)-width\s*:\s*(\d+(?:\.\d+)?)px\s*\)\s*$/.exec(part)
    if (!m) throw new Error(`browser:版本「${site}」的 CSS 用了不支援的媒體條件「@media ${query.trim()}」(只支援 min-width、max-width 的 px 值)`)
    if (m[1] === 'min') min = Math.max(min, Number(m[2]))
    else max = Math.min(max, Number(m[2]))
  }
  return { min, max }
}

function splitCss(css: string, site: string): CssPart[] {
  const parts: CssPart[] = []
  const re = /@media\s*([^{]+)\{((?:[^{}]|\{[^{}]*\})*)\}/g
  let last = 0
  for (let m = re.exec(css); m; m = re.exec(css)) {
    if (m.index > last) parts.push({ min: 0, max: Infinity, css: rootSel(css.slice(last, m.index)) })
    parts.push({ ...widthRange(m[1], site), css: rootSel(m[2]) })
    last = m.index + m[0].length
  }
  if (last < css.length) parts.push({ min: 0, max: Infinity, css: rootSel(css.slice(last)) })
  return parts
}

/** React 版網頁 → HTML 字串。flushSync 在 React 的 render、effect 裡不會立刻生效,所以一般在 load(下載素材、非同步)時就先做好 */
function renderHtml(component: ComponentType, id: string): string {
  const host = document.createElement('div')
  const root = createRoot(host)
  flushSync(() => root.render(createElement(component)))
  const html = host.innerHTML
  root.unmount()
  if (!html) throw new Error(`browser:版本「${id}」的元件畫不出內容`)
  return html
}

const prepared = new Map<string, Prepared>()
function prepare(id: string): Prepared {
  let p = prepared.get(id)
  if (p) return p
  const f = SITES[id]
  let title = f.title ?? ''
  let html: string
  if (f.component) {
    html = renderHtml(f.component, id)
  } else if (f.remote) {
    html = f.html
  } else {
    const doc = new DOMParser().parseFromString(f.html, 'text/html')
    doc.querySelectorAll('link[rel="stylesheet"], script, style').forEach((n) => n.remove())
    title = doc.title
    html = doc.body.innerHTML
  }
  p = { title, body: demoteH1(html), parts: splitCss(f.css, id), js: f.js }
  prepared.set(id, p)
  return p
}

// 頁面自己的動畫與過場是即時發生的,不是時間的函式,一律關掉
// 頁面的動畫、轉場與平滑捲動都關掉:捲動位置由本演員依時間逐格設定,網頁自己的 scroll-behavior: smooth 會讓位置落後、逐格輸出時停在原地
const FREEZE = '*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}'
const cssAt = (p: Prepared, width: number): string => p.parts.filter((x) => width >= x.min && width <= x.max).map((x) => x.css).join('\n') + FREEZE

// ---------- 型別 ----------

export type BrowserWidth = 'phone' | 'tablet' | 'desktop'
export interface BrowserProps {
  site?: string
  /** true = 學員可以真的操作網頁(按鈕、滑桿、輸入框);預設擋住滑鼠,網頁只由時間演出 */
  interactive?: boolean
  width?: BrowserWidth
  url?: string
  look?: 'card' | 'board'
  /** card 的視窗不限最大寬度,填滿容器;沒寫維持原本的 64em 上限置中 */
  fill?: boolean
  /** 只對 look: card:網頁內容欄的最大寬度(像素),寬畫面時置中、不再隨視窗無限拉寬;沒寫維持滿寬 */
  contentMaxWidth?: number
  /** 只對 look: card + width: desktop:網頁版面寬度等於視窗實際寬度,不封頂 1280(寬視窗不留白邊);phone、tablet 不受影響;沒寫維持 1280 上限 */
  fullWidth?: boolean
  /** 瀏覽器視窗外框的最大寬度(像素);視窗寬度超過時鎖在這個寬度並靠左,窄畫面維持滿寬;沒寫維持原行為。不影響手機外框 */
  maxWidth?: number
  /** false = 只畫網頁內容區(沒有標題列、紅黃綠、網址列、視窗外框),給外面已經有視窗的地方嵌入用(mac-screen 的桌面視窗);沒寫或 true 維持原本的瀏覽器視窗 */
  chrome?: boolean
  /** true:網頁換步驟(data-bw-stage)時發互動模式代號、對外回報訊號,並接 ai:state(stageCues.ts);沒寫完全沒有 */
  stageCues?: boolean
  /** true:接別的演員(then-now 的 externalPreview)送來的網頁版本與測試游標(cast 同時寫 listens;follow.ts);沒寫完全沒有 */
  followPreview?: boolean
  /** 外框模式:只給程式用(openBrowserShell),腳本不能寫。有寫時只畫瀏覽器外框,內容區放呼叫端給的 HTML,不載入網頁 */
  shell?: ShellSpec
}
/** props.maxWidth 要是大於 0 的有限數字 */
export const validMaxWidth = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0
/** card 模式網頁版面寬度(舞台縮放後的實際像素):預設封頂在裝置寬(桌面 1280);fullWidth 且為 desktop 時不封頂,等於視窗寬 */
export const cardAcross = (screenW: number, deviceW: number, fullWidth: boolean, width: BrowserWidth): number =>
  fullWidth && width === 'desktop' ? screenW : Math.min(screenW, deviceW)
/** 換網頁時的淡入(0.15 → 1,250ms)。card 不淡入:舞台時間停住(互動期間、暫停跳轉)時 local 卡在剛開始,整頁會一直停在發白的 0.15 */
export const siteFade = (kind: string | null, local: number, card: boolean): number =>
  kind === 'site' && !card ? 0.15 + 0.85 * Math.min(1, Math.max(0, local / 250)) : 1
/** 填表單:選擇器 → 值 */
type Fill = Record<string, string>
/** 滑到哪裡:區塊 id、"top"、"bottom" 或像素 */
type ScrollSpec = string | number

export interface BrowserState {
  site: string
  width: BrowserWidth
  scroll: ScrollSpec
  /** 這一次載入之後做過的操作,照順序重播:字串是點過的元素(選擇器),物件是填過的表單欄位 */
  clicks: (string | Fill)[]
  /** 重新整理的次數(改變就重新載入頁面) */
  loads: number
  /** 目前(或剛跑完)的畫面測試;換頁、重新整理、點擊、填表單會收掉 */
  probe?: PageProbe
}

/** probe 動作:在網頁上依序點 items 的畫面測試(游標;who 是 agent 時加遮罩);wait 是開始前先停的毫秒 */
export type PageProbe = ProbeRun & { who?: Probe['who']; wait?: number }

const PROBE_EACH = 1000
function probeOf(v: unknown): PageProbe {
  const p = v as { items?: unknown; each?: unknown; wait?: unknown; who?: unknown; stopOnFail?: unknown }
  const items = p?.items
  if (!Array.isArray(items) || !items.length || items.some((x) => !x || typeof x.at !== 'string' || !x.at || typeof x.ok !== 'boolean'))
    throw new Error('probe 要給 { "items": [{ "at": "data-v 名稱或 bar", "ok": true }] }(或 false 收掉)')
  for (const k of ['each', 'wait'] as const) if (p[k] !== undefined && !(typeof p[k] === 'number' && (p[k] as number) >= (k === 'each' ? 1 : 0))) throw new Error(`probe 的 ${k} 要是毫秒數`)
  if (p.who !== undefined && p.who !== 'agent' && p.who !== 'script') throw new Error('probe 的 who 只能是 "agent" 或 "script"')
  return { items, each: (p.each as number) ?? PROBE_EACH, ...(p.wait ? { wait: p.wait as number } : {}), ...(p.who ? { who: p.who as Probe['who'] } : {}), ...(p.stopOnFail ? { stopOnFail: true } : {}) }
}
const probeMs = (p: PageProbe): number => (p.wait ?? 0) + p.items.length * p.each

const KINDS = ['site', 'width', 'scroll', 'go', 'click', 'fill', 'reload', 'probe'] as const
export type BrowserKind = (typeof KINDS)[number]
export type BrowserStep = CommonStepFields &
  (
    | { site: string }
    | { width: BrowserWidth }
    | { scroll: ScrollSpec }
    | { go: string }
    | { click: string }
    | { fill: Fill }
    | { reload: true }
    | { probe: PageProbe | false }
  )
type StepOf<K extends BrowserKind> = Extract<BrowserStep, Record<K, unknown>>

type BrowserTarget = 'window' | 'tab' | 'addressbar' | 'content' | 'viewport' | `section:${string}` | `sel:${string}`

const DIMS: Record<BrowserWidth, { w: number; h: number }> = {
  phone: { w: 390, h: 780 },
  tablet: { w: 768, h: 1024 },
  desktop: { w: 1280, h: 800 },
}

/** 網頁畫面的實際尺寸。手機、平板是固定的裝置尺寸;桌面寬固定 1280(版面和 @media 判斷都照 1280),
 *  高度跟著視窗的比例調整,讓 1280 寬的網頁剛好填滿視窗的寬度:直式舞台的瘦長視窗高度拉長,
 *  比 1280×800 扁寬的視窗高度變矮(左右不留白,網頁內容和視窗一樣寬)。 */
/** 網頁畫面四周留的灰邊(兩側合計,px):手機、平板留邊才看得出裝置的大小;桌面版和真的瀏覽器一樣貼齊視窗,不留空隙 */
const marginOf = (width: BrowserWidth): number => (width === 'desktop' ? 0 : 16)

function dimsIn(width: BrowserWidth, vw: number, vh: number): { w: number; h: number } {
  const d = DIMS[width]
  const m = marginOf(width)
  if (width !== 'desktop' || vw <= m || vh <= m) return d
  return { w: d.w, h: (d.w * (vh - m)) / (vw - m) }
}

// ---------- 時間表(毫秒,相對動作開始) ----------
const T = {
  site: 600,
  width: 1200,
  scroll: 1200,
  go: 2100,
  click: 1300,
  reload: 1000,
  probe: 300, // 只有 probe: false 用;跑測試的長度依項數算,見 probeMs
  fill: 0, // 依內容算,見 fillMs
  clickAt: 800, // 滑鼠 150 出發、800 到達並點下
  fillStart: 700, // fill:滑鼠到第一個欄位之後才開始打字
  fillChar: 90, // fill:每個字
  fillGap: 350, // fill:換下一個欄位
  goScroll: 800, // go:點下去之後才開始捲
  goScrollMs: 1100,
  reloadSwap: 350, // reload:畫面蓋白時才還原頁面
} as const
/** fill 的時間表:每個欄位從 at 開始打字,打 chars 個字(下拉選單、日期算 1 個字,直接選好) */
function fillPlan(fill: Fill): { sel: string; value: string; at: number; chars: number }[] {
  let at = T.fillStart
  return Object.entries(fill).map(([sel, value]) => {
    const chars = Math.max(1, [...value].length)
    const item = { sel, value, at, chars }
    at += chars * T.fillChar + T.fillGap
    return item
  })
}
const fillMs = (fill: Fill): number => {
  const plan = fillPlan(fill)
  const last = plan[plan.length - 1]
  return last.at + last.chars * T.fillChar + 300
}
const TYPED = new Set(['text', 'tel', 'email', 'search', 'number', 'url', 'password', ''])

const kindOf = (ev: ActorEvent): BrowserKind | null =>
  (KINDS as readonly string[]).includes(ev.kind) ? (ev.kind as BrowserKind) : (KINDS.find((k) => k in ev.step) ?? null)

const isWidth = (v: unknown): v is BrowserWidth => v === 'phone' || v === 'tablet' || v === 'desktop'

const actor = defineActor<BrowserKind, BrowserStep, BrowserProps, BrowserState, BrowserTarget>({
  name: 'browser',
  load: loadSites,
  kinds: KINDS,
  parts: { bar: '.bw-bar', lights: '.light', tab: '.bw-tab', url: '.bw-url' },

  hotspots() {
    return [{ target: 'tab', label: '重新整理', step: { reload: true } }]
  },

  init(props) {
    const site = props.site
    if (!site) throw new Error('browser:要寫 props.site(src/content/live/<課程>/site/<版本>/)')
    if (!hasSite(site)) throw new Error(`browser 的 props.site:${SITE_IDS.includes(site) ? `版本「${site}」還沒下載(先呼叫演員的 load)` : `找不到版本「${site}」(有:${SITE_IDS.join('、')})`}`)
    const width = props.width ?? 'desktop'
    if (!isWidth(width)) throw new Error(`browser 的 props.width 要是 phone、tablet 或 desktop`)
    if (props.chrome !== undefined && typeof props.chrome !== 'boolean') throw new Error('browser 的 props.chrome 要寫 true 或 false')
    if (props.stageCues !== undefined && typeof props.stageCues !== 'boolean') throw new Error('browser 的 props.stageCues 要寫 true 或 false')
    if (props.followPreview !== undefined && typeof props.followPreview !== 'boolean') throw new Error('browser 的 props.followPreview 要寫 true 或 false')
    if (props.maxWidth !== undefined && !validMaxWidth(props.maxWidth)) throw new Error('browser 的 props.maxWidth 要是大於 0 的數字(像素)')
    return { site, width, scroll: 'top', clicks: [], loads: 0 }
  },

  apply(st, kind, s) {
    const v = (s as Record<BrowserKind, unknown>)[kind]
    switch (kind) {
      case 'site': {
        if (typeof v !== 'string' || !hasSite(v)) throw new Error(`site:找不到版本「${String(v)}」(有:${SITE_IDS.join('、')})`)
        return { ...st, site: v, scroll: 'top', clicks: [], loads: st.loads + 1, probe: undefined }
      }
      case 'width': {
        if (!isWidth(v)) throw new Error(`width 要是 phone、tablet 或 desktop(收到「${String(v)}」)`)
        return { ...st, width: v }
      }
      case 'scroll': {
        if (typeof v !== 'string' && typeof v !== 'number') throw new Error('scroll 要給區塊 id、"top"、"bottom" 或像素數字')
        return { ...st, scroll: v }
      }
      case 'go': {
        if (typeof v !== 'string' || !v) throw new Error('go 要給區塊 id(導覽裡要有指向它的連結)')
        return { ...st, scroll: v }
      }
      case 'click': {
        if (typeof v !== 'string' || !v.trim()) throw new Error('click 要給 CSS 選擇器')
        return { ...st, clicks: [...st.clicks, v], probe: undefined }
      }
      case 'fill': {
        if (!v || typeof v !== 'object' || Array.isArray(v) || !Object.keys(v).length || Object.values(v).some((x) => typeof x !== 'string'))
          throw new Error('fill 要給 { "選擇器": "值" },至少一個欄位,值都是字串')
        return { ...st, clicks: [...st.clicks, v as Fill], probe: undefined }
      }
      case 'reload':
        return { ...st, clicks: [], loads: st.loads + 1, probe: undefined }
      case 'probe':
        return { ...st, probe: v === false ? undefined : probeOf(v) }
    }
    throw new Error(`browser 不會「${kind}」`)
  },

  duration(kind, step) {
    if (kind === 'probe') {
      const p = (step as StepOf<'probe'>).probe
      return p && Array.isArray(p.items) ? probeMs({ ...p, each: p.each ?? PROBE_EACH }) : T.probe
    }
    return kind === 'fill' ? fillMs((step as StepOf<'fill'>).fill) : T[kind]
  },

  autoFocus(kind, step): BrowserTarget {
    if (kind === 'click') return `sel:${(step as StepOf<'click'>).click}` // 鏡頭看被點的那個元素
    if (kind === 'fill') return `sel:${Object.keys((step as StepOf<'fill'>).fill)[0]}`
    return kind === 'site' || kind === 'width' || kind === 'reload' ? 'content' : 'viewport'
  },

  cursor(kind, step): CursorPlan | null {
    if (kind === 'click') return { moves: [{ at: 150, target: `sel:${(step as StepOf<'click'>).click}` }], clickAt: T.clickAt }
    if (kind === 'fill') {
      const plan = fillPlan((step as StepOf<'fill'>).fill)
      // 滑鼠依序移到每個欄位;點一下第一個欄位再開始打字
      return { moves: plan.map((f) => ({ at: Math.max(150, f.at - 550), target: `sel:${f.sel}`, shape: 'text' as const })), clickAt: plan[0].at - 100 }
    }
    if (kind === 'go') return { moves: [{ at: 150, target: `sel:a[href="#${(step as StepOf<'go'>).go}"]`, shape: 'pointer' }], clickAt: T.clickAt }
    return null
  },

  mount(root, props) {
    if (props.shell) {
      const shell = mountShell(root, props.shell)
      const only: ActorInstance<BrowserState> & { shell: Shell } = {
        shell,
        render: () => shell.fit(),
        target: (name) => (name === 'window' ? shell.window : name === 'addressbar' ? shell.url : name === 'tab' ? shell.tab : name === 'content' || name === 'viewport' ? shell.view : null),
      }
      return only
    }
    root.classList.add('A-browser')
    if (props.interactive) root.classList.add('bw-interactive')
    root.innerHTML = chromeHtml({ tab: '<span class="bw-tab-title"></span>', body: '<div class="bw-frame"></div><div class="bw-flash"></div><div class="bw-proxies"></div>' })
    const $ = <E extends HTMLElement>(s: string): E => root.querySelector<E>(s)!
    const win = $('.bw-window')
    const tab = $('.bw-tab')
    const tabTitle = $('.bw-tab-title')
    const url = $('.bw-url')
    const view = $('.bw-view')
    const frame = $('.bw-frame')
    const flash = $('.bw-flash')
    const proxies = $('.bw-proxies')
    let scaleNow = 1 // 目前網頁畫面相對實際尺寸的縮放(render 時更新,替身換算位置用)
    if (props.look && props.look !== 'card' && props.look !== 'board') throw new Error('browser 的 props.look 只能是 card 或 board')
    const board = props.look === 'board'
    const card = board || props.look === 'card'
    if (card) root.classList.add('card')
    if (props.fill) root.classList.add('fill')
    // chrome: false:只畫網頁內容區(沒有視窗標題列、紅黃綠、網址列,也沒有視窗外框),給外面已經有視窗的地方嵌入用
    if (props.chrome === false) root.classList.add('no-chrome')
    if (props.maxWidth !== undefined) {
      root.classList.add('has-max-w')
      root.style.setProperty('--bw-max-w', `${props.maxWidth}px`)
    }
    if (board) root.classList.add('board')
    const fit = card ? webSize(root) : null
    /** card:學員能直接操作的網頁(自由操作);data-held 是正在操作中 */
    if (card) markLive(frame)
    kit.setIf(url, 'text', props.url ?? '')

    // 網頁放在 frame 的 Shadow DOM 裡:一個 <style>(依寬度算出)加上一個 .bw-doc(捲動的容器)
    frame.setAttribute('aria-hidden', 'true') // 示範畫面:對輔助技術來說只是裝飾,旁白與字幕已經說明內容
    const shadow = frame.attachShadow({ mode: 'open' })
    shadow.innerHTML = `<style class="bw-base">.bw-doc{position:absolute;inset:0;overflow-anchor:none;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;overflow-x:hidden;overflow-y:auto;background:#fff}.bw-body{min-height:100%}</style><style class="bw-site"></style><div class="bw-doc"><div class="bw-body"></div></div>`
    // 示範的網頁不能真的送出表單(會讓整個課程頁離開);頁面自己的 submit 監聽照常執行
    shadow.addEventListener('submit', (e) => e.preventDefault(), true)
    // 示範網頁的連結不能讓整個課程頁換網址:頁內的 # 連結改成在網頁裡捲過去,其他的不動作
    shadow.addEventListener('click', (e) => {
      const link = (e.target as Element).closest?.('a[href]')
      if (!link) return
      e.preventDefault()
      const id = link.getAttribute('href')!.replace(/^#/, '')
      // 頁內連結會捲動網頁:畫面要變了才接手
      if (!card || !e.isTrusted || !link.getAttribute('href')!.startsWith('#')) return
      const page = shadow.querySelector<HTMLElement>('.bw-doc')!
      const top = Math.max(0, Math.min(pxOf(id), page.scrollHeight - page.clientHeight))
      // 本來就在那個位置:畫面不會動,不打斷
      if (Math.abs(top - page.scrollTop) > 1 && takeOver(frame)) page.scrollTo({ top, behavior: 'smooth' })
    })
    // 網頁裡的 data-bw-press:交給演員身上同名的按鈕,走一般的自由操作(影片暫停、演那幾步)
    shadow.addEventListener('click', (e) => {
      const name = (e.target as Element).closest?.('[data-bw-press]')?.getAttribute('data-bw-press')
      if (!card || !name || (!e.isTrusted && !isForwarded(e))) return
      const button = root.closest('.slot')?.querySelector<HTMLElement>(`[data-t="${CSS.escape(name)}"]`)
      if (!button) return
      markHandled(e)
      button.click()
    })
    const cues = props.stageCues
      ? createStageCues({
          signal: (name) => shadow.querySelector<HTMLElement>(`[data-bw-signal="${CSS.escape(name)}"]`)?.click(),
          cue: (value) => void root.dispatchEvent(new CustomEvent('bw:cue', { bubbles: true, detail: value })),
          changed: () => void root.dispatchEvent(new CustomEvent('actor:signal', { bubbles: true, composed: true })),
        })
      : null
    /** stageCues:上一格狀態裡的點擊數(學員接手中只放行新增的通知點擊) */
    let seenClicks = 0
    // 網頁在元素上寫 data-bw-stage="代號"(走到哪一步):往外發 bw:stage,讓同一個演員的別處跟著換(env-tabs 的 props.stages)
    let stageNow = ''
    new MutationObserver(() => {
      const value = shadow.querySelector('[data-bw-stage]')?.getAttribute('data-bw-stage') ?? ''
      if (!value || value === stageNow) return
      stageNow = value
      root.dispatchEvent(new CustomEvent('bw:stage', { bubbles: true, detail: value }))
      cues?.stage(value)
    }).observe(shadow, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-bw-stage'] })
    const CREATE = new Set(['createElement', 'createTextNode', 'createDocumentFragment'])
    const pageDoc = new Proxy(shadow, {
      get(t, key) {
        if (typeof key === 'string' && CREATE.has(key)) return (document as unknown as Record<string, (...a: unknown[]) => unknown>)[key].bind(document)
        const v = Reflect.get(t, key) as unknown
        return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(t) : v
      },
    })
    const siteStyle = shadow.querySelector<HTMLStyleElement>('.bw-site')!
    const doc = shadow.querySelector<HTMLElement>('.bw-doc')!
    // 學員捲動、輸入、點了真的有反應才接手(live/liveSurface.ts)
    if (card) watchSurface(frame, shadow)
    const body = shadow.querySelector<HTMLElement>('.bw-body')!

    // 瀏覽器框外的兩塊(data-bw-outside),頁面用到才建立
    const outside = new Map<string, { host: HTMLElement; style: HTMLStyleElement; box: HTMLElement }>()
    const defaultUrl = props.url ?? ''
    function outsideAt(where: 'above' | 'below') {
      let o = outside.get(where)
      if (o) return o
      const host = document.createElement('div')
      host.className = `bw-outside bw-${where}`
      host.setAttribute('aria-hidden', 'true')
      const root2 = host.attachShadow({ mode: 'open' })
      root2.innerHTML = '<style></style><div></div>'
      markLive(host)
      root2.addEventListener('click', (e) => {
        if (!e.isTrusted && !isForwarded(e)) return
        const id = (e.target as Element).closest?.('[id]')?.id
        const el = id ? shadow.getElementById(id) : null
        if (!el) return
        markHandled(e)
        if (takeOver(frame)) el.click()
      })
      if (where === 'above') root.prepend(host)
      else root.append(host)
      o = { host, style: root2.querySelector('style')!, box: root2.querySelector('div')! }
      outside.set(where, o)
      return o
    }
    /** 照頁面目前的內容更新網址列與框外兩塊 */
    function syncChrome(): void {
      kit.setIf(url, 'text', body.querySelector('[data-bw-url]')?.getAttribute('data-bw-url') ?? defaultUrl)
      if (!card) return
      let any = false
      for (const where of ['above', 'below'] as const) {
        const html = [...body.querySelectorAll(`[data-bw-outside="${where}"]`)].map((n) => n.outerHTML).join('')
        if (!html && !outside.has(where)) continue
        const o = outsideAt(where)
        any ||= !!html
        if (o.box.innerHTML !== html) o.box.innerHTML = html
        kit.setIf(o.style, 'text', siteStyle.textContent ?? '')
      }
      root.classList.toggle('has-outside', any)
    }
    // 頁面自己換畫面(學員點的、重播的點擊)也跟著更新,不必等下一次 render
    new MutationObserver(syncChrome).observe(body, { subtree: true, childList: true, attributes: true })

    // 目前頁面上載入的是哪個版本、第幾次載入、已經重播了幾次點擊
    const shows: MiniShow[] = []
    const markRafs = new Map<HTMLElement, number>()
    const unmarkEl = (el: HTMLElement): void => {
      const id = markRafs.get(el)
      if (id) clearInterval(id)
      markRafs.delete(el)
      clearMark(el)
    }
    const page = { site: '', loads: -1, applied: 0, typing: false }
    /** 腳本上一格要網頁停在哪 */
    let scriptY = NaN
    function load(id: string, loads: number): void {
      const p = prepare(id)
      // 上一頁的示意演出與圈選閃動先清(下一頁沒有 script.js 也要清)
      for (const m of shows) m.destroy()
      shows.length = 0
      for (const el of [...markRafs.keys()]) unmarkEl(el)
      body.innerHTML = p.body
      doc.scrollTop = 0
      delete doc.dataset.revealed
      page.site = id
      page.loads = loads
      page.applied = 0
      page.typing = false
      if (p.js) {
        // script.js 以 Shadow DOM 當作 document 執行(getElementById、querySelector 都有;createElement 這類建立節點的方法借用真的 document),
        // 事件監聽留在這份新建的元素上
        try {
          new Function('document', 'evo', p.js)(pageDoc, {
            // 互動提示:沿用舞台的圈選(mark.ts,琥珀色閃動);圈選樣式放進網頁自己的 Shadow DOM,尊重 prefers-reduced-motion
            mark: (el: HTMLElement) => {
              const r = el.getRootNode() as ShadowRoot | Document
              if (r instanceof ShadowRoot && !r.querySelector('style[data-guide-mark-css]')) {
                const st = document.createElement('style')
                st.setAttribute('data-guide-mark-css', '')
                st.textContent = markCss
                r.appendChild(st)
              }
              // 網頁裡一律凍結 CSS 動畫(FREEZE),閃動改由這裡逐格設定濃淡(setMark 的 alpha 模式);減少動態偏好時固定濃淡
              unmarkEl(el)
              setMark(el, 0.22)
              if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
              // 濃淡取到 0.01;沒變就不寫屬性(避免每 50ms 都觸發 MutationObserver)
              let lastA = 0.22
              markRafs.set(
                el,
                window.setInterval(() => {
                  const a = Math.round((0.06 + 0.2 * (0.5 + 0.5 * Math.sin(performance.now() / 223))) * 100) / 100
                  if (a === lastA) return
                  lastA = a
                  setMark(el, a)
                }, 50),
              )
            },
            unmark: (el: HTMLElement) => unmarkEl(el),
            miniShow: (host: HTMLElement, o?: MiniShowOpts) => {
              const m = mountMiniShow(host, o)
              shows.push(m)
              return m
            },
          })
        } catch (e) {
          console.warn(`browser:版本「${id}」的 script.js 執行失敗`, e)
        }
      }
    }

    /** 這個捲動規格在目前版面下是幾像素(用 offsetTop 累加,不受外框縮放影響) */
    function pxOf(spec: ScrollSpec): number {
      if (typeof spec === 'number') return spec
      if (spec === 'top') return 0
      if (spec === 'bottom') return doc.scrollHeight
      const el = shadow.getElementById(spec)
      if (!el) return 0
      let y = 0
      for (let n: HTMLElement | null = el; n && n !== doc; n = n.offsetParent as HTMLElement | null) y += n.offsetTop
      return y - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0)
    }

    // 框外兩塊的高度會改變網頁可用的大小:暫停中(沒有下一次 render)也要照最後一格重算
    let last: (() => void) | null = null
    new ResizeObserver(() => outside.size && last?.()).observe(view)

    // props.followPreview(cast 再寫 listens 指到 externalPreview 的 then-now):網頁版本與測試游標照收到的訊號(follow.ts)
    const follow = props.followPreview ? createFollow(() => last?.()) : null
    let showProbe: ReturnType<typeof createProbeLayer> | null = null
    /** 目標量法要用演員自己的 target(),在回傳的實例上 */
    let find: (at: string) => HTMLElement | null = () => null

    const instance: ActorInstance<BrowserState> & { signal(name: string): void } = {
      ...(cues ? { signals: cues.signals } : {}),
      ...(cues || follow
        ? {
            hear(from: string, signals: Record<string, unknown>): void {
              if (!follow?.hear(signals)) cues?.hear(from, signals)
            },
          }
        : {}),
      destroy(): void {
        follow?.destroy()
        cues?.destroy()
        for (const m of shows) m.destroy()
        shows.length = 0
        for (const el of [...markRafs.keys()]) unmarkEl(el)
      },
      /** 演員身上別處發生了事(例如另一個分頁做完了):點頁面裡 data-bw-signal="名稱" 的元素,由頁面的程式接手 */
      signal: (name: string): void => shadow.querySelector<HTMLElement>(`[data-bw-signal="${CSS.escape(name)}"]`)?.click(),
      render(frameData, ms) {
        last = () => this.render(frameData, ms)
        fit?.()
        // 窄畫面只做響應式排版(網頁依真的寬度排);手機外觀交給 phone-frame 演員包覆,這裡不再自動變手機
        const v = frameData.view
        if (!v || !v.state) return
        let { state } = v
        const followed = follow?.get()
        const { prev, ev } = v
        const k = ev ? kindOf(ev) : null
        // show/hide 沒帶動作:畫面不變;hide 時舞台清掉了狀態,退場過程中仍畫退場前的樣子
        if (ev && !k && ev.kind === 'hide') state = prev
        const local = ev && k ? ev.local : Infinity

        // 重新整理:蓋白時才還原頁面;點擊:在滑鼠點下去的那一刻才生效
        let eff = state
        if (k === 'reload' && local < T.reloadSwap) eff = prev
        if (k === 'click' && local < T.clickAt) eff = prev
        // 填表單:打字過程中先停在填之前,打完才當作填好(觸發事件)
        const filling = k === 'fill' && ev ? fillPlan((ev.step as StepOf<'fill'>).fill) : null
        if (filling && local < fillMs((ev!.step as StepOf<'fill'>).fill) - 300) eff = prev

        // 跟著別的演員:版本以收到的為準(還沒下載或不存在就維持原本的)
        if (followed?.site && hasSite(followed.site)) eff = { ...eff, site: followed.site }

        // 寬度(過渡中依進度在前後兩個尺寸之間插值)
        const wp = k === 'width' ? kit.ease.inOutCubic(kit.progress(local, 0, T.width)) : 1
        const vw = view.clientWidth
        const vh = view.clientHeight
        const from = dimsIn(k === 'width' ? prev.width : state.width, vw, vh)
        const to = dimsIn(state.width, vw, vh)
        // card:網頁的寬高就是這塊畫面在螢幕上的大小(舞台縮放倍率乘回來),版面跟著真的螢幕寬度走
        const canvas = card ? root.closest<HTMLElement>('.live-stage') : null
        const shrink = canvas?.offsetWidth ? canvas.getBoundingClientRect().width / canvas.offsetWidth : 1
        // 寬度轉場中前後各自算一次再插值(只看目的寬度會讓 phone/tablet → desktop 第一幀就跳到全寬)
        const fromAcross = cardAcross(vw * shrink, from.w, !!props.fullWidth, k === 'width' ? prev.width : state.width)
        const toAcross = cardAcross(vw * shrink, to.w, !!props.fullWidth, state.width)
        const across = kit.lerp(fromAcross, toAcross, wp)
        const lw = card ? across : kit.lerp(from.w, to.w, wp)
        const lh = card ? vh * shrink : kit.lerp(from.h, to.h, wp)
        const m = card ? 0 : kit.lerp(marginOf(k === 'width' ? prev.width : state.width), marginOf(state.width), wp)
        const scale = card ? 1 / (shrink || 1) : vw && vh ? Math.min((vw - m) / lw, (vh - m) / lh) : 1
        scaleNow = scale
        kit.css(frame, {
          width: `${lw.toFixed(1)}px`,
          height: `${lh.toFixed(1)}px`,
          left: `${((vw - lw * scale) / 2).toFixed(1)}px`,
          top: `${((vh - lh * scale) / 2).toFixed(1)}px`,
          transform: `scale(${scale.toFixed(4)})`,
          opacity: siteFade(k, local, card).toFixed(3),
        })
        const fl = k === 'reload' ? Math.sin(Math.PI * kit.progress(local, 0, T.reload)) : 0
        kit.css(flash, { opacity: (fl * 0.9).toFixed(3) })

        // 學員正在自己操作:網頁是他的,時間軸不蓋掉(放開之後重新載入,回到講解的畫面)
        const before = seenClicks
        seenClicks = eff.clicks.length
        if (frame.dataset.held !== undefined) {
          if (cues) for (const sel of signalClicks(eff.clicks, before)) shadow.querySelector<HTMLElement>(sel)?.click()
          page.loads = -1
          return
        }

        // 頁面:版本或載入次數變了、或點擊比應有的多(倒轉)就重新載入(同步完成,不會閃空白)
        const nClicks = eff.clicks.length
        // 打字留下的半截內容:離開打字中的畫面(例如倒轉到填之前)時重新載入,回到乾淨的頁面
        const typingNow = !!filling && eff === prev
        if (page.site !== eff.site || page.loads !== eff.loads || page.applied > nClicks || (page.typing && !typingNow)) load(eff.site, eff.loads)
        kit.setIf(siteStyle, 'text', cssAt(prepare(eff.site), lw) + (card ? '.bw-doc [data-bw-outside]{display:none!important}' : '') + (board ? '.bw-doc,.bw-body{background:transparent!important}' : '') + (card && props.contentMaxWidth && lw > props.contentMaxWidth ? `.bw-body{max-width:${props.contentMaxWidth}px;margin-left:auto;margin-right:auto}` : ''))
        kit.setIf(tabTitle, 'text', prepare(eff.site).title || '')

        // 重播還沒做的點擊(summary 會展開、按鈕會執行頁面的程式)
        for (; page.applied < nClicks; page.applied++) {
          const op = eff.clicks[page.applied]
          if (typeof op === 'string') {
            const el = shadow.querySelector<HTMLElement>(op)
            if (el) el.click()
            else console.warn(`browser:頁面「${page.site}」裡找不到「${op}」,這次點擊略過`)
          } else {
            for (const [sel, value] of Object.entries(op)) {
              const el = shadow.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(sel)
              if (!el) {
                console.warn(`browser:頁面「${page.site}」裡找不到欄位「${sel}」,略過`)
                continue
              }
              el.value = value
              el.dispatchEvent(new Event('input', { bubbles: true }))
              el.dispatchEvent(new Event('change', { bubbles: true }))
            }
          }
        }
        syncChrome()
        // 框外和網頁一樣是螢幕上的實際大小:抵掉舞台的縮放
        for (const o of outside.values()) kit.css(o.host, { zoom: (1 / (shrink || 1)).toFixed(4) })
        // 打字中:文字欄位顯示打到一半的字(不觸發事件;打完上面那段才正式填入)
        if (filling && eff === prev) {
          for (const f of filling) {
            const el = shadow.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(f.sel)
            if (!el || local < f.at) continue
            const typed = el instanceof HTMLSelectElement || (el instanceof HTMLInputElement && !TYPED.has(el.type)) ? (local >= f.at + T.fillChar ? f.value : null) : [...f.value].slice(0, Math.floor((local - f.at) / T.fillChar) + 1).join('')
            if (typed !== null && el.value !== typed) el.value = typed
            page.typing = true
          }
        }

        // 捲動:scroll、go 依進度在前後兩個位置之間插值,其他時候停在目前位置
        let y = pxOf(state.scroll)
        if (k === 'scroll' || k === 'go') {
          const start = k === 'go' ? T.goScroll : 0
          const span = k === 'go' ? T.goScrollMs : T.scroll
          y = kit.lerp(pxOf(prev.scroll), y, kit.ease.inOutCubic(kit.progress(local, start, span)))
        }
        // 示範游標為了露出目標捲過(studio/interactive/cursor.ts):腳本的捲動位置沒變就先留著
        if (doc.dataset.revealed === undefined || !(Math.abs(y - scriptY) < 1)) {
          delete doc.dataset.revealed
          if (Math.abs(doc.scrollTop - y) > 0.5) doc.scrollTop = y
        }
        scriptY = y

        // 測試游標:框與遮罩疊在整個演員上(第一次用到才建立)。來源是跟著的演員的訊號,或自己的 probe 動作
        let own: Probe | null = null
        if (state.probe) {
          const t = k === 'probe' ? local - (state.probe.wait ?? 0) : Infinity
          // 還在 wait:留著上一輪跑完的樣子(停在失敗那一項)
          const run = t < 0 ? prev.probe : state.probe
          const p = run ? probeAt(run, t < 0 ? Infinity : t) : null
          own = p && run?.who ? { ...p, who: run.who } : p
        }
        const probe = followed?.probe ?? own
        if (showProbe || probe) {
          if (!showProbe) {
            root.style.position = 'relative'
            showProbe = createProbeLayer(root, { find: (at) => find(at), window: () => win })
          }
          showProbe(probe)
        }
      },

      target(name) {
        if (name === 'window') return win
        if (name === 'tab') return tab
        if (name === 'addressbar') return url
        if (name === 'content') return view
        if (name === 'viewport') return frame
        const m = /^(section|sel):(.+)$/s.exec(name)
        if (!m) return null
        let el: HTMLElement | null = null
        try {
          el = m[1] === 'section' ? shadow.getElementById(m[2]) : shadow.querySelector<HTMLElement>(m[2])
        } catch {
          return null // 選擇器不合法
        }
        if (!el) return null
        // 舞台量位置是用 offsetLeft/offsetTop 累加(不受縮放、捲動、Shadow DOM 影響),網頁裡的元素量不到正確位置。
        // 所以在內容區放一個看不見的替身:位置與大小依元素「目前實際位置」換算成內容區座標(未縮放),鏡頭、聚光燈、滑鼠才對得準。
        const fr = frame.getBoundingClientRect()
        if (!frame.offsetWidth || !fr.width) return null
        const k = fr.width / frame.offsetWidth // 網頁畫面目前的總縮放(含鏡頭)
        const r = el.getBoundingClientRect()
        // 換成網頁畫面內的座標,並夾在畫面範圍內(超出畫面的部分看不到)
        const x0 = Math.max(0, (r.left - fr.left) / k)
        const y0 = Math.max(0, (r.top - fr.top) / k)
        const x1 = Math.min(frame.offsetWidth, (r.right - fr.left) / k)
        const y1 = Math.min(frame.offsetHeight, (r.bottom - fr.top) / k)
        if (x1 <= x0 || y1 <= y0) return null // 完全在畫面外
        let proxy = [...proxies.children].find((c) => (c as HTMLElement).dataset.name === name) as HTMLElement | undefined
        if (!proxy) {
          proxy = document.createElement('div')
          proxy.className = 'bw-proxy'
          proxy.dataset.name = name
          proxies.appendChild(proxy)
        }
        kit.css(proxy, {
          left: `${(frame.offsetLeft + x0 * scaleNow).toFixed(1)}px`,
          top: `${(frame.offsetTop + y0 * scaleNow).toFixed(1)}px`,
          width: `${((x1 - x0) * scaleNow).toFixed(1)}px`,
          height: `${((y1 - y0) * scaleNow).toFixed(1)}px`,
        })
        return proxy
      },
    }
    find = (at) => (at === 'bar' ? instance.target?.('addressbar', null) : instance.target?.(`sel:[data-v="${at}"]`, null)) as HTMLElement | null
    return instance
  },
})

export default composeRegions(actor as unknown as AnyActor) as unknown as typeof actor

/** 別的演員要畫瀏覽器時用:掛載本演員的外框模式,拿到外框各部位,內容自己放進 view(spec.body) */
export const openBrowserShell = (host: HTMLElement, spec: ShellSpec): Shell => (actor.mount(host, { shell: spec }) as unknown as { shell: Shell }).shell
export type { Shell, ShellSpec }

// 開發時引擎的程式一改就整頁重新載入:舞台、外殼、演員是掛上去就一直在跑的物件,不是 React 元件,
// 交給 LivePlayer 熱更新的話它的 effect 不會重跑,畫面仍是舊程式建出來的舊物件,看起來像沒有熱重載。
// 必須直接寫 import.meta.hot.accept(Vite 靠這段文字判斷模組會自己處理更新,包成函式它就認不得)。
if (import.meta.hot) import.meta.hot.accept(() => location.reload())
