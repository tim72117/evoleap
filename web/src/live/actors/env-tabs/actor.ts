// 演員 env-tabs:上面一排分頁(例如本機／正式環境),每個分頁是一個 claude-desktop(card,可以帶 props.try 讓學員接手),
// 也可以是 terminal(只展示:分頁寫 "view": "terminal",動作 type、print、secret、clear、restart,同 fc1-terminal,步驟要寫 env),
// 也可以是 browser(card,學員直接捲動、點網頁):分頁寫 "view": "browser",帶 site、width、url。
// 人和人傳訊息用 chat(card,手機外框):分頁寫 "view": "chat",帶 title(聊天室名稱),動作 receive(帶 from)、reply,步驟要寫 env。
// 當一般網頁演(page + selfPress):由瀏覽器排版,不放在縮放的舞台畫布裡;分頁隨時可以點。
//
// props:
//   tabs   [{ "id": "local", "label": "本機", …claude-desktop 的 props(title、folder、branch、mode、cps、try…;不用寫 look,固定 card) },
//           { "id": "web", "label": "公開網址", "view": "browser", "site": "gh404", "url": "https://…" },  (加 "look": "board" 就不畫瀏覽器框,改成畫板)
//           { "id": "msg", "label": "訊息", "view": "chat", "title": "阿哲" }]
//   runs   { "代號": [步驟…] } 學員按了才演的示範,步驟寫法同下(每步要有 env,會自動切到那個分頁)。
//          網頁分頁的素材用 data-bw-press="et:run:代號" 的元素觸發("et:pane:分頁代號" 只切分頁;"et:task:分頁代號:N" 切過去並把那個分頁 try 的第 N 個任務(0 起算)放進輸入框;"et:send:分頁代號:N" 直接送出)。
//          try 任務可寫 "then": "et:signal:分頁代號:名稱":學員同意並跑完後切到那個網頁分頁,點頁面裡 data-bw-signal="名稱" 的元素
//   stages [{ "key": "sql", "tab": "ai", "task": 0 }, { "key": "auth", "run": "auth" }, …] 網頁分頁(例如架構圖)是主幹:它寫 data-bw-stage="key",
//          AI 分頁的任務選單、預填、對話和終端機畫面跟著換成這一步該有的樣子(README「主幹架構圖」)
//
// 動作:claude-desktop 的全部動作(user、thinking、say、tool、edit、todos、ask、choose、mode…),browser 的全部動作(site、width、scroll、go、click、fill、reload)、chat 的 receive、reply,每一步都要加 "env": 分頁代號(演的時候會自動切到那個分頁),加上
//   { "pane": "分頁代號" }   切換分頁(不演任何東西);props.runs 的結尾可以加 "signal": "名稱",跑完時告訴網頁分頁
// 目標:window、tabs、tab:<分頁代號>,其他(composer、say、tool、ask、option:N…)是目前看得到的分頁裡 claude-desktop 的目標
import { defineActor, type ActorFrame } from '../../types'
import claudeDesktop, { type ClaudeKind, type ClaudeStep } from '../claude-desktop/actor'
import { kit } from '../../kit'
import browser, { type BrowserKind, type BrowserState } from '../browser/actor'
import terminal from '../fc1-terminal/actor'
import chat from '../chat/actor'
import { markHandled, markLive, takeOver } from '../../liveSurface'
import { checkTabs, envOf, pressSteps, stageAt, viewOf, type StageDef, type TabDef } from './plan'
import './actor.css'

type TermKind = (typeof terminal.kinds)[number]
type ChatKind = (typeof chat.kinds)[number]
type Kind = ClaudeKind | BrowserKind | TermKind | ChatKind | 'pane'
type Step = Record<string, unknown> & { env?: string; pane?: string }
export interface EnvTabsProps {
  tabs: TabDef[]
  runs?: Record<string, Step[]>
  stages?: StageDef[]
  /** false = 不排分頁列(腳本自己用 pane 切畫面,一次只看用得到的那一個) */
  bar?: boolean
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
  /** 訊息分頁(手機聊天):訊息清單,和上一步之前的 */
  chat?: ReturnType<NonNullable<typeof chat.init>>
  prevChat?: ReturnType<NonNullable<typeof chat.init>>
}
export interface EnvTabsState {
  pane: string
  paneSeq: number
  /** 最後一個帶 signal 的切分頁步驟 */
  signal?: { name: string }
  tabs: Record<string, TabState>
}

