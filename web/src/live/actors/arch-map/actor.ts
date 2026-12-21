// 演員 arch-map:架構圖。用精緻的向量圖畫出「電腦、手機、伺服器、雲」等節點,節點之間有連線,
// 資料(封包、網頁、檔案箱)沿著連線傳送;連線可以被「擋住」(畫一堵牆,封包撞上就送不到),也可以放行。
// 用來說明「誰連得到誰」:資料怎麼從 A 到 B、為什麼到不了、換條路之後到得了。
// 演員只管怎麼畫、怎麼動;節點叫什麼、畫面上寫什麼、誰連誰,全部由腳本傳入。
// 規格見 ../../README.md「演員」(2A.1)、「動作要是操作」(2A.4)、「init/apply」(2A.5);介面規範見 INTERFACE.md。
//
// props(登場設定,只描述起始狀態):
//   title   左上角小標題(選用)
//   nodes   節點:[{ id, label, art, x, y, sub?, size?, cloud?, screen?, mode?, badge?, tone?, hidden? }]
//           art:computer(桌機)、phone(手機)、server(伺服器機櫃)、cloud(雲)
//           x、y:節點中心在畫面上的位置(百分比 0–100);size:縮放,預設 1
//           cloud:true 時在 server 後面襯一朵雲(表示在網路上、公開的)
//           screen / mode:螢幕上的內容。mode:page(網頁,screen 是網頁標題)、error(連線失敗,screen 是說明)、
//             term(終端機,screen 用換行分行)、blank(空白,預設);server 的 page 會畫成機櫃前一張小網頁卡
//           badge:節點上方的小標籤;sub:名稱下方的小字
//           tone:idle(預設)、on、ok、bad、warn、dim
//           labelAt:top 時名稱、小字、badge 都放在節點上方(預設 bottom 在下方);連線從下方接進來時避免壓到字
//           tint(purple/blue/green/amber/rose/gray):flat 風格卡片底色
//   look    soft(預設,擬真向量圖)或 flat(平面插畫:圓角卡片+線條圖示、淡色區域、虛線折線連線加箭頭)
//   zones   區域(虛線圓角矩形):[{ id, label?, tint?, x, y, w, h, hidden? }],x、y 中心、w、h 寬高(百分比);appear/fade 可用其代號
//   links   連線:[{ from, to, label?, hidden? }];代號寫成 "from>to"(動作裡可以逆向寫)
//
// 動作(順序不對、代號不存在時載入就報錯,並指出第幾步):
//   { "appear": "pc" } 或 ["pc","pc>srv"]     節點/連線出場(連線由起點畫出來)
//   { "fade": "pc" }                           退場
//   { "put": "phone", "screen": "…", "mode": "page" }   換螢幕內容(淡入淡出);可同時換 badge、sub
//   { "light": "pc", "tone": "ok", "badge": "…", "sub": "…" }   節點換狀態色(光圈、勾或叉)
//   { "block": "phone>pc", "label": "…" }      在連線中間砌一堵牆;label 換掉連線上的字(選用)
//   { "unblock": "phone>pc", "label": "…" }    拆掉牆
//   { "send": "pc>srv", "label": "…", "payload": "box", "tone": "on" }
//                                              封包沿連線送過去(可逆向寫);payload:packet(預設,資料包)、page(網頁)、box(檔案箱)。
//                                              連線有牆時封包撞上去、彈回消失;沒有牆時抵達終點,終點閃一下
//   舞台的 show / hide 也可以順便帶一個動作。
//
// 目標(腳本裡寫成「演員代號:目標」):window、node:<id>、link:<from>><to>、packet(正在送的封包;沒在送時量不到)
//
// 這個檔案的 diagram.mount 是全部架構圖共用的畫面:fc3-flow 把自己的狀態換成 DiagramState 交給它畫。
// 線旁標籤、自訂圖示、狀態文字、紀錄欄、直線、虛線、剪線這些只有組合方用得到,不在 arch-map 的腳本介面裡。
import { kit } from '../../kit'
import { defineActor, type CommonStepFields } from '../../types'
import './actor.css'

type Tone = 'idle' | 'on' | 'ok' | 'bad' | 'warn' | 'dim'
type Art = 'computer' | 'phone' | 'server' | 'cloud'
type Look = 'soft' | 'flat'
type Tint = 'purple' | 'blue' | 'green' | 'amber' | 'rose' | 'gray'
type Mode = 'page' | 'error' | 'term' | 'blank'
type Payload = 'packet' | 'page' | 'box'
const TONES: readonly Tone[] = ['idle', 'on', 'ok', 'bad', 'warn', 'dim']
const ARTS: readonly Art[] = ['computer', 'phone', 'server', 'cloud']
const LOOKS: readonly Look[] = ['soft', 'flat']
const TINTS: readonly Tint[] = ['purple', 'blue', 'green', 'amber', 'rose', 'gray']
const MODES: readonly Mode[] = ['page', 'error', 'term', 'blank']
const PAYLOADS: readonly Payload[] = ['packet', 'page', 'box']

interface NodeDef {
  id: string
  label: string
  art: Art
  x: number
  y: number
  sub?: string
  size?: number
  cloud?: boolean
  screen?: string
  mode?: Mode
  badge?: string
  tone?: Tone
  tint?: Tint
  labelAt?: 'top' | 'bottom'
  hidden?: boolean
}
interface ZoneDef {
  id: string
  label?: string
  tint?: Tint
  x: number
  y: number
  w: number
  h: number
  hidden?: boolean
}
interface LinkDef {
  from: string
  to: string
  label?: string
  /** line:兩端直接拉直線(只給 mountDiagram 的呼叫端用) */
  route?: 'hv' | 'vh' | 'line'
  hidden?: boolean
}
interface MapProps {
  title?: string
  look?: Look
  minScale?: number
  maxScale?: number
  maxWidth?: number
  maxHeight?: number
  zones?: ZoneDef[]
  nodes?: NodeDef[]
  links?: LinkDef[]
}

type MapKind = 'appear' | 'fade' | 'put' | 'light' | 'block' | 'unblock' | 'send'
const KINDS: readonly MapKind[] = ['appear', 'fade', 'put', 'light', 'block', 'unblock', 'send']
type MapStep = CommonStepFields & {
  appear?: string | string[]
  fade?: string | string[]
  put?: string
  screen?: string
  mode?: Mode
  light?: string
  tone?: Tone
  badge?: string
  sub?: string
  block?: string
  unblock?: string
  label?: string
  send?: string
  payload?: Payload
}

/** 畫面上可用的色調:腳本寫得到的 Tone,加上流程圖的 req(請求)、key(金鑰)、data(資料) */
export type PaintTone = Tone | 'req' | 'key' | 'data'
// 以下標「選填」的欄位 arch-map 自己不會設,是給組合這張圖的演員(fc3-flow)用的
interface NodeSt {
  shown: boolean
  tone: PaintTone
  badge: string
  sub: string
  screen: string
  mode: Mode
  /** 選填:換掉節點名稱 */
  label?: string
  /** 選填:flat 卡片上的線條圖示(48×48 座標的 SVG 內容),取代 art 的圖示 */
  icon?: string
  /** 選填:名稱下方的狀態文字 */
  status?: string
  statusOp?: number
}
interface LinkSt {
  shown: boolean
  blocked: boolean
  label: string
  /** 選填(flat):目前畫出的比例 0–1、正在剪斷(變紅)、虛線 */
  draw?: number
  cut?: boolean
  dashed?: boolean
}
/** 線旁的標籤(送達後留下):放在行進方向的左手邊 */
export interface DiagramTag {
  key: string
  from: string
  to: string
  label: string
  tone: PaintTone
  op: number
}
export interface DiagramState {
  zones: Record<string, { shown: boolean }>
  nodes: Record<string, NodeSt>
  links: Record<string, LinkSt>
  /** 選填:節點、連線會增減時,每一格給目前的清單(沒給就用 props) */
  defs?: NodeDef[]
  linkDefs?: LinkDef[]
  tags?: DiagramTag[]
}
type MapState = DiagramState
export interface DiagramView {
  ev: { kind: string; step: object; local: number } | null
  state: DiagramState
  prev: DiagramState
}
export type { MapProps as DiagramProps, NodeDef as DiagramNodeDef, LinkDef as DiagramLinkDef, MapStep as DiagramStep, Tint as DiagramTint, Art as DiagramArt }
export interface DiagramOptions {
  /** false:連線不畫箭頭 */
  arrows?: boolean
  /** 節點依內容留在畫布內,狀態文字與線旁標籤依間距換行 */
  fit?: boolean
  /** 右側(直式在下方)紀錄欄:內容由呼叫端填進回傳的 log 元素 */
  log?: string
  /** 標題與紀錄欄另外加上的 class(組合的演員用來對應自己的 parts) */
  titleClass?: string
  logClass?: string
}
type MapTarget = 'window' | 'packet' | `node:${string}` | `link:${string}`

