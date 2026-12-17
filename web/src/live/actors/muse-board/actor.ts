// 演員 muse-board:資訊卡畫面(品牌開場、問題比較、台灣現況、重點整理)。規格見 ../../README.md「演員」。
// 一欄一欄往下加卡片:每個動作把一個元素加到欄位下方,已經在的元素保持原位;
// 內容比畫面高時,舊的往上擠出,貼齊底部。畫面只由時間決定,沒有 CSS 動畫。
//
// props(登場設定):
//   tone    light(預設,淡藍漸層底)或 dark(深色底,卡片與字色反轉)
//
// 動作(一個步驟只放一個動作):
//   { "brand": "Muse", "sub": "Meta 的個人 AI 代理" }   標誌從上方出現,下面接大字品牌名與副標(sub 可省略)
//   { "tag": "台灣現況", "logo": true }                  深色膠囊標籤;logo: true 在標籤上方放一個小標誌
//   { "compare": { "left": { "label": "聊天機器人", "text": "回答你的問題" },
//                  "right": { "label": "AI 代理", "text": "幫你動手做事", "hi": true } } }
//                                                        左右比較,左邊先出現、右邊隔一下;hi 是強調卡。直式窄版上下排,寬版左右排
//   { "fact": { "label": "上線日期", "text": "2026 年 12 月 10 日", "note": "付費網頁版每月 NT$530 起", "hi": false } }
//                                                        一張資訊卡(label 小灰字、text 大字、note 選用小字、hi 強調卡)
//   { "source": "資料來源:中央社、經理人(2026/12/10)" }  小字來源
//   { "clear": true }                                    清掉全部元素,回到空白底
//   缺少必要欄位會報錯並指出欄位名稱(brand、tag、source 要寫文字;compare 要有 left、right;fact 要有 label、text)。
//
// 目標(腳本裡寫成「演員代號:目標」):
//   window、brand、tag、compare、fact:N(第 N 張,從 1 開始)、fact:last、source
//   (brand、tag、compare、source 指最後一個)
import { kit } from '../../kit'
import { defineActor, type CommonStepFields } from '../../types'
import { MUSE_ASSETS } from '../muse-shared/assets'
import './actor.css'

type BoardKind = 'brand' | 'tag' | 'compare' | 'fact' | 'source' | 'clear'
interface CardSpec { label: string; text: string; note?: string; hi?: boolean }
type BoardStep = CommonStepFields & {
  brand?: string
  sub?: string
  tag?: string
  logo?: boolean
  compare?: { left?: Partial<CardSpec>; right?: Partial<CardSpec> }
  fact?: Partial<CardSpec>
  source?: string
  clear?: boolean
}
const KINDS: readonly BoardKind[] = ['brand', 'tag', 'compare', 'fact', 'source', 'clear']

interface BoardProps { tone?: 'light' | 'dark' }
type Item =
  | { t: 'brand'; name: string; sub: string }
  | { t: 'tag'; text: string; logo: boolean }
  | { t: 'compare'; left: CardSpec; right: CardSpec }
  | { t: 'fact'; card: CardSpec }
  | { t: 'source'; text: string }
interface BoardState { items: Item[] }
type BoardTarget = 'window' | 'brand' | 'tag' | 'compare' | `fact:${number}` | 'fact:last' | 'source'

/** 各動作的長度(毫秒) */
const DUR: Record<BoardKind, number> = { brand: 1700, tag: 800, compare: 1800, fact: 1000, source: 700, clear: 500 }
/** 單一元素淡入的長度 */
const ENTER = 450

const esc = kit.esc
const need = (v: unknown, name: string): string => {
  if (typeof v !== 'string' || !v.trim()) throw new Error(`${name} 要寫文字`)
  return v
}
const card = (v: Partial<CardSpec> | undefined, name: string): CardSpec => {
  if (!v || typeof v !== 'object') throw new Error(`${name} 要寫 { label, text }`)
  return { label: need(v.label, `${name}.label`), text: need(v.text, `${name}.text`), note: v.note || undefined, hi: v.hi === true }
}

const cardHtml = (c: CardSpec, d: number): string =>
  `<div class="mb-card${c.hi ? ' hi' : ''}" data-d="${d}"><small>${esc(c.label)}</small><b>${esc(c.text)}</b>${c.note ? `<small>${esc(c.note)}</small>` : ''}</div>`

const itemHtml = (it: Item): string => {
  switch (it.t) {
    case 'brand':
      return `<div class="mb-item mb-brand" data-k="brand"><img class="mb-mark" data-d="0" data-dir="down" src="${MUSE_ASSETS.logoMark}" alt=""><h1 class="mb-name" data-d="450">${esc(it.name)}</h1>${it.sub ? `<div class="mb-sub" data-d="650">${esc(it.sub)}</div>` : ''}</div>`
    case 'tag':
      return `<div class="mb-item mb-tagbox" data-k="tag">${it.logo ? `<img class="mb-mini" data-d="0" data-dir="down" src="${MUSE_ASSETS.logoMark}" alt="">` : ''}<span class="mb-tag" data-d="${it.logo ? 200 : 0}">${esc(it.text)}</span></div>`
    case 'compare':
      return `<div class="mb-item mb-compare" data-k="compare">${cardHtml(it.left, 0)}${cardHtml(it.right, 800)}</div>`
    case 'fact':
      return `<div class="mb-item mb-fact" data-k="fact">${cardHtml(it.card, 0)}</div>`
    case 'source':
      return `<div class="mb-item mb-src" data-k="source" data-d="0">${esc(it.text)}</div>`
  }
}

