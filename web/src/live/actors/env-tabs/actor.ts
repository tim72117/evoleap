// 演員 env-tabs:上面一排分頁(例如本機／正式環境),每個分頁是一個 claude-desktop(card,可以帶 props.try 讓學員接手),
// 也可以是 terminal(只展示:分頁寫 "view": "terminal",動作 type、print、secret、clear、restart,同 fc1-terminal,步驟要寫 env),
// 也可以是 browser(card,學員直接捲動、點網頁):分頁寫 "view": "browser",帶 site、width、url。
// 當一般網頁演(page + selfPress):由瀏覽器排版,不放在縮放的舞台畫布裡;分頁隨時可以點。
//
// props:
//   tabs   [{ "id": "local", "label": "本機", …claude-desktop 的 props(title、folder、branch、mode、cps、try…;不用寫 look,固定 card) },
//           { "id": "web", "label": "公開網址", "view": "browser", "site": "gh404", "url": "https://…" }]
//
// 動作:claude-desktop 的全部動作(user、thinking、say、tool、edit、todos、ask、choose、mode…),browser 的全部動作(site、width、scroll、go、click、fill、reload),每一步都要加 "env": 分頁代號(演的時候會自動切到那個分頁),加上
//   { "pane": "分頁代號" }   切換分頁(不演任何東西)
// 目標:window、tabs、tab:<分頁代號>,其他(composer、say、tool、ask、option:N…)是目前看得到的分頁裡 claude-desktop 的目標
import { defineActor, type ActorFrame } from '../../types'
import claudeDesktop, { type ClaudeKind, type ClaudeStep } from '../claude-desktop/actor'
import { kit } from '../../kit'
import browser, { type BrowserKind, type BrowserState } from '../browser/actor'
import terminal from '../fc1-terminal/actor'
import { checkTabs, envOf, pressSteps, viewOf, type TabDef } from './plan'
import './actor.css'

type TermKind = (typeof terminal.kinds)[number]
type Kind = ClaudeKind | BrowserKind | TermKind | 'pane'
type Step = Record<string, unknown> & { env?: string; pane?: string }
export interface EnvTabsProps {
  tabs: TabDef[]
}
type Check = ReturnType<NonNullable<typeof claudeDesktop.init>>
/** 一個分頁:claude-desktop 的檢查狀態,加上到目前為止演過的步驟(畫面照這份清單畫,所以拖時間軸、接手後回來都對得上) */
export interface TabState {
  check?: Check
  steps: ClaudeStep[]
  /** 網頁分頁:目前的網頁狀態,和上一步之前的(browser 演動作時要用前後兩個) */
  web?: BrowserState
  prevWeb?: BrowserState
  /** 終端機分頁(只展示):終端機的狀態,和上一步之前的 */
  term?: ReturnType<NonNullable<typeof terminal.init>>
  prevTerm?: ReturnType<NonNullable<typeof terminal.init>>
}
export interface EnvTabsState {
  pane: string
  paneSeq: number
  tabs: Record<string, TabState>
}

const CLAUDE_KINDS = claudeDesktop.kinds as readonly ClaudeKind[]
const WEB_KINDS = browser.kinds as readonly BrowserKind[]
const TERM_KINDS = terminal.kinds as readonly TermKind[]
const KINDS: readonly Kind[] = [...CLAUDE_KINDS, ...WEB_KINDS, ...TERM_KINDS, 'pane']
const kindOf = (step: Step): Kind | undefined =>
  ((CLAUDE_KINDS as readonly string[]).find((k) => k in step) ?? (WEB_KINDS as readonly string[]).find((k) => k in step) ?? (TERM_KINDS as readonly string[]).find((k) => k in step)) as Kind | undefined ?? ('pane' in step ? 'pane' : undefined)
const isTerm = (kind: string): boolean => (TERM_KINDS as readonly string[]).includes(kind)
/** 這個分頁的 claude-desktop 或 browser 的 props:拿掉分頁自己的 id、label、view,固定 card */
const tabProps = (t: TabDef): Record<string, unknown> => {
  const { id: _id, label: _label, view: _view, ...rest } = t
  void _id
  void _label
  void _view
  return { ...rest, look: 'card' }
}
const strip = (step: Step): ClaudeStep => {
  const { env: _env, ...rest } = step
  void _env
  return rest as unknown as ClaudeStep
}