const T = {
  appear: 800,
  appearGap: 260,
  fade: 600,
  put: 700,
  light: 900,
  block: 900,
  unblock: 700,
  send: 2400,
  /** 封包飛行區間 */
  fly: [250, 1450] as const,
  /** 被擋住:撞牆的時間點與走到牆前的位置(0–1) */
  hit: 1000,
  hitAt: 0.43,
}

/** 設計座標(物件大小以此為基準);實際畫布依視窗大小,物件放大有上限 */
const W = 1600
const H = 900
const MIN_SCALE = 0.46
const MAX_SCALE = 0.5
/** 整張圖的最大寬高(CSS px),超過就置中留白 */
const MAX_WIDTH = 960
const MAX_HEIGHT = 600
const COLOR: Record<PaintTone, string> = { idle: '#8a96a8', on: '#2f6fd6', ok: '#2e9a5b', bad: '#d2453a', warn: '#d99a1c', dim: '#c4c9d0', req: '#2f6fd6', key: '#7c3aed', data: '#0d9488' }
/** 估文字寬(設計單位):全形算一個字寬,其餘算 0.6 */
const textW = (s: string, size: number): number => [...s].reduce((a, c) => a + (c.charCodeAt(0) > 0x2e7f ? size : size * 0.6), 0)
/** 依寬度換行:優先斷在空白或標點後,斷不了就逐字 */
function wrap(s: string, size: number, max: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of s.match(/[^\s　-鿿＀-￯\/.?&=_-]+[\/.?&=_-]?|\s+|./gu) ?? []) {
    if (textW(line + word, size) <= max) line += word
    else {
      if (line.trim()) lines.push(line.trim())
      line = word
      while (textW(line, size) > max && [...line].length > 1) {
        let n = [...line].length - 1
        while (n > 1 && textW([...line].slice(0, n).join(''), size) > max) n--
        lines.push([...line].slice(0, n).join(''))
        line = [...line].slice(n).join('')
      }
    }
  }
  if (line.trim()) lines.push(line.trim())
  return lines
}
/** 各種圖的外框半徑(用來把連線停在節點外面、擺標籤) */
const RADIUS: Record<Art, [number, number]> = { computer: [165, 140], phone: [95, 150], server: [120, 140], cloud: [190, 125] }

const listOf = (v: string | string[] | undefined): string[] => (Array.isArray(v) ? v : typeof v === 'string' ? [v] : [])
const f = (n: number) => n.toFixed(1)

function linkKey(links: Record<string, LinkSt>, ref: string): [string, boolean] | null {
  if (links[ref]) return [ref, false]
  const [a, b] = ref.split('>')
  if (a && b && links[`${b}>${a}`]) return [`${b}>${a}`, true]
  return null
}

function kindOf(step: MapStep): MapKind | null {
  for (const k of KINDS) if (k in step) return k
  return null
}

// ---------- 向量圖 ----------

const DEFS = `
<linearGradient id="am-bezel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a5365"/><stop offset="1" stop-color="#1c212b"/></linearGradient>
<linearGradient id="am-metal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef1f6"/><stop offset="0.55" stop-color="#cdd4df"/><stop offset="1" stop-color="#a9b2c1"/></linearGradient>
<linearGradient id="am-phone" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5a6275"/><stop offset="0.5" stop-color="#2a3040"/><stop offset="1" stop-color="#171b24"/></linearGradient>
<linearGradient id="am-rack" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f7fb"/><stop offset="1" stop-color="#cfd7e3"/></linearGradient>
<linearGradient id="am-cloud" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cfe2fb"/></linearGradient>
<linearGradient id="am-hero" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6a54a"/><stop offset="1" stop-color="#e2683c"/></linearGradient>
<linearGradient id="am-brick" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e58a62"/><stop offset="1" stop-color="#c0492f"/></linearGradient>
<linearGradient id="am-pk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.55"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>
<filter id="am-shadow" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="14" stdDeviation="14" flood-color="#1c2b44" flood-opacity="0.22"/></filter>
<filter id="am-card" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="9" stdDeviation="10" flood-color="#2b3548" flood-opacity="0.13"/></filter>
<filter id="am-glow" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="9"/></filter>`

const DOTS = ['#ee6a5f', '#f4bf4f', '#61c554']

/** 螢幕裡的內容(x,y,w,h 是螢幕的矩形) */
function screenSvg(x: number, y: number, w: number, h: number, mode: Mode, text: string, op: number): string {
  if (op <= 0) return ''
  const g = (inner: string) => `<g opacity="${op.toFixed(3)}">${inner}</g>`
  const cx = x + w / 2
  const len = Math.max([...text].length, 3)
  if (mode === 'page') {
    const fs = Math.min(h * 0.16, (w * 0.74) / len)
    return g(
      `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="#fff"/>` +
        `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h * 0.13)}" fill="#e9edf3"/>` +
        DOTS.map((c, i) => `<circle cx="${f(x + w * 0.06 + i * w * 0.045)}" cy="${f(y + h * 0.065)}" r="${f(h * 0.022)}" fill="${c}"/>`).join('') +
        `<rect x="${f(x + w * 0.08)}" y="${f(y + h * 0.2)}" width="${f(w * 0.84)}" height="${f(h * 0.36)}" rx="${f(h * 0.04)}" fill="url(#am-hero)"/>` +
        `<text x="${f(cx)}" y="${f(y + h * 0.38 + fs * 0.35)}" text-anchor="middle" font-size="${f(fs)}" font-weight="800" fill="#fff">${kit.esc(text)}</text>` +
        [0, 1, 2].map((i) => `<rect x="${f(x + w * 0.08)}" y="${f(y + h * 0.64 + i * h * 0.1)}" width="${f(w * (i === 2 ? 0.5 : 0.84))}" height="${f(h * 0.05)}" rx="${f(h * 0.025)}" fill="#dfe4ec"/>`).join(''),
    )
  }
  if (mode === 'error') {
    const fs = Math.min(h * 0.11, (w * 0.8) / len)
    const k = h * 0.065
    const cy = y + h * 0.4
    return g(
      `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="#fff4f2"/>` +
        `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(Math.min(w, h) * 0.17)}" fill="#d2453a"/>` +
        `<path d="M${f(cx - k)} ${f(cy - k)} L${f(cx + k)} ${f(cy + k)} M${f(cx + k)} ${f(cy - k)} L${f(cx - k)} ${f(cy + k)}" stroke="#fff" stroke-width="${f(h * 0.035)}" stroke-linecap="round" fill="none"/>` +
        `<text x="${f(cx)}" y="${f(y + h * 0.78)}" text-anchor="middle" font-size="${f(fs)}" font-weight="700" fill="#b73a30">${kit.esc(text)}</text>`,
    )
  }
  if (mode === 'term') {
    const lines = text.split('\n').slice(0, 6)
    const fs = Math.min(h * 0.095, (w * 0.9) / Math.max(...lines.map((l) => [...l].length), 12) / 0.62)
    return g(
      `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="#161b24"/>` +
        `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h * 0.11)}" fill="#242b38"/>` +
        DOTS.map((c, i) => `<circle cx="${f(x + w * 0.05 + i * w * 0.04)}" cy="${f(y + h * 0.055)}" r="${f(h * 0.018)}" fill="${c}"/>`).join('') +
        lines
          .map((l, i) => `<text x="${f(x + w * 0.06)}" y="${f(y + h * 0.26 + i * fs * 1.55)}" font-size="${f(fs)}" font-family="Consolas, Menlo, monospace" fill="${l.startsWith('>') || l.startsWith('$') ? '#9bd1ff' : '#7ee0a0'}">${kit.esc(l)}</text>`)
          .join(''),
    )
  }
  return g(
    `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="#f1f4f8"/>` +
      [0, 1, 2].map((i) => `<rect x="${f(x + w * 0.1)}" y="${f(y + h * (0.3 + i * 0.14))}" width="${f(w * (i === 1 ? 0.5 : 0.8))}" height="${f(h * 0.05)}" rx="${f(h * 0.025)}" fill="#e1e6ee"/>`).join(''),
  )
}

/** 螢幕內容:換內容時新舊疊著淡入 */
function screens(id: string, rect: [number, number, number, number, number], s: NodeSt, p: NodeSt | null, mix: number): string {
  const [x, y, w, h, r] = rect
  const old = p && mix < 1 && (p.screen !== s.screen || p.mode !== s.mode) ? screenSvg(x, y, w, h, p.mode, p.screen, 1) : ''
  const cur = screenSvg(x, y, w, h, s.mode, s.screen, old ? mix : 1)
  const cid = `am-cp-${id.replace(/[^\w-]/g, '_')}`
  return `<clipPath id="${cid}"><rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${r}"/></clipPath><g clip-path="url(#${cid})">${old}${cur}</g>`
}

function computerSvg(id: string, s: NodeSt, p: NodeSt | null, mix: number): string {
  return (
    `<ellipse cx="0" cy="136" rx="130" ry="13" fill="#1c2b44" opacity="0.16"/>` +
    `<rect x="-78" y="116" width="156" height="16" rx="8" fill="url(#am-metal)"/>` +
    `<path d="M-24 98 L24 98 L34 120 L-34 120 Z" fill="url(#am-metal)"/>` +
    `<rect x="-150" y="-132" width="300" height="234" rx="18" fill="url(#am-bezel)"/>` +
    `<rect x="-149" y="-131" width="298" height="232" rx="17.5" fill="none" stroke="#fff" stroke-opacity="0.16"/>` +
    screens(id, [-134, -116, 268, 188, 7], s, p, mix) +
    `<circle cx="0" cy="87" r="3.5" fill="#8d97a8"/>` +
    `<path d="M-134 -116 L-40 -116 L-134 -30 Z" fill="#fff" opacity="0.07"/>`
  )
}

