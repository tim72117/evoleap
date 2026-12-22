// 演員 meet-call:Google Meet 通話視窗(獨立的瀏覽器視窗,不是 Claude 桌面視窗的一部分):meet.google.com 位址列、
// 參與者畫面(Claude 是橘色團塊、其他人是首字圓形)、說話者高亮外框、參與者面板、底部工具列。
// 規格見 INTERFACE.md。只畫自己;人名、會議名稱由腳本 props 帶入,預設是虛構的小明、小美、週會。
//
// props:title、time、url、me、people([{name, role?, claude?}])、lang(zh-TW|en)
// 動作:
//   { "speaker": "小美" | null }    誰在說話(亮外框、面板裡的麥克風跳動);null 沒人說話
//   { "roster": true | false }      開關參與者面板
//   { "claude": "idle"|"hear"|"think" }  Claude 團塊:靜止微呼吸 / 聽到聲音(微放大+聲波)/ 思考中(慢轉+變形)
// 呼吸燈:說話者頭像外圍的光暈,亮度與大小跟著 frame.voiceLevel(語音音量)。
// 目標:window、grid、tile:名稱、roster、bar
import { kit } from '../../kit'
import { defineActor, type CommonStepFields } from '../../types'
import './actor.css'
import { icon } from './icons'

type Kind = 'speaker' | 'roster' | 'claude'
export type ClaudeMode = 'idle' | 'hear' | 'think'
const CLAUDE_MODES: readonly ClaudeMode[] = ['idle', 'hear', 'think']
type Step = CommonStepFields & { speaker?: string | null; roster?: boolean; claude?: ClaudeMode }
export interface Person { name: string; role?: 'host' | 'guest'; claude?: boolean }
interface Props { title?: string; time?: string; url?: string; me?: string; people?: Person[]; lang?: string }
interface State { speaker: string | null; roster: boolean; claude: ClaudeMode; names: string[] }
type Target = 'window' | 'grid' | 'roster' | 'bar' | `tile:${string}`

const KINDS: readonly Kind[] = ['speaker', 'roster', 'claude']
/** 說話者呼吸燈:只在「角色台詞」(角色自己的聲音)念出來時亮,亮度與大小跟著音量(0..1);旁白、沒有台詞、台詞沒有音量資料(null)時完全不亮,只剩說話者的外框高亮 */
export function glowLevel(level: number | null, reduced = false): { lv: number; scale: number } {
  const lv = level == null ? 0 : Math.max(0, Math.min(1, level))
  return { lv, scale: reduced ? 1 : 1 + 0.45 * lv }
}
const CLAUDE_MS = 600
export const DEFAULT_PEOPLE: Person[] = [{ name: '小明', role: 'host' }, { name: 'Claude', claude: true, role: 'guest' }, { name: '小美' }]
interface Text { you: string; host: string; guest: string; people: string; muteAll: string; add: string; search: string; inMeeting: string; collab: string }
const TEXT: Record<string, Text> = {
  'zh-TW': { you: '你', host: '會議主辦人', guest: '訪客', people: '參與者', muteAll: '全部設為靜音', add: '新增成員', search: '搜尋使用者', inMeeting: '會議中', collab: '協作者' },
  en: { you: 'You', host: 'Meeting host', guest: 'Guest', people: 'People', muteAll: 'Mute all', add: 'Add people', search: 'Search for people', inMeeting: 'In the meeting', collab: 'Collaborators' },
}
const textOf = (lang?: string): Text => {
  const t = TEXT[lang ?? 'zh-TW']
  if (!t) throw new Error(`meet-call 沒有「${lang}」的介面文字(有:${Object.keys(TEXT).join('、')})`)
  return t
}
const peopleOf = (props: Props): Person[] => (props.people?.length ? props.people : DEFAULT_PEOPLE)

const esc = kit.esc
/** 說話中的聲音長條(面板裡麥克風位置) */
const WAVE = '<svg class="mc-ic" viewBox="0 0 16 12" width="1em" height="0.8em" aria-hidden="true" focusable="false"><path d="M3 4.5v3M6 2.5v7M9 1v10M12 3.5v5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" fill="none"/></svg>'
const PALETTE = ['#7a4fd0', '#2f8f6b', '#c06a2b', '#3a7bd5', '#b4457a']
const colorOf = (name: string): string => PALETTE[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % PALETTE.length]
const initial = (name: string): string => [...name][0] ?? '?'
const BLOB = '<svg class="mc-blob" viewBox="0 0 100 100" aria-hidden="true"><path d="M20 42C18 14 52 4 72 18c20 14 20 44 8 62-12 20-42 24-58 10C8 80 22 66 20 42Z" fill="#e2704f"/></svg>'
const avatar = (p: Person): string =>
  p.claude ? '<span class="mc-av claude" aria-hidden="true">C</span>' : `<span class="mc-av" style="background:${colorOf(p.name)}" aria-hidden="true">${esc(initial(p.name))}</span>`

