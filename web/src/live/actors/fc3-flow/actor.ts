// 演員 fc3-flow:流程圖解。幾個節點(瀏覽器、伺服器、資料庫、第三方服務…)之間有線,
// 一則訊息(請求、回應、金鑰、事件)沿著線從一個節點跑到另一個,抵達後在線旁留下標籤;可選的右側紀錄欄逐筆列出。
// 用來畫「資料怎麼在系統之間跑」:HTTP 請求與回應、登入流程、OAuth 轉址、金流的 webhook…
// 規格見 ../../README.md「演員」(2A.1)、「動作要是操作」(2A.4)、「init/apply」(2A.5)。
// 畫面是共用的架構圖(../arch-map/actor.ts 的 diagram);這裡只管流程圖的腳本介面與狀態。紀錄欄在直式時排到下方。
//
// props(登場設定,只描述起始狀態):
//   title   左上角的標題(選用)
//   nodes   節點:{ "<id>": { "label": "瀏覽器", "sub": "你的電腦", "icon": "browser", "x": 15, "y": 50 } }
//           x、y 是節點中心在畫面裡的位置(百分比,0–100;有紀錄欄時節點放在 x ≤ 68 的範圍)
//           icon:browser、server、db、phone、cloud、key、lock、user、file、card、mail、bank、id、shield、gear、
//                bell、chart、robot、store、receipt、globe、code、google(通用的「G」圓形標誌,不是商標)
//   links   一開始就畫好的線:[["browser", "server"], …]
//   log     有寫(例如 "請求紀錄")就在右側顯示紀錄欄,每次 send 多一列
//
// 動作(依序操作;節點不存在、重複新增時載入就報錯並指出第幾步):
//   { "send": ["browser", "server"], "label": "GET /api/menu", "tone": "req" }
//        一則訊息沿著線從第一個節點跑到第二個(沒有線會自動補一條),抵達後標籤留在線旁(同方向的下一則會取代它)。
//        tone:req(藍,預設)、ok(綠)、bad(紅)、warn(橘)、key(紫,金鑰/憑證)、data(青,資料)
//        "keep": false 抵達後不留標籤;"note": "…" 在紀錄欄那一列多一行說明
//   { "pulse": "server", "text": "查資料中…", "tone": "ok" }
//        節點亮一下(光圈擴散),節點下方的狀態文字換成 text(空字串清掉);tone 改節點外框顏色("none" 恢復)。
//        也可以同時帶 "label"、"sub"、"icon" 換掉節點的名稱、副標、圖示
//   { "spawn": "db", "label": "資料庫", "icon": "db", "x": 80, "y": 50, "sub": "Postgres", "link": "server" }
//        新增節點(彈出);link 選用:同時畫一條線連到那個節點
//   { "vanish": "db" }                    移除節點(淡出),連到它的線與標籤一起拿掉
//   { "wire": ["a", "b"] }                畫一條線(逐步畫出);"dashed": true 畫虛線;"cut": true 剪斷已有的線(變紅後消失)
//   { "tidy": true }                      清掉線旁的標籤與節點的狀態文字(換下一段說明前用)
//
// 目標(腳本裡寫成「演員代號:目標」):
//   window、node:<id>、tag:<from>><to>(例如 tag:browser>server,線旁的標籤)、packet(正在跑的訊息;沒在跑時量不到)、
//   log(紀錄欄)、log:last(最後一列)
import { kit } from '../../kit'
import { defineActor, type CommonStepFields } from '../../types'
import { diagram, type DiagramLinkDef, type DiagramNodeDef, type DiagramState, type DiagramTint, type DiagramView } from '../arch-map/actor'
import './actor.css'

