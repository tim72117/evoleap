// 演員 devtools:瀏覽器視窗,右側(窄的時候在下方)是開發者工具,用來演出「每個網站都能看到它的背面」。
// 網頁是演員內建的示範小店(小森選物):頁首與選單、標題、一張商品卡(圖片、名稱、價格、按鈕)、頁尾。
// 規格見 ../../README.md「演員」(2A.1)、「動作要是操作」(2A.4)、「init/apply」(2A.5)。
//
// props(登場設定,只描述起始狀態):
//   play       true:可以操作時是練習面板(點分頁、元素、重新整理,Console 能打字);重新整理會恢復網頁文字,沒修好的錯誤會再出現
//   assistant  { "title", "folder", "model", "sessions" }(要 play):多一個 AI 助手分頁(寬畫面和瀏覽器並排)
//   asks       課程自己的 AI 選項:[{ "say": "對 AI 說的話", "turns": [{ "chat": … } | { "do": 動作 }], "when": [情境條件] }](固定流程,不是真的 AI;選單只列出目前情境相關的)
//   url        網址列的網址(預設 https://shop.example/);第一個請求(document)的名稱取它的主機名稱
//   title      分頁標題(預設 小森選物)
//   open       一開始開發者工具就是開著的(預設 false)
//   look       "panel":只畫開發者工具面板(沒有瀏覽器視窗與網頁),給 ai-float 的獨立工具用(tools[].actor)。一直是開著的(open、close 的行為見下),
//              不能同時寫 play、assistant。面板檢視的 DOM 預設是內建的示範小店,可用 dom 換成跟基底網頁對得上的簡化版
//   dom        選用(給 look: "panel" 用,也可以不寫 look):換掉 Elements 檢視的 DOM 樹。{ id, tag, attrs?: [[名稱, 值]], text?, kids?, size?: [寬, 高], css?: ["選擇器 {", "宣告;", "}"] },
//              根要是 id "html"、裡面要有 id "body"(body 裡的元素才算「網頁上看得到」);id 不可重複。換了之後元素 id 用你自己的
//   expanded   選用(要寫 dom 才有用):一開始展開的元素 id 清單(預設 ["html", "body"])
//   tab        一開始的分頁:elements(預設)、console、network
//   console    一開始 Console 裡已經有的訊息:[{ "level": "log" | "warn" | "error", "text": "…", "src": "app.js:8" }]
//   requests   選用:換掉預設的請求清單(重新整理時依序出現)。每筆 { name, type, mime, size(位元組), time(毫秒), start(毫秒), status?, url? }
//              預設:shop.example(document)、style.css、app.js、mug.jpg、products(fetch,JSON)、favicon.ico
//
// 網頁上的元素(el:<id>)與 Elements 樹的行(node:<id>)用同一組 id:
//   html、head(meta、doctitle、link、script,網頁上看不到)、body、
//   header(logo、nav(navNew、navAll、cart))、main(title、card(img、name、price、buy))、footer
//   一開始展開 html、body、main、card。
//
// 動作:
//   { "open": true }            按 F12 打開開發者工具(停在目前的分頁;沒選過元素時選 body)。已經開著時報錯
//   { "open": "title" }         在網頁的元素上按右鍵 →「檢查」:打開(或已經開著)並切到 Elements,選中那一行
//                               (look: "panel":沒有網頁可以按右鍵,就是直接切到 Elements、展開並選中那一行,0.7 秒;給 ai-float 的 sync 用,基底點了哪個元素就同步選到哪個節點)
//   { "close": true }           按右上角的 ✕ 關掉開發者工具
//   { "tab": "network" }        切換分頁:elements、console、network(不分大小寫)
//   { "pick": true }            按左上角的選取工具(箭頭),進入選取模式;{ "pick": false } 取消
//   { "hover": "price" }        滑鼠移過去:選取模式中是滑過網頁上的元素(Elements 樹自動展開到那一行),
//                               不在選取模式時是滑過 Elements 樹的那一行(要在 Elements 分頁、那一行看得到)。
//                               兩種都會在網頁上框出元素並標出「標籤.class 寬 × 高」,對應的那一行也會亮起來。{ "hover": false } 移開
//   { "inspect": "buy" }        點選:選取模式中是點網頁上的元素(結束選取模式、切到 Elements),否則是點 Elements 樹的那一行
//   { "expand": "header" }      點 Elements 樹那一行的箭頭展開;{ "collapse": "card" } 收合(選中的行在裡面時改選它)
//   { "click": "buy" }          在網頁上點一下元素(按鈕按下去的樣子);選取模式中要用 inspect
//   { "log": "文字", "src": "app.js:12" }   網頁的 JavaScript 在 Console 留下一行訊息(src 選用,預設 app.js)
//   { "warn": "文字" }、{ "error": "文字" }  黃色警告、紅色錯誤;有錯誤時 Console 分頁上會顯示紅色的數字
//   { "clear": true }           按 Console 的清除鈕(要在 Console 分頁)
//   { "reload": true }          按重新整理:Console 清空;開發者工具開著時 Network 一筆筆記錄請求(關著時不記錄)
//   { "request": 1 }            點 Network 的第 N 列(1 起算,也可寫名稱如 "app.js"),右邊顯示細節;{ "request": false } 關掉細節
//   { "run": "document.querySelector('.title').textContent = '新標題'" }  在 Console 打一行(會打開並切到 Console;只認得 querySelector 的讀取與改文字)
//   { "fix": true }             程式的錯修好了:之後重新整理不再出現起始的錯誤(要 props.play);{ "fix": "css" } 商品名稱的 CSS 修好了:`.name` 的顏色不再被 `.card h2` 蓋過(Styles 裡原本被畫掉的顏色生效,名稱變綠色)
//   { "chat": { "user": "…" } } (要 props.assistant)AI 助手分頁的對話多一段(claude-desktop 的 user、say、tool);"chat": "clear" 清空
//   { "reset": true }          回到起始的畫面(開發者工具、分頁、Console、網頁文字),保留對話:帶著做的課按播放時,畫面回到目前這段說明的樣子
//   { "pane": "ai" }            切分頁:ai(AI 助手)、screen(瀏覽器)
//   look: "panel" 沒有網頁,所以 open: true、close、pick、click 會報錯(面板的開關交給 ai-float 的工具列);hover、inspect、tab、reload、log 等照常
//   舞台的 show / hide 也可以順便帶一個動作。操作對不上目前的狀態時載入就報錯,並指出第幾步。
//
// 目標(腳本裡寫成「演員代號:目標」):
//   window、page(網頁)、panel(開發者工具)、picker(選取工具)、reload(重新整理鈕)、close(✕)、menu(右鍵選單的「檢查」)、
//   tab:<分頁>、el:<id>(網頁上的元素)、node:<id>(Elements 樹的行)、styles(Elements 下方的 CSS)、
//   console(Console 分頁內容)、console:last(最後一行訊息)、clear(清除鈕)、network(Network 分頁內容)、
//   request:<N 或名稱>(Network 的列)、detail(請求細節)
import { askRelevant as relevantAsk, mountAsks, SPARK, type AiAsk } from '../../aiAsks'
import { chatKind, chatMs, mountAiPane, type Assistant } from '../../aiPane'
import { kit } from '../../kit'
import { defineActor, type ActorEvent, type CommonStepFields, type CursorPlan, type CursorShape, type Hotspot } from '../../types'
import type { ClaudeStep } from '../claude-desktop/actor'
import './actor.css'

// ---------- 型別 ----------

type Tab = 'elements' | 'console' | 'network'
const TABS: readonly Tab[] = ['elements', 'console', 'network']
const TAB_LABEL: Record<Tab, string> = { elements: 'Elements', console: 'Console', network: 'Network' }

/** in、out:Console 裡打的指令與它的結果(run) */
type Level = 'log' | 'warn' | 'error' | 'in' | 'out'
interface Msg {
  level: Level
  text: string
  src: string
}
interface Req {
  name: string
  url: string
  method: string
  status: number
  type: string
  mime: string
  size: number
  time: number
  start: number
}

/** id:選項的代號(when 的 asked: 與腳本的 try.until "ask:代號" 用它對應,不用抄那句話);when:現在的情境才列出這個選項(全部符合):tab:console、selected:<元素 id>、open、cssFixed、!cssFixed、fixed、!fixed、asked:<之前問過的那句>。問過的不再列出(repeat: true 除外) */
export type DevtoolsAsk = AiAsk<DevtoolsStep>
type Pane = 'ai' | 'screen'

export interface DevtoolsProps {
  play?: boolean
  assistant?: Assistant
  asks?: DevtoolsAsk[]
  url?: string
  title?: string
  open?: boolean
  look?: 'panel'
  dom?: DevtoolsNode
  expanded?: string[]
  tab?: string
  console?: { level?: string; text: string; src?: string }[]
  requests?: Partial<Req>[]
}

