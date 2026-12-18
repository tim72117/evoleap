// 演員 muse-phone:仿 Meta Muse(個人 AI 代理)手機版。規格見 ../../README.md「演員」。
// 畫面是一支 iPhone 比例(9:19.5)的手機:上方工具列(選單、頭像與名稱膠囊、邀請)、對話、底部輸入框與浮動分頁列,
// 也能切到鎖定畫面看通知。外框依演員位置的高度縮放。圖檔來自 ../muse-shared/assets.ts。
//
// props(登場設定):
//   time      狀態列的時間(預設 "9:41")
//   name      名稱膠囊的名字(預設 "Muse")
//   cps       打字/回覆速度({ user: 16, say: 40 })
//   labels    個別覆寫介面文字:placeholder(發訊息)、online(線上)、allow(允許)、deny(拒絕)、invite(邀請)、
//             thinking(思考中)、consent(🔒 需要你同意)
//
// 動作(一個步驟只放一個動作):
//   { "user": "文字" }                          在輸入框逐字打出(游標閃爍、麥克風變藍色送出鈕),打完手指點送出,變成右側藍色泡泡
//   { "thinking": true | "文字", "ms": 1200 }   對話最底下「✻ 思考中…」,星形轉動
//   { "say": "文字" }                           Muse 的灰色泡泡逐字出現,支援 **粗體**
//   { "work": [["開啟瀏覽器", 1200], ["填寫姓名與電話", 1200]] }
//                                                Muse 工作中:名稱膠囊下方依序顯示動作文字、頭像換成工作中;做完回到「線上」。
//                                                總長度是各段毫秒的總和;也接受 { "work": "撰寫信件", "ms": 1500 }
//   { "panel": "<種類>", …欄位 }                在對話裡加一張卡片(左側),種類與欄位:
//       checklist  items: [{ text, right? }]、tickMs(預設 600)           項目依序打勾
//       mail       label、subject、body                                   信件草稿,正文逐字出現
//       trip       label、route、time                                     班次卡
//       products   label?、items: [{ icon(emoji), name, sub, price }]      商品清單
//       goals      label?、items: [{ label, unit?, from?, to, percent, note? }]   大數字從 from 數到 to,進度條長到 percent%
//       video      caption、length?                                       影片縮圖(漸層底加播放鍵)
//       menu       label?、items: ["…"]                                   清單
//       invite     label?、text、button                                   邀請卡
//       record     label?、rows: [{ text, right? }]                       動作紀錄,各列依序打勾
//       chips      label?、chips: ["小安不吃牛", …]                        橘色標籤
//   { "ask": "要寄出這封信給房東嗎？", "detail": "主旨:…" }   需要同意的卡片(拒絕/允許兩個按鈕),停住等 allow
//   { "allow": true }                           手指移過去點「允許」(false 是「拒絕」),按鈕縮一下、波紋,卡片標示已選
//   { "lock": { "time": "14:10", "to": "14:48", "date": "12月19日 星期六" } }
//                                                切到鎖定畫面(深藍紫漸層、大時鐘),時間在這個動作期間由 time 走到 to
//   { "notify": { "title": "Muse・需要你決定", "text": "18:30 客滿了,改訂 19:00 可以嗎？" } }
//                                                鎖定畫面上從上方滑下一則通知(左邊是 Muse app 圖示);要先 lock
//   { "unlock": true }                          回到聊天畫面;要先 lock
//   操作對不上狀態會報錯:allow 之前沒有 ask、notify/unlock 沒有 lock、鎖定畫面中還想聊天、缺必要欄位。
//
// 目標(腳本裡寫成「演員代號:目標」):
//   window、header、avatar、status(名稱膠囊的狀態列)、composer、send、latest、user、say、
//   panel(最後一張卡)、ask、allow、deny、notice(最後一則通知)
import { kit } from '../../kit'
import { defineActor, type CommonStepFields, type Hotspot } from '../../types'
import { MUSE_ASSETS } from '../muse-shared/assets'
import './actor.css'

type MuseKind = 'user' | 'thinking' | 'say' | 'work' | 'panel' | 'ask' | 'allow' | 'lock' | 'notify' | 'unlock'
const KINDS: readonly MuseKind[] = ['user', 'thinking', 'say', 'work', 'panel', 'ask', 'allow', 'lock', 'notify', 'unlock']
const PANEL_KINDS = ['checklist', 'mail', 'trip', 'products', 'goals', 'video', 'menu', 'invite', 'record', 'chips'] as const
type PanelKind = (typeof PANEL_KINDS)[number]