type FlowKind = 'send' | 'pulse' | 'spawn' | 'vanish' | 'wire' | 'tidy'
type Tone = 'req' | 'ok' | 'bad' | 'warn' | 'key' | 'data' | 'none'
type FlowStep = CommonStepFields & {
  send?: [string, string]
  label?: string
  tone?: Tone
  keep?: boolean
  note?: string
  pulse?: string
  text?: string
  sub?: string
  icon?: string
  spawn?: string
  x?: number
  y?: number
  link?: string
  vanish?: string
  wire?: [string, string]
  dashed?: boolean
  cut?: boolean
  tidy?: boolean
}
interface FlowNode {
  label: string
  sub?: string
  icon?: string
  x: number
  y: number
  text?: string
  tone?: Tone
  /** 節點卡片底色:blue、green、amber、violet、rose、slate */
  tint?: string
}
interface FlowProps {
  title?: string
  /** 相容舊腳本:收下但畫面相同(統一用架構圖的 flat 風格) */
  look?: 'soft'
  nodes?: Record<string, FlowNode>
  links?: [string, string][]
  log?: string
}
interface Link {
  a: string
  b: string
  dashed: boolean
}
interface LogRow {
  from: string
  to: string
  label: string
  tone: Tone
  note?: string
}
interface FlowState {
  nodes: Record<string, FlowNode>
  order: string[]
  links: Link[]
  tags: Record<string, { label: string; tone: Tone }>
  log: LogRow[]
}
type FlowTarget = 'window' | 'packet' | 'log' | 'log:last' | `node:${string}` | `tag:${string}`

const KINDS: readonly FlowKind[] = ['send', 'pulse', 'spawn', 'vanish', 'wire', 'tidy']
const TONES: readonly Tone[] = ['req', 'ok', 'bad', 'warn', 'key', 'data', 'none']

const ICONS: Record<string, string> = {
  browser: '<rect x="5" y="9" width="38" height="30" rx="4"/><path d="M5 17h38"/><circle cx="10" cy="13" r="1.2"/><circle cx="14.5" cy="13" r="1.2"/>',
  server: '<rect x="9" y="6" width="30" height="14" rx="3"/><rect x="9" y="26" width="30" height="14" rx="3"/><path d="M15 13h2M15 33h2M27 13h6M27 33h6"/>',
  db: '<ellipse cx="24" cy="11" rx="14" ry="5"/><path d="M10 11v26c0 2.8 6.3 5 14 5s14-2.2 14-5V11"/><path d="M10 20c0 2.8 6.3 5 14 5s14-2.2 14-5M10 29c0 2.8 6.3 5 14 5s14-2.2 14-5"/>',
  phone: '<rect x="14" y="5" width="20" height="38" rx="4"/><path d="M21 37h6"/>',
  cloud: '<path d="M14 36h21a8 8 0 0 0 0-16 11 11 0 0 0-21-2 9 9 0 0 0 0 18z"/>',
  key: '<circle cx="16" cy="24" r="8"/><path d="M24 24h18M36 24v6M41 24v5"/>',
  lock: '<rect x="11" y="21" width="26" height="20" rx="3"/><path d="M16 21v-6a8 8 0 0 1 16 0v6"/><path d="M24 29v5"/>',
  user: '<circle cx="24" cy="16" r="8"/><path d="M8 42c2-9 9-13 16-13s14 4 16 13"/>',
  file: '<path d="M12 5h17l9 9v29H12z"/><path d="M29 5v9h9M17 24h14M17 31h14"/>',
  card: '<rect x="5" y="11" width="38" height="26" rx="4"/><path d="M5 19h38M11 30h8"/>',
  mail: '<rect x="6" y="11" width="36" height="26" rx="3"/><path d="M6 13l18 13 18-13"/>',
  bank: '<path d="M6 18L24 7l18 11z"/><path d="M10 20v15M19 20v15M29 20v15M38 20v15M6 39h36"/>',
  id: '<rect x="5" y="10" width="38" height="28" rx="4"/><circle cx="17" cy="22" r="5"/><path d="M10 33c1-4 4-6 7-6s6 2 7 6M28 19h10M28 26h8"/>',
  shield: '<path d="M24 5l16 6v11c0 10-7 17-16 21C15 39 8 32 8 22V11z"/><path d="M17 24l5 5 9-10"/>',
  gear: '<circle cx="24" cy="24" r="6"/><path d="M24 6v6M24 36v6M6 24h6M36 24h6M11 11l4 4M33 33l4 4M37 11l-4 4M15 33l-4 4"/>',
  bell: '<path d="M12 34V22a12 12 0 0 1 24 0v12l3 4H9z"/><path d="M20 41a4 4 0 0 0 8 0"/>',
  chart: '<path d="M7 41h34"/><rect x="11" y="25" width="6" height="14"/><rect x="21" y="15" width="6" height="24"/><rect x="31" y="20" width="6" height="19"/>',
  robot: '<rect x="9" y="15" width="30" height="22" rx="5"/><circle cx="18" cy="26" r="3"/><circle cx="30" cy="26" r="3"/><path d="M24 8v7M5 24v6M43 24v6"/>',
  store: '<path d="M7 18l4-10h26l4 10z"/><path d="M9 18v22h30V18M20 40V29h8v11"/>',
  receipt: '<path d="M11 5h26v38l-4-3-4 3-5-3-5 3-4-3-4 3z"/><path d="M17 15h14M17 22h14M17 29h9"/>',
  globe: '<circle cx="24" cy="24" r="17"/><path d="M7 24h34M24 7c-6 6-6 28 0 34M24 7c6 6 6 28 0 34"/>',
  code: '<rect x="5" y="9" width="38" height="30" rx="4"/><path d="M12 19l6 5-6 5M22 30h12"/>',
  google: '<circle cx="24" cy="24" r="17"/><path d="M33 22H24v5h5a6 6 0 1 1-2-7" stroke-width="3.4"/>',
}