/** 只在一連串滑鼠動作之間有意義的狀態:選取模式、滑鼠停在哪裡(via:網頁上或 Elements 樹上) */
interface Temp {
  picking?: boolean
  hover?: string
  via?: 'page' | 'tree'
}
export interface DevtoolsState {
  /** Elements 檢視的 DOM(預設是內建示範小店;props.dom 換掉) */
  doc: Doc
  /** look: "panel":只有面板(沒有網頁),一直開著 */
  panel: boolean
  open: boolean
  tab: Tab
  selected: string | null
  expanded: string[]
  console: Msg[]
  reqs: Req[]
  /** 開發者工具開著時重新整理過,Network 才有紀錄 */
  recorded: boolean
  /** Network 選中的列(0 起算) */
  request: number | null
  temp: Temp
  play: boolean
  assistant: boolean
  pane: Pane
  paneSeq: number
  chat: ClaudeStep[]
  /** run 改過的網頁文字(元素 id → 文字);重新整理就恢復 */
  texts: Record<string, string>
  /** 起始的 Console 訊息:練習面板重新整理時,沒修好就再出現 */
  boot: Msg[]
  fixed: boolean
  /** CSS 被蓋過的範例修好了(商品名稱的顏色):練習面板 */
  cssFixed: boolean
  /** 在 Console 查到過存在的元素 */
  found: boolean
  /** 起始狀態(reset 回到這裡) */
  start?: Omit<DevtoolsState, 'start'>
}

const KINDS = ['open', 'close', 'tab', 'pick', 'hover', 'inspect', 'expand', 'collapse', 'click', 'log', 'warn', 'error', 'clear', 'reload', 'request', 'run', 'fix', 'pane', 'chat', 'reset'] as const
type DevtoolsKind = (typeof KINDS)[number]
export type DevtoolsStep = CommonStepFields & {
  open?: true | string
  close?: true
  tab?: string
  pick?: boolean
  hover?: string | false
  inspect?: string
  expand?: string
  collapse?: string
  click?: string
  log?: string
  warn?: string
  error?: string
  src?: string
  clear?: true
  reload?: true
  request?: number | string | false
  run?: string
  fix?: true | 'css'
  pane?: Pane
  chat?: ClaudeStep | 'clear'
  reset?: true
}
type DevtoolsTarget =
  | 'window'
  | 'page'
  | 'panel'
  | 'picker'
  | 'reload'
  | 'close'
  | 'menu'
  | 'styles'
  | 'console'
  | 'console:last'
  | 'clear'
  | 'network'
  | 'detail'
  | 'ai'
  | 'cmd'
  | `tab:${string}`
  | `el:${string}`
  | `node:${string}`
  | `request:${string}`

// ---------- 示範網頁(網頁上的元素與 Elements 樹共用) ----------

export interface DevtoolsNode {
  id: string
  tag: string
  attrs?: [string, string][]
  text?: string
  kids?: DevtoolsNode[]
  /** 網頁上量到的大小(CSS px,顯示在框框旁邊) */
  size?: [number, number]
  /** Elements 下方顯示的 CSS */
  css?: string[]
}
type PNode = DevtoolsNode
const DOC: PNode = {
  id: 'html',
  tag: 'html',
  attrs: [['lang', 'zh-Hant']],
  size: [1280, 900],
  kids: [
    {
      id: 'head',
      tag: 'head',
      kids: [
        { id: 'meta', tag: 'meta', attrs: [['charset', 'utf-8']] },
        { id: 'doctitle', tag: 'title', text: '小森選物' },
        { id: 'link', tag: 'link', attrs: [['rel', 'stylesheet'], ['href', 'style.css']] },
        { id: 'script', tag: 'script', attrs: [['src', 'app.js'], ['defer', '']] },
      ],
    },
    {
      id: 'body',
      tag: 'body',
      size: [1280, 900],
      css: ['body {', 'margin: 0;', 'background: #faf7f2;', '}'],
      kids: [
        {
          id: 'header',
          tag: 'header',
          attrs: [['class', 'top']],
          size: [1280, 72],
          css: ['.top {', 'display: flex;', 'background: #2f4a3a;', '}'],
          kids: [
            { id: 'logo', tag: 'a', attrs: [['class', 'logo'], ['href', '/']], text: '小森選物', size: [112, 32] },
            {
              id: 'nav',
              tag: 'nav',
              size: [236, 24],
              kids: [
                { id: 'navNew', tag: 'a', attrs: [['href', '/new']], text: '新品', size: [40, 24] },
                { id: 'navAll', tag: 'a', attrs: [['href', '/shop']], text: '全部商品', size: [80, 24] },
                { id: 'cart', tag: 'a', attrs: [['href', '/cart']], text: '購物車', size: [60, 24] },
              ],
            },
          ],
        },
        {
          id: 'main',
          tag: 'main',
          size: [960, 560],
          css: ['main {', 'max-width: 960px;', 'margin: 0 auto;', '}'],
          kids: [
            { id: 'title', tag: 'h1', attrs: [['class', 'title']], text: '本週新品', size: [960, 48], css: ['.title {', 'font-size: 32px;', 'color: #2b2118;', '}'] },
            {
              id: 'card',
              tag: 'div',
              attrs: [['class', 'card']],
              size: [640, 280],
              css: ['.card {', 'display: grid;', 'border-radius: 12px;', '}'],
              kids: [
                { id: 'img', tag: 'img', attrs: [['class', 'photo'], ['src', 'mug.jpg'], ['alt', '手作馬克杯']], size: [240, 240], css: ['.photo {', 'width: 240px;', 'border-radius: 8px;', '}'] },
                { id: 'name', tag: 'h2', attrs: [['class', 'name']], text: '手作馬克杯', size: [352, 36], css: ['.name {', 'font-size: 24px;', '}'] },
                { id: 'price', tag: 'p', attrs: [['class', 'price']], text: 'NT$ 680', size: [352, 32], css: ['.price {', 'color: #c2410c;', 'font-weight: 700;', '}'] },
                { id: 'buy', tag: 'button', attrs: [['class', 'buy'], ['id', 'cartBtn']], text: '加入購物車', size: [168, 48], css: ['.buy {', 'background: #2f4a3a;', 'color: white;', '}'] },
              ],
            },
          ],
        },
        { id: 'footer', tag: 'footer', text: '© 2026 小森選物', size: [1280, 64] },
      ],
    },
  ],
}
const VOID = new Set(['img', 'meta', 'link'])
const INITIAL_EXPANDED = ['html', 'body', 'main', 'card']

interface Info {
  node: PNode
  parent: string | null
  /** 網頁上看得到(在 body 裡) */
  page: boolean
}
/** 一棵 DOM 樹加上用 id 查的索引(預設是內建示範小店;props.dom 換成自己的) */
export interface Doc {
  root: PNode
  index: Record<string, Info>
  ids: string[]
  /** 內建示範小店(有商品名稱 CSS 範例、Console 查元素的內建對應) */
  builtin: boolean
}
function makeDoc(root: PNode, builtin: boolean): Doc {
  const index: Record<string, Info> = {}
  ;(function walk(n: PNode, parent: string | null, page: boolean) {
    const onPage = page || n.id === 'body' || n.id === 'html'
    if (Object.hasOwn(index, n.id)) throw new Error(`devtools 的 props.dom 的 id「${n.id}」重複了`)
    index[n.id] = { node: n, parent, page: onPage }
    for (const k of n.kids ?? []) walk(k, n.id, n.id === 'html' ? false : onPage)
  })(root, null, false)
  return { root, index, ids: Object.keys(index), builtin }
}
const DEFAULT_DOC = makeDoc(DOC, true)

/** props.dom 檢查(寫錯載入就報錯,不等到演出) */
function docOf(props: DevtoolsProps): Doc {
  if (props.dom === undefined) return DEFAULT_DOC
  const bad = (m: string): never => {
    throw new Error(`devtools 的 props.dom:${m}`)
  }
  const check = (n: unknown, path: string): void => {
    const x = n as PNode
    if (!x || typeof x !== 'object') bad(`${path} 要是物件`)
    if (typeof x.id !== 'string' || !x.id) bad(`${path} 要有 id`)
    if (typeof x.tag !== 'string' || !x.tag) bad(`${path}(${x.id})要有 tag`)
    if (x.attrs !== undefined && (!Array.isArray(x.attrs) || x.attrs.some((a) => !Array.isArray(a) || typeof a[0] !== 'string' || typeof a[1] !== 'string'))) bad(`${path}(${x.id})的 attrs 要是 [[名稱, 值], …]`)
    if (x.text !== undefined && typeof x.text !== 'string') bad(`${path}(${x.id})的 text 要是字串`)
    if (x.css !== undefined && (!Array.isArray(x.css) || x.css.some((c) => typeof c !== 'string'))) bad(`${path}(${x.id})的 css 要是字串清單`)
    if (x.size !== undefined && (!Array.isArray(x.size) || x.size.length !== 2 || x.size.some((v) => typeof v !== 'number'))) bad(`${path}(${x.id})的 size 要是 [寬, 高]`)
    if (x.kids !== undefined && !Array.isArray(x.kids)) bad(`${path}(${x.id})的 kids 要是陣列`)
    for (const [i, k] of (x.kids ?? []).entries()) check(k, `${x.id}.kids[${i}]`)
  }
  check(props.dom, 'dom')
  if (props.dom.id !== 'html') bad('根的 id 要是 "html"')
  const doc = makeDoc(props.dom, false)
  if (!doc.index.body) bad('裡面要有 id 是 "body" 的元素')
  return doc
}