type MuseStep = CommonStepFields & {
  user?: string
  thinking?: true | string
  say?: string
  work?: string | [string, number][]
  panel?: string
  label?: string
  items?: unknown[]
  tickMs?: number
  subject?: string
  body?: string
  route?: string
  time?: string
  caption?: string
  length?: string
  rows?: unknown[]
  chips?: unknown[]
  text?: string
  button?: string
  ask?: string
  detail?: string
  allow?: boolean
  lock?: { time?: string; to?: string; date?: string }
  notify?: { title?: string; text?: string }
  unlock?: boolean
}

interface Labels { placeholder: string; online: string; allow: string; deny: string; invite: string; thinking: string; consent: string }
interface Cps { user: number; say: number }
interface MuseProps {
  time?: string
  name?: string
  cps?: Partial<Cps>
  labels?: Partial<Labels>
}
const LABELS: Labels = { placeholder: '發訊息', online: '線上', allow: '允許', deny: '拒絕', invite: '邀請', thinking: '思考中', consent: '🔒 需要你同意' }
const CPS: Cps = { user: 16, say: 40 }

/** 卡片內容(apply 時整理成固定的樣子,畫面只讀這份) */
type PanelData =
  | { kind: 'checklist'; items: { text: string; right: string }[]; tickMs: number }
  | { kind: 'mail'; label: string; subject: string; body: string }
  | { kind: 'trip'; label: string; route: string; time: string }
  | { kind: 'products'; label: string; items: { icon: string; name: string; sub: string; price: string }[] }
  | { kind: 'goals'; label: string; items: { label: string; unit: string; from: number; to: number; percent: number; note: string }[] }
  | { kind: 'video'; caption: string; length: string }
  | { kind: 'menu'; label: string; items: string[] }
  | { kind: 'invite'; label: string; text: string; button: string }
  | { kind: 'record'; label: string; rows: { text: string; right: string }[] }
  | { kind: 'chips'; label: string; chips: string[] }

type Chosen = 'allow' | 'deny' | null
type Block =
  | { t: 'user'; text: string }
  | { t: 'say'; text: string }
  | { t: 'panel'; p: PanelData }
  | { t: 'ask'; q: string; detail: string; chosen: Chosen }
interface Notice { title: string; text: string }
interface Lock { time: string; to: string; date: string; notices: Notice[] }
interface MuseState { blocks: Block[]; lock: Lock | null }
type MuseTarget = 'window' | 'header' | 'avatar' | 'status' | 'composer' | 'send' | 'latest' | 'user' | 'say' | 'panel' | 'ask' | 'allow' | 'deny' | 'notice'

/** 手指點「允許」的時間表:移過去、停一下、點下,commit 時畫面才真的改變 */
const TAP = { at: 250, arrive: 800, clickAt: 1000, commit: 1150, dur: 1500 }
/** 打完字之後手指點送出鈕:相對於打完字的時間 */
const SEND = { press: 350, commit: 500, tail: 850 }
const ENTER_MS = 320

const esc = kit.esc
const inline = (s: unknown): string => esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
const cut = (s: string, n: number): string => {
  let out = kit.graphemes(s).slice(0, n).join('')
  if ((out.match(/\*\*/g) || []).length % 2) out += '**'
  return out
}
const len = (x: unknown): number => kit.graphemes(String(x || '')).length

/** 最後一個還沒按的 ask 的位置(沒有就是 -1) */
const lastPending = (blocks: Block[]): number => {
  for (let i = blocks.length - 1; i >= 0; i--) {
    const b = blocks[i]
    if (b.t === 'ask' && b.chosen === null) return i
  }
  return -1
}

/** work 的各段 [文字, 毫秒];格式不對回傳 null */
const workSegs = (s: MuseStep): [string, number][] | null => {
  const w = s.work
  if (typeof w === 'string' && w) return [[w, typeof s.ms === 'number' ? s.ms : 1500]]
  if (Array.isArray(w) && w.length && w.every((x) => Array.isArray(x) && typeof x[0] === 'string' && x[0] && typeof x[1] === 'number' && x[1] > 0)) return w as [string, number][]
  return null
}

const MIN = /^(\d{1,2}):(\d{2})$/
const toMin = (t: string): number => {
  const m = MIN.exec(t)!
  return +m[1] * 60 + +m[2]
}
const fmtMin = (n: number): string => `${Math.floor(n / 60)}:${String(Math.round(n) % 60).padStart(2, '0')}`