function phoneSvg(id: string, s: NodeSt, p: NodeSt | null, mix: number): string {
  return (
    `<ellipse cx="0" cy="150" rx="86" ry="10" fill="#1c2b44" opacity="0.16"/>` +
    `<rect x="-80" y="-60" width="4" height="34" rx="2" fill="#2a3040"/><rect x="76" y="-90" width="4" height="56" rx="2" fill="#2a3040"/>` +
    `<rect x="-76" y="-148" width="152" height="296" rx="30" fill="url(#am-phone)"/>` +
    `<rect x="-75" y="-147" width="150" height="294" rx="29.5" fill="none" stroke="#fff" stroke-opacity="0.22"/>` +
    screens(id, [-66, -138, 132, 276, 22], s, p, mix) +
    `<rect x="-26" y="-130" width="52" height="14" rx="7" fill="#10131a"/>` +
    `<rect x="-28" y="128" width="56" height="5" rx="2.5" fill="#10131a" opacity="0.55"/>`
  )
}

function rackSvg(s: NodeSt, ms: number, cloud: boolean): string {
  const unit = (i: number) => {
    const y = -118 + i * 84
    const on = 0.55 + 0.45 * Math.sin(ms / 260 + i * 1.7)
    return (
      `<rect x="-100" y="${y}" width="200" height="74" rx="12" fill="url(#am-rack)" stroke="#aeb8c8"/>` +
      `<rect x="-86" y="${y + 14}" width="116" height="46" rx="6" fill="#e4e9f1" stroke="#c2cad8"/>` +
      [0, 1, 2, 3, 4].map((k) => `<rect x="${-80 + k * 22}" y="${y + 20}" width="14" height="34" rx="3" fill="#b9c3d3"/>`).join('') +
      `<circle cx="62" cy="${y + 26}" r="6" fill="#39c47a" opacity="${on.toFixed(2)}"/><circle cx="82" cy="${y + 26}" r="6" fill="#f2b541"/>` +
      `<rect x="52" y="${y + 44}" width="40" height="6" rx="3" fill="#b9c3d3"/>`
    )
  }
  const back = cloud
    ? `<g filter="url(#am-shadow)" transform="translate(0 -8) scale(1.1)"><g fill="url(#am-cloud)"><circle cx="-110" cy="30" r="70"/><circle cx="-30" cy="-30" r="100"/><circle cx="70" cy="-6" r="82"/><circle cx="145" cy="40" r="56"/><rect x="-180" y="30" width="370" height="66" rx="33"/></g></g>`
    : ''
  const card =
    s.mode === 'page'
      ? `<g transform="translate(64 64) rotate(4)" filter="url(#am-shadow)"><rect x="-70" y="-48" width="140" height="96" rx="9" fill="#fff" stroke="#d5dbe6"/>` +
        `<rect x="-70" y="-48" width="140" height="22" rx="9" fill="#e9edf3"/><rect x="-70" y="-36" width="140" height="10" fill="#e9edf3"/>` +
        `<circle cx="-56" cy="-37" r="3.5" fill="#ee6a5f"/><circle cx="-45" cy="-37" r="3.5" fill="#f4bf4f"/><circle cx="-34" cy="-37" r="3.5" fill="#61c554"/>` +
        `<rect x="-58" y="-18" width="116" height="36" rx="6" fill="url(#am-hero)"/>` +
        `<text x="0" y="6" text-anchor="middle" font-size="${f(Math.min(18, 100 / Math.max([...s.screen].length, 3)))}" font-weight="800" fill="#fff">${kit.esc(s.screen)}</text>` +
        `<rect x="-58" y="26" width="116" height="7" rx="3.5" fill="#dfe4ec"/></g>`
      : ''
  return `${back}<g transform="${cloud ? 'translate(0 24) scale(0.82)' : ''}"><g filter="url(#am-shadow)">${[0, 1, 2].map(unit).join('')}</g></g>${card}`
}

function cloudSvg(): string {
  return (
    `<g filter="url(#am-shadow)"><g fill="url(#am-cloud)"><circle cx="-110" cy="26" r="66"/><circle cx="-30" cy="-34" r="96"/><circle cx="70" cy="-10" r="78"/><circle cx="140" cy="36" r="54"/><rect x="-176" y="26" width="360" height="64" rx="32"/></g></g>` +
    `<g fill="none" stroke="#2f6fd6" stroke-width="5" opacity="0.85" transform="translate(0 8)"><circle r="46"/><ellipse rx="18" ry="46"/><path d="M-46 0 H46 M-40 -22 H40 M-40 22 H40"/></g>`
  )
}

function packetSvg(payload: Payload, tone: PaintTone): string {
  const c = COLOR[tone]
  if (payload === 'page')
    return (
      `<g filter="url(#am-shadow)"><path d="M-20 -26 H10 L22 -14 V26 H-20 Z" fill="#fff" stroke="${c}" stroke-width="3"/><path d="M10 -26 V-14 H22" fill="#e9edf3" stroke="${c}" stroke-width="3"/>` +
      `<rect x="-12" y="-8" width="24" height="10" rx="3" fill="url(#am-hero)"/><rect x="-12" y="9" width="24" height="4" rx="2" fill="#cfd6e2"/><rect x="-12" y="17" width="16" height="4" rx="2" fill="#cfd6e2"/></g>`
    )
  if (payload === 'box')
    return (
      `<g filter="url(#am-shadow)"><rect x="-26" y="-18" width="52" height="42" rx="6" fill="#e0a455" stroke="#a9722a" stroke-width="2.5"/>` +
      `<rect x="-26" y="-18" width="52" height="14" rx="5" fill="#f1c27d" stroke="#a9722a" stroke-width="2.5"/><rect x="-6" y="-18" width="12" height="42" fill="#fff" opacity="0.5"/></g>`
    )
  return (
    `<g filter="url(#am-shadow)"><rect x="-22" y="-22" width="44" height="44" rx="12" fill="${c}"/><rect x="-22" y="-22" width="44" height="44" rx="12" fill="url(#am-pk)"/>` +
    `<path d="M-9 -9 L5 0 L-9 9" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/><rect x="8" y="-9" width="5" height="18" rx="2.5" fill="#fff" opacity="0.85"/></g>`
  )
}

/** 磚牆:prog 0–1 由下往上砌;長邊沿 y 軸,圍繞原點 */
function wallSvg(prog: number, shake: number, flash: number): string {
  const rows = 6
  const bw = 54
  const bh = 26
  let bricks = ''
  for (let r = 0; r < rows; r++) {
    const rowP = kit.progress(prog, (r / rows) * 0.6, 0.4)
    if (rowP <= 0) continue
    const y = 78 - (r + 1) * bh
    const xs = r % 2 ? [-bw, 0, bw] : [-bw / 2, bw / 2]
    for (const cx of xs) {
      bricks += `<rect x="${f(cx - bw / 2 + 2)}" y="${f(y - (1 - rowP) * 30)}" width="${bw - 4}" height="${bh - 4}" rx="4" fill="url(#am-brick)" opacity="${rowP.toFixed(2)}"/>`
    }
  }
  return `<g transform="translate(${f(shake)} 0)" filter="url(#am-shadow)">${bricks}</g>` + (flash > 0 ? `<ellipse rx="70" ry="90" fill="#ff6a55" opacity="${(0.4 * flash).toFixed(2)}" filter="url(#am-glow)"/>` : '')
}

// ---------- 平面風格(look: "flat"):圓角卡片、細線圖示、淡色區域、虛線折線 ----------

const INK = '#3b4658'
const LINE = '#6b7689'
const TINT: Record<Tint, [string, string]> = {
  purple: ['#efeafa', '#d9cff0'],
  blue: ['#e9f1fb', '#c7dcf3'],
  green: ['#ebf5e3', '#c9e2b6'],
  amber: ['#fbf1d6', '#f0d890'],
  rose: ['#fbe8e5', '#f1c3bd'],
  gray: ['#f1eee6', '#dcd7ca'],
}
/** 卡片半寬、半高(設計座標) */
const CARD: Record<Art, [number, number]> = { computer: [88, 88], phone: [58, 88], server: [88, 88], cloud: [88, 88] }