const ancestors = (doc: Doc, id: string): string[] => {
  const out: string[] = []
  for (let p = doc.index[id]?.parent; p; p = doc.index[p].parent) out.push(p)
  return out
}
const lineVisible = (doc: Doc, id: string, expanded: readonly string[]): boolean => ancestors(doc, id).every((a) => expanded.includes(a))
const withAncestors = (doc: Doc, expanded: readonly string[], id: string): string[] => [...new Set([...expanded, ...ancestors(doc, id)])]
const labelOf = (n: PNode): string => {
  const cls = n.attrs?.find(([k]) => k === 'class')?.[1]
  return cls ? `${n.tag}.${cls.split(/\s+/).join('.')}` : n.tag
}

// ---------- Elements 樹的行 ----------

const openTag = (n: PNode): string =>
  `<span class="t">&lt;${n.tag}</span>${(n.attrs ?? [])
    .map(([k, v]) => ` <span class="an">${kit.esc(k)}</span>${v ? `<span class="t">=</span><span class="av">"${kit.esc(v)}"</span>` : ''}`)
    .join('')}<span class="t">&gt;</span>`
const closeTag = (n: PNode): string => `<span class="t">&lt;/${n.tag}&gt;</span>`

interface Line {
  id: string
  depth: number
  close: boolean
  arrow: '' | 'open' | 'shut'
  html: string
}
function linesOf(doc: Doc, expanded: readonly string[], texts: Record<string, string> = {}): Line[] {
  const out: Line[] = []
  const walk = (n: PNode, d: number): void => {
    if (n.kids?.length) {
      if (expanded.includes(n.id)) {
        out.push({ id: n.id, depth: d, close: false, arrow: 'open', html: openTag(n) })
        for (const k of n.kids) walk(k, d + 1)
        out.push({ id: n.id, depth: d, close: true, arrow: '', html: closeTag(n) })
      } else out.push({ id: n.id, depth: d, close: false, arrow: 'shut', html: `${openTag(n)}<span class="dots">…</span>${closeTag(n)}` })
    } else out.push({ id: n.id, depth: d, close: false, arrow: '', html: openTag(n) + (VOID.has(n.tag) ? '' : kit.esc(texts[n.id] ?? n.text ?? '') + closeTag(n)) })
  }
  walk(doc.root, 0)
  return out
}

// ---------- Styles(套用的 CSS 與被蓋過的宣告) ----------

interface Decl { p: string; v: string; off?: boolean }
interface Rule { sel: string; src: string; decls: Decl[] }
const GREEN = '#2f8a4a'
/** 各元素的規則在 style.css 的行號(server/internal/api/browsersandbox.go 的 browser_styles 用同一組) */
const SRC_LINE: Record<string, number> = { title: 18, price: 16, buy: 22 }
/** 選中的元素套用到哪些規則(優先的排前面);被更優先的規則蓋過的宣告 off(畫上刪除線),像真的開發者工具 */
function rulesOf(doc: Doc, n: PNode, cssFixed: boolean): Rule[] {
  // 範例:想把商品名稱改成綠色,但 `.name`(優先權低)被 `.card h2` 蓋過,畫面沒變;把選擇器寫得更具體(.card .name)就生效
  if (doc.builtin && n.id === 'name')
    return cssFixed
      ? [
          { sel: '.card .name', src: 'style.css:12', decls: [{ p: 'color', v: GREEN }, { p: 'font-size', v: '24px' }] },
          { sel: '.card h2', src: 'style.css:28', decls: [{ p: 'color', v: '#2b2118', off: true }] },
        ]
      : [
          { sel: '.card h2', src: 'style.css:28', decls: [{ p: 'color', v: '#2b2118' }] },
          { sel: '.name', src: 'style.css:12', decls: [{ p: 'color', v: GREEN, off: true }, { p: 'font-size', v: '24px' }] },
        ]
  const rules: Rule[] = []
  for (const line of n.css ?? []) {
    if (line.endsWith('{')) rules.push({ sel: line.slice(0, -1).trim(), src: `style.css:${(doc.builtin ? SRC_LINE[n.id] : undefined) ?? ''}`.replace(/:$/, ''), decls: [] })
    else if (line !== '}') {
      const [p, ...rest] = line.replace(/;$/, '').split(':')
      rules.at(-1)?.decls.push({ p: p.trim(), v: rest.join(':').trim() })
    }
  }
  return rules
}

// ---------- Console 打指令 ----------