const CLAUDE_KINDS = claudeDesktop.kinds as readonly ClaudeKind[]
const WEB_KINDS = browser.kinds.filter((k) => (k as string) !== 'in') as readonly BrowserKind[] // in 是 browser 多區域模式的動作(regions.ts),分頁裡不用
const TERM_KINDS = terminal.kinds as readonly TermKind[]
const CHAT_KINDS = chat.kinds as readonly ChatKind[]
const KINDS: readonly Kind[] = [...CLAUDE_KINDS, ...WEB_KINDS, ...TERM_KINDS, ...CHAT_KINDS, 'pane']
const kindOf = (step: Step): Kind | undefined =>
  ((CLAUDE_KINDS as readonly string[]).find((k) => k in step) ?? (WEB_KINDS as readonly string[]).find((k) => k in step) ?? (TERM_KINDS as readonly string[]).find((k) => k in step) ?? (CHAT_KINDS as readonly string[]).find((k) => k in step)) as Kind | undefined ?? ('pane' in step ? 'pane' : undefined)
const isTerm = (kind: string): boolean => (TERM_KINDS as readonly string[]).includes(kind)
const isChat = (kind: string): boolean => (CHAT_KINDS as readonly string[]).includes(kind)
/** 每種分頁由哪個演員畫 */
const VIEWS = { 'claude-desktop': claudeDesktop, browser, terminal, chat }
/** 這個分頁的 claude-desktop 或 browser 的 props:拿掉分頁自己的 id、label、view,固定 card(網頁分頁可以寫 look: board 改成畫板) */
const tabProps = (t: TabDef): Record<string, unknown> => {
  const { id: _id, label: _label, view: _view, ...rest } = t
  void _id
  void _label
  return { ...rest, look: _view === 'browser' && rest.look === 'board' ? 'board' : 'card' }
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
  // 網頁分頁裡的版本(部分課程的是用到才下載)要在演出前先載好
  load: (script) => browser.load!(script),

  // 切分頁只是看,不停影片;其他照 claude-desktop(學員自己點的 AI 操作由它自己處理)
  interrupts: (step) => kindOf(step) !== 'pane',

  init(props) {
    const tabs = checkTabs(props.tabs)
    return {
      pane: tabs[0].id,
      paneSeq: 0,
      tabs: Object.fromEntries(
        tabs.map((t) => [t.id, viewOf(t) === 'chat' ? { chat: chat.init!(tabProps(t) as never), steps: [] } : viewOf(t) === 'terminal' ? { term: terminal.init!(tabProps(t) as never), steps: [] } : viewOf(t) === 'browser' ? { web: browser.init!(tabProps(t) as never), steps: [] } : { check: claudeDesktop.init!(tabProps(t) as never), steps: [] }]),
      ),
    }
  },

  apply(st, kind, step) {
    // props 在 apply 拿不到:分頁代號從 tabs 的鍵來
    const ids = Object.keys(st.tabs).map((id) => ({ id, label: id }))
    if (kind === 'pane') {
      const id = step.pane
      if (typeof id !== 'string' || !(id in st.tabs)) throw new Error(`pane 要是分頁代號(有:${ids.map((t) => t.id).join('、')})`)
      return { ...st, pane: id, paneSeq: st.paneSeq + 1, signal: typeof step.signal === 'string' ? { name: step.signal } : st.signal }
    }
    const env = envOf(step, ids)
    const cur = st.tabs[env]
    if (isTerm(kind) !== !!cur.term) throw new Error(`env-tabs:分頁「${env}」是${cur.term ? '終端機' : '不是終端機'},不能演「${kind}」`)
    if (isChat(kind) !== !!cur.chat) throw new Error(`env-tabs:分頁「${env}」是${cur.chat ? '訊息(chat)' : '不是訊息'},不能演「${kind}」`)
    const isWeb = (WEB_KINDS as readonly string[]).includes(kind)
    if (!cur.term && !cur.chat && isWeb !== !!cur.web) throw new Error(`env-tabs:分頁「${env}」是${cur.web ? '網頁(browser)' : 'AI 對話(claude-desktop)'},不能演「${kind}」`)
    const next: TabState = cur.chat
      ? { ...cur, chat: chat.apply!(cur.chat, kind as ChatKind, strip(step) as never), prevChat: cur.chat, steps: [...cur.steps, strip(step)] }
      : cur.term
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
    if (viewOf(tab) === 'chat') return chat.duration(kind as ChatKind, strip(step) as never, tabProps(tab) as never, undefined)
    if (viewOf(tab) === 'terminal') return terminal.duration(kind as never, strip(step) as never, tabProps(tab) as never, undefined)
    if (viewOf(tab) === 'browser') return browser.duration(kind as BrowserKind, strip(step) as never, tabProps(tab) as never, undefined)
    return claudeDesktop.duration(kind as ClaudeKind, strip(step) as never, tabProps(tab) as never, undefined)
  },
  autoFocus: () => undefined,
  cursor(kind, step) {
    if (kind === 'pane' || isTerm(kind) || isChat(kind)) return null
    if ((WEB_KINDS as readonly string[]).includes(kind) && !(CLAUDE_KINDS as readonly string[]).includes(kind)) return browser.cursor?.(kind as BrowserKind, strip(step) as never, undefined) ?? null
    return claudeDesktop.cursor!(kind as ClaudeKind, strip(step) as never, undefined)
  },

  mount(root, props) {
    const tabs = checkTabs(props.tabs)
    root.classList.add('A-env-tabs')
    // 當一般網頁排版:claude-desktop 裡的 webSize 不再自己算位置(live/webSize.ts)
    root.dataset.flow = ''
    const playing = !!root.closest('[data-pressable]')
    root.innerHTML = `<div class="et-frame" data-pane="${kit.esc(tabs[0].id)}"><div class="et-views" role="tablist" aria-label="切換環境"${props.bar === false ? ' hidden' : ''}>${tabs
      .map((t, i) => `<button type="button" role="tab" data-t="et:pane:${kit.esc(t.id)}" aria-selected="${i === 0}">${kit.esc(t.label)}</button>`)
      .join('')}</div><div class="et-body">${tabs.map((t, i) => `<div class="et-panel" role="tabpanel" aria-label="${kit.esc(t.label)}" data-id="${kit.esc(t.id)}" aria-hidden="${i !== 0}"><div class="et-host"></div></div>`).join('')}</div>${Object.keys(props.runs ?? {})
      .map((k) => `<button type="button" hidden tabindex="-1" data-t="et:run:${kit.esc(k)}"></button>`)
      .join('')}${tabs
      .flatMap((t) =>
        ((t.try as { tasks?: { then?: string }[] } | undefined)?.tasks ?? []).flatMap((task, i) => [`et:task:${t.id}:${i}`, `et:send:${t.id}:${i}`, ...(task.then ? [task.then] : [])]),
      )
      .map((name) => `<button type="button" hidden tabindex="-1" data-t="${kit.esc(name)}"></button>`)
      .join('')}</div>`
    const q = <E extends Element = HTMLElement>(s: string): E => root.querySelector(s) as unknown as E
    const frameEl = q('.et-frame')
    const views = new Map(
      tabs.map((t) => {
        const host = q(`.et-panel[data-id="${CSS.escape(t.id)}"] .et-host`)
        host.style.fontSize = '16px'
        return [t.id, VIEWS[viewOf(t)].mount(host, tabProps(t) as never) as ReturnType<typeof claudeDesktop.mount>] as const
      }),
    )
    // float:這些分頁不排頁籤,改成浮在第一頁上面的面板
    const float = (props as { float?: string[] }).float ?? []
    const home = float.length ? tabs.find((t) => !float.includes(t.id))?.id : undefined
    if (float.length) {
      root.dataset.floating = ''
      frameEl.dataset.float = ''
      for (const id of float) q(`.et-panel[data-id="${CSS.escape(id)}"]`).dataset.float = ''
    }
    for (const id of float) q(`.et-panel[data-id="${CSS.escape(id)}"]`).dataset.layer = id
    let pane = tabs[0].id
    let lastSeq = 0
    const setPane = (id: string): void => {
      pane = id
      frameEl.dataset.pane = id
      for (const b of root.querySelectorAll<HTMLElement>('.et-views button')) b.setAttribute('aria-selected', String(b.dataset.t === `et:pane:${id}`))
      for (const p of root.querySelectorAll<HTMLElement>('.et-panel')) p.setAttribute('aria-hidden', String(p.dataset.id !== id && p.dataset.id !== home))
    }
    if (!playing) for (const b of root.querySelectorAll<HTMLButtonElement>('.et-views button')) b.tabIndex = -1

    /** 學員自己操作主幹時,終端機該有的畫面(之前各步跑過的指令);null 照腳本 */
    const termNow = new Map<string, unknown>()
    const held = (): boolean => !!root.querySelector('[data-held]')
    const drawTerm = (id: string, state: unknown, ms: number): void => views.get(id)!.render({ events: [], view: { state, prev: state, ev: null } } as unknown as ActorFrame<never>, ms)
    /** 主幹現在的代號 */
    let stageKey = ''
    const cue = (value: string): void => void root.dispatchEvent(new CustomEvent('bw:cue', { bubbles: true, detail: value }))
    const sync = (): void => {
      const at = stageAt(props.stages ?? [], stageKey)
      if (!at) return
      const learner = held()
      cmdRun = at.run
      for (const set of bars) set(false)
      for (const t of tabs) {
        const view = views.get(t.id) as unknown as { stage?: (current: number | null, done: number[], held: boolean, note?: string) => void }
        if (viewOf(t) === 'claude-desktop' && t.try) {
          const current = at.current[t.id] ?? null
          view.stage?.(current, at.done[t.id] ?? [], learner, current !== null ? '點這裡挑要交代的事' : at.run ? '這一步換你：到「終端機」分頁打指令' : undefined)
        }
        if (viewOf(t) !== 'terminal' || !learner) continue
        const state = at.runs
          .flatMap((k) => props.runs?.[k] ?? [])
          .filter((s) => s.env === t.id)
          .reduce((st, s) => terminal.apply!(st, kindOf(s) as never, strip(s) as never), terminal.init!(tabProps(t) as never))
        termNow.set(t.id, state)
        drawTerm(t.id, state, performance.now())
      }
    }
    root.addEventListener('bw:stage', (e) => {
      stageKey = (e as CustomEvent<string>).detail
      sync()
      cue(stageKey)
    })
    // 互動模式接手:畫面是學員的,主幹停在現在這一步等他
    root.addEventListener('live:hands', () => {
      const frame = root.querySelector<HTMLElement>('.et-frame')
      if (frame) frame.dataset.held = ''
      signal('go')
      sync()
    })

    // AI 分頁裡學員送出的任務進度:轉給網頁分頁(主幹),點它的 data-bw-signal="ai-work|ai-ask|ai-stop"
    const signal = (name: string): void => {
      for (const t of tabs) if (viewOf(t) === 'browser') (views.get(t.id) as unknown as { signal?: (name: string) => void }).signal?.(name)
    }
    // AI 做到哪(work 在做、ask 停在確認卡、stop 被拒絕):來源是 claude-desktop 的訊號 'ai:state'(signals(),由它的狀態推導,不是冒泡事件)。
    // 兩個來源:① 舞台轉發(cast 寫 listens: "<claude-desktop 的代號>")→ hear;② 自己分頁裡的 claude-desktop 發 'actor:signal' → 問它的 signals()。同一個狀態只處理一次
    let aiHeard = ''
    const onAiState = (state: unknown): void => {
      const next = typeof state === 'string' ? state : ''
      if (next === aiHeard) return
      aiHeard = next
      if (!next) return
      signal(`ai-${next}`)
      cue(`${stageKey}:${next}`)
    }
    root.addEventListener('actor:signal', () => {
      for (const t of tabs) if (viewOf(t) === 'claude-desktop') onAiState(views.get(t.id)?.signals?.()['ai:state'])
    })
    /** 這一次 et:run 的結尾訊號送過了沒;按下去之前狀態裡的那一個 */
    let ran = true
    let seen: unknown
    let lastSignal: unknown
    /** 示範裡 AI 做到哪(送過給主幹的那一筆) */
    let demoAi = ''
    /** 終端機的命令列:主幹走到要打指令的步驟時,學員點命令列挑這一步的指令、送出(props.runs 代號) */
    let cmdRun: string | undefined
    /** 這一次 et:run 是學員在命令列自己挑的:指令整行貼上,不打字(示範照舊打字) */
    let picked = false
    const bars = !(props.stages ?? []).some((x) => x.run)
      ? []
      : tabs
          .filter((t) => viewOf(t) === 'terminal')
          .map((t) => {
            // 蓋在終端機自己的命令列上(不另佔一排)
            const bar = document.createElement('div')
            bar.className = 'et-cmd'
            bar.innerHTML = '<div class="et-menu" hidden></div><button type="button" class="et-pick"></button><button type="button" class="et-go" aria-label="送出指令">↵</button>'
            q(`.et-panel[data-id="${CSS.escape(t.id)}"] .ft-window`).append(bar)
            markLive(bar)
            const el = <K extends HTMLElement>(s: string): K => bar.querySelector(s) as K
            const text = (): string =>
              (props.runs?.[cmdRun ?? ''] ?? [])
                .flatMap((s) => (typeof s.type === 'string' && s.env === t.id ? [s.type] : []))
                .join('\n')
            const set = (picked: boolean): void => {
              bar.hidden = !cmdRun
              el('.et-menu').hidden = true
              el('.et-go').classList.remove('press')
              el('.et-pick').textContent = picked ? text() : '點這裡挑指令'
              bar.classList.toggle('on', picked)
            }
            bar.addEventListener('click', (e) => {
              markHandled(e)
              const b = (e.target as Element).closest('button')
              if (!b || !cmdRun) return
              if (b.classList.contains('et-pick')) {
                // 清單只在學員接手(影片停下)時出現
                if (!takeOver(bar)) return
                const menu = el('.et-menu')
                menu.innerHTML = '<button type="button" class="et-item"></button>'
                menu.firstElementChild!.textContent = text()
                menu.hidden = !menu.hidden
              } else if (b.classList.contains('et-item')) {
                // 挑了就整行貼上命令列,送出鈕演一下按下去再自動執行
                set(true)
                el('.et-go').focus()
                const run = cmdRun
                const still = (): boolean => cmdRun === run && !bar.hidden && bar.classList.contains('on')
                setTimeout(() => {
                  if (!still()) return
                  el('.et-go').classList.add('press')
                  setTimeout(() => still() && el('.et-go').click(), 320)
                }, 450)
              }
              else if (b.classList.contains('et-go') && takeOver(bar)) {
                const run = cmdRun
                bar.hidden = true
                picked = true
                q<HTMLElement>(`[data-t="et:run:${CSS.escape(run)}"]`).click()
                picked = false
              }
            })
            // 挑好之後按 Enter 就執行
            bar.addEventListener('keydown', (e) => {
              e.stopPropagation()
              if (e.key !== 'Enter' || !bar.classList.contains('on')) return
              e.preventDefault()
              el('.et-go').click()
            })
            set(false)
            /** 影片接手回去:清單和挑好的指令收掉;示範正在打字時整條讓開 */
            return Object.assign(set, {
              sync(playing: boolean, typing: boolean): void {
                if (playing && (bar.classList.contains('on') || !el('.et-menu').hidden)) set(false)
                bar.style.visibility = playing && typing ? 'hidden' : ''
              },
              id: t.id,
            })
          })

    const hearTimers = new Set<ReturnType<typeof setTimeout>>()
    return {
      render(frame, ms) {
        const v = frame.view
        if (!v?.state) return
        if (v.state.paneSeq !== lastSeq || pane !== v.state.pane) setPane(v.state.pane)
        lastSeq = v.state.paneSeq
        // claude-desktop 照事件清單畫:用狀態裡的步驟合出事件,最後一步是正在演的(進度 p),之前的都演完了
        const ev = v.ev
        for (const bar of bars) bar.sync(!held(), !!ev && (ev.step as Step).env === bar.id && ev.p < 1)
        // 指令跑完(結尾的 { pane, signal })才告訴主幹,中途切走不會先演完
        lastSignal = v.state.signal
        if (!ran && v.state.signal && v.state.signal !== seen) {
          ran = true
          const name = v.state.signal.name
          setTimeout(() => signal(name))
        }
        // 示範裡(學員沒接手)AI 做到哪,主幹一樣跟著:送出了是 work,停在確認卡是 ask
        if (!held())
          for (const t of tabs) {
            const prompts = ((t.try as { tasks?: { prompt: string }[] } | undefined)?.tasks ?? []).map((x) => x.prompt)
            const steps = v.state.tabs[t.id].steps as unknown as { user?: string; ask?: string; choose?: number }[]
            let at = -1
            steps.forEach((x, i) => {
              if (x.user && prompts.includes(x.user)) at = i
            })
            const typing = at === steps.length - 1 && ev && (ev.step as Step).env === t.id && ev.p < 1
            if (at < 0 || typing) continue
            const after = steps.slice(at)
            const state = after.filter((x) => 'ask' in x).length > after.filter((x) => 'choose' in x).length ? 'ask' : 'work'
            const key = `${t.id}:${at}:${state}`
            if (key === demoAi) continue
            demoAi = key
            setTimeout(() => signal(`ai-${state}`))
          }
        for (const t of tabs) {
          const ts = v.state.tabs[t.id]
          const running = !!ev && (ev.step as Step).env === t.id && ev.kind !== 'pane'
          if (ts.chat) {
            views.get(t.id)!.render({ events: [], view: { state: ts.chat, prev: ts.prevChat ?? ts.chat, ev: running ? ev : null } } as unknown as ActorFrame<never>, ms)
            continue
          }
          if (ts.term) {
            if (!held()) termNow.delete(t.id)
            if (termNow.has(t.id)) {
              drawTerm(t.id, termNow.get(t.id), ms)
              continue
            }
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
      // 工具列的 pane 按鈕(舞台畫,cast.<代號>.tool 寫清單):這個分頁開著 = 面板開著
      toolState: (id) => (id && views.has(id) ? { open: pane === id, used: pane === id } : null),
      // 舞台轉發來的訊號(cast.<代號>.listens):claude-desktop 的 'ai:state'。晚一拍處理,不在舞台畫格裡同步動別的畫面
      hear(_from, signals) {
        const id = setTimeout(() => {
          hearTimers.delete(id)
          onAiState(signals['ai:state'])
        })
        hearTimers.add(id)
      },
      destroy() {
        for (const id of hearTimers) clearTimeout(id)
        hearTimers.clear()
      },
      press(name) {
        const toolPane = /^tool:pane:(.+)$/.exec(name)
        if (toolPane) return views.has(toolPane[1]) ? ([{ pane: pane === toolPane[1] ? (home ?? tabs[0].id) : toolPane[1] }] as never) : null
        if (!playing) return null
        // 切分頁回來,命令列重新可以挑(上一次跑到一半被打斷也能再來)
        if (name.startsWith('et:pane:')) for (const set of bars) set(false)
        // 要跑指令了:畫面交回步驟本身,打字才看得到
        if (name.startsWith('et:run:')) {
          termNow.clear()
          ran = false
          seen = lastSignal
        }
        // 下面兩種先切分頁,等這一下處理完再動那個分頁裡的東西
        const task = /^et:(task|send):(.+):(\d+)$/.exec(name)
        if (task && views.has(task[2])) {
          setTimeout(() => (views.get(task[2]) as unknown as { fill?: (i: number, send: boolean) => void }).fill?.(Number(task[3]), task[1] === 'send'))
          return [{ pane: task[2] }]
        }
        const signal = /^et:signal:([^:]+):(.+)$/.exec(name)
        if (signal && views.has(signal[1])) {
          setTimeout(() => (views.get(signal[1]) as unknown as { signal?: (name: string) => void }).signal?.(signal[2]))
          return [{ pane: signal[1] }]
        }
        const steps = pressSteps(tabs, name, props.runs)
        return (picked && steps ? steps.map((s) => (typeof s.type === 'string' ? { ...s, paste: true } : s)) : steps) as Step[] | null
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