type Ev = { kind: string; step: FlowStep; local: number; dur: number; p: number }

const tagKey = (a: string, b: string): string => `${a}>${b}`
const hasLink = (links: Link[], a: string, b: string): boolean => links.some((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a))
const toneOf = (t: unknown, dflt: Tone): Tone => {
  if (t === undefined) return dflt
  if (!TONES.includes(t as Tone)) throw new Error(`tone 只能是 ${TONES.join('、')}(收到「${String(t)}」)`)
  return t as Tone
}

const actor = defineActor<FlowKind, FlowStep, FlowProps, FlowState, FlowTarget>({
  name: 'fc3-flow',
  kinds: KINDS,
  parts: { title: '.fl-title', log: '.fl-log' },

  init(props) {
    const nodes: Record<string, FlowNode> = {}
    for (const [id, n] of Object.entries(props.nodes ?? {})) {
      if (!n || typeof n.label !== 'string') throw new Error(`fc3-flow 的節點「${id}」要有 label`)
      if (typeof n.x !== 'number' || typeof n.y !== 'number') throw new Error(`fc3-flow 的節點「${id}」要有 x、y(百分比)`)
      if (n.icon && !ICONS[n.icon]) throw new Error(`fc3-flow 沒有圖示「${n.icon}」(有:${Object.keys(ICONS).join('、')})`)
      nodes[id] = { ...n }
    }
    const links: Link[] = []
    for (const [a, b] of props.links ?? []) {
      if (!nodes[a] || !nodes[b]) throw new Error(`fc3-flow 的 links 指向不存在的節點「${nodes[a] ? b : a}」`)
      links.push({ a, b, dashed: false })
    }
    return { nodes, order: Object.keys(nodes), links, tags: {}, log: [] }
  },

  apply(st, kind, s) {
    const need = (id: unknown, what: string): string => {
      if (typeof id !== 'string' || !st.nodes[id]) throw new Error(`${what}:找不到節點「${String(id)}」(有:${st.order.join('、')})`)
      return id
    }
    switch (kind) {
      case 'send': {
        if (!Array.isArray(s.send) || s.send.length !== 2) throw new Error('send 要寫 ["起點", "終點"]')
        const a = need(s.send[0], 'send')
        const b = need(s.send[1], 'send')
        if (a === b) throw new Error(`send:起點和終點不能是同一個節點「${a}」(要標示節點自己的變化用 pulse)`)
        const tone = toneOf(s.tone, 'req')
        const label = s.label ?? ''
        const links = hasLink(st.links, a, b) ? st.links : [...st.links, { a, b, dashed: false }]
        const tags = { ...st.tags }
        if (s.keep !== false && label) tags[tagKey(a, b)] = { label, tone }
        const log = [...st.log, { from: a, to: b, label, tone, ...(s.note ? { note: s.note } : {}) }]
        return { ...st, links, tags, log }
      }
      case 'pulse': {
        const id = need(s.pulse, 'pulse')
        if (s.icon && !ICONS[s.icon]) throw new Error(`pulse:沒有圖示「${s.icon}」`)
        const n = { ...st.nodes[id] }
        if (s.text !== undefined) n.text = s.text
        if (s.tone !== undefined) n.tone = toneOf(s.tone, 'none')
        if (s.label !== undefined) n.label = s.label
        if (s.sub !== undefined) n.sub = s.sub
        if (s.icon !== undefined) n.icon = s.icon
        return { ...st, nodes: { ...st.nodes, [id]: n } }
      }
      case 'spawn': {
        const id = s.spawn
        if (typeof id !== 'string' || !id) throw new Error('spawn 要寫節點代號')
        if (st.nodes[id]) throw new Error(`spawn:節點「${id}」已經存在`)
        if (typeof s.label !== 'string' || typeof s.x !== 'number' || typeof s.y !== 'number') throw new Error(`spawn「${id}」要有 label、x、y`)
        if (s.icon && !ICONS[s.icon]) throw new Error(`spawn:沒有圖示「${s.icon}」`)
        const n: FlowNode = { label: s.label, x: s.x, y: s.y, ...(s.sub ? { sub: s.sub } : {}), ...(s.icon ? { icon: s.icon } : {}), ...(s.tone ? { tone: toneOf(s.tone, 'none') } : {}) }
        const nodes = { ...st.nodes, [id]: n }
        let links = st.links
        if (s.link !== undefined) {
          need(s.link, 'spawn 的 link')
          links = [...links, { a: s.link, b: id, dashed: false }]
        }
        return { ...st, nodes, order: [...st.order, id], links }
      }
      case 'vanish': {
        const id = need(s.vanish, 'vanish')
        const nodes = { ...st.nodes }
        delete nodes[id]
        const tags = Object.fromEntries(Object.entries(st.tags).filter(([k]) => !k.split('>').includes(id)))
        return { ...st, nodes, order: st.order.filter((x) => x !== id), links: st.links.filter((l) => l.a !== id && l.b !== id), tags }
      }
      case 'wire': {
        if (!Array.isArray(s.wire) || s.wire.length !== 2) throw new Error('wire 要寫 ["a", "b"]')
        const a = need(s.wire[0], 'wire')
        const b = need(s.wire[1], 'wire')
        if (s.cut) {
          if (!hasLink(st.links, a, b)) throw new Error(`wire cut:「${a}」和「${b}」之間沒有線`)
          const tags = { ...st.tags }
          delete tags[tagKey(a, b)]
          delete tags[tagKey(b, a)]
          return { ...st, links: st.links.filter((l) => !((l.a === a && l.b === b) || (l.a === b && l.b === a))), tags }
        }
        if (hasLink(st.links, a, b)) throw new Error(`wire:「${a}」和「${b}」之間已經有線`)
        return { ...st, links: [...st.links, { a, b, dashed: !!s.dashed }] }
      }
      case 'tidy': {
        const nodes = Object.fromEntries(Object.entries(st.nodes).map(([k, n]) => [k, { ...n, text: undefined }]))
        return { ...st, nodes, tags: {} }
      }
    }
    return st
  },

  duration(kind, step) {
    if (kind === 'send') return 1900
    if (kind === 'pulse') return 1300
    if (kind === 'spawn') return 900
    if (kind === 'vanish') return 700
    if (kind === 'wire') return step.cut ? 1100 : 900
    return 500
  },

  mount(root, props) {
    root.classList.add('A-fc3-flow')
    // 畫面是共用的架構圖(flat 卡片),這裡只把流程圖的狀態與動作換成它看得懂的樣子
    const map = diagram.mount(
      root,
      { title: props.title, look: 'flat', minScale: 0.46, maxScale: 0.72, maxWidth: 1200, maxHeight: 720 },
      { arrows: false, fit: true, log: props.log || undefined, titleClass: 'fl-title', logClass: 'fl-log' },
    )
    const rows = map.rows

    return {
      render(frame, ms) {
        const view = frame.view
        if (!view) return
        const ev = (view.ev && KINDS.includes(view.ev.kind as FlowKind) ? view.ev : null) as Ev | null
        const hiding = view.ev?.kind === 'hide'
        const cur = hiding ? view.prev : view.state
        const prev = view.prev
        map.render({ view: diagramView(ev, prev, cur) }, ms)

        // 紀錄欄(剪線、移除節點時不增列,畫目前的即可)
        if (rows) {
          const name = (id: string): string => cur.nodes[id]?.label ?? prev.nodes[id]?.label ?? id
          kit.setIf(
            rows,
            'html',
            cur.log
              .map(
                (r, i) =>
                  `<div class="am-row" data-tone="${r.tone}" data-i="${i}"><span class="n">${i + 1}</span><div><div class="who">${kit.esc(name(r.from))} → ${kit.esc(name(r.to))}</div><div class="what">${kit.esc(r.label)}</div>${r.note ? `<div class="note">${kit.esc(r.note)}</div>` : ''}</div></div>`,
              )
              .join(''),
          )
          const all = [...rows.children] as HTMLElement[]
          all.forEach((el, i) => {
            const isNew = ev?.kind === 'send' && i === cur.log.length - 1
            kit.css(el, kit.enter(isNew ? kit.progress(ev!.local, 200, 400) : 1, { dist: '0.6em' }))
          })
          // 太多列時貼齊底部
          const over = rows.scrollHeight - rows.clientHeight
          if (over > 0 && Math.abs(rows.scrollTop - over) > 0.5) rows.scrollTop = over
        }
      },

      target(name) {
        if (name === 'log') return root.querySelector<HTMLElement>('.fl-log')
        if (name === 'log:last') return (rows?.lastElementChild as HTMLElement | null) ?? null
        if (name === 'window' || name === 'packet' || name.startsWith('node:') || name.startsWith('tag:')) return map.target(name)
        return null
      },
    }
  },
})