type Pt = { x: number; y: number }
/** 牆放在第一段直線的中點(轉角處不放牆),回傳佔全長的比例 */
const wallFrac = (pts: Pt[]): number => (pts.length < 3 ? 0.5 : Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) / 2 / polyLen(pts))
const polyLen = (pts: Pt[]): number => pts.slice(1).reduce((a, q, i) => a + Math.hypot(q.x - pts[i].x, q.y - pts[i].y), 0)
/** 折線上離起點 t(0–1)的位置與該處方向 */
function polyAt(pts: Pt[], t: number): Pt & { ang: number } {
  const total = polyLen(pts)
  let d = Math.max(0, Math.min(1, t)) * total
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
    if (d <= seg || i === pts.length - 1) {
      const u = seg ? Math.min(1, d / seg) : 0
      return { x: kit.lerp(pts[i - 1].x, pts[i].x, u), y: kit.lerp(pts[i - 1].y, pts[i].y, u), ang: Math.atan2(pts[i].y - pts[i - 1].y, pts[i].x - pts[i - 1].x) }
    }
    d -= seg
  }
  return { ...pts[0], ang: 0 }
}
/** 折線截到前 t 的部分 */
function polyHead(pts: Pt[], t: number): Pt[] {
  const total = polyLen(pts)
  let d = Math.max(0, Math.min(1, t)) * total
  const out = [pts[0]]
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
    if (d >= seg) {
      out.push(pts[i])
      d -= seg
    } else {
      const u = seg ? d / seg : 0
      out.push({ x: kit.lerp(pts[i - 1].x, pts[i].x, u), y: kit.lerp(pts[i - 1].y, pts[i].y, u) })
      break
    }
  }
  return out
}
/** 折線 → path,轉角做圓角 */
function roundedPath(pts: Pt[], r = 26): string {
  if (pts.length < 2) return ''
  let d = `M${f(pts[0].x)} ${f(pts[0].y)}`
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1]
    const b = pts[i]
    const c = pts[i + 1]
    const l1 = Math.hypot(b.x - a.x, b.y - a.y)
    const l2 = Math.hypot(c.x - b.x, c.y - b.y)
    const rr = Math.min(r, l1 / 2, l2 / 2)
    d += ` L${f(b.x - ((b.x - a.x) / l1) * rr)} ${f(b.y - ((b.y - a.y) / l1) * rr)} Q${f(b.x)} ${f(b.y)} ${f(b.x + ((c.x - b.x) / l2) * rr)} ${f(b.y + ((c.y - b.y) / l2) * rr)}`
  }
  const e = pts[pts.length - 1]
  return `${d} L${f(e.x)} ${f(e.y)}`
}

function iconSvg(art: Art): string {
  const st = `fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"`
  switch (art) {
    case 'computer':
      return `<g ${st}><rect x="-36" y="-34" width="72" height="50" rx="8"/><path d="M-16 34 H16 M0 16 V34"/></g>`
    case 'server':
      return `<g ${st}><rect x="-34" y="-36" width="68" height="30" rx="9"/><rect x="-34" y="6" width="68" height="30" rx="9"/><path d="M-20 -21 h.1 M-20 21 h.1 M-4 -21 h22 M-4 21 h22"/></g>`
    case 'phone':
      return `<g ${st}><rect x="-26" y="-48" width="52" height="96" rx="12"/><path d="M-9 34 h18"/></g>`
    default:
      return `<g ${st}><path d="M-34 22 a18 18 0 0 1 4 -35 a26 26 0 0 1 49 -6 a22 22 0 0 1 12 41 Z"/></g>`
  }
}

function cardSvg(art: Art, tint: Tint, icon?: string, stroke?: string): string {
  const [hw, hh] = CARD[art]
  const [a, b] = TINT[tint]
  const glyph = icon === undefined
    ? `<g transform="scale(1.1)">${iconSvg(art)}</g>`
    : `<g transform="scale(2) translate(-24 -24)" fill="none" stroke="${stroke ?? INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${icon}</g>`
  return (
    `<rect x="${-hw}" y="${-hh}" width="${hw * 2}" height="${hh * 2}" rx="30" fill="url(#am-tint-${tint})" stroke="${stroke ?? LINE}" stroke-width="${stroke ? 6 : 3}" filter="url(#am-card)"/>` +
    `<rect x="${-hw + 7}" y="${-hh + 7}" width="${hw * 2 - 14}" height="${hh * 2 - 14}" rx="24" fill="none" stroke="#fff" stroke-opacity="0.7" stroke-width="2.5"/>` +
    glyph +
    `<defs><linearGradient id="am-tint-${tint}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>`
  )
}

/** 平面風格的封包:帶光暈的圓點 / 小箱子 / 小文件 */
function flatPacketSvg(payload: Payload, tone: PaintTone): string {
  const c = COLOR[tone]
  if (payload === 'page')
    return `<circle r="30" fill="${c}" opacity="0.18" filter="url(#am-glow)"/><rect x="-15" y="-19" width="30" height="38" rx="6" fill="#fffdf8" stroke="${c}" stroke-width="3"/><path d="M-7 -6 H7 M-7 3 H7 M-7 11 H1" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`
  if (payload === 'box')
    return `<circle r="32" fill="#e0a43c" opacity="0.2" filter="url(#am-glow)"/><rect x="-19" y="-17" width="38" height="34" rx="8" fill="#f0c872" stroke="#b98a2e" stroke-width="3"/><path d="M-19 -4 H19 M0 -17 V-4" stroke="#b98a2e" stroke-width="3"/>`
  return `<circle r="32" fill="${c}" opacity="0.22" filter="url(#am-glow)"/><circle r="15" fill="${c}" stroke="#fff" stroke-width="4"/>`
}

/** 平面風格的牆:紅色圓角擋板與叉 */
function flatWallSvg(prog: number, shake: number, flash: number): string {
  const h = 62 * prog
  return (
    (flash > 0 ? `<ellipse rx="46" ry="84" fill="${COLOR.bad}" opacity="${(0.3 * flash).toFixed(2)}" filter="url(#am-glow)"/>` : '') +
    `<g transform="translate(${f(shake)} 0)"><rect x="-11" y="${f(-h)}" width="22" height="${f(h * 2)}" rx="11" fill="${COLOR.bad}"/>` +
    (prog > 0.6 ? `<path d="M-5 -7 L5 7 M5 -7 L-5 7" stroke="#fff" stroke-width="4" stroke-linecap="round"/>` : '') +
    `</g>`
  )
}

// ---------- 演員 ----------

const actor = defineActor<MapKind, MapStep, MapProps, MapState, MapTarget>({
  name: 'arch-map',
  kinds: KINDS,

  init(props) {
    if (props.look && !LOOKS.includes(props.look)) throw new Error(`arch-map 的 look 只能是 ${LOOKS.join('、')}`)
    const nodes: Record<string, NodeSt> = {}
    const zones: Record<string, { shown: boolean }> = {}
    for (const z of props.zones ?? []) {
      if (!z.id || zones[z.id]) throw new Error('arch-map 的 zones 每一項要有不重複的 id')
      zones[z.id] = { shown: !z.hidden }
    }
    for (const n of props.nodes ?? []) {
      if (!n.id || typeof n.label !== 'string') throw new Error('arch-map 的 nodes 每一項要有 id 與 label')
      if (nodes[n.id] || zones[n.id]) throw new Error(`arch-map 的節點「${n.id}」重複`)
      if (n.tint && !TINTS.includes(n.tint)) throw new Error(`arch-map 節點「${n.id}」的 tint 只能是 ${TINTS.join('、')}`)
      if (!ARTS.includes(n.art)) throw new Error(`arch-map 節點「${n.id}」的 art 只能是 ${ARTS.join('、')}`)
      if (n.mode && !MODES.includes(n.mode)) throw new Error(`arch-map 節點「${n.id}」的 mode 只能是 ${MODES.join('、')}`)
      if (n.tone && !TONES.includes(n.tone)) throw new Error(`arch-map 節點「${n.id}」的 tone 只能是 ${TONES.join('、')}`)
      nodes[n.id] = { shown: !n.hidden, tone: n.tone ?? 'idle', badge: n.badge ?? '', sub: n.sub ?? '', screen: n.screen ?? '', mode: n.mode ?? 'blank' }
    }
    const links: Record<string, LinkSt> = {}
    for (const l of props.links ?? []) {
      if (!nodes[l.from] || !nodes[l.to]) throw new Error(`arch-map 的連線「${l.from}>${l.to}」連到不存在的節點`)
      links[`${l.from}>${l.to}`] = { shown: !l.hidden, blocked: false, label: l.label ?? '' }
    }
    return { zones, nodes, links }
  },

  apply(st, kind, s) {
    const nodes = { ...st.nodes }
    const links = { ...st.links }
    const zones = { ...st.zones }
    const setShown = (ids: string[], shown: boolean, what: string) => {
      if (!ids.length) throw new Error(`${what} 要給節點或連線的代號`)
      for (const id of ids) {
        if (nodes[id]) nodes[id] = { ...nodes[id], shown }
        else if (zones[id]) zones[id] = { shown }
        else {
          const k = linkKey(links, id)
          if (!k) throw new Error(`${what}:找不到節點、區域或連線「${id}」`)
          links[k[0]] = { ...links[k[0]], shown }
        }
      }
    }
    switch (kind) {
      case 'appear':
        setShown(listOf(s.appear), true, 'appear')
        break
      case 'fade':
        setShown(listOf(s.fade), false, 'fade')
        break
      case 'put': {
        const id = s.put ?? ''
        if (!nodes[id]) throw new Error(`put:找不到節點「${id}」`)
        if (s.mode && !MODES.includes(s.mode)) throw new Error(`put 的 mode 只能是 ${MODES.join('、')}`)
        nodes[id] = { ...nodes[id], screen: s.screen ?? nodes[id].screen, mode: s.mode ?? nodes[id].mode, badge: s.badge ?? nodes[id].badge, sub: s.sub ?? nodes[id].sub }
        break
      }
      case 'light': {
        const id = s.light ?? ''
        if (!nodes[id]) throw new Error(`light:找不到節點「${id}」`)
        const tone = s.tone ?? 'on'
        if (!TONES.includes(tone)) throw new Error(`light 的 tone 只能是 ${TONES.join('、')}`)
        nodes[id] = { ...nodes[id], tone, badge: s.badge ?? nodes[id].badge, sub: s.sub ?? nodes[id].sub }
        break
      }
      case 'block':
      case 'unblock': {
        const ref = (kind === 'block' ? s.block : s.unblock) ?? ''
        const k = linkKey(links, ref)
        if (!k) throw new Error(`${kind}:找不到連線「${ref}」`)
        if (kind === 'block' && links[k[0]].blocked) throw new Error(`block:連線「${ref}」已經有牆了`)
        if (kind === 'unblock' && !links[k[0]].blocked) throw new Error(`unblock:連線「${ref}」沒有牆`)
        links[k[0]] = { ...links[k[0]], blocked: kind === 'block', label: s.label ?? links[k[0]].label }
        break
      }
      case 'send': {
        const k = linkKey(links, s.send ?? '')
        if (!k) throw new Error(`send:找不到連線「${s.send}」`)
        const [a, b] = k[0].split('>')
        if (!links[k[0]].shown || !nodes[a].shown || !nodes[b].shown) throw new Error(`send:連線「${s.send}」還看不到(先 appear)`)
        if (s.tone && !TONES.includes(s.tone)) throw new Error(`send 的 tone 只能是 ${TONES.join('、')}`)
        if (s.payload && !PAYLOADS.includes(s.payload)) throw new Error(`send 的 payload 只能是 ${PAYLOADS.join('、')}`)
        break
      }
    }
    return { zones, nodes, links }
  },

  duration(kind, s) {
    if (kind === 'appear') return T.appear + (listOf(s.appear).length - 1) * T.appearGap
    return T[kind]
  },

  autoFocus() {
    return false
  },

  mount: (root, props) => diagram.mount(root, props),
})