const actor = defineActor<Kind, Step, EnvTabsProps, EnvTabsState, string>({
  name: 'env-tabs',
  kinds: KINDS,
  page: true,
  bare: true,
  selfPress: true,

  // 切分頁只是看,不停影片;其他照 claude-desktop(學員自己點的 AI 操作由它自己處理)
  interrupts: (step) => kindOf(step) !== 'pane',

  init(props) {
    const tabs = checkTabs(props.tabs)
    return {
      pane: tabs[0].id,
      paneSeq: 0,
      tabs: Object.fromEntries(
        tabs.map((t) => [t.id, viewOf(t) === 'terminal' ? { term: terminal.init!(tabProps(t) as never), steps: [] } : viewOf(t) === 'browser' ? { web: browser.init!(tabProps(t) as never), steps: [] } : { check: claudeDesktop.init!(tabProps(t) as never), steps: [] }]),
      ),
    }
  },

  apply(st, kind, step) {
    // props 在 apply 拿不到:分頁代號從 tabs 的鍵來
    const ids = Object.keys(st.tabs).map((id) => ({ id, label: id }))
    if (kind === 'pane') {
      const id = step.pane
      if (typeof id !== 'string' || !(id in st.tabs)) throw new Error(`pane 要是分頁代號(有:${ids.map((t) => t.id).join('、')})`)
      return { ...st, pane: id, paneSeq: st.paneSeq + 1 }
    }
    const env = envOf(step, ids)
    const cur = st.tabs[env]
    if (isTerm(kind) !== !!cur.term) throw new Error(`env-tabs:分頁「${env}」是${cur.term ? '終端機' : '不是終端機'},不能演「${kind}」`)
    const isWeb = (WEB_KINDS as readonly string[]).includes(kind)
    if (!cur.term && isWeb !== !!cur.web) throw new Error(`env-tabs:分頁「${env}」是${cur.web ? '網頁(browser)' : 'AI 對話(claude-desktop)'},不能演「${kind}」`)
    const next: TabState = cur.term
      ? { ...cur, term: terminal.apply!(cur.term, kind as never, strip(step) as never), prevTerm: cur.term, steps: [...cur.steps, strip(step)] }
      : cur.web
      ? { ...cur, web: browser.apply!(cur.web, kind as BrowserKind, strip(step) as never), prevWeb: cur.web, steps: [...cur.steps, strip(step)] }
      : { ...cur, check: claudeDesktop.apply!(cur.check!, kind as ClaudeKind, strip(step) as never), steps: [...cur.steps, strip(step)] }
    const tabs = { ...st.tabs, [env]: next }
    return env === st.pane ? { ...st, tabs } : { ...st, tabs, pane: env, paneSeq: st.paneSeq + 1 }
  },

  duration(kind, step, props, prev) {
    if (kind === 'pane') return 0
    const tabs = checkTabs(props.tabs)
    const env = typeof step.env === 'string' ? step.env : (prev?.pane ?? tabs[0].id)
    const tab = tabs.find((t) => t.id === env) ?? tabs[0]
    if (viewOf(tab) === 'terminal') return terminal.duration(kind as never, strip(step) as never, tabProps(tab) as never, undefined)
    if (viewOf(tab) === 'browser') return browser.duration(kind as BrowserKind, strip(step) as never, tabProps(tab) as never, undefined)
    return claudeDesktop.duration(kind as ClaudeKind, strip(step) as never, tabProps(tab) as never, undefined)
  },
  autoFocus: () => undefined,
  cursor(kind, step) {
    if (kind === 'pane' || isTerm(kind)) return null
    if ((WEB_KINDS as readonly string[]).includes(kind) && !(CLAUDE_KINDS as readonly string[]).includes(kind)) return browser.cursor?.(kind as BrowserKind, strip(step) as never, undefined) ?? null
    return claudeDesktop.cursor!(kind as ClaudeKind, strip(step) as never, undefined)
  },

  mount(root, props) {
    const tabs = checkTabs(props.tabs)
    root.classList.add('A-env-tabs')
    // 當一般網頁排版:claude-desktop 裡的 webSize 不再自己算位置(live/webSize.ts)
    root.dataset.flow = ''
    const playing = !!root.closest('[data-pressable]')
    root.innerHTML = `<div class="et-frame" data-pane="${kit.esc(tabs[0].id)}"><div class="et-views" role="tablist" aria-label="切換環境">${tabs
      .map((t, i) => `<button type="button" role="tab" data-t="et:pane:${kit.esc(t.id)}" aria-selected="${i === 0}">${kit.esc(t.label)}</button>`)
      .join('')}</div><div class="et-body">${tabs.map((t, i) => `<div class="et-panel" role="tabpanel" aria-label="${kit.esc(t.label)}" data-id="${kit.esc(t.id)}" aria-hidden="${i !== 0}"><div class="et-host"></div></div>`).join('')}</div></div>`
    const q = <E extends Element = HTMLElement>(s: string): E => root.querySelector(s) as unknown as E
    const frameEl = q('.et-frame')
    const views = new Map(
      tabs.map((t) => {
        const host = q(`.et-panel[data-id="${CSS.escape(t.id)}"] .et-host`)
        host.style.fontSize = '16px'
        return [t.id, (viewOf(t) === 'terminal' ? terminal : viewOf(t) === 'browser' ? browser : claudeDesktop).mount(host, tabProps(t) as never) as ReturnType<typeof claudeDesktop.mount>] as const
      }),
    )
    let pane = tabs[0].id
    let lastSeq = 0
    const setPane = (id: string): void => {
      pane = id
      frameEl.dataset.pane = id
      for (const b of root.querySelectorAll<HTMLElement>('.et-views button')) b.setAttribute('aria-selected', String(b.dataset.t === `et:pane:${id}`))
      for (const p of root.querySelectorAll<HTMLElement>('.et-panel')) p.setAttribute('aria-hidden', String(p.dataset.id !== id))
    }
    if (!playing) for (const b of root.querySelectorAll<HTMLButtonElement>('.et-views button')) b.tabIndex = -1

    return {
      render(frame, ms) {
        const v = frame.view
        if (!v?.state) return
        if (v.state.paneSeq !== lastSeq || pane !== v.state.pane) setPane(v.state.pane)
        lastSeq = v.state.paneSeq
        // claude-desktop 照事件清單畫:用狀態裡的步驟合出事件,最後一步是正在演的(進度 p),之前的都演完了
        const ev = v.ev
        for (const t of tabs) {
          const ts = v.state.tabs[t.id]
          const running = !!ev && (ev.step as Step).env === t.id && ev.kind !== 'pane'
          if (ts.term) {
            views.get(t.id)!.render({ events: [], view: { state: ts.term, prev: ts.prevTerm ?? ts.term, ev: running ? ev : null } } as unknown as ActorFrame<never>, ms)
            continue
          }
          if (ts.web) {
            // 網頁分頁:browser 照狀態(目前、上一步之前)與正在演的事件畫
            views.get(t.id)!.render({ events: [], view: { state: ts.web, prev: ts.prevWeb ?? ts.web, ev: running ? ev : null } } as unknown as ActorFrame<never>, ms)
            continue
          }
          const steps = ts.steps
          const events = steps.map((step, i) => {
            const kind = kindOf(step as unknown as Step) as ClaudeKind
            const dur = claudeDesktop.duration(kind, step as never, tabProps(t) as never, undefined)
            const q = i === steps.length - 1 && running ? ev!.p : 1
            return { kind, step, start: ms - q * dur, dur, local: q * dur, p: q }
          })
          views.get(t.id)!.render({ events, view: null } as unknown as ActorFrame<never>, ms)
        }
      },
      press(name) {
        return playing ? pressSteps(tabs, name) : null
      },
      target(name, view) {
        if (name === 'window') return root
        if (name === 'tabs') return q('.et-views')
        const tab = /^tab:(.+)$/.exec(name)
        if (tab) return [...root.querySelectorAll<HTMLElement>('.et-views button')].find((b) => b.dataset.t === `et:pane:${tab[1]}`) ?? null
        return views.get(view?.state.pane ?? pane)?.target(name, null as never) ?? null
      },
    }
  },
})

export default actor