const QUERY = /^document\.querySelector\(\s*(['"])(.+?)\1\s*\)(?:\.textContent(?:\s*=\s*(['"])(.*?)\3)?)?\s*;?$/
const matches = (n: PNode, sel: string): boolean => {
  if (sel.startsWith('#')) return !!n.attrs?.some(([k, v]) => k === 'id' && v === sel.slice(1))
  if (sel.startsWith('.')) return !!n.attrs?.some(([k, v]) => k === 'class' && v.split(/\s+/).includes(sel.slice(1)))
  return n.tag === sel
}
/** 跑一行指令:回傳要加的 Console 訊息、改到的文字、有沒有查到元素。手機打出來的彎引號當一般引號 */
function evaluate(doc: Doc, code: string, texts: Record<string, string>): { msgs: Msg[]; texts: Record<string, string>; found: boolean } {
  const line = code.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').trim()
  const echo: Msg = { level: 'in', text: line, src: '' }
  const out = (level: Level, text: string, t = texts, found = false) => ({ msgs: [echo, { level, text, src: '' }], texts: t, found })
  const m = QUERY.exec(line)
  if (!m) return out('warn', "這個練習頁只認得 document.querySelector('…')、它的 .textContent,以及把 .textContent 設成一段文字")
  const [, , sel, , value] = m
  const id = doc.ids.find((i) => doc.index[i].page && matches(doc.index[i].node, sel))
  const reads = /\.textContent/.test(line)
  if (!id) return reads ? out('error', `Uncaught TypeError: Cannot ${value === undefined ? 'read' : 'set'} properties of null (${value === undefined ? 'reading' : 'setting'} 'textContent')`) : out('out', 'null')
  const node = doc.index[id].node
  if (value !== undefined) {
    if (node.kids?.length) return out('warn', '這個元素裡面還有其他元素,練習頁只讓你改單一段文字')
    return out('out', `'${value}'`, { ...texts, [id]: value }, true)
  }
  if (reads) return out('out', `'${texts[id] ?? node.text ?? ''}'`, texts, true)
  const attrs = (node.attrs ?? []).map(([k, v]) => ` ${k}="${v}"`).join('')
  return out('out', `<${node.tag}${attrs}>`, texts, true)
}

// ---------- 請求 ----------

const SLOW = 2.5 // 重新整理時請求出現的速度放慢幾倍(畫面上的時間 = 真實毫秒 × SLOW),顯示的數字仍是真實毫秒
function reqsOf(props: DevtoolsProps): Req[] {
  const url = props.url || 'https://shop.example/'
  let origin: string
  let host: string
  try {
    const u = new URL(url)
    origin = u.origin
    host = u.hostname
  } catch {
    throw new Error(`devtools 的 props.url 不是有效的網址:「${url}」`)
  }
  const list: Partial<Req>[] = props.requests ?? [
    { name: host, url, type: 'document', mime: 'text/html', size: 8240, time: 120, start: 0 },
    { name: 'style.css', type: 'stylesheet', mime: 'text/css', size: 14520, time: 70, start: 150 },
    { name: 'app.js', type: 'script', mime: 'text/javascript', size: 32100, time: 110, start: 160 },
    { name: 'mug.jpg', type: 'jpeg', mime: 'image/jpeg', size: 248300, time: 420, start: 290 },
    { name: 'products', url: `${origin}/api/products`, type: 'fetch', mime: 'application/json', size: 1620, time: 180, start: 330 },
    { name: 'favicon.ico', type: 'x-icon', mime: 'image/x-icon', size: 4210, time: 40, start: 760 },
  ]
  if (!Array.isArray(list) || !list.length) throw new Error('devtools 的 props.requests 要是至少一筆的陣列')
  return list.map((r, i) => {
    if (!r || typeof r.name !== 'string' || !r.name) throw new Error(`devtools 的 props.requests 第 ${i + 1} 筆要有 name`)
    const num = (v: unknown, what: string, dflt?: number): number => {
      const x = v ?? dflt
      if (typeof x !== 'number' || !(x >= 0)) throw new Error(`devtools 的 props.requests「${r.name}」的 ${what} 要是 0 以上的數字`)
      return x
    }
    return {
      name: r.name,
      url: r.url || `${origin}/${r.name}`,
      method: r.method || 'GET',
      status: num(r.status, 'status', 200),
      type: r.type || 'other',
      mime: r.mime || 'text/plain',
      size: num(r.size, 'size'),
      time: num(r.time, 'time'),
      start: num(r.start, 'start', 0),
    }
  })
}
const endOf = (reqs: Req[]): number => Math.max(...reqs.map((r) => r.start + r.time))
const fmtSize = (n: number): string => (n < 1000 ? `${n} B` : `${(n / 1000).toFixed(1)} kB`)
const STATUS_TEXT: Record<number, string> = { 200: 'OK', 204: 'No Content', 301: 'Moved Permanently', 304: 'Not Modified', 404: 'Not Found', 500: 'Internal Server Error' }
const colorOf = (r: Req): string =>
  r.type === 'document' ? 'doc' : r.type === 'stylesheet' ? 'css' : r.type === 'script' ? 'js' : r.type === 'fetch' || r.type === 'xhr' ? 'api' : r.mime.startsWith('image/') ? 'img' : 'other'
/** 重新整理時圖片載入完才出現:找第一個非圖示的圖片請求 */
const photoReq = (reqs: Req[]): Req | undefined => reqs.find((r) => r.mime.startsWith('image/') && !r.mime.includes('icon'))
const findReq = (reqs: Req[], v: unknown): number => {
  if (typeof v === 'number') return Number.isInteger(v) && v >= 1 && v <= reqs.length ? v - 1 : -1
  if (typeof v === 'string') return /^\d+$/.test(v) ? findReq(reqs, Number(v)) : reqs.findIndex((r) => r.name === v)
  return -1
}

// ---------- 時間表(毫秒,相對動作開始) ----------
const LEAD = 750 // 重新整理:按下之後開始載入
const T: Record<DevtoolsKind, number> = {
  open: 1000,
  close: 1300,
  tab: 1000,
  pick: 1000,
  hover: 1300,
  inspect: 1100,
  expand: 900,
  collapse: 900,
  click: 1000,
  log: 900,
  warn: 900,
  error: 900,
  clear: 1000,
  reload: 0,
  request: 1000,
  run: 900,
  fix: 300,
  reset: 0,
  pane: 400,
  chat: 0,
}
const OPEN_MENU = 2100 // 右鍵 → 檢查
/** 畫面從 prev 換成 state 的時間點(多半是滑鼠點下去的時候) */
function cutOf(kind: DevtoolsKind, s: DevtoolsStep): number {
  switch (kind) {
    case 'open':
      return typeof s.open === 'string' ? 1500 : 250
    case 'close':
      return 1150
    case 'hover':
      return 650
    case 'log':
    case 'warn':
    case 'error':
    case 'run':
    case 'fix':
    case 'pane':
    case 'chat':
    case 'reset':
      return 0
    case 'reload':
      return LEAD
    case 'request':
      return s.request === false ? 0 : 700
    default:
      return 700
  }
}
const kindOf = (ev: ActorEvent): DevtoolsKind | null =>
  (KINDS as readonly string[]).includes(ev.kind) ? (ev.kind as DevtoolsKind) : (KINDS.find((k) => k in ev.step) ?? null)

// ---------- 檢查(操作對不上狀態時丟錯) ----------
const mustNode = (doc: Doc, v: unknown, what: string): string => {
  if (typeof v !== 'string' || !doc.index[v]) throw new Error(`${what}:沒有叫「${String(v)}」的元素(可用 ${doc.ids.join('、')})`)
  return v
}
const mustPage = (doc: Doc, v: unknown, what: string): string => {
  const id = mustNode(doc, v, what)
  if (!doc.index[id].page) throw new Error(`${what}:「${id}」在 <head> 裡,網頁上看不到`)
  return id
}
const mustOpen = (st: DevtoolsState, what: string): void => {
  if (!st.open) throw new Error(`${what}:開發者工具還沒打開(先用 open)`)
}
const mustTree = (st: DevtoolsState, id: string, what: string): void => {
  mustOpen(st, what)
  if (st.tab !== 'elements') throw new Error(`${what}:目前在 ${TAB_LABEL[st.tab]} 分頁,要先切到 Elements(或用 pick 從網頁上選)`)
  if (!lineVisible(st.doc, id, st.expanded)) throw new Error(`${what}:「${id}」那一行被收合起來了,先 expand 它的上層`)
}
const tabOf = (v: unknown): Tab => {
  const t = typeof v === 'string' ? (v.toLowerCase() as Tab) : null
  if (!t || !TABS.includes(t)) throw new Error(`tab:沒有「${String(v)}」分頁(可用 elements、console、network)`)
  return t
}
/** 一般動作:滑鼠離開原本停的地方,選取模式保留 */
const calm = (st: DevtoolsState): Temp => (st.temp.picking ? { picking: true } : {})

const actor = defineActor<DevtoolsKind, DevtoolsStep, DevtoolsProps, DevtoolsState, DevtoolsTarget>({
  name: 'devtools',
  kinds: KINDS,
  // 可以操作時(props.play)當一般網頁排版,點擊自己處理
  page: true,
  selfPress: true,
  parts: { bar: '.dt-bar', address: '.dt-addr', styles: '.dt-styles' },

  hotspots(st) {
    const out: Hotspot<DevtoolsStep>[] = []
    if (!st.open) return [{ target: 'el:title', label: '右鍵 → 檢查', step: { open: 'title' } }]
    for (const t of TABS) if (t !== st.tab) out.push({ target: `tab:${t}`, label: `切到 ${TAB_LABEL[t]}`, step: { tab: t } })
    if (st.tab === 'elements')
      for (const l of linesOf(st.doc, st.expanded)) if (!l.close && l.id !== st.selected) out.push({ target: `node:${l.id}`, label: `選取 ${labelOf(st.doc.index[l.id].node)}`, step: { inspect: l.id } })
    if (st.tab === 'network') {
      if (!st.recorded) out.push({ target: 'reload', label: '重新整理', step: { reload: true } })
      else st.reqs.forEach((r, i) => {
          if (i !== st.request) out.push({ target: `request:${i + 1}`, label: `看 ${r.name}`, step: { request: i + 1 } })
        })
    }
    return out
  },

  init(props) {
    const tab = props.tab ? tabOf(props.tab) : 'elements'
    const msgs = (props.console ?? []).map((m, i) => {
      const level = (m?.level ?? 'log') as Level
      if (!['log', 'warn', 'error'].includes(level)) throw new Error(`devtools 的 props.console 第 ${i + 1} 筆:level 要是 log、warn 或 error`)
      if (typeof m?.text !== 'string' || !m.text) throw new Error(`devtools 的 props.console 第 ${i + 1} 筆要有 text`)
      return { level, text: m.text, src: m.src || 'app.js' }
    })
    if (props.asks && !props.assistant) throw new Error('devtools 的 props.asks 要同時寫 assistant')
    if (props.assistant && !props.play) throw new Error('devtools 的 props.assistant 要同時寫 play')
    for (const a of props.asks ?? []) {
      if (!a?.say || !Array.isArray(a.turns) || !a.turns.length) throw new Error('devtools 的 props.asks 每一項要有 say 和 turns')
      // when 寫錯(不認得的條件)載入就報錯,不等學員打開選單
      askRelevant(a, { open: false, tab: 'elements', selected: null, chat: [], fixed: false, cssFixed: false, found: false } as unknown as DevtoolsState)
    }
    if (props.look !== undefined && props.look !== 'panel') throw new Error(`devtools 的 props.look 只能是 "panel"(收到「${String(props.look)}」)`)
    const panel = props.look === 'panel'
    if (panel && (props.play || props.assistant)) throw new Error('devtools 的 props.look: "panel" 不能同時寫 play、assistant')
    if (props.expanded !== undefined && props.dom === undefined) throw new Error('devtools 的 props.expanded 要同時寫 dom')
    const doc = docOf(props)
    const expanded = props.dom === undefined ? INITIAL_EXPANDED : (props.expanded ?? ['html', 'body'])
    for (const id of expanded) if (!doc.index[id]?.node.kids?.length) throw new Error(`devtools 的 props.expanded:「${id}」不是有子元素的元素`)
    // 面板版一直是開著的(開關由 ai-float 的工具列管)
    const open = panel || !!props.open
    const st0 = { doc, panel, open, tab, selected: open ? 'body' : null, expanded: [...expanded], console: msgs, reqs: reqsOf(props), recorded: false, request: null, temp: {},
      play: !!props.play, assistant: !!props.assistant, pane: 'screen', paneSeq: 0, chat: [], texts: {}, boot: msgs, fixed: false, cssFixed: false, found: false }
    return { ...st0, start: st0 } as DevtoolsState
  },

  // 純函式:回傳新狀態
  apply(st, kind, s) {
    const v = (s as Record<string, unknown>)[kind]
    switch (kind) {
      case 'open': {
        if (v === true) {
          if (st.panel) throw new Error('open:面板版(look: "panel")一直是開著的,開關交給 ai-float 的工具列;要選元素用 open: "元素 id"')
          if (st.open) throw new Error('open:開發者工具已經打開了')
          return { ...st, open: true, selected: st.selected ?? 'body', temp: {} }
        }
        const id = mustPage(st.doc, v, 'open(右鍵 → 檢查)')
        return { ...st, open: true, tab: 'elements', selected: id, expanded: withAncestors(st.doc, st.expanded, id), temp: {} }
      }
      case 'close':
        if (st.panel) throw new Error('close:面板版(look: "panel")沒有關閉鈕,要收起用 ai-float 的 toolClose')
        mustOpen(st, 'close')
        return { ...st, open: false, temp: {} }
      case 'tab':
        mustOpen(st, 'tab')
        return { ...st, tab: tabOf(v), temp: calm(st) }
      case 'pick':
        if (st.panel) throw new Error('pick:面板版(look: "panel")沒有網頁可以選取,要選元素用 open: "元素 id" 或 inspect')
        mustOpen(st, 'pick')
        if (v === true) {
          if (st.temp.picking) throw new Error('pick:已經在選取模式了')
          return { ...st, temp: { picking: true } }
        }
        if (v === false) {
          if (!st.temp.picking) throw new Error('pick:目前不在選取模式')
          return { ...st, temp: {} }
        }
        throw new Error('pick 要寫 true(進入選取模式)或 false(取消)')
      case 'hover': {
        if (v === false) return { ...st, temp: calm(st) }
        if (st.temp.picking) {
          const id = mustPage(st.doc, v, 'hover')
          return { ...st, expanded: withAncestors(st.doc, st.expanded, id), temp: { picking: true, hover: id, via: 'page' } }
        }
        const id = mustNode(st.doc, v, 'hover')
        mustTree(st, id, 'hover')
        return { ...st, temp: { hover: id, via: 'tree' } }
      }
      case 'inspect': {
        if (st.temp.picking) {
          const id = mustPage(st.doc, v, 'inspect')
          return { ...st, tab: 'elements', selected: id, expanded: withAncestors(st.doc, st.expanded, id), temp: {} }
        }
        const id = mustNode(st.doc, v, 'inspect')
        mustTree(st, id, 'inspect')
        return { ...st, selected: id, temp: {} }
      }
      case 'expand':
      case 'collapse': {
        const id = mustNode(st.doc, v, kind)
        mustTree(st, id, kind)
        if (!st.doc.index[id].node.kids?.length) throw new Error(`${kind}:「${id}」裡面沒有其他元素,不能展開或收合`)
        const isOpen = st.expanded.includes(id)
        if (kind === 'expand') {
          if (isOpen) throw new Error(`expand:「${id}」已經展開了`)
          return { ...st, expanded: [...st.expanded, id], temp: calm(st) }
        }
        if (!isOpen) throw new Error(`collapse:「${id}」已經收合了`)
        const inside = st.selected && ancestors(st.doc, st.selected).includes(id)
        return { ...st, expanded: st.expanded.filter((x) => x !== id), selected: inside ? id : st.selected, temp: calm(st) }
      }
      case 'click': {
        if (st.panel) throw new Error('click:面板版(look: "panel")沒有網頁,點網頁的動作寫在基底')
        mustPage(st.doc, v, 'click')
        if (st.temp.picking) throw new Error('click:選取模式中點網頁會選取元素,要用 inspect(或先 pick: false)')
        return { ...st, temp: {} }
      }
      case 'log':
      case 'warn':
      case 'error': {
        if (typeof v !== 'string' || !v) throw new Error(`${kind} 要寫訊息文字`)
        if (s.src !== undefined && typeof s.src !== 'string') throw new Error(`${kind} 的 src 要是字串,例如 "app.js:12"`)
        return { ...st, console: [...st.console, { level: kind, text: v, src: s.src || 'app.js' }], temp: calm(st) }
      }
      case 'clear':
        mustOpen(st, 'clear')
        if (st.tab !== 'console') throw new Error('clear:清除鈕在 Console 分頁,要先切到 Console')
        return { ...st, console: [], temp: calm(st) }
      case 'reload':
        return { ...st, console: st.play && !st.fixed ? st.boot : [], texts: {}, recorded: st.open, request: null, temp: {} }
      case 'run': {
        if (typeof v !== 'string' || !v.trim()) throw new Error('run 要寫一行指令')
        const r = evaluate(st.doc, v, st.texts)
        return { ...st, open: true, tab: 'console', console: [...st.console, ...r.msgs], texts: r.texts, found: st.found || r.found, temp: {} }
      }
      case 'reset':
        if (!st.start) throw new Error('reset:沒有起始狀態')
        return { ...st.start, start: st.start, chat: st.chat, pane: st.pane, paneSeq: st.paneSeq } as DevtoolsState
      case 'fix':
        if (!st.play) throw new Error('fix 只用在練習面板(props.play)')
        if (v === 'css') {
          if (st.cssFixed) throw new Error('fix:CSS 已經修好了')
          return { ...st, cssFixed: true }
        }
        if (st.fixed) throw new Error('fix:已經修好了')
        return { ...st, fixed: true }
      case 'pane':
        if (v !== 'ai' && v !== 'screen') throw new Error('pane 要是 ai 或 screen')
        if (v === 'ai' && !st.assistant) throw new Error('pane "ai" 要有 AI 助手分頁:props 要寫 play、assistant')
        return { ...st, pane: v, paneSeq: st.paneSeq + 1 }
      case 'chat':
        if (!st.assistant) throw new Error('chat 要有 AI 助手分頁:props 要寫 play、assistant')
        if (v === 'clear') return { ...st, chat: [] }
        if (!v || typeof v !== 'object' || !chatKind(v as ClaudeStep)) throw new Error('chat 要給一個 claude-desktop 的步驟:user、say 或 tool')
        return { ...st, chat: [...st.chat, v as ClaudeStep] }
      case 'request': {
        if (v === false) {
          if (st.request === null) throw new Error('request:目前沒有打開請求的細節')
          return { ...st, request: null, temp: calm(st) }
        }
        mustOpen(st, 'request')
        if (st.tab !== 'network') throw new Error(`request:目前在 ${TAB_LABEL[st.tab]} 分頁,要先切到 Network`)
        if (!st.recorded) throw new Error('request:Network 還沒有紀錄,要在開發者工具開著時 reload')
        const i = findReq(st.reqs, v)
        if (i < 0) throw new Error(`request:沒有「${String(v)}」這一列(共 ${st.reqs.length} 列:${st.reqs.map((r) => r.name).join('、')})`)
        return { ...st, request: i, temp: calm(st) }
      }
    }
    throw new Error(`devtools 不會「${kind}」`)
  },

  // 切分頁、選取、展開、看請求細節只是看,不停影片;改畫面(run、reload、fix)、新對話才停
  interrupts(step) {
    const kind = KINDS.find((k) => k in step)
    return !(kind && ['open', 'close', 'tab', 'pick', 'hover', 'inspect', 'expand', 'collapse', 'click', 'request', 'pane'].includes(kind))
  },

  duration(kind, step, props) {
    if (kind === 'open' && typeof step.open === 'string') return props.look === 'panel' ? 700 : OPEN_MENU
    if (kind === 'chat') return step.chat && step.chat !== 'clear' ? chatMs(step.chat) : 0
    if (kind === 'reload') return props.look === 'panel' ? 2200 : props.play ? 900 : LEAD + endOf(reqsOf(props)) * SLOW + 600
    // 練習面板:點了馬上有反應
    if (props.play) return kind === 'run' ? 500 : 300
    return T[kind]
  },
  autoFocus: () => undefined,

  cursor(kind, step, prev): CursorPlan | null {
    if (prev?.play || prev?.panel) return null
    const one = (target: string, shape?: CursorShape): CursorPlan => ({ moves: [{ at: 150, target, shape }], clickAt: 700 })
    switch (kind) {
      case 'open':
        return typeof step.open === 'string' ? { moves: [{ at: 150, target: `el:${step.open}` }, { at: 900, target: 'menu' }], clickAt: 1450 } : null
      case 'close':
        return one('close', 'pointer')
      case 'tab':
        return one(`tab:${String(step.tab).toLowerCase()}`, 'pointer')
      case 'pick':
        return one('picker', 'pointer')
      case 'hover':
        if (step.hover === false) return null
        return one(prev?.temp.picking ? `el:${step.hover}` : `node:${step.hover}`)
      case 'inspect':
        return one(prev?.temp.picking ? `el:${step.inspect}` : `node:${step.inspect}`)
      case 'expand':
      case 'collapse':
        return one(`node:${step[kind]}`)
      case 'click':
        return one(`el:${step.click}`)
      case 'clear':
        return one('clear', 'pointer')
      case 'reload':
        return one('reload', 'pointer')
      case 'request':
        return step.request === false ? null : one(`request:${step.request}`)
    }
    return null
  },

  mount(root, props) {
    root.classList.add('A-devtools')
    const panelOnly = props.look === 'panel'
    root.classList.toggle('is-panel', panelOnly)
    const doc = docOf(props)
    // 練習面板:只在可以操作的畫面出現
    const playing = !!props.play && !!root.closest('[data-pressable]')
    root.classList.toggle('is-play', playing)
    const assistant = playing ? props.assistant : undefined
    const url = props.url || 'https://shop.example/'
    const title = props.title || '小森選物'
    const reqs0 = reqsOf(props)

    // 網頁:每個元素一個 .dt-e,data-el 是 id(head 裡的不畫)
    const pageHtml = (n: PNode): string => {
      if (!doc.index[n.id].page) return ''
      if (n.id === 'html') return (n.kids ?? []).map(pageHtml).join('')
      const inner = doc.builtin && n.id === 'img' ? MUG : n.kids?.length ? n.kids.map(pageHtml).join('') : kit.esc(n.text ?? '')
      return `<div class="dt-e s-${n.id}" data-el="${n.id}">${inner}</div>`
    }
    const site = pageHtml(doc.root).replace(/^<div class="dt-e s-body" data-el="body">/, '<div class="dt-site" data-el="body">')
    const menu = ['返回', '重新載入', '另存新檔…', '列印…'].map((t) => `<div class="dt-mi">${t}</div>`).join('') + `<div class="dt-msep"></div><div class="dt-mi dt-mi-inspect">檢查</div>`
    root.innerHTML =
      `<div class="dt-frame" data-pane="screen">` +
      (assistant ? `<div class="dt-views" role="tablist" aria-label="切換 AI 助手或瀏覽器"><button type="button" role="tab" data-t="dt:pane:ai" aria-selected="false">AI 助手</button><button type="button" role="tab" data-t="dt:pane:screen" aria-selected="true">瀏覽器</button></div><div class="dt-ai" role="tabpanel" aria-label="AI 助手"><div class="dt-ai-host"></div></div>` : '') +
      `<div class="dt-window">` +
      `<div class="dt-bar"><span class="dt-lights"><span class="light red"></span><span class="light yellow"></span><span class="light green"></span></span><div class="dt-btab"><i class="dt-fav"></i><span class="dt-ttl">${kit.esc(title)}</span><b class="dt-x" aria-hidden="true">✕</b></div><span class="dt-newtab" aria-hidden="true">+</span></div>` +
      `<div class="dt-addr"><span class="dt-nav">←</span><span class="dt-nav">→</span><span class="dt-reload"><svg viewBox="0 0 24 24"><path d="M19 12a7 7 0 1 1-2.05-4.95M19 4v4h-4"/></svg></span><div class="dt-url"><svg class="dt-lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg><span>${kit.esc(url)}</span></div>${playing ? '<button type="button" class="dt-f12" data-t="dt:open">開發者工具</button>' : ''}</div>` +
      `<div class="dt-body">` +
      `<div class="dt-page">${site}<div class="dt-ov"><div class="dt-ov-box"></div><div class="dt-ov-tip"></div></div><div class="dt-menu">${menu}</div><div class="dt-key">F12</div></div>` +
      `<div class="dt-panel">` +
      `<div class="dt-ph"><span class="dt-ic dt-picker"><svg viewBox="0 0 24 24"><path d="M4 4h12v4M4 4v12h4"/><path d="M11 11l9 3.5-4 1.5-1.5 4z"/></svg></span><span class="dt-ic dt-device"><svg viewBox="0 0 24 24"><rect x="7" y="3" width="10" height="18" rx="2"/></svg></span><span class="dt-sep"></span>` +
      TABS.map((t) => `<span class="dt-tab" data-tab="${t}">${TAB_LABEL[t]}<b class="dt-badge" hidden></b></span>`).join('') +
      `<span class="dt-gap"></span><span class="dt-ic dt-close">✕</span></div>` +
      `<div class="dt-pane dt-elements"><div class="dt-tree"><div class="dt-tree-in"></div></div><div class="dt-styles"></div></div>` +
      `<div class="dt-pane dt-console"><div class="dt-tool"><span class="dt-ic dt-clear"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M6.5 17.5l11-11"/></svg></span><span class="dt-ctx">top ▾</span><span class="dt-filter">Filter</span></div><div class="dt-msgs"></div>${playing ? '<label class="dt-cmdline"><span>›</span><input class="dt-cmd" type="text" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="send" aria-label="Console 指令" placeholder="在這裡打 JavaScript，按 Enter"></label>' : ''}</div>` +
      `<div class="dt-pane dt-network"><div class="dt-tool"><span class="dt-rec"></span><span class="dt-ic"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M6.5 17.5l11-11"/></svg></span><span class="dt-chip on">All</span><span class="dt-chip">Doc</span><span class="dt-chip">CSS</span><span class="dt-chip">JS</span><span class="dt-chip">Img</span><span class="dt-chip">Fetch/XHR</span></div><div class="dt-net"></div><div class="dt-foot"></div></div>` +
      `</div></div></div>` +
      (playing ? '<i class="dt-send" hidden></i>' : '') +
      `</div>`
    const $ = (s: string) => root.querySelector<HTMLElement>(s)!
    const page = $('.dt-page')
    const siteEl = $('.dt-site')
    const ov = $('.dt-ov')
    const ovBox = $('.dt-ov-box')
    const ovTip = $('.dt-ov-tip')
    const menuEl = $('.dt-menu')
    const menuInspect = $('.dt-mi-inspect')
    const keyEl = $('.dt-key')
    const reloadIc = $('.dt-reload')
    const panel = $('.dt-panel')
    const picker = $('.dt-picker')
    const tabEls = [...root.querySelectorAll<HTMLElement>('.dt-tab')]
    const panes: Record<Tab, HTMLElement> = { elements: $('.dt-elements'), console: $('.dt-console'), network: $('.dt-network') }
    const tree = $('.dt-tree')
    const treeIn = $('.dt-tree-in')
    const styles = $('.dt-styles')
    const msgs = $('.dt-msgs')
    const net = $('.dt-net')
    const foot = $('.dt-foot')
    const pageEls = [...root.querySelectorAll<HTMLElement>('.dt-page [data-el]')]
    const elOf = (id: string): HTMLElement | null => (id === 'html' ? siteEl : (pageEls.find((e) => e.dataset.el === id) ?? null))

    const frameEl = $('.dt-frame')
    let latest: DevtoolsState | null = null
    let lastPaneSeq = 0
    let lastLines = 0
    const setPane = (pane: Pane): void => {
      frameEl.dataset.pane = pane
      for (const b of root.querySelectorAll<HTMLElement>('.dt-views button')) b.setAttribute('aria-selected', String(b.dataset.t === `dt:pane:${pane}`))
    }
    /** 讓不是按鈕的元素也能用鍵盤按 */
    const pressable = (el: HTMLElement, name: string, label?: string): void => {
      el.dataset.t = name
      el.setAttribute('role', 'button')
      el.setAttribute('tabindex', '0')
      if (label) el.setAttribute('aria-label', label)
    }
    const chatView = assistant ? mountAiPane($('.dt-ai-host'), assistant, !!props.asks) : null
    if (playing) {
      for (const t of tabEls) pressable(t, `dt:tab:${t.dataset.tab}`)
      pressable($('.dt-close'), 'dt:close', '關掉開發者工具')
      pressable(reloadIc, 'dt:reload', '重新整理')
      pressable($('.dt-clear'), 'dt:clear', '清除 Console')
      for (const e of pageEls) if (!e.querySelector('[data-el]')) pressable(e, `dt:look:${e.dataset.el}`)
      root.addEventListener('keydown', (e) => {
        const el = e.target as HTMLElement
        // Elements 的一行:左右方向鍵展開、收合(箭頭本身不是獨立的按鈕,免得 Tab 停兩次)
        if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && el.classList.contains('dt-ln')) {
          const arrow = el.querySelector<HTMLElement>('.dt-arrow.shut, .dt-arrow.open')
          if (arrow && arrow.classList.contains(e.key === 'ArrowRight' ? 'shut' : 'open')) {
            e.preventDefault()
            arrow.click()
          }
          return
        }
        if ((e.key !== 'Enter' && e.key !== ' ') || el.tagName === 'BUTTON' || !el.dataset.t) return
        e.preventDefault()
        el.click()
      })
      const send = $('.dt-send')
      const pressAs = (step: DevtoolsStep): void => {
        send.dataset.t = `dt:step:${JSON.stringify(step)}`
        send.click()
        delete send.dataset.t
      }
      const input = $('.dt-cmd') as HTMLInputElement
      input.addEventListener('click', (e) => e.stopPropagation())
      input.addEventListener('keydown', (e) => {
        e.stopPropagation()
        if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229 || !input.value.trim()) return
        pressAs({ run: input.value })
        input.value = ''
      })
      if (props.asks)
        mountAsks<DevtoolsState>({
          frame: frameEl,
          icon: SPARK,
          asks: props.asks,
          state: () => latest,
          cond: askCond,
          press: (step) => pressAs(step as DevtoolsStep),
          canDo: (st, step) => {
            try {
              actor.apply!(st, KINDS.find((k) => k in step)!, step as DevtoolsStep)
              return true
            } catch {
              return false
            }
          },
        })
    }

    return {
      render(frame, ms) {
        const v = frame.view
        if (!v || !v.state) return
        let ev = v.ev
        let k = ev ? kindOf(ev) : null
        if (ev && !k) ev = null // show/hide 沒帶動作:畫面不變(hide 的過程中舞台給的仍是退場前的狀態)
        const local = ev ? ev.local : Infinity
        const step = (ev?.step ?? {}) as DevtoolsStep
        // 面板版(look: "panel")的時間跟著 ai-float 給的長度(sync 時等於基底那一步):畫面最多在一半時換,重新整理從頭記錄
        const cut = !ev || !k ? 0 : panelOnly ? (k === 'reload' ? 0 : Math.min(cutOf(k, step), ev.dur * 0.5)) : v.state.play && k !== 'reload' ? 0 : cutOf(k, step)
        const sh = ev && k && local < cut ? v.prev : v.state
        latest = v.state
        if (playing) {
          if (v.state.paneSeq !== lastPaneSeq) setPane(v.state.pane)
          lastPaneSeq = v.state.paneSeq
          // 最新一段正在演:照這一步的進度;其他的已經演完
          chatView?.(v.state.chat, k === 'chat' ? (ev as ActorEvent).p : 1, ms)
        }

        // 開發者工具的寬度(打開、關掉時滑進滑出)
        let f = sh.open ? 1 : 0
        if (k === 'open' && !v.prev.open) f = kit.ease.inOutCubic(kit.progress(local, cutOf('open', step), 450))
        if (k === 'close') f = 1 - kit.ease.inOutCubic(kit.progress(local, 700, 450))
        kit.css(panel, { flexBasis: `${(f * (panelOnly ? 100 : playing ? 58 : 44)).toFixed(2)}%`, display: f > 0 ? 'flex' : 'none' })

        // ---- 分頁列 ----
        const errors = sh.console.filter((m) => m.level === 'error').length
        for (const t of tabEls) {
          t.classList.toggle('on', t.dataset.tab === sh.tab)
          const b = t.querySelector<HTMLElement>('.dt-badge')!
          const n = t.dataset.tab === 'console' ? errors : 0
          b.hidden = !n
          kit.setIf(b, 'text', String(n))
        }
        picker.classList.toggle('on', !!sh.temp.picking)
        for (const t of TABS) panes[t].hidden = t !== sh.tab
        kit.css(panes[sh.tab], { opacity: k === 'tab' ? kit.progress(local, 700, 160).toFixed(3) : '1' })

        // ---- Elements ----
        const hover = sh.temp.hover ?? null
        const lines = linesOf(sh.doc, sh.expanded, sh.texts)
        kit.setIf(
          treeIn,
          'html',
          `<div class="dt-ln dt-doctype">&lt;!DOCTYPE html&gt;</div>` +
            lines
              .map((l) => {
                const sel = !l.close && l.id === sh.selected
                const hov = !l.close && l.id === hover
                const press = playing && !l.close ? ` data-t="dt:inspect:${l.id}" role="button" tabindex="0"` : ''
                const fold = playing && l.arrow ? ` data-t="dt:toggle:${l.id}" aria-hidden="true"` : ''
                return `<div class="dt-ln${sel ? ' sel' : ''}${hov ? ' hov' : ''}" data-id="${l.id}"${l.close ? ' data-close' : ''}${press} style="padding-left: ${(l.depth * 1.15 + 0.4).toFixed(2)}em"><span class="dt-arrow ${l.arrow}"${fold}></span>${l.html}${sel ? '<span class="dt-eq"> == $0</span>' : ''}</div>`
              })
              .join(''),
        )
        // 選中(或滑鼠停著)的那一行保持在看得到的地方
        const focusLine = treeIn.querySelector<HTMLElement>('.dt-ln.hov') || treeIn.querySelector<HTMLElement>('.dt-ln.sel')
        let off = 0
        if (!playing && focusLine && tree.clientHeight) {
          const lh = focusLine.offsetHeight
          const over = focusLine.offsetTop + lh * 2 - tree.clientHeight
          if (over > 0) off = over
        }
        kit.css(treeIn, { transform: `translateY(${(-off).toFixed(1)}px)` })
        const selNode = sh.selected ? sh.doc.index[sh.selected].node : null
        const rules = selNode ? rulesOf(sh.doc, selNode, sh.cssFixed) : []
        kit.setIf(
          styles,
          'html',
          `<div class="dt-sty-h">Styles</div><div class="dt-sty"><div><span class="sel">element.style</span> {</div><div>}</div>` +
            rules
              .map(
                (r) =>
                  `<div class="dt-rule"><div><span class="sel">${kit.esc(r.sel)}</span> {<span class="dt-src">${kit.esc(r.src)}</span></div>` +
                  r.decls
                    .map((d) => `<div class="dt-decl${d.off ? ' off' : ''}"><span class="pn">${kit.esc(d.p)}</span>: <span class="pv">${kit.esc(d.v)}</span>;${d.off ? '<i class="dt-warn" title="被優先權更高的規則蓋過">!</i>' : ''}</div>`)
                    .join('') +
                  '<div>}</div></div>',
              )
              .join('') +
            `</div>`,
        )

        // ---- Console ----
        const icon: Record<Level, string> = { log: '', warn: '⚠', error: '✖', in: '›', out: '‹' }
        kit.setIf(
          msgs,
          'html',
          sh.console.map((m) => `<div class="dt-msg ${m.level}"><span class="dt-mico">${icon[m.level]}</span><span class="dt-mtext">${kit.esc(m.text)}</span><span class="dt-msrc">${kit.esc(m.src)}</span></div>`).join('') +
            `<div class="dt-prompt"><span>›</span><i class="dt-caret"></i></div>`,
        )
        if (sh.console.length !== lastLines) {
          lastLines = sh.console.length
          if (playing) msgs.scrollTop = msgs.scrollHeight
        }
        const newMsg = k === 'run' || k === 'log' || k === 'warn' || k === 'error'
        const lastMsg = msgs.querySelectorAll<HTMLElement>('.dt-msg')
        lastMsg.forEach((m, i) => kit.css(m, { opacity: newMsg && i === lastMsg.length - 1 ? kit.progress(local, 0, 300).toFixed(3) : '1' }))

        // ---- Network ----
        const reloading = k === 'reload' && (panelOnly || local >= LEAD)
        const elapsed = !reloading ? Infinity : panelOnly ? (local / Math.max(1, ev!.dur)) * endOf(sh.reqs) * 1.05 : (local - LEAD) / SLOW
        if (!sh.recorded) {
          kit.setIf(net, 'html', `<div class="dt-hint">正在記錄網路活動…<br>重新整理網頁（Ctrl + R）就會看到請求</div>`)
          kit.setIf(foot, 'text', '')
          panes.network.classList.remove('detail')
        } else {
          const total = endOf(sh.reqs) * 1.08
          const shown = sh.reqs.map((r, i) => ({ r, i })).filter(({ r }) => r.start <= elapsed)
          const detail = sh.request !== null && !reloading ? sh.reqs[sh.request] : null
          panes.network.classList.toggle('detail', !!detail)
          const head = `<div class="dt-tr dt-th"><span>Name</span><span>Status</span><span>Type</span><span>Size</span><span>Time</span><span>Waterfall</span></div>`
          const rows = shown
            .map(({ r, i }) => {
              const done = elapsed >= r.start + r.time
              const w = Math.min(1, (elapsed - r.start) / Math.max(1, r.time)) * (r.time / total)
              return (
                `<div class="dt-tr${i === sh.request && detail ? ' sel' : ''}"${playing ? ` data-t="dt:request:${i + 1}" role="button" tabindex="0"` : ''} data-n="${i + 1}" data-name="${kit.esc(r.name)}">` +
                `<span class="dt-name"><i class="dt-ri ${colorOf(r)}"></i>${kit.esc(r.name)}</span>` +
                `<span class="${done ? (r.status >= 400 ? 'bad' : '') : 'dim'}">${done ? r.status : '(pending)'}</span><span>${kit.esc(r.type)}</span>` +
                `<span>${done ? fmtSize(r.size) : ''}</span><span>${done ? `${r.time} ms` : ''}</span>` +
                `<span class="dt-wf"><i class="${colorOf(r)}" style="left: ${((r.start / total) * 100).toFixed(2)}%; width: ${(Math.max(0.004, w) * 100).toFixed(2)}%"></i></span></div>`
              )
            })
            .join('')
          const box = detail
            ? `<div class="dt-detail"><div class="dt-dh"><span class="dt-ic">✕</span><span class="on">Headers</span><span>Preview</span><span>Response</span><span>Timing</span></div>` +
              `<div class="dt-dsec">General</div>` +
              `<div class="dt-kv"><b>Request URL</b><span>${kit.esc(detail.url)}</span></div>` +
              `<div class="dt-kv"><b>Request Method</b><span>${kit.esc(detail.method)}</span></div>` +
              `<div class="dt-kv"><b>Status Code</b><span><i class="dt-dot${detail.status >= 400 ? ' bad' : ''}"></i>${detail.status} ${STATUS_TEXT[detail.status] ?? ''}</span></div>` +
              `<div class="dt-dsec">Response Headers</div>` +
              `<div class="dt-kv"><b>content-type</b><span>${kit.esc(detail.mime)}</span></div>` +
              `<div class="dt-kv"><b>content-length</b><span>${detail.size}</span></div></div>`
            : ''
          kit.setIf(net, 'html', `<div class="dt-table">${head}<div class="dt-rows">${rows}</div></div>${box}`)
          const doneReqs = shown.filter(({ r }) => elapsed >= r.start + r.time).map(({ r }) => r)
          const kb = doneReqs.reduce((a, r) => a + r.size, 0)
          kit.setIf(foot, 'text', `${doneReqs.length} requests | ${fmtSize(kb)} transferred${doneReqs.length ? ` | Finish: ${Math.max(...doneReqs.map((r) => r.start + r.time))} ms` : ''}`)
          const d = net.querySelector<HTMLElement>('.dt-detail')
          if (d) kit.css(d, { opacity: k === 'request' ? kit.progress(local, 700, 180).toFixed(3) : '1' })
        }

        // ---- 商品名稱的顏色(CSS 範例:修好才變綠色) ----
        const nameEl = elOf('name')
        if (nameEl) kit.css(nameEl, { color: sh.cssFixed ? GREEN : '' })

        // ---- 網頁文字(run 改過的) ----
        for (const e of pageEls) {
          const n = doc.index[e.dataset.el!].node
          if (n.text !== undefined && !n.kids?.length) kit.setIf(e, 'text', sh.texts[n.id] ?? n.text)
        }

        // ---- 網頁:重新整理、按鈕按下 ----
        let siteOp = 1
        let photoOp = 1
        let spin = 0
        if (reloading) {
          // 網頁在 HTML 文件(document)載完時出現;自訂的請求清單沒有 document 時用第一筆
          const doc = sh.reqs.find((r) => r.type === 'document') ?? sh.reqs[0]
          siteOp = kit.progress(local, LEAD + (doc.start + doc.time) * SLOW, 220)
          const ph = photoReq(sh.reqs)
          if (ph) photoOp = kit.progress(local, LEAD + (ph.start + ph.time) * SLOW, 250)
          spin = kit.progress(local, LEAD, endOf(reqs0) * SLOW)
        } else if (k === 'reload') siteOp = 1 - kit.progress(local, 600, 150)
        kit.css(siteEl, { opacity: siteOp.toFixed(3) })
        const photo = elOf('img')
        if (photo) kit.css(photo, { opacity: photoOp.toFixed(3) })
        kit.css(reloadIc, { transform: `rotate(${(spin * 360).toFixed(1)}deg)` })
        for (const e of pageEls) {
          const pressed = k === 'click' && e.dataset.el === step.click ? Math.sin(Math.PI * kit.progress(local, 650, 250)) : 0
          kit.css(e, { transform: pressed > 0 ? `scale(${(1 - pressed * 0.05).toFixed(3)})` : '', filter: pressed > 0 ? `brightness(${(1 - pressed * 0.15).toFixed(3)})` : '' })
        }

        // ---- 框出元素(滑鼠停著的,或在 Elements 分頁選中的) ----
        let ovId: string | null = null
        let ovOp = 0
        if (hover && sh.doc.index[hover].page && (sh.temp.via === 'page' || (sh.open && sh.tab === 'elements'))) {
          ovId = hover
          ovOp = k === 'hover' ? kit.progress(local, 650, 150) : 1
        } else if (sh.open && sh.tab === 'elements' && f >= 1 && sh.selected && sh.doc.index[sh.selected].page && sh.selected !== 'body' && sh.selected !== 'html') {
          ovId = sh.selected
          ovOp = k === 'inspect' || k === 'open' ? kit.progress(local, cutOf(k, step), 150) : 1
        }
        const target = ovId ? elOf(ovId) : null
        if (target && ovOp > 0 && page.clientWidth) {
          const r = kit.rectIn(target, page)
          const n = doc.index[ovId!].node
          ov.hidden = false
          kit.css(ov, { opacity: ovOp.toFixed(3) })
          kit.css(ovBox, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` })
          kit.setIf(ovTip, 'html', `<b>${kit.esc(labelOf(n))}</b> <span>${n.size ? `${n.size[0]} × ${n.size[1]}` : ''}</span>`)
          const below = r.y + r.h + 8 + ovTip.offsetHeight <= page.clientHeight
          const top = below ? r.y + r.h + 8 : Math.max(4, r.y - ovTip.offsetHeight - 8)
          kit.css(ovTip, { left: `${kit.clamp(r.x, 4, Math.max(4, page.clientWidth - ovTip.offsetWidth - 4))}px`, top: `${top}px` })
        } else ov.hidden = true

        // ---- 右鍵選單(open: 元素) ----
        if (k === 'open' && typeof step.open === 'string') {
          const el = elOf(step.open)
          if (el && page.clientWidth) {
            const r = kit.rectIn(el, page)
            const x = kit.clamp(r.x + r.w * 0.55, 4, Math.max(4, page.clientWidth - menuEl.offsetWidth - 4))
            const y = kit.clamp(r.y + r.h * 0.6, 4, Math.max(4, page.clientHeight - menuEl.offsetHeight - 4))
            kit.css(menuEl, { left: `${x.toFixed(1)}px`, top: `${y.toFixed(1)}px` })
          }
          kit.css(menuEl, { opacity: Math.min(kit.progress(local, 700, 120), 1 - kit.progress(local, 1450, 100)).toFixed(3) })
          menuInspect.classList.toggle('on', local >= 1300)
        } else kit.css(menuEl, { opacity: '0' })
        kit.css(keyEl, { opacity: k === 'open' && step.open === true ? Math.sin(Math.PI * kit.progress(local, 0, 800)).toFixed(3) : '0' })
      },

      press(name) {
        if (!playing || !latest || !name.startsWith('dt:')) return null
        const [, what, ...rest] = name.split(':')
        const arg = rest.join(':')
        const step: DevtoolsStep =
          what === 'step' ? (JSON.parse(arg) as DevtoolsStep)
          : what === 'tab' ? { tab: arg }
          : what === 'pane' ? { pane: arg as Pane }
          : what === 'open' ? (latest.open ? { close: true } : { open: true })
          : what === 'look' ? { open: arg }
          : what === 'inspect' ? { inspect: arg }
          : what === 'toggle' ? (latest.expanded.includes(arg) ? { collapse: arg } : { expand: arg })
          : what === 'request' ? { request: Number(arg) }
          : ({ [what]: true } as DevtoolsStep)
        const kind = KINDS.find((k) => k in step)
        if (!kind) return null
        try {
          actor.apply!(latest, kind, step)
          return [step]
        } catch {
          return null
        }
      },

      target(name) {
        switch (name) {
          case 'ai':
            return root.querySelector<HTMLElement>('.dt-ai')
          case 'cmd':
            return root.querySelector<HTMLElement>('.dt-cmdline')
          case 'window':
            return $('.dt-window')
          case 'page':
            return page
          case 'panel':
            return panel
          case 'picker':
            return picker
          case 'reload':
            return reloadIc
          case 'close':
            return $('.dt-close')
          case 'menu':
            return menuInspect
          case 'styles':
            return styles
          case 'console':
            return panes.console
          case 'console:last':
            return [...msgs.querySelectorAll<HTMLElement>('.dt-msg')].at(-1) ?? null
          case 'clear':
            return $('.dt-clear')
          case 'network':
            return panes.network
          case 'detail':
            return net.querySelector<HTMLElement>('.dt-detail')
        }
        const m = /^(tab|el|node|request):(.+)$/s.exec(name)
        if (!m) return null
        const [, kind, key] = m
        if (kind === 'tab') return tabEls.find((t) => t.dataset.tab === key.toLowerCase()) ?? null
        if (kind === 'el') return doc.index[key]?.page ? elOf(key) : null
        if (kind === 'node') return [...treeIn.querySelectorAll<HTMLElement>('.dt-ln[data-id]')].find((l) => l.dataset.id === key && !l.hasAttribute('data-close')) ?? null
        const rows = [...net.querySelectorAll<HTMLElement>('.dt-tr[data-n]')]
        return rows.find((r) => r.dataset.n === key || r.dataset.name === key) ?? null
      },
    }
  },
})

/** devtools 的 when 條件:tab:<分頁>、selected:<元素 id>、open、fixed、cssFixed、found(前面加 ! 是相反) */
function askCond(w: string, st: DevtoolsState): boolean | undefined {
  if (w.startsWith('tab:')) return st.open && st.tab === w.slice(4)
  if (w.startsWith('selected:')) return st.open && st.tab === 'elements' && st.selected === w.slice(9)
  const flags: Record<string, boolean> = { open: st.open, fixed: st.fixed, cssFixed: st.cssFixed, found: st.found }
  const not = w.startsWith('!')
  const key = not ? w.slice(1) : w
  return key in flags ? flags[key] !== not : undefined
}

/** 選項在這個狀態下相不相關(when 的條件都符合,而且還沒問過) */
export function askRelevant(ask: DevtoolsAsk, st: DevtoolsState, all: readonly DevtoolsAsk[] = []): boolean {
  return relevantAsk(ask, st, all, askCond, 'devtools ')
}

/** 腳本和學員做過這些步驟之後的狀態(帶著做的課用) */
export const stateAfter = (props: Record<string, unknown>, steps: Record<string, unknown>[]): DevtoolsState =>
  steps.reduce<DevtoolsState>((st, s) => actor.apply!(st, KINDS.find((k) => k in s)!, s as DevtoolsStep), actor.init!(props as DevtoolsProps))

/** 商品圖片(馬克杯插畫,代替真的圖片檔) */
const MUG = `<svg viewBox="0 0 100 100" aria-hidden="true"><ellipse cx="48" cy="84" rx="30" ry="5" fill="#d9c9b3"/><path d="M24 30h48v38a14 14 0 0 1-14 14H38a14 14 0 0 1-14-14z" fill="#f4efe6" stroke="#8a6f52" stroke-width="3"/><path d="M72 40h6a9 9 0 0 1 0 18h-6" fill="none" stroke="#8a6f52" stroke-width="3"/><path d="M30 46h36" stroke="#6f9a7e" stroke-width="5"/><path d="M38 18c-3 4 3 6 0 10M50 16c-3 4 3 6 0 10M62 18c-3 4 3 6 0 10" fill="none" stroke="#b9a58d" stroke-width="2.5" stroke-linecap="round"/></svg>`

export default actor

// 開發時引擎的程式一改就整頁重新載入(見 ../index.ts 的說明)。
if (import.meta.hot) import.meta.hot.accept(() => location.reload())