/** 流程圖的節點底色名稱 → 架構圖卡片底色;沒寫就照圖示給 */
const TINT: Record<string, DiagramTint> = { blue: 'blue', green: 'green', amber: 'amber', violet: 'purple', rose: 'rose', slate: 'gray' }
const tintOf = (n: FlowNode): DiagramTint => TINT[n.tint ?? ''] ?? (n.icon === 'phone' ? 'amber' : n.icon === 'server' || n.icon === 'db' || n.icon === 'cloud' ? 'green' : 'blue')
const paint = (t: Tone | undefined) => (!t || t === 'none' ? 'idle' : t)

/** 把「動作前、動作後、進行到哪」換成架構圖的一格:節點與線取兩邊的聯集,出現與消失由 shown 的差異表現 */
function diagramView(ev: Ev | null, prev: FlowState, cur: FlowState): DiagramView {
  const s = ev?.step
  const local = ev?.local ?? Infinity
  const ids = [...cur.order, ...prev.order.filter((id) => !cur.nodes[id])]
  const pairs = [...cur.links, ...prev.links.filter((l) => !hasLink(cur.links, l.a, l.b))]
  const defs = ids.map((id): DiagramNodeDef => {
    const n = cur.nodes[id] ?? prev.nodes[id]
    return { id, label: n.label, art: 'computer', x: n.x, y: n.y, tint: tintOf(n) }
  })
  const linkDefs = pairs.map((l): DiagramLinkDef => ({ from: l.a, to: l.b, route: 'line' }))

  const side = (st: FlowState, now: boolean): DiagramState => ({
    zones: {},
    defs,
    linkDefs,
    nodes: Object.fromEntries(
      ids.map((id) => {
        const n = st.nodes[id] ?? (cur.nodes[id] ?? prev.nodes[id])
        const changing = now && ev?.kind === 'pulse' && s?.pulse === id && s.text !== undefined
        return [id, {
          shown: !!st.nodes[id], tone: paint(n.tone), badge: '', sub: n.sub ?? '', screen: '', mode: 'blank' as const,
          label: n.label, icon: n.icon ? ICONS[n.icon] : '', status: n.text ?? '', statusOp: changing ? kit.progress(local, 200, 400) : 1,
        }]
      }),
    ),
    links: Object.fromEntries(
      pairs.map((l) => {
        const is = (pair: readonly string[] | undefined) => !!pair && ((pair[0] === l.a && pair[1] === l.b) || (pair[0] === l.b && pair[1] === l.a))
        let draw: number | undefined
        if (ev?.kind === 'wire' && !s?.cut && is(s?.wire)) draw = kit.ease.outCubic(kit.progress(local, 0, 800))
        if (ev?.kind === 'send' && !hasLink(prev.links, l.a, l.b) && is(s?.send)) draw = kit.progress(local, 0, 400)
        if (ev?.kind === 'spawn' && l.b === s?.spawn) draw = kit.progress(local, 300, 500)
        return [tagKey(l.a, l.b), { shown: hasLink(st.links, l.a, l.b), blocked: false, label: '', dashed: l.dashed, cut: ev?.kind === 'wire' && !!s?.cut && is(s.wire), draw }]
      }),
    ),
  })

  // 線旁的標籤:送達之後才出現;連到被移除節點的跟著淡出
  const tags: NonNullable<DiagramState['tags']> = []
  const gone = ev?.kind === 'vanish' ? s!.vanish : undefined
  const all = gone ? { ...prev.tags, ...cur.tags } : cur.tags
  for (const [key, t] of Object.entries(all)) {
    const [from, to] = key.split('>')
    if (!ids.includes(from) || !ids.includes(to)) continue
    let op = 1
    if (ev?.kind === 'send' && s?.send && tagKey(s.send[0], s.send[1]) === key) op = kit.progress(local, ev.dur * 0.7, 300)
    if (gone && (from === gone || to === gone)) op = 1 - kit.progress(local, 0, 400)
    tags.push({ key, from, to, label: t.label, tone: paint(t.tone), op })
  }

  // 架構圖的動作時間是固定毫秒;腳本用 ms 拉長或縮短時,照比例換算
  const scaled = (dflt: number) => (ev && ev.dur > 0 ? (local * dflt) / ev.dur : local)
  let mapped: DiagramView['ev'] = null
  switch (ev?.kind) {
    case 'send':
      mapped = { kind: 'send', step: { send: tagKey(s!.send![0], s!.send![1]), label: s!.label ?? '', tone: s!.tone === 'none' ? 'idle' : (s!.tone ?? 'req') }, local: scaled(1900) }
      break
    case 'pulse':
      mapped = { kind: 'light', step: { light: s!.pulse }, local: scaled(1300) }
      break
    case 'spawn':
      mapped = { kind: 'appear', step: { appear: s!.spawn }, local: scaled(900) }
      break
    case 'vanish':
      mapped = { kind: 'fade', step: { fade: s!.vanish }, local: scaled(700) }
      break
    case 'wire':
      // 剪線:先紅 500ms 再淡出
      if (s!.cut) mapped = { kind: 'fade', step: { fade: pairs.filter((l) => !hasLink(cur.links, l.a, l.b)).map((l) => tagKey(l.a, l.b)) }, local: Math.max(0, scaled(1100) - 500) }
      break
  }
  const now = side(cur, true)
  now.tags = tags
  return { ev: mapped, state: now, prev: side(prev, false) }
}

export default actor

// 開發時引擎的程式一改就整頁重新載入(見 ../index.ts 的說明)。
if (import.meta.hot) import.meta.hot.accept(() => location.reload())