const strOf = (v: unknown, name: string): string => {
  if (typeof v !== 'string' || !v) throw new Error(`${name} 要寫文字`)
  return v
}
const listOf = (v: unknown, name: string): unknown[] => {
  if (!Array.isArray(v) || !v.length) throw new Error(`${name} 要寫成清單(至少一項)`)
  return v
}
const objOf = (v: unknown, name: string): Record<string, unknown> => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error(`${name} 每一項要寫成物件`)
  return v as Record<string, unknown>
}
const optStr = (v: unknown): string => (typeof v === 'string' ? v : '')
const numOf = (v: unknown, name: string): number => {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`${name} 要寫數字`)
  return v
}

/** 整理 panel 動作的欄位;缺欄位丟錯並指出欄位名稱 */
function panelData(s: MuseStep): PanelData {
  const kind = s.panel as PanelKind
  if (!PANEL_KINDS.includes(kind)) throw new Error(`panel 的種類「${String(s.panel)}」不認得,可用:${PANEL_KINDS.join('、')}`)
  const label = optStr(s.label)
  switch (kind) {
    case 'checklist':
      return {
        kind,
        tickMs: typeof s.tickMs === 'number' && s.tickMs > 0 ? s.tickMs : 600,
        items: listOf(s.items, 'checklist 的 items').map((x) => {
          const o = objOf(x, 'checklist 的 items')
          return { text: strOf(o.text, 'checklist items 的 text'), right: optStr(o.right) }
        }),
      }
    case 'mail':
      return { kind, label: label || '信件草稿', subject: strOf(s.subject, 'mail 的 subject'), body: strOf(s.body, 'mail 的 body') }
    case 'trip':
      return { kind, label: label || '班次', route: strOf(s.route, 'trip 的 route'), time: strOf(s.time, 'trip 的 time') }
    case 'products':
      return {
        kind,
        label,
        items: listOf(s.items, 'products 的 items').map((x) => {
          const o = objOf(x, 'products 的 items')
          return { icon: optStr(o.icon), name: strOf(o.name, 'products items 的 name'), sub: optStr(o.sub), price: optStr(o.price) }
        }),
      }
    case 'goals':
      return {
        kind,
        label,
        items: listOf(s.items, 'goals 的 items').map((x) => {
          const o = objOf(x, 'goals 的 items')
          return {
            label: strOf(o.label, 'goals items 的 label'),
            unit: optStr(o.unit),
            from: o.from === undefined ? 0 : numOf(o.from, 'goals items 的 from'),
            to: numOf(o.to, 'goals items 的 to'),
            percent: numOf(o.percent, 'goals items 的 percent'),
            note: optStr(o.note),
          }
        }),
      }
    case 'video':
      return { kind, caption: strOf(s.caption, 'video 的 caption'), length: optStr(s.length) }
    case 'menu':
      return { kind, label, items: listOf(s.items, 'menu 的 items').map((x) => strOf(x, 'menu 的 items')) }
    case 'invite':
      return { kind, label, text: strOf(s.text, 'invite 的 text'), button: strOf(s.button, 'invite 的 button') }
    case 'record':
      return {
        kind,
        label,
        rows: listOf(s.rows, 'record 的 rows').map((x) => {
          const o = objOf(x, 'record 的 rows')
          return { text: strOf(o.text, 'record rows 的 text'), right: optStr(o.right) }
        }),
      }
    case 'chips':
      return { kind, label, chips: listOf(s.chips, 'chips 的 chips').map((x) => strOf(x, 'chips 的 chips')) }
  }
}

/** panel 動作要多久(毫秒):進場 + 內容逐步出現 + 停一下 */
function panelMs(s: MuseStep, cps: Cps): number {
  const n = Array.isArray(s.items) ? s.items.length : Array.isArray(s.rows) ? s.rows.length : 1
  switch (s.panel) {
    case 'checklist': return 300 + n * (typeof s.tickMs === 'number' && s.tickMs > 0 ? s.tickMs : 600) + 400
    case 'mail': return 400 + (len(s.body) / cps.say) * 1000 + 400
    case 'goals': return 400 + Math.max(0, n - 1) * 500 + 1600 + 400
    case 'record': return 300 + n * 500 + 400
    default: return 900
  }
}