/** 把 src 的結構與屬性套到 dst(就地更新,沒變的節點保留):Claude 團塊的 CSS 動畫跨更新不重來。style 與 data-run 由演員自己管,不覆蓋 */
export function patchDom(dst: Element, src: Element): void {
  for (const a of [...dst.attributes]) if (a.name !== 'style' && a.name !== 'data-run' && !src.hasAttribute(a.name)) dst.removeAttribute(a.name)
  for (const a of [...src.attributes]) {
    if (a.name === 'data-run') continue
    if (dst.getAttribute(a.name) !== a.value) dst.setAttribute(a.name, a.value)
  }
  const d = [...dst.childNodes]
  const s = [...src.childNodes]
  s.forEach((sn, i) => {
    const dn = d[i]
    if (!dn) dst.appendChild(sn.cloneNode(true))
    else if (dn.nodeType !== sn.nodeType || dn.nodeName !== sn.nodeName) dn.replaceWith(sn.cloneNode(true))
    else if (sn.nodeType === 1) patchDom(dn as Element, sn as Element)
    else if (dn.textContent !== sn.textContent) dn.textContent = sn.textContent
  })
  for (const dn of d.slice(s.length)) dn.remove()
}

/** 整個畫面的 HTML(依說話者與面板開關) */
export function callHtml(props: Props, st: Pick<State, 'speaker' | 'roster' | 'claude'>): string {
  const t = textOf(props.lang)
  const people = peopleOf(props)
  const me = props.me ?? people[0].name
  const tag = (p: Person): string => `${esc(p.name)}${p.name === me ? ` (${esc(t.you)})` : ''}`
  const role = (p: Person): string => (p.role === 'host' ? t.host : p.role === 'guest' || p.claude ? t.guest : '')
  const tiles = people
    .map((p) => {
      const on = st.speaker === p.name
      const face = p.claude ? `<span class="mc-wave" aria-hidden="true"></span>${BLOB}` : `<span class="mc-face" style="background:${colorOf(p.name)};--glow:${colorOf(p.name)}">${esc(initial(p.name))}</span>`
      const glow = `<span class="mc-glow" style="--glow:${p.claude ? '#e2704f' : colorOf(p.name)}" aria-hidden="true"></span>`
      return `<div class="mc-tile${on ? ' speaking' : ''}${p.claude ? ' claude' : ''}"${p.claude ? ` data-claude="${st.claude}"` : ''} data-person="${esc(p.name)}" role="group" aria-label="${esc(p.name)}${on ? ' ▶' : ''}">${glow}${p.claude ? `<span class="mc-muted" aria-hidden="true">${icon('micoff', 1)}</span>` : ''}${face}<span class="mc-name">${tag(p)}</span></div>`
    })
    .join('')
  const rows = people
    .map((p) => `<div class="mc-prow">${avatar(p)}<span class="mc-pn">${tag(p)}<small>${esc(role(p))}</small></span><span class="mc-pm${st.speaker === p.name ? ' on' : ''}" aria-hidden="true">${st.speaker === p.name ? WAVE : icon('more', 1)}</span></div>`)
    .join('')
  const roster = `<aside class="mc-roster" aria-label="${esc(t.people)}"><div class="mc-rh"><b>${esc(t.people)}</b><span aria-hidden="true">${icon('close', 1.1)}</span></div><div class="mc-rbtns"><span class="mc-pill">${esc(t.muteAll)}</span><span class="mc-pill">${esc(t.add)}</span></div><div class="mc-search">${esc(t.search)}</div><div class="mc-rsec">${esc(t.inMeeting)}</div><div class="mc-rbox"><div class="mc-rbt"><span>${esc(t.collab)}</span><span>${people.length}</span></div>${rows}</div></aside>`
  return `<div class="mc-url" aria-hidden="true"><span>${esc(props.url ?? 'meet.google.com')}</span></div><div class="mc-mh"><span>${esc(props.time ?? '下午5:50')} &nbsp;|&nbsp; ${esc(props.title ?? '週會')}</span><span class="mc-count">${people.length}</span></div><div class="mc-main"><div class="mc-grid" data-n="${people.length}">${tiles}</div>${st.roster ? roster : ''}</div><div class="mc-bar" aria-hidden="true"><span>${icon('more', 1.1)}</span><span>${icon('mic', 1.1)}</span><span class="red">${icon('videooff', 1.1)}</span><span>${icon('present', 1.1)}</span><span>${icon('smile', 1.1)}</span><span>${icon('caption', 1.1)}</span><span>${icon('hand', 1.1)}</span><span>${icon('kebab', 1.1)}</span><span class="hang">${icon('hangup', 1.2)}</span></div>`
}