/** 共用的架構圖畫面:arch-map 自己用,fc3-flow 也組合它(各自把自己的狀態換成 DiagramState) */
export const diagram = {
  mount(root: HTMLElement, props: MapProps, opts: DiagramOptions = {}) {
    root.classList.add('A-arch-map')
    const flat = props.look === 'flat'
    if (flat) root.classList.add('is-flat')
    if (opts.log !== undefined) root.classList.add('has-log')
    const zoneDefs = props.zones ?? []
    let defs = props.nodes ?? []
    let linkDefs = props.links ?? []
    root.innerHTML =
      `<div class="am-wrap"><div class="am-board"><svg class="am-svg" xmlns="http://www.w3.org/2000/svg"></svg>` +
      `<div class="am-hit"><div class="am-t" data-packet></div></div></div>` +
      (opts.log !== undefined ? `<div class="am-log ${opts.logClass ?? ''}"><div class="am-log-h">${kit.esc(opts.log)}</div><div class="am-rows"></div></div>` : '') +
      `</div>`
    const board = root.querySelector<HTMLElement>('.am-board')!
    const svg = root.querySelector<SVGSVGElement>('.am-svg')!
    const hit = root.querySelector<HTMLElement>('.am-hit')!
    const nodeT = new Map<string, HTMLElement>()
    const linkT = new Map<string, HTMLElement>()
    const tagT = new Map<string, HTMLElement>()
    const hitEl = (map: Map<string, HTMLElement>, key: string): HTMLElement => {
      let el = map.get(key)
      if (!el) {
        el = hit.appendChild(document.createElement('div'))
        el.className = 'am-t'
        map.set(key, el)
      }
      return el
    }
    // 一開始就建好 props 裡的目標
    for (const n of defs) hitEl(nodeT, n.id).dataset.node = n.id
    for (const l of linkDefs) hitEl(linkT, `${l.from}>${l.to}`).dataset.link = `${l.from}>${l.to}`
    const packetT = root.querySelector<HTMLElement>('[data-packet]')!
    const def = (id: string) => defs.find((n) => n.id === id)!
    // 畫布寬高(設計單位):物件大小固定(縮放有上下限),位置依百分比散開,所以視窗變大時只拉開間距、不放大物件
    let WD = W
    let HD = H
    /** fit:同一排最近的節點有多遠,決定文字多寬要換行 */
    const textMax = (id: string): number => {
      const d = def(id)
      const gaps = defs.filter((o) => o.id !== id && Math.abs(o.y - d.y) < 25).map((o) => (Math.abs(o.x - d.x) / 100) * WD - 24)
      return Math.max(170, Math.min(420, ...gaps))
    }
    /** fit:各節點名稱、小字、狀態換好行的結果(每一格重算) */
    let texts: Record<string, { label: string[]; sub: string[]; status: string[] }> = {}
    const textHeight = (id: string): number => {
      const t = texts[id]
      return t ? t.label.length * 38 + (t.sub.length + t.status.length) * 32 + 16 : 90
    }
    const center = (id: string) => {
      const d = def(id)
      const c = { x: (d.x / 100) * WD, y: (d.y / 100) * HD }
      if (!opts.fit) return c
      const [hw, hh] = CARD[d.art]
      const t = texts[id]
      const half = Math.max(hw, ...(t ? [...t.label.map((l) => textW(l, 32) / 2), ...t.sub.map((l) => textW(l, 24) / 2), ...t.status.map((l) => textW(l, 24) / 2)] : [])) + 12
      return { x: kit.clamp(c.x, half, Math.max(half, WD - half)), y: kit.clamp(c.y, hh + 24, Math.max(hh + 24, HD - hh - textHeight(id) - 8)) }
    }
    const radius = (id: string): [number, number] => {
      const d = def(id)
      const [rx, ry] = RADIUS[d.art]
      const sz = d.size ?? 1
      if (flat) return [CARD[d.art][0] * sz, CARD[d.art][1] * sz]
      return d.cloud && d.art === 'server' ? [190 * sz, 135 * sz] : [rx * sz, ry * sz]
    }
    /** 連線從 a 到 b,兩端停在節點外框 */
    const segOf = (a: string, b: string) => {
      const A = center(a)
      const B = center(b)
      const dx = B.x - A.x
      const dy = B.y - A.y
      const dist = Math.hypot(dx, dy) || 1
      const clip = (id: string) => {
        const [rx, ry] = radius(id)
        return Math.min(0.45, 1 / Math.sqrt((dx / rx) ** 2 + (dy / ry) ** 2) + 22 / dist)
      }
      const ta = clip(a)
      const tb = clip(b)
      return { x1: A.x + dx * ta, y1: A.y + dy * ta, x2: B.x - dx * tb, y2: B.y - dy * tb }
    }

    /** flat:連線的折線(直線或一個直角彎),兩端停在卡片外 */
    const pathOf = (l: LinkDef): Pt[] => {
      const A = center(l.from)
      const B = center(l.to)
      const [ahw, ahh] = radius(l.from)
      const [bhw, bhh] = radius(l.to)
      const gap = 16
      if (l.route === 'line') {
        const g = segOf(l.from, l.to)
        return [{ x: g.x1, y: g.y1 }, { x: g.x2, y: g.y2 }]
      }
      const sx = Math.sign(B.x - A.x) || 1
      const sy = Math.sign(B.y - A.y) || 1
      if (Math.abs(B.y - A.y) < 24) return [{ x: A.x + sx * (ahw + gap), y: A.y }, { x: B.x - sx * (bhw + gap), y: A.y }]
      if (Math.abs(B.x - A.x) < 24) return [{ x: A.x, y: A.y + sy * (ahh + gap) }, { x: A.x, y: B.y - sy * (bhh + gap) }]
      if (l.route === 'vh') return [{ x: A.x, y: A.y + sy * (ahh + gap) }, { x: A.x, y: B.y }, { x: B.x - sx * (bhw + gap), y: B.y }]
      return [{ x: A.x + sx * (ahw + gap), y: A.y }, { x: B.x, y: A.y }, { x: B.x, y: B.y - sy * (bhh + gap) }]
    }

    return {
      /** 紀錄欄的列(opts.log 有給才有) */
      rows: root.querySelector<HTMLElement>('.am-rows'),
      render(frame: { view?: DiagramView | null }, ms: number) {
        const view = frame.view
        if (!view) return
        const evStep = view.ev ? (view.ev.step as MapStep) : null
        const k = evStep ? kindOf(evStep) : null
        const local = view.ev ? view.ev.local : Infinity
        const hiding = view.ev?.kind === 'hide'
        const st = hiding ? view.prev : view.state
        const prev = view.prev
        defs = st.defs ?? props.nodes ?? []
        linkDefs = st.linkDefs ?? props.links ?? []

        const canon = (id: string) => (st.nodes[id] ? id : linkKey(st.links, id)?.[0] ?? id)
        const appearList = k === 'appear' ? listOf(evStep!.appear).map(canon) : []
        const fadeList = k === 'fade' ? listOf(evStep!.fade).map(canon) : []
        const opOf = (id: string, now: boolean, was: boolean): number => {
          const ri = appearList.indexOf(id)
          if (ri >= 0 && !was) return kit.progress(local, ri * T.appearGap, T.appear - 250)
          if (fadeList.includes(id) && was && !now) return 1 - kit.progress(local, 0, T.fade - 100)
          return now ? 1 : 0
        }

        // 畫布等比例放進 board,置中
        const bw = board.clientWidth
        const bh = board.clientHeight
        const lo = props.minScale ?? MIN_SCALE
        const hi = Math.max(lo, props.maxScale ?? MAX_SCALE)
        const aw = Math.min(bw, props.maxWidth ?? MAX_WIDTH)
        const ah = Math.min(bh, props.maxHeight ?? MAX_HEIGHT)
        const sc = Math.max(lo, Math.min(hi, Math.min(aw / W, ah / H))) || 1
        WD = aw / sc
        HD = ah / sc
        const ox = (bw - aw) / 2
        const oy = (bh - ah) / 2
        svg.setAttribute('viewBox', `0 0 ${bw} ${bh}`)

        texts = {}
        if (opts.fit)
          for (const d of defs) {
            const s = st.nodes[d.id]
            const max = textMax(d.id)
            texts[d.id] = { label: wrap(s.label ?? d.label, 32, max), sub: wrap(s.sub, 24, max), status: wrap(s.status ?? '', 24, max) }
          }

        const sendKey = k === 'send' ? linkKey(st.links, evStep!.send ?? '') : null
        const out: string[] = [`<defs>${DEFS}</defs><g transform="translate(${f(ox)} ${f(oy)}) scale(${sc.toFixed(4)})">`]
        if (props.title) out.push(`<text x="48" y="64" class="am-title${opts.titleClass ? ` ${opts.titleClass}` : ''}">${kit.esc(props.title)}</text>`)

        // 區域(虛線菱形,在最後面)
        for (const z of zoneDefs) {
          const zs = st.zones[z.id]
          const zop = opOf(z.id, zs.shown, prev.zones[z.id].shown)
          if (zop <= 0) continue
          const cx = (z.x / 100) * WD
          const cy = (z.y / 100) * HD
          const hw = ((z.w / 100) * WD) / 2
          const hh = ((z.h / 100) * HD) / 2
          out.push(
            `<g opacity="${zop.toFixed(3)}"><rect x="${f(cx - hw)}" y="${f(cy - hh)}" width="${f(hw * 2)}" height="${f(hh * 2)}" rx="40" fill="${z.tint ? TINT[z.tint][0] : 'rgba(255,255,255,0.4)'}" fill-opacity="${z.tint ? 0.75 : 1}" stroke="${flat ? '#8a94a8' : '#9fb0c8'}" stroke-width="3" stroke-dasharray="14 11"/>` +
              (z.label ? `<text x="${f(cx - hw + 34)}" y="${f(cy - hh + 52)}" class="am-zone">${kit.esc(z.label)}</text>` : '') +
              `</g>`,
          )
        }

        const nodeOp: Record<string, number> = {}
        for (const d of defs) nodeOp[d.id] = opOf(d.id, st.nodes[d.id].shown, prev.nodes[d.id].shown)

        // 連線(在節點後面)
        const wallParts: string[] = []
        const labelParts: string[] = []
        for (const l of linkDefs) {
          const key = `${l.from}>${l.to}`
          const s = st.links[key]
          const was = prev.links[key]
          const eop = opOf(key, s.shown, was.shown) * Math.min(nodeOp[l.from], nodeOp[l.to])
          if (eop <= 0) continue
          if (flat) {
            const pts = pathOf(l)
            const active = sendKey?.[0] === key
            const draw = s.draw ?? (appearList.includes(key) ? eop : 1)
            let wallP = s.blocked ? 1 : 0
            if (k === 'block' && linkKey(st.links, evStep!.block ?? '')?.[0] === key) wallP = kit.ease.outCubic(kit.progress(local, 0, T.block))
            if (k === 'unblock' && linkKey(st.links, evStep!.unblock ?? '')?.[0] === key) wallP = 1 - kit.ease.inCubic(kit.progress(local, 0, T.unblock))
            const tone: PaintTone = active ? evStep!.tone ?? 'on' : 'idle'
            const flow = active ? -(ms / 12) % 24 : 0
            const col = active ? COLOR[tone] : s.cut || s.blocked || wallP > 0.5 ? COLOR.bad : LINE
            const arrows = opts.arrows !== false
            const wf = wallFrac(pts)
            const wallAt = polyAt(pts, wf)
            const shown = polyHead(pts, draw)
            const last = shown[shown.length - 1]
            const prevPt = shown[shown.length - 2] ?? shown[0]
            const ang = Math.atan2(last.y - prevPt.y, last.x - prevPt.x)
            const dash = active ? '12 10' : arrows || s.dashed ? '10 10' : 'none'
            if (wallP > 0.01 && draw >= 1) {
              const a = polyHead(pts, wf)
              out.push(`<path d="${roundedPath(a)}" fill="none" stroke="${COLOR.bad}" stroke-width="${active ? 4.5 : 3.5}" stroke-linecap="round" stroke-dasharray="${dash}" stroke-dashoffset="${f(flow)}" opacity="${eop.toFixed(3)}"/>`)
              const rest: Pt[] = [wallAt, ...pts.filter((_, i) => i > 0 && polyLen(pts.slice(0, i + 1)) > polyLen(pts) * wf)]
              out.push(`<path d="${roundedPath(rest)}" fill="none" stroke="#a9b0be" stroke-width="3" stroke-linecap="round" stroke-dasharray="4 11" opacity="${(eop * 0.6).toFixed(3)}"/>`)
            } else {
              out.push(`<path d="${roundedPath(shown)}" fill="none" stroke="${col}" stroke-width="${active ? 4.5 : 3}" stroke-linecap="round" stroke-dasharray="${dash}" stroke-dashoffset="${f(flow)}" opacity="${eop.toFixed(3)}"/>`)
              if (arrows && draw >= 0.98) out.push(`<path d="M${f(last.x)} ${f(last.y)} L${f(last.x - Math.cos(ang) * 24 - Math.sin(ang) * 11)} ${f(last.y - Math.sin(ang) * 24 + Math.cos(ang) * 11)} L${f(last.x - Math.cos(ang) * 24 + Math.sin(ang) * 11)} ${f(last.y - Math.sin(ang) * 24 - Math.cos(ang) * 11)} Z" fill="${col}" stroke="${col}" stroke-width="3" stroke-linejoin="round" opacity="${eop.toFixed(3)}"/>`)
            }
            if (wallP > 0.01) {
              const hitL = active && s.blocked ? local - T.hit : -1
              const shake = hitL >= 0 && hitL < 450 ? kit.shake(hitL, 0, 450, 6) : 0
              const flash = hitL >= 0 ? 1 - kit.progress(hitL, 0, 700) : 0
              wallParts.push(`<g transform="translate(${f(wallAt.x)} ${f(wallAt.y)}) rotate(${f((wallAt.ang * 180) / Math.PI)})" opacity="${Math.min(1, eop * wallP * 2).toFixed(3)}">${flatWallSvg(wallP, shake, flash)}</g>`)
            }
            if (s.label) {
              const lp = polyAt(pts, s.blocked ? 0.2 : 0.5)
              const lw = Math.max(70, [...s.label].length * 22 + 34)
              const bad = s.blocked
              labelParts.push(
                `<g transform="translate(${f(lp.x)} ${f(lp.y)})" opacity="${eop.toFixed(3)}"><rect x="${f(-lw / 2)}" y="-19" width="${f(lw)}" height="38" rx="19" fill="${bad ? '#fdeceb' : '#fffdf8'}" stroke="${bad ? COLOR.bad : active ? COLOR[tone] : '#a9b0be'}" stroke-width="2.5"/>` +
                  `<text x="0" y="8" text-anchor="middle" class="am-link" fill="${bad ? COLOR.bad : INK}">${kit.esc(s.label)}</text></g>`,
              )
            }
            kit.css(hitEl(linkT, key), { left: `${f(ox + wallAt.x * sc)}px`, top: `${f(oy + wallAt.y * sc)}px`, width: `${f(60 * sc)}px`, height: `${f(60 * sc)}px` })
            continue
          }
          const g = segOf(l.from, l.to)
          const active = sendKey?.[0] === key
          const draw = appearList.includes(key) ? eop : 1
          const mx = (g.x1 + g.x2) / 2
          const my = (g.y1 + g.y2) / 2
          const ang = Math.atan2(g.y2 - g.y1, g.x2 - g.x1)
          // 牆:block / unblock 進行中有砌牆/拆牆動畫
          let wallP = s.blocked ? 1 : 0
          if (k === 'block' && linkKey(st.links, evStep!.block ?? '')?.[0] === key) wallP = kit.ease.outCubic(kit.progress(local, 0, T.block))
          if (k === 'unblock' && linkKey(st.links, evStep!.unblock ?? '')?.[0] === key) wallP = 1 - kit.ease.inCubic(kit.progress(local, 0, T.unblock))
          const tone: PaintTone = active ? evStep!.tone ?? 'on' : 'idle'
          const flow = active ? -(ms / 14) % 36 : 0
          const hx = (g.x2 - g.x1) / 2
          const hy = (g.y2 - g.y1) / 2
          const stroke = (x1: number, y1: number, x2: number, y2: number, col: string, op: number, dash: string) =>
            `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${col}" stroke-width="${active ? 7 : 5}" stroke-linecap="round" stroke-dasharray="${dash}" stroke-dashoffset="${f(flow)}" opacity="${op.toFixed(3)}"/>`
          if (wallP > 0.01 && draw >= 1) {
            out.push(stroke(g.x1, g.y1, mx, my, COLOR.bad, eop * 0.7, '4 16'))
            out.push(stroke(mx, my, g.x2, g.y2, '#b9c1cd', eop * 0.5, '3 16'))
          } else {
            out.push(stroke(g.x1, g.y1, g.x1 + (g.x2 - g.x1) * draw, g.y1 + (g.y2 - g.y1) * draw, active ? COLOR[tone] : COLOR.idle, eop * (active ? 1 : 0.8), active ? '16 20' : '4 14'))
          }
          void hx
          void hy
          if (wallP > 0.01) {
            // 撞牆:晃動與紅光
            const hitL = active && s.blocked ? local - T.hit : -1
            const shake = hitL >= 0 && hitL < 450 ? kit.shake(hitL, 0, 450, 7) : 0
            const flash = hitL >= 0 ? 1 - kit.progress(hitL, 0, 700) : 0
            wallParts.push(`<g transform="translate(${f(mx)} ${f(my)}) rotate(${f((ang * 180) / Math.PI)})" opacity="${Math.min(1, eop * wallP * 2).toFixed(3)}">${wallSvg(wallP, shake, flash)}</g>`)
          }
          // 連線上的字:水平線放在牆上方,垂直線放在右側
          if (s.label) {
            const vertical = Math.abs(Math.sin(ang)) > 0.7
            const lw = Math.max(70, [...s.label].length * 26 + 36)
            const lx = mx + (vertical ? lw / 2 + 70 : 0)
            const ly = my - (vertical ? 0 : 118)
            labelParts.push(
              `<g transform="translate(${f(lx)} ${f(ly)})" opacity="${eop.toFixed(3)}"><rect x="${f(-lw / 2)}" y="-26" width="${f(lw)}" height="52" rx="26" fill="#fff" stroke="${s.blocked ? COLOR.bad : '#cfd6e0'}" stroke-width="2.5"/>` +
                `<text x="0" y="9" text-anchor="middle" class="am-link" fill="${s.blocked ? COLOR.bad : '#4b5668'}">${kit.esc(s.label)}</text></g>`,
            )
          }
          kit.css(hitEl(linkT, key), { left: `${f(ox + mx * sc)}px`, top: `${f(oy + my * sc)}px`, width: `${f(60 * sc)}px`, height: `${f(60 * sc)}px` })
        }
        out.push(...wallParts, ...labelParts)

        // 節點
        for (const d of defs) {
          const s = st.nodes[d.id]
          const p = prev.nodes[d.id]
          const op = nodeOp[d.id]
          const t = hitEl(nodeT, d.id)
          const c = center(d.id)
          const sz = d.size ?? 1
          const [rx, ry] = radius(d.id)
          kit.css(t, { left: `${f(ox + c.x * sc)}px`, top: `${f(oy + c.y * sc)}px`, width: `${f(rx * 2 * sc)}px`, height: `${f(ry * 2 * sc)}px` })
          // 會增減節點的組合方:看不到的節點也量不到
          if (opts.fit) t.style.display = op > 0 ? '' : 'none'
          if (op <= 0) continue
          const ri = appearList.indexOf(d.id)
          const pop = ri >= 0 && !p.shown ? kit.lerp(0.72, 1, kit.ease.outBack(kit.progress(local, ri * T.appearGap, T.appear - 200))) : 1
          const lit = k === 'light' && evStep!.light === d.id
          const arrive = !!(k === 'send' && sendKey && !st.links[sendKey[0]].blocked && sendKey[0].split('>')[sendKey[1] ? 0 : 1] === d.id)
          const rp = lit ? kit.progress(local, 0, T.light - 100) : arrive ? kit.progress(local, T.fly[1] - 60, 700) : 0
          const bump = 1 + 0.05 * Math.sin(Math.PI * Math.min(1, rp))
          const mix = k === 'put' && evStep!.put === d.id ? kit.ease.inOutQuad(kit.progress(local, 0, T.put)) : 1
          const tint = s.tone === 'dim' ? 0.45 : 1
          const rxu = rx / sz
          const ryu = ry / sz
          let g = `<g transform="translate(${f(c.x)} ${f(c.y)}) scale(${(sz * pop * bump).toFixed(4)})" opacity="${(op * tint).toFixed(3)}">`
          if (flat) {
            const outline = opts.fit && s.tone !== 'idle' && s.tone !== 'dim' ? COLOR[s.tone] : undefined
            g += cardSvg(d.art, d.tint ?? (d.art === 'phone' ? 'amber' : d.art === 'server' || d.art === 'cloud' ? 'green' : 'blue'), s.icon, outline)
          } else {
            const bodyArt = d.art === 'computer' ? computerSvg(d.id, s, p, mix) : d.art === 'phone' ? phoneSvg(d.id, s, p, mix) : d.art === 'server' ? rackSvg(s, ms, !!d.cloud) : cloudSvg()
            if (s.tone !== 'idle' && s.tone !== 'dim') g += `<ellipse rx="${f(rxu * 0.95)}" ry="${f(ryu * 0.95)}" fill="${COLOR[s.tone]}" opacity="0.16" filter="url(#am-glow)"/>`
            g += `<g${d.art === 'computer' || d.art === 'phone' ? ' filter="url(#am-shadow)"' : ''}>${bodyArt}</g>`
          }
          if (rp > 0 && rp < 1) {
            const col = lit ? COLOR[s.tone === 'idle' ? 'on' : s.tone] : COLOR[evStep!.tone ?? 'on']
            const e = kit.lerp(1, 1.3, kit.ease.outCubic(rp))
            g += flat
              ? `<rect x="${f(-rxu * e)}" y="${f(-ryu * e)}" width="${f(rxu * 2 * e)}" height="${f(ryu * 2 * e)}" rx="${f(30 * e)}" fill="none" stroke="${col}" stroke-width="5" opacity="${(0.8 * (1 - rp)).toFixed(3)}"/>`
              : `<ellipse rx="${f(rxu * e)}" ry="${f(ryu * e)}" fill="none" stroke="${col}" stroke-width="7" opacity="${(0.8 * (1 - rp)).toFixed(3)}"/>`
          }
          // 成功/失敗記號
          if (s.tone === 'ok' || s.tone === 'bad' || s.tone === 'warn') {
            const mp = lit ? kit.ease.outBack(kit.progress(local, 200, 500)) : 1
            const mk = s.tone === 'ok' ? 'M-13 0 L-4 10 L14 -10' : s.tone === 'bad' ? 'M-10 -10 L10 10 M10 -10 L-10 10' : 'M0 -12 V3 M0 12 V13'
            g += `<g transform="translate(${f(rxu - 4)} ${f(-ryu + 4)}) scale(${mp.toFixed(3)})"><circle r="30" fill="${COLOR[s.tone]}" stroke="#fff" stroke-width="5"/><path d="${mk}" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none"/></g>`
          }
          // 名稱、小字、badge
          const top = d.labelAt === 'top'
          if (opts.fit) {
            const tx = texts[d.id]
            let y = ryu + 12
            const line = (cls: string, text: string, h: number, extra = '') => {
              y += h
              g += `<text x="0" y="${f(y)}" text-anchor="middle" class="${cls}"${extra}>${kit.esc(text)}</text>`
            }
            for (const l of tx.label) line('am-label', l, 36)
            for (const l of tx.sub) line('am-sub', l, 32)
            const fill = s.tone === 'idle' || s.tone === 'dim' ? COLOR.on : COLOR[s.tone]
            for (const l of tx.status) line('am-status', l, 32, ` fill="${fill}" opacity="${(s.statusOp ?? 1).toFixed(3)}"`)
          } else if (flat) {
            const bwid = Math.max(90, [...s.badge].length * 20 + 40)
            const col = s.tone === 'bad' ? COLOR.bad : s.tone === 'ok' ? COLOR.ok : COLOR.on
            const ly = top ? -ryu - (s.sub ? 64 : 30) : ryu + 44
            g += `<text x="0" y="${f(ly)}" text-anchor="middle" class="am-label">${kit.esc(d.label)}</text>`
            if (s.sub) g += `<text x="0" y="${f(top ? -ryu - 28 : ryu + 80)}" text-anchor="middle" class="am-sub">${kit.esc(s.sub)}</text>`
            if (s.badge) {
              const by = top ? ly - 52 : -ryu - 34
              g += `<g transform="translate(0 ${f(by)})"><rect x="${f(-bwid / 2)}" y="-19" width="${f(bwid)}" height="38" rx="19" fill="${col}"/><text x="0" y="8" text-anchor="middle" class="am-badge">${kit.esc(s.badge)}</text></g>`
            }
          } else {
            const ly = top ? -ryu - 40 : ryu + 44
            g += `<text x="0" y="${f(ly)}" text-anchor="middle" class="am-label">${kit.esc(d.label)}</text>`
            if (s.sub) g += `<text x="0" y="${f(top ? ly - 26 : ly + 40)}" text-anchor="middle" class="am-sub">${kit.esc(s.sub)}</text>`
            if (s.badge) {
              const bwid = Math.max(90, [...s.badge].length * 22 + 40)
              const col = s.tone === 'bad' ? COLOR.bad : s.tone === 'ok' ? COLOR.ok : COLOR.on
              const by = top ? ly - (s.sub ? 80 : 70) : -ryu - 34
              g += `<g transform="translate(0 ${f(by)})"><rect x="${f(-bwid / 2)}" y="-22" width="${f(bwid)}" height="44" rx="22" fill="${col}"/><text x="0" y="9" text-anchor="middle" class="am-badge">${kit.esc(s.badge)}</text></g>`
            }
          }
          out.push(g + '</g>')
        }

        // 線旁的標籤:往右走的在線上方、往左走(回程)的在下方,來回兩則不會疊在一起
        for (const [key, el] of tagT) el.style.display = (st.tags ?? []).some((t) => t.key === key) ? '' : 'none'
        for (const t of st.tags ?? []) {
          const a = center(t.from)
          const b = center(t.to)
          const len = Math.hypot(b.x - a.x, b.y - a.y) || 1
          const nx = (b.y - a.y) / len
          const ny = -(b.x - a.x) / len
          const lines = wrap(t.label, 24, Math.max(200, textMax(t.from)))
          const w = Math.max(70, ...lines.map((l) => textW(l, 24))) + 32
          const h = lines.length * 30 + 12
          const flatRun = Math.abs(ny) > 0.7
          let x = (a.x + b.x) / 2 + (flatRun ? 0 : nx * (w / 2 + 24))
          let y = (a.y + b.y) / 2 + (!flatRun ? ny * 34 : ny < 0 ? -(radius(t.from)[1] + h / 2 + 12) : radius(t.from)[1] + Math.max(textHeight(t.from), textHeight(t.to)) + h / 2 + 8)
          x = kit.clamp(x, w / 2 + 8, Math.max(w / 2 + 8, WD - w / 2 - 8))
          y = kit.clamp(y, h / 2 + 8, Math.max(h / 2 + 8, HD - h / 2 - 8))
          const tone = t.tone === 'idle' ? 'on' : t.tone
          if (t.op > 0)
            out.push(
              `<g transform="translate(${f(x)} ${f(y)})" opacity="${t.op.toFixed(3)}"><rect x="${f(-w / 2)}" y="${f(-h / 2)}" width="${f(w)}" height="${f(h)}" rx="${f(Math.min(21, h / 2))}" fill="#fffdf8" stroke="${COLOR[tone]}" stroke-width="2.5"/>` +
                lines.map((l, i) => `<text x="0" y="${f(-h / 2 + 30 + i * 30)}" text-anchor="middle" class="am-link" fill="${COLOR[tone]}">${kit.esc(l)}</text>`).join('') +
                `</g>`,
            )
          const el = hitEl(tagT, t.key)
          el.dataset.tag = t.key
          el.style.display = ''
          kit.css(el, { left: `${f(ox + x * sc)}px`, top: `${f(oy + y * sc)}px`, width: `${f(w * sc)}px`, height: `${f(h * sc)}px` })
        }

        // 封包
        let packetOn = false
        if (sendKey && local < T.send) {
          const [a, b] = sendKey[0].split('>')
          const linkDef = linkDefs.find((l) => `${l.from}>${l.to}` === sendKey[0])!
          const g = sendKey[1] ? segOf(b, a) : segOf(a, b)
          const route: Pt[] = flat ? (sendKey[1] ? [...pathOf(linkDef)].reverse() : pathOf(linkDef)) : [{ x: g.x1, y: g.y1 }, { x: g.x2, y: g.y2 }]
          const blocked = st.links[sendKey[0]].blocked
          // 被擋住:停在牆前一小段(從哪一端出發,牆在折線上的位置不同)
          const wfs = flat ? wallFrac(pathOf(linkDef)) : 0.5
          const hitAt = (sendKey[1] ? 1 - wfs : wfs) * 0.86
          const payload = evStep!.payload ?? 'packet'
          const at = (p: number) => polyAt(route, p)
          let p = kit.ease.inOutCubic(kit.progress(local, T.fly[0], T.fly[1] - T.fly[0]))
          let op = Math.min(kit.progress(local, 0, 220), 1 - kit.progress(local, T.fly[1] + 100, 350))
          let sx = 1
          let col: PaintTone = evStep!.tone ?? 'on'
          let back = false
          if (blocked) {
            p = hitAt * kit.ease.inQuad(kit.progress(local, T.fly[0], T.hit - T.fly[0]))
            op = kit.progress(local, 0, 220)
            if (local >= T.hit) {
              back = true
              p = hitAt - 0.08 * kit.ease.outCubic(kit.progress(local, T.hit, 700))
              sx = 1 - 0.4 * Math.sin(Math.PI * Math.min(1, kit.progress(local, T.hit, 260)))
              col = 'bad'
              op = 1 - kit.progress(local, T.hit + 150, 600)
            }
          }
          if (op > 0) {
            packetOn = true
            const pos = at(p)
            const tail: string[] = []
            for (let i = 1; i <= 6; i++) {
              const q = at(Math.max(0, p - i * 0.022 * (back ? -1 : 1)))
              tail.push(`<circle cx="${f(q.x)}" cy="${f(q.y)}" r="${f(13 - i * 1.6)}" fill="${COLOR[col]}" opacity="${(op * (0.42 - i * 0.06)).toFixed(3)}"/>`)
            }
            let fx = ''
            if (back) {
              const bp = kit.progress(local, T.hit, 650)
              for (let i = 0; i < 9; i++) {
                const an = (i / 9) * Math.PI * 2
                const r0 = 26 + 70 * kit.ease.outCubic(bp)
                fx += `<line x1="${f(pos.x + Math.cos(an) * (r0 - 14))}" y1="${f(pos.y + Math.sin(an) * (r0 - 14))}" x2="${f(pos.x + Math.cos(an) * r0)}" y2="${f(pos.y + Math.sin(an) * r0)}" stroke="${COLOR.bad}" stroke-width="5" stroke-linecap="round" opacity="${(1 - bp).toFixed(3)}"/>`
              }
            }
            const label = evStep!.label ?? ''
            const lw = Math.max(70, [...label].length * 24 + 32)
            const tag = label
              ? `<g transform="translate(0 -56)"><rect x="${f(-lw / 2)}" y="-20" width="${f(lw)}" height="40" rx="20" fill="#fff" stroke="${COLOR[col]}" stroke-width="2.5"/><text x="0" y="8" text-anchor="middle" class="am-tag" fill="${COLOR[col]}">${kit.esc(label)}</text></g>`
              : ''
            out.push(`${tail.join('')}${fx}<g transform="translate(${f(pos.x)} ${f(pos.y)})" opacity="${op.toFixed(3)}"><g transform="scale(${sx.toFixed(3)} 1)">${flat ? flatPacketSvg(payload, col) : packetSvg(payload, col)}</g>${tag}</g>`)
            kit.css(packetT, { left: `${f(ox + pos.x * sc)}px`, top: `${f(oy + pos.y * sc)}px`, width: `${f(70 * sc)}px`, height: `${f(70 * sc)}px` })
          }
        }
        packetT.style.display = packetOn ? '' : 'none'
        out.push('</g>')
        kit.setIf(svg, 'html', out.join(''))
      },

      target(name: string): HTMLElement | null {
        if (name === 'window') return opts.log !== undefined ? root : board
        if (name === 'packet') return packetT.style.display === 'none' ? null : packetT
        if (name.startsWith('node:')) {
          const el = nodeT.get(name.slice(5))
          return el && el.style.display !== 'none' ? el : null
        }
        if (name.startsWith('tag:')) {
          const el = tagT.get(name.slice(4))
          return el && el.style.display !== 'none' ? el : null
        }
        if (name.startsWith('link:')) {
          const ref = name.slice(5)
          const [a, b] = ref.split('>')
          return linkT.get(ref) ?? linkT.get(`${b}>${a}`) ?? null
        }
        return null
      },
    }
  },
}

export default actor

// 開發時引擎的程式一改就整頁重新載入(見 ../index.ts 的說明)。
if (import.meta.hot) import.meta.hot.accept(() => location.reload())