const ICONS = {
  signal: '<svg viewBox="0 0 40 28" width="40" height="28" style="width:1.14em;height:.8em" fill="currentColor"><rect y="18" width="7" height="10" rx="2"/><rect x="11" y="12" width="7" height="16" rx="2"/><rect x="22" y="6" width="7" height="22" rx="2"/><rect x="33" width="7" height="28" rx="2"/></svg>',
  wifi: '<svg viewBox="0 0 38 28" width="38" height="28" style="width:1.09em;height:.8em" fill="currentColor"><path d="M19 28l7-8a10 10 0 0 0-14 0zM7 15l4 4a12 12 0 0 1 16 0l4-4a18 18 0 0 0-24 0zM0 8l4 4a22 22 0 0 1 30 0l4-4a28 28 0 0 0-38 0z"/></svg>',
  battery: '<svg viewBox="0 0 60 28" width="60" height="28" style="width:1.71em;height:.8em"><rect x="1" y="1" width="52" height="26" rx="8" fill="none" stroke="currentColor" stroke-opacity=".4" stroke-width="2"/><rect x="5" y="5" width="36" height="18" rx="4" fill="currentColor"/><rect x="55" y="9" width="4" height="10" rx="2" fill="currentColor" opacity=".4"/></svg>',
}
const svg = (inner: string, size: string): string =>
  `<svg width="24" height="24" viewBox="0 0 24 24" style="width:${size};height:${size}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`
const MENU = svg('<path d="M4 9h16M4 15h16"/>', '1.31em')
const PLUS = svg('<path d="M12 5v14M5 12h14"/>', '1.31em')
const MIC = svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6"/>', '1.31em')
const TABS = [
  '<path d="M12 3.5c5 0 9 3.5 9 8s-4 8-9 8c-1.2 0-2.3-.2-3.3-.6L4 20.5l1.2-3.7C3.8 15.4 3 13.5 3 11.5c0-4.5 4-8 9-8z"/>',
  '<path d="M7 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9h3M7 4v14"/><path d="M11 9h5M11 13h5"/>',
  '<path d="M9.5 18h5M10 21h4M12 3a6 6 0 0 0-3.5 11c.6.5 1 1.2 1 2h5c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>',
  '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  '<path d="M7 3l4 4-4 4-4-4z"/><circle cx="17" cy="7" r="3.7"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><path d="M17 13.5l4 7h-8z"/>',
]
  .map((p, i) => `<div${i === 0 ? ' class="on"' : ''}>${svg(p, '1.43em')}</div>`)
  .join('')