const actor = defineActor<Kind, Step, Props, State, Target>({
  name: 'meet-call',
  kinds: KINDS,
  parts: { bar: '.mc-bar', roster: '.mc-roster' },

  init(props) {
    textOf(props.lang)
    return { speaker: null, roster: false, claude: 'idle' as ClaudeMode, names: peopleOf(props).map((p) => p.name) }
  },

  apply(st, kind, s) {
    if (kind === 'claude') {
      if (!CLAUDE_MODES.includes(s.claude as ClaudeMode)) throw new Error(`claude 要是 ${CLAUDE_MODES.join('、')} 其中一個`)
      return { ...st, claude: s.claude as ClaudeMode }
    }
    if (kind === 'speaker') {
      const who = s.speaker ?? null
      if (who !== null && !st.names.includes(who)) throw new Error(`speaker「${String(who)}」不在參與者裡(有:${st.names.join('、')};人名用 props.people 設定)`)
      return { ...st, speaker: who }
    }
    if (typeof s.roster !== 'boolean') throw new Error('roster 要是 true 或 false')
    return { ...st, roster: s.roster }
  },

  duration(kind) {
    return kind === 'claude' ? CLAUDE_MS : 300
  },

  mount(root, props) {
    root.classList.add('A-meet-call')
    root.innerHTML = '<div class="mc-win"></div>'
    const win = root.querySelector<HTMLElement>('.mc-win')!
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    let lastHtml = ''
    let holdTimer = 0
    return {
      render(frame) {
        const view = frame.view
        if (!view) return
        const st = view.ev?.kind === 'hide' ? view.prev : view.state
        const html = callHtml(props, st)
        if (html !== lastHtml) {
          lastHtml = html
          const tpl = document.createElement('template')
          tpl.innerHTML = html
          const holder = document.createElement('div')
          holder.className = win.className
          holder.append(tpl.content)
          patchDom(win, holder)
        }
        // 呼吸燈:只有說話者亮(其他格 --lv 為 0,CSS 的透明度轉場讓舊燈淡出)
        const g = glowLevel(frame.voiceLevel ?? null, reduced)
        for (const tile of win.querySelectorAll<HTMLElement>('[data-person]')) {
          const on = tile.classList.contains('speaking')
          tile.style.setProperty('--lv', on ? g.lv.toFixed(3) : '0')
          tile.style.setProperty('--gs', on ? g.scale.toFixed(3) : '1')
        }
        // Claude 團塊扭動:想事情或說話時轉;結束後再撐 0.5 秒才暫停(think→idle→speaking 之間不停頓),暫停時停在當下的角度
        const ct = win.querySelector<HTMLElement>('.mc-tile.claude')
        if (ct) {
          const active = ct.dataset.claude === 'think' || ct.classList.contains('speaking')
          if (active) {
            window.clearTimeout(holdTimer)
            holdTimer = 0
            ct.dataset.run = 'on'
          } else if (ct.dataset.run === 'on' && !holdTimer) {
            holdTimer = window.setTimeout(() => {
              holdTimer = 0
              if (ct.isConnected && ct.dataset.claude !== 'think' && !ct.classList.contains('speaking')) delete ct.dataset.run
            }, 500)
          }
        }
      },
      target(name) {
        if (name === 'window') return win
        if (name === 'grid') return win.querySelector<HTMLElement>('.mc-grid')
        if (name === 'roster') return win.querySelector<HTMLElement>('.mc-roster')
        if (name === 'bar') return win.querySelector<HTMLElement>('.mc-bar')
        const m = /^tile:(.+)$/.exec(name)
        return m ? [...win.querySelectorAll<HTMLElement>('[data-person]')].find((x) => x.dataset.person === m[1]) ?? null : null
      },
    }
  },
})

export default actor