const actor = defineActor<BoardKind, BoardStep, BoardProps, BoardState, BoardTarget>({
  name: 'muse-board',
  kinds: KINDS,

  init() {
    return { items: [] }
  },

  apply(st, kind, s) {
    switch (kind) {
      case 'brand':
        return { items: [...st.items, { t: 'brand', name: need(s.brand, 'brand'), sub: typeof s.sub === 'string' ? s.sub : '' }] }
      case 'tag':
        return { items: [...st.items, { t: 'tag', text: need(s.tag, 'tag'), logo: s.logo === true }] }
      case 'compare': {
        if (!s.compare || typeof s.compare !== 'object') throw new Error('compare 要寫 { left, right }')
        return { items: [...st.items, { t: 'compare', left: card(s.compare.left, 'compare.left'), right: card(s.compare.right, 'compare.right') }] }
      }
      case 'fact':
        if (!s.fact || typeof s.fact !== 'object') throw new Error('fact 要寫 { label, text }')
        return { items: [...st.items, { t: 'fact', card: card(s.fact, 'fact') }] }
      case 'source':
        return { items: [...st.items, { t: 'source', text: need(s.source, 'source') }] }
      case 'clear':
        return { items: [] }
      default:
        return st
    }
  },

  duration(kind) {
    return DUR[kind] ?? 1
  },

  autoFocus() {
    return false
  },

  mount(root, props) {
    root.classList.add('A-muse-board')
    if (props.tone === 'dark') root.classList.add('dark')
    root.innerHTML = '<div class="mb-win"><div class="mb-col"></div></div>'
    const win = root.querySelector<HTMLElement>('.mb-win')!
    const col = root.querySelector<HTMLElement>('.mb-col')!

    return {
      render(frame) {
        const view = frame.view
        if (!view) return
        const ev = view.ev && KINDS.includes(view.ev.kind as BoardKind) ? view.ev : null
        const clearing = ev?.kind === 'clear'
        // 清除時:畫出清除前的樣子,整欄淡出
        const items = clearing ? view.prev.items : view.state.items
        kit.setIf(col, 'html', items.map(itemHtml).join(''))
        const adding = ev && !clearing && items.length > 0
        const lastEl = col.lastElementChild as HTMLElement | null
        // 每個有 data-d 的零件:最後一個元素依「動作開始後多久」淡入,其餘一律已經出現
        for (const el of col.querySelectorAll<HTMLElement>('[data-d]')) {
          const inLast = adding && lastEl !== null && lastEl.contains(el)
          if (inLast) {
            const d = Number(el.dataset.d)
            kit.css(el, kit.enter(kit.progress(ev.local, d, ENTER), { dir: el.dataset.dir === 'down' ? 'down' : 'up', dist: el.dataset.dir === 'down' ? '2.5em' : '1em' }))
          } else kit.css(el, { opacity: '1', transform: 'none' })
        }
        kit.css(col, { opacity: clearing ? (1 - kit.ease.outCubic(kit.progress(ev!.local, 0, DUR.clear))).toFixed(3) : '1' })
        // 內容比畫面高時往上擠出,貼齊底部;新元素出現時高度隨進度長出來,不是瞬間跳上去
        const H = win.clientHeight
        // 直式(Reels)內容放在安全區 y 250–1500(1080×1920 的比例);橫式沿用上下留白
        const portrait = H > win.clientWidth
        const base = portrait ? H * (250 / 1920) : H * 0.07
        const avail = portrait ? H * (1250 / 1920) : H * 0.86
        let contentH = col.offsetHeight
        if (adding && lastEl) contentH = kit.lerp(lastEl.offsetTop, col.offsetHeight, kit.ease.outCubic(kit.progress(ev.local, 0, ENTER)))
        kit.css(col, { top: `${(base + kit.stickBottom(avail, contentH)).toFixed(1)}px` })
      },

      target(name) {
        const items = [...col.querySelectorAll<HTMLElement>('.mb-item')]
        const lastOf = (k: string): HTMLElement | null => items.filter((e) => e.dataset.k === k).at(-1) || null
        if (name === 'window') return win
        if (name === 'fact:last') return lastOf('fact')
        const m = /^fact:(\d+)$/.exec(name)
        if (m) return items.filter((e) => e.dataset.k === 'fact')[Number(m[1]) - 1] || null
        if (name === 'brand' || name === 'tag' || name === 'compare' || name === 'source') return lastOf(name)
        return null
      },
    }
  },
})

export default actor

// 開發時引擎的程式一改就整頁重新載入(見 ../index.ts 的說明)。
if (import.meta.hot) import.meta.hot.accept(() => location.reload())