const actor = defineActor<MuseKind, MuseStep, MuseProps, MuseState, MuseTarget>({
  name: 'muse-phone',
  kinds: KINDS,
  parts: { statusbar: '.mp-status', header: '.mp-nav', composer: '.mp-composer', tabs: '.mp-tabs' },

  init() {
    return { blocks: [], lock: null }
  },

  apply(st, kind, s) {
    const chatOnly = (name: string): void => {
      if (st.lock) throw new Error(`鎖定畫面中不能用 ${name},要先 unlock 回到聊天畫面`)
    }
    switch (kind) {
      case 'user':
        chatOnly('user')
        strOf(s.user, 'user')
        return { ...st, blocks: [...st.blocks, { t: 'user', text: s.user! }] }
      case 'say':
        chatOnly('say')
        strOf(s.say, 'say')
        return { ...st, blocks: [...st.blocks, { t: 'say', text: s.say! }] }
      case 'thinking':
        chatOnly('thinking')
        if (s.thinking !== true && (typeof s.thinking !== 'string' || !s.thinking)) throw new Error('thinking 要寫 true 或文字')
        return st
      case 'work':
        chatOnly('work')
        if (!workSegs(s)) throw new Error('work 要寫動作文字,或 [[文字, 毫秒], …]')
        return st
      case 'panel':
        chatOnly('panel')
        return { ...st, blocks: [...st.blocks, { t: 'panel', p: panelData(s) }] }
      case 'ask':
        chatOnly('ask')
        strOf(s.ask, 'ask')
        return { ...st, blocks: [...st.blocks, { t: 'ask', q: s.ask!, detail: s.detail ?? '', chosen: null }] }
      case 'allow': {
        chatOnly('allow')
        const i = lastPending(st.blocks)
        if (i < 0) throw new Error('allow 之前要先有 ask(沒有等待同意的操作)')
        const chosen: Chosen = s.allow === false ? 'deny' : 'allow'
        return { ...st, blocks: st.blocks.map((b, k) => (k === i && b.t === 'ask' ? { ...b, chosen } : b)) }
      }
      case 'lock': {
        if (st.lock) throw new Error('已經在鎖定畫面,不能再 lock')
        const l = s.lock
        if (!l || typeof l !== 'object') throw new Error('lock 要寫成 { time, to?, date? }')
        const time = strOf(l.time, 'lock 的 time')
        if (!MIN.test(time)) throw new Error(`lock 的 time「${time}」格式要像 14:10`)
        const to = l.to === undefined ? time : strOf(l.to, 'lock 的 to')
        if (!MIN.test(to)) throw new Error(`lock 的 to「${to}」格式要像 14:48`)
        return { ...st, lock: { time, to, date: optStr(l.date), notices: [] } }
      }
      case 'notify': {
        if (!st.lock) throw new Error('notify 之前要先 lock(鎖定畫面才有通知)')
        const n = s.notify
        if (!n || typeof n !== 'object') throw new Error('notify 要寫成 { title, text }')
        const notice = { title: strOf(n.title, 'notify 的 title'), text: strOf(n.text, 'notify 的 text') }
        return { ...st, lock: { ...st.lock, notices: [...st.lock.notices, notice] } }
      }
      case 'unlock':
        if (!st.lock) throw new Error('unlock 之前要先 lock')
        return { ...st, lock: null }
      default:
        return st
    }
  },

  hotspots(st, props) {
    if (st.lock) return []
    const labels = { ...LABELS, ...(props.labels || {}) }
    const pending = st.blocks.some((b) => b.t === 'ask' && b.chosen === null)
    const out: Hotspot<MuseStep>[] = pending
      ? [{ target: 'allow', label: labels.allow, step: { allow: true } }, { target: 'deny', label: labels.deny, step: { allow: false } }]
      : [{ target: 'composer', label: labels.placeholder, input: { placeholder: labels.placeholder, step: (text: string) => ({ user: text }) } }]
    return out
  },

  duration(kind, s, props) {
    const cps = { ...CPS, ...(props.cps || {}) }
    switch (kind) {
      case 'user': return (len(s.user) / cps.user) * 1000 + SEND.tail
      case 'thinking': return typeof s.ms === 'number' ? s.ms : 1200
      case 'say': return Math.max(400, (len(s.say) / cps.say) * 1000)
      case 'work': return workSegs(s)?.reduce((a, [, ms]) => a + ms, 0) ?? 1500
      case 'panel': return panelMs(s, cps)
      case 'ask': return 800
      case 'allow': return TAP.dur
      case 'lock': return 2400
      case 'notify': return 1400
      case 'unlock': return 600
      default: return 1
    }
  },

  autoFocus(kind) {
    switch (kind) {
      case 'user': return 'composer'
      case 'work': return 'status'
      case 'say':
      case 'panel': return 'latest'
      case 'ask':
      case 'allow': return 'ask'
      case 'notify': return 'notice'
      default: return undefined
    }
  },

  cursor(kind, s) {
    if (kind !== 'allow') return null
    return { moves: [{ at: TAP.at, target: s.allow === false ? 'deny' : 'allow', shape: 'pointer' }], clickAt: TAP.clickAt }
  },

  mount(root, props) {
    const labels = { ...LABELS, ...(props.labels || {}) }
    const cps = { ...CPS, ...(props.cps || {}) }
    root.classList.add('A-muse-phone')
    root.innerHTML = `
      <div class="mp-body">
        <i class="mp-btn-side a"></i><i class="mp-btn-side b"></i>
        <div class="mp-screen">
          <div class="mp-island"></div>
          <div class="mp-status"><span>${esc(props.time || '9:41')}</span><span class="mp-icons">${ICONS.signal}${ICONS.wifi}${ICONS.battery}</span></div>
          <div class="mp-nav">
            <div class="mp-round">${MENU}</div>
            <div class="mp-who"><img class="mp-avatar" src="${MUSE_ASSETS.avatar}" alt=""><div class="mp-name">${esc(props.name || 'Muse')}<span class="mp-state"></span></div></div>
            <div class="mp-invite">${esc(labels.invite)}</div>
          </div>
          <div class="mp-scroll"><div class="mp-log"></div></div>
          <div class="mp-composer">
            <div class="mp-plus">${PLUS}</div>
            <div class="mp-input"><span class="mp-typed"></span><span class="mp-caret off"></span><span class="mp-ph"></span></div>
            <div class="mp-send"><span class="mp-mic">${MIC}</span><span class="mp-arrow">↑</span></div>
          </div>
          <div class="mp-tabs">${TABS}</div>
          <div class="mp-lock"></div>
          <div class="mp-finger"></div>
          <div class="mp-home"></div>
        </div>
      </div>`
    const $ = <T extends HTMLElement = HTMLElement>(sel: string): T => root.querySelector<T>(sel)!
    const screen = $('.mp-screen')
    const log = $('.mp-log')
    const avatar = $<HTMLImageElement>('.mp-avatar')
    const state = $('.mp-state')
    const typed = $('.mp-typed')
    const caret = $('.mp-caret')
    const ph = $('.mp-ph')
    const send = $('.mp-send')
    const lockEl = $('.mp-lock')
    const finger = $('.mp-finger')

    const rowHtml = (tick: boolean, text: string, right: string): string =>
      `<div class="mp-row"><div class="mp-tick${tick ? ' on' : ''}"></div><div class="mp-grow">${inline(text)}</div><div class="mp-r">${esc(right)}</div></div>`
    const small = (label: string): string => (label ? `<small>${esc(label)}</small>` : '')

    /** t = 卡片出現後經過的毫秒(很大的數字表示全部演完) */
    const panelHtml = (p: PanelData, t: number): string => {
      let inner = ''
      switch (p.kind) {
        case 'checklist':
          inner = p.items.map((it, i) => rowHtml(t >= 300 + i * p.tickMs, it.text, it.right)).join('')
          break
        case 'mail': {
          const g = kit.graphemes(p.body)
          const n = Math.min(g.length, Math.max(0, Math.floor(((t - 400) / 1000) * cps.say)))
          inner = `${small(p.label)}<b>${inline(p.subject)}</b><div class="mp-mail-body">${esc(g.slice(0, n).join(''))}<span class="mp-hide">${esc(g.slice(n).join(''))}</span></div>`
          break
        }
        case 'trip':
          inner = `${small(p.label)}<b>${esc(p.route)}</b><br>${esc(p.time)}`
          break
        case 'products':
          inner =
            small(p.label) +
            p.items.map((it) => `<div class="mp-row"><div class="mp-thumb">${esc(it.icon)}</div><div class="mp-grow">${esc(it.name)}<small>${esc(it.sub)}</small></div><div class="mp-r">${esc(it.price)}</div></div>`).join('')
          break
        case 'goals':
          inner =
            small(p.label) +
            p.items
              .map((it, i) => {
                const q = kit.ease.outCubic(kit.progress(t, 400 + i * 500, 1600))
                const v = Math.round(it.from + (it.to - it.from) * q).toLocaleString('en-US')
                return `${small(it.label)}<div class="mp-big">${esc(it.unit)}${v}</div><div class="mp-bar"><i style="width:${(it.percent * q).toFixed(2)}%"></i></div>${small(it.note)}`
              })
              .join('')
          break
        case 'video':
          inner = `<div class="mp-video"><span class="mp-play">▶</span>${p.length ? `<span class="mp-len">▶ ${esc(p.length)}</span>` : ''}</div><small>${esc(p.caption)}</small>`
          break
        case 'menu':
          inner = `${small(p.label)}<div class="mp-menu">${p.items.map((x) => `<span>${esc(x)}</span>`).join('')}</div>`
          break
        case 'invite':
          inner = `${small(p.label)}<b>${esc(p.text)}</b><div class="mp-btns"><div class="mp-btn go">${esc(p.button)}</div></div>`
          break
        case 'record':
          inner = small(p.label) + p.rows.map((r, i) => rowHtml(t >= 300 + i * 500, r.text, r.right)).join('')
          break
        case 'chips':
          inner = `${small(p.label)}<div>${p.chips.map((c) => `<span class="mp-chip">${esc(c)}</span>`).join('')}</div>`
          break
      }
      return `<div class="mp-card" data-panel="${p.kind}">${inner}</div>`
    }

    interface Opts { text?: string; t?: number; hover?: 'allow' | 'deny' | ''; press?: boolean; ripple?: number; chosen?: Chosen }
    const blockHtml = (b: Block, o: Opts): string => {
      switch (b.t) {
        case 'user':
          return `<div class="mp-msg mp-me" data-b="user">${inline(b.text)}</div>`
        case 'say':
          return `<div class="mp-msg mp-bot" data-b="say">${inline(o.text ?? b.text) || '&#8203;'}</div>`
        case 'panel':
          return panelHtml(b.p, o.t ?? 1e9)
        case 'ask': {
          const chosen = o.chosen === undefined ? b.chosen : o.chosen
          const btn = (k: 'allow' | 'deny', text: string): string => {
            const hot = o.hover === k
            const cls = ['mp-btn', k, chosen === k ? 'picked' : '', chosen && chosen !== k ? 'dim' : '', hot && o.press ? 'press' : ''].filter(Boolean).join(' ')
            const rp = hot && o.ripple !== undefined && o.ripple > 0 && o.ripple < 1 ? `opacity:${(1 - o.ripple).toFixed(3)};transform:scale(${(0.3 + 2 * o.ripple).toFixed(3)})` : ''
            return `<div class="${cls}" data-btn="${k}">${esc(text)}<i class="mp-ripple" style="${rp}"></i></div>`
          }
          const detail = b.detail ? `<br>${inline(b.detail)}` : ''
          return `<div class="mp-card mp-ask${chosen ? ' done' : ''}" data-panel="ask"><small>${esc(labels.consent)}</small><b>${inline(b.q)}</b>${detail}<div class="mp-btns">${btn('deny', labels.deny)}${btn('allow', labels.allow)}</div></div>`
        }
      }
    }

    return {
      render(frame) {
        const view = frame.view
        if (!view) return
        const ev = view.ev && KINDS.includes(view.ev.kind as MuseKind) ? view.ev : null
        const kind = ev?.kind as MuseKind | undefined
        const s = (ev?.step ?? {}) as MuseStep
        const local = ev?.local ?? 0
        let blocks = view.state.blocks
        let composer = ''
        let typing = false
        let working = false
        let statusText = labels.online
        let thinking = ''
        const lastIdx = blocks.length - 1
        const opts: Record<number, Opts> = {}
        let rowEnter = false
        let fingerAt = -1
        const userTypeMs = (len(s.user) / cps.user) * 1000

        if (ev) {
          switch (kind) {
            case 'user':
              if (local < userTypeMs + SEND.commit) {
                composer = s.user || ''
                if (local < userTypeMs) composer = kit.graphemes(composer).slice(0, Math.ceil((local / userTypeMs) * len(s.user))).join('')
                typing = local < userTypeMs
                blocks = blocks.slice(0, lastIdx)
                fingerAt = userTypeMs + SEND.press
              } else rowEnter = true
              break
            case 'say':
              opts[lastIdx] = { text: cut(s.say || '', Math.ceil(ev.p * len(s.say))) }
              rowEnter = true
              break
            case 'panel':
              opts[lastIdx] = { t: local }
              rowEnter = true
              break
            case 'ask':
              rowEnter = true
              break
            case 'thinking':
              thinking = `<div class="mp-think"><i class="mp-star" style="--r:${((local * 0.25) % 360).toFixed(0)}deg">✻</i><span>${esc(typeof s.thinking === 'string' ? s.thinking : labels.thinking)}…</span></div>`
              break
            case 'work': {
              const segs = workSegs(s) ?? []
              let acc = 0
              working = true
              for (const [text, ms] of segs) {
                statusText = text
                acc += ms
                if (local < acc) break
              }
              break
            }
            case 'allow': {
              const which: 'allow' | 'deny' = s.allow === false ? 'deny' : 'allow'
              if (local < TAP.commit) opts[Math.max(lastPending(view.prev.blocks), 0)] = { chosen: null, hover: local >= TAP.arrive ? which : '', press: local >= TAP.clickAt && local < TAP.clickAt + 260, ripple: (local - TAP.clickAt) / 500 }
              else opts[Math.max(lastPending(view.prev.blocks), 0)] = { hover: which, ripple: (local - TAP.clickAt) / 500 }
              break
            }
          }
        }

        // 對話
        const html = blocks.map((b, i) => blockHtml(b, opts[i] ?? {})).join('')
        kit.setIf(log, 'html', html + thinking)
        const row = (thinking ? log.lastElementChild?.previousElementSibling : log.lastElementChild) as HTMLElement | null
        if (row && ev && rowEnter) kit.css(row, kit.enter(kit.progress(kind === 'user' ? local - userTypeMs - SEND.commit : local, 0, ENTER_MS), { dist: '0.7em', scale: 0.97 }))
        else if (row) kit.css(row, { opacity: '1', transform: 'none' })

        // 名稱膠囊與頭像
        kit.setIf(state, 'text', statusText)
        const want = working ? MUSE_ASSETS.avatarWorking : MUSE_ASSETS.avatar
        if (avatar.getAttribute('src') !== want) avatar.setAttribute('src', want)

        // 輸入框
        kit.setIf(typed, 'text', composer)
        kit.setIf(ph, 'text', composer || typing ? '' : labels.placeholder)
        caret.className = `mp-caret${typing && kit.blink(local) ? '' : ' off'}`
        send.className = `mp-send${composer ? ' on' : ''}`
        kit.css(send, { transform: fingerAt >= 0 && local >= fingerAt - 80 && local < fingerAt + 120 ? 'scale(0.86)' : 'none' })

        // 手指點送出
        if (fingerAt >= 0 && local >= fingerAt - 750 && local < fingerAt + 250) {
          const a = screen.getBoundingClientRect()
          const b = send.getBoundingClientRect()
          const k = a.width / screen.offsetWidth || 1
          const p = kit.ease.outCubic(kit.progress(local, fingerAt - 750, 550))
          kit.css(finger, {
            left: `${(b.left + b.width / 2 - a.left) / k}px`,
            top: `calc(${(b.top + b.height / 2 - a.top) / k}px + ${((1 - p) * 6).toFixed(2)}em)`,
            opacity: p.toFixed(3),
            transform: local >= fingerAt - 80 && local < fingerAt + 120 ? 'scale(0.72)' : 'none',
          })
        } else kit.css(finger, { opacity: '0' })

        // 鎖定畫面
        let lock = view.state.lock
        let lockOpacity = lock ? 1 : 0
        let clock = lock ? lock.to : ''
        if (kind === 'lock' && lock) {
          lockOpacity = kit.progress(local, 0, 400)
          const q = kit.ease.inOutCubic(kit.progress(local, 400, Math.max(1, (ev?.dur ?? 2400) - 700)))
          clock = q >= 1 ? lock.to : fmtMin(toMin(lock.time) + (toMin(lock.to) - toMin(lock.time)) * q)
        } else if (kind === 'unlock') {
          lock = view.prev.lock
          lockOpacity = lock ? 1 - kit.progress(local, 0, 400) : 0
          clock = lock ? lock.to : ''
        }
        const newest = kind === 'notify' && lock ? lock.notices.length - 1 : -1
        const lockHtml = lock
          ? `<div class="mp-date">${esc(lock.date)}</div><div class="mp-clock">${esc(clock)}</div>${lock.notices
              .map((n) => `<div class="mp-noti"><img src="${MUSE_ASSETS.appIcon}" alt=""><div><b>${esc(n.title)}</b><br>${esc(n.text)}</div></div>`)
              .join('')}`
          : ''
        kit.setIf(lockEl, 'html', lockHtml)
        kit.css(lockEl, { display: lock && lockOpacity > 0 ? 'flex' : 'none', opacity: lockOpacity.toFixed(3) })
        lockEl.querySelectorAll<HTMLElement>('.mp-noti').forEach((n, i) => {
          if (i === newest) kit.css(n, kit.enter(kit.progress(local, 0, 450), { dir: 'down', dist: '3em' }))
          else kit.css(n, { opacity: '1', transform: 'none' })
        })
        screen.classList.toggle('locked', lockOpacity > 0.5)
      },

      target(name) {
        const lastOf = (sel: string): HTMLElement | null => [...root.querySelectorAll<HTMLElement>(sel)].at(-1) || null
        switch (name as MuseTarget) {
          case 'window': return $('.mp-body')
          case 'header': return $('.mp-nav')
          case 'avatar': return $('.mp-avatar')
          case 'status': return $('.mp-state')
          case 'composer': return $('.mp-composer')
          case 'send': return $('.mp-send')
          case 'latest': return lastOf('.mp-log > :not(.mp-think)')
          case 'user': return lastOf('.mp-me')
          case 'say': return lastOf('.mp-bot')
          case 'panel': return lastOf('.mp-card')
          case 'ask': return lastOf('.mp-ask')
          case 'allow': return lastOf('.mp-btn.allow')
          case 'deny': return lastOf('.mp-btn.deny')
          case 'notice': return lastOf('.mp-noti')
        }
        return null
      },
    }
  },
})

export default actor

// 開發時引擎的程式一改就整頁重新載入(見 ../index.ts 的說明)。
if (import.meta.hot) import.meta.hot.accept(() => location.reload())
