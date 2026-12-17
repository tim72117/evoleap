// 演員 ai-float:「基底鋪滿畫面,AI 介面浮在上面」的通用外框。基底是任何一位演員,AI 介面就是現有的 claude-desktop 演員(look: card,同 env-tabs 的 AI 分頁)。
// 全部靠腳本的 props 設定,不綁課程;用法與介面見 README「浮動 AI(ai-float)」。
//
// 動作:base(基底的一個動作)、ai(對話多一則)、aiOpen(打開;帶代號就填入提示詞)、aiClose、aiSend(送出並回覆)、aiChoose(按確認卡)、aiApply(結果送回基底)、
//       tool(獨立工具演員的一個動作)、toolOpen、toolClose(打開、收起獨立工具的面板)。
// 目標:window、fab、panel、prompt、send、apply、base:<基底的目標>、tool:<工具代號>、tool:<工具代號>:<工具演員的目標>、其他是 AI 對話裡 claude-desktop 的目標。
import { defineActor, type ActorFrame, type ActorInstance, type AnyActor, type ScriptStep } from '../../types'
import { kit } from '../../kit'
import claudeDesktop from '../claude-desktop/actor'
import { SPARK } from '../../aiAsks'
import { webSize } from '../../webSize'
import { safeSize } from '../../flatStage'
import { isForwarded, isHeld, markHandled, markLive, takeOver } from '../../liveSurface'
import { ensureActors } from '../lazy'
import { applyStep, asking, baseDef, baseFrameAt, chatAt, chatKindOf, chatStepMs, closeStep, DEFAULT_BASE, dockRoom, baseOf, durationOf, initState, inlineAsk, KINDS, openTool, PRESS_MS, sendAt, showsBaseAsk, TOGGLE_MS, toolDef, toolFrameAt, typedPart, typeMs, unsent, usesChatMode, type AiFloatProps, type AiFloatState, type BaseAsk, type Kind, type Step } from './model'
import './actor.css'

export type { AiFloatProps, Ask, BaseAsk, InlineAsk, Trigger } from './model'

/** 腳本裡所有 ai-float 用到的基底演員與獨立工具演員 */
function baseNames(script: unknown): string[] {
  const cast = (script as { cast?: Record<string, { actor?: string; props?: { base?: { actor?: string }; tools?: { actor?: string }[] } }> } | null)?.cast
  return Object.values(cast ?? {}).flatMap((c) => (c.actor === 'ai-float' ? [c.props?.base?.actor || DEFAULT_BASE, ...(c.props?.tools ?? []).flatMap((t) => (t.actor ? [t.actor] : []))] : []))
}

/** 面板所在區域至少這麼寬(px)才顯示左側 session 欄,不然對話被擠得太窄 */
const SESSIONS_MIN_PX = 760

const icon = (d: string): string => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`
const ICONS = { terminal: icon('M5 7l5 5-5 5M13 17h6'), code: icon('M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16'), devtools: icon('M4 4h16v8M4 4v16h8M13 12l7 3-3 1.5L15 20z'), chevron: icon('M15 6l-6 6 6 6'), box: icon('M5 5h14v14H5z'), folder: icon('M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z') }

const actor = defineActor<Kind, Step, AiFloatProps, AiFloatState, string>({
  name: 'ai-float',
  kinds: KINDS,
  page: true,
  bare: true,
  selfPress: true,
  // 基底演員不在腳本的 cast 裡,要自己載入(連同它的素材)
  load: (script) => ensureActors(baseNames(script), script),
  // 收起面板、基底自己說不用停的動作,照常播放
  interrupts(step) {
    if ('aiClose' in step) return false
    if (!('base' in step)) return true
    const inner = step.base as Step
    return Object.values(baseInterrupts).every((ask) => ask(inner) !== false)
  },
  init: initState,
  apply: applyStep,
  duration: (kind, step, props, prev) => durationOf(kind, step, props, prev),
  autoFocus: () => undefined,

  mount(root, props) {
    const baseSpec = baseOf(props)
    const def = baseDef(baseSpec.actor)
    if (def.interrupts) baseInterrupts[def.name] = def.interrupts.bind(def) as (s: Step) => boolean
    const asks = props.asks ?? {}
    const { button, looks, ...ai } = props.ai ?? {}
    // AI 介面一律是 claude-desktop。ai.looks 是具名的外觀({ 名稱: 覆蓋 ai 的 props }),腳本用 aiLook 動作切換(沒寫 looks 就沒有這個功能);
    // 聊天版寫 { chat: true }:除了 chat 其他 props 相同時就地切換 Chat 分頁,不重掛
    // sessions: 字串陣列就是其他 session 的名稱(同 ai.sessions);側欄的標記與樣式沿用 claude-desktop
    const sessionsOn = !!props.sessions
    const chatOf = (look: string | null): { actor: typeof claudeDesktop; props: typeof ai } => {
      const o = (look && looks?.[look]) || {}
      return { actor: claudeDesktop, props: { ...ai, ...(Array.isArray(props.sessions) ? { sessions: props.sessions } : {}), ...o } as typeof ai }
    }
    root.classList.add('A-ai-float')
    const esc = kit.esc
    // 藏著的按鈕:觸發、網頁素材的 data-bw-press="af:ask:代號" 都點它,走一般的自由操作
    const tools = props.tools ?? []
    const paneTools = tools.filter((t) => !t.actor)
    const actorTools = tools.filter((t) => !!t.actor)
    const hidden = ['af:send', ...Object.keys(asks).map((id) => `af:ask:${id}`)].map((n) => `<button type="button" hidden tabindex="-1" data-t="${esc(n)}"></button>`).join('')
    root.innerHTML = `${hidden}<div class="af-wrap" data-open="false" data-place="${props.place === 'center' ? 'center' : 'right'}" data-sessions="false">
      <div class="af-base"><div class="af-base-host" data-flow></div></div>
      <div class="af-bar" role="toolbar" aria-label="浮動工具" aria-orientation="vertical" data-expanded="false">
        <button type="button" class="af-tool af-bar-toggle" aria-expanded="false" aria-label="展開工具列">${ICONS.chevron}<span>收合</span></button>
        <button type="button" class="af-tool af-fab" data-t="af:open" aria-expanded="false" aria-label="${esc(button ?? '交給 AI')}">${SPARK}<span>${esc(button ?? '交給 AI')}</span><i class="af-dot" hidden></i></button>
        ${tools.map((t) => `<button type="button" class="af-tool" data-t="af:tool:${esc(t.pane)}" aria-expanded="false" aria-label="${esc(t.label)}">${ICONS[t.icon ?? 'box']}<span>${esc(t.label)}</span></button>`).join('')}
      </div>
      ${actorTools.map((t) => `<section class="af-tool-panel" data-tool="${esc(t.pane)}" aria-label="${esc(t.label)}" data-flow><div class="af-tool-host"></div></section>`).join('')}
      <button type="button" class="af-close af-tool-close" data-t="af:tool-close" aria-label="收合" hidden>✕</button>
      <section class="af-panel" aria-label="AI 對話" data-flow>
        <div class="af-chat-host"></div>
        <button type="button" class="af-close" data-t="af:close" aria-label="收合">✕</button>
      </section>
    </div>`
    const q = <E extends HTMLElement = HTMLElement>(s: string): E => root.querySelector<E>(s)!
    const wrap = q('.af-wrap')
    const fab = q('.af-fab')
    const dot = q('.af-dot')
    const panel = q('.af-panel')
    const baseHost = q('.af-base-host')
    const chatHost = q('.af-chat-host')
    // 照固定舞台尺寸設計的基底(不是一般網頁排版的演員):照 1920×1080 掛上,整個縮放進來
    const look = baseSpec.props?.look
    const fixed = !def.page && look !== 'card' && look !== 'board'
    if (fixed) baseHost.classList.add('af-fixed')
    // 浮動工具的分頁交給基底畫成浮動面板(env-tabs 的 float)
    const base = def.mount(baseHost, { ...baseSpec.props, ...(paneTools.length ? { float: paneTools.map((t) => t.pane) } : {}) }) as ActorInstance<unknown>
    // 獨立工具:各自的演員掛在自己的浮動面板裡(和 AI 面板同位置,同時間只開一個)
    const toolActors = new Map<string, { inst: ActorInstance<unknown>; panel: HTMLElement; def: AnyActor }>()
    for (const t of actorTools) {
      const d = toolDef(t.actor!)
      const panelEl = q(`.af-tool-panel[data-tool="${CSS.escape(t.pane)}"]`)
      const host = panelEl.querySelector<HTMLElement>('.af-tool-host')!
      host.style.fontSize = '16px'
      toolActors.set(t.pane, { inst: d.mount(host, { ...(t.props ?? {}) }) as ActorInstance<unknown>, panel: panelEl, def: d })
    }
    // 和 env-tabs 的 AI 分頁一樣直接掛 claude-desktop(card);送出鈕、輸入框用它自己的
    chatHost.style.fontSize = '16px'
    let claude!: ActorInstance<unknown>
    let typed!: HTMLElement
    let placeholder!: HTMLElement
    let send!: HTMLElement
    let foot!: HTMLElement
    let dock!: HTMLElement
    let input!: HTMLElement
    let emptyText = ''
    let mountedLook: string | null = null
    /** 目前掛著的面板的 props(去掉 chat);換外觀時除了 chat 都相同就就地切換聊天模式,不重掛 */
    let mountedBody = ''
    let chatOn = false
    const chatUsed = usesChatMode(props.ai as Parameters<typeof usesChatMode>[0])
    const bodyOf = (p: Record<string, unknown>): string => JSON.stringify({ ...p, chat: undefined })
    /** 掛上(或換掉)AI 介面;換外觀時整個重掛,對話內容每一格都由 state 重畫,不會掉 */
    const mountChat = (look: string | null): void => {
      const c = chatOf(look)
      chatHost.replaceChildren()
      mountedBody = bodyOf(c.props as Record<string, unknown>)
      chatOn = !!(c.props as { chat?: boolean }).chat
      claude = c.actor.mount(chatHost, { ...c.props, look: 'card' as const } as never) as ActorInstance<unknown>
      typed = chatHost.querySelector<HTMLElement>('.cd-typed')!
      placeholder = chatHost.querySelector<HTMLElement>('.cd-placeholder')!
      send = chatHost.querySelector<HTMLElement>('.cd-send')!
      // 建議提問與套用按鈕放在輸入框上方
      foot = document.createElement('div')
      foot.className = 'af-foot'
      dock = chatHost.querySelector<HTMLElement>('.cm-dock')!
      dock.prepend(foot)
      input = chatHost.querySelector<HTMLElement>('.cd-input')!
      emptyText = c.props.labels?.placeholder ?? placeholder.textContent ?? ''
      markLive(dock)
      input.addEventListener('click', (e) => {
        markHandled(e)
        if (!choices().length || !takeOver(dock)) return
        menu = !menu
        refresh()
      })
      send.addEventListener('keydown', (e) => {
        if ((e.key !== 'Enter' && e.key !== ' ') || !send.dataset.t) return
        e.preventDefault()
        e.stopPropagation()
        send.click()
      })
      mountedLook = look
    }
    mountChat(null)
    // 選擇清單只在學員自己點輸入框時出現(影片停下);播放時不出現
    let menu = false
    // 工具列:預設收成膠囊(只有圖示),展開時顯示文字
    const bar = q('.af-bar')
    const toggle = q('.af-bar-toggle')
    const toolClose = q('.af-tool-close')
    markLive(bar)
    const onResize = (): void => (bar.isConnected ? avoid() : window.removeEventListener('resize', onResize))
    window.addEventListener('resize', onResize)
    toggle.addEventListener('click', (e) => {
      markHandled(e)
      const open = bar.dataset.expanded !== 'true'
      bar.dataset.expanded = String(open)
      toggle.setAttribute('aria-expanded', String(open))
      toggle.setAttribute('aria-label', open ? '收合工具列' : '展開工具列')
      avoid()
    })
    /** 帶入輸入框的提示詞(null:輸入框照 claude-desktop 自己畫的);ready 時送出鈕才能按 */
    const fillComposer = (text: string | null, ready: boolean): void => {
      if (text !== null) {
        kit.setIf(typed, 'text', text)
        kit.setIf(placeholder, 'text', text ? '' : emptyText)
        send.classList.toggle('on', !!text)
      }
      if (text !== null && ready) {
        send.dataset.t = 'af:send'
        send.tabIndex = 0
        send.setAttribute('role', 'button')
        send.setAttribute('aria-label', '送出')
      } else {
        delete send.dataset.t
        send.removeAttribute('tabindex')
        send.removeAttribute('role')
        send.removeAttribute('aria-label')
      }
    }
    /** 送出鈕按下的效果(q:0–1;null 沒在按)。縮一下再彈回、外圈波紋;減少動態時只變暗 */
    const pressSend = (q: number | null): void => {
      send.classList.toggle('af-pressing', q !== null)
      if (q === null) send.style.transform = send.style.boxShadow = send.style.filter = ''
      else if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) send.style.filter = 'brightness(0.75)'
      else {
        send.style.transform = `scale(${(1 - 0.22 * Math.sin(Math.PI * Math.min(1, q * 1.6))).toFixed(3)})`
        send.style.boxShadow = `0 0 0 ${(q * 0.9).toFixed(3)}em color-mix(in srgb, var(--claude) ${Math.round((1 - q) * 55)}%, transparent)`
      }
    }
    const drawChat = (chat: AiFloatState['chat'], p: number, ms: number): void => {
      const events = chat.map((step, i) => {
        const dur = chatStepMs(step)
        const k = i === chat.length - 1 ? p : 1
        return { kind: chatKindOf(step)!, step, start: ms - k * dur, dur, local: k * dur, p: k }
      })
      // 聊天模式:同一個 claude-desktop 就地切換(chatMode 事件由 ai.looks 的 chat 決定,放在對話最前面重播)
      // 沒用到聊天模式的課不注入,維持 claude-desktop 原本的分頁與模式
      if (chatUsed) events.unshift({ kind: 'chatMode', step: { chatMode: chatOn }, start: 0, dur: 1, local: 1, p: 1 } as never)
      claude.render({ events, view: null } as unknown as Parameters<typeof claude.render>[0], ms)
    }
    const fit = webSize(root)

    let state: AiFloatState | null = null
    let logShown = 0
    /** 已經替學員自動送出過的基底詢問、通知過基底的送出 */
    let autoSent = ''
    let told = ''
    /** 學員按下套用、等基底演完要發 resultCue 的那一句 */
    let resultCue: string | null = null
    // 基底自己發的詢問(base:ask):基底依它的狀態發出,重新掛載時從頭算
    let asked: BaseAsk | null = null
    baseHost.addEventListener('base:ask', (e) => void (asked = (e as CustomEvent<BaseAsk | null>).detail))
    /** 面板現在要主動顯示的基底詢問 */
    const incoming = (st: AiFloatState): BaseAsk | null => (asked && showsBaseAsk(st, asked) ? asked : null)
    const doable = (st: AiFloatState, step: Step): boolean => {
      try {
        applyStep(st, KINDS.find((k) => k in step)!, step)
        return true
      } catch {
        return false
      }
    }
    const baseView = () => (state ? baseFrameAt(state, null, 0).view : null)
    /** 工具要不要顯示:沒寫 show 一直顯示;寫了要基底畫面上看得到那個 CSS 選擇器(find 在下面宣告,用到時才呼叫) */
    const toolOn = (t: (typeof tools)[number]): boolean => !t.show || find(t.show).some(visible)
    /** 獨立工具的面板要不要畫出來:圖示要在,而且 panelShow(有寫的話)看得到 */
    const panelOn = (t: (typeof tools)[number]): boolean => toolOn(t) && (!t.panelShow || find(t.panelShow).some(visible))

    const press = (name: string): void => q<HTMLButtonElement>(`button[data-t="${CSS.escape(name)}"]`).click()
    baseHost.addEventListener('click', (e) => {
      if (!e.isTrusted && !isForwarded(e)) return
      const path = e.composedPath()
      const inside = path.slice(0, path.indexOf(baseHost))
      const hit = (props.triggers ?? []).find((t) =>
        t.on ? inside.some((n) => n instanceof Element && n.matches(t.on!)) : inside.includes(base.target(t.target!, baseView()) as HTMLElement),
      )
      if (!hit) return
      markHandled(e)
      press(hit.ask ? `af:ask:${hit.ask}` : 'af:open')
    })
    chatHost.addEventListener('keydown', (e) => {
      const option = (e.target as HTMLElement).closest<HTMLElement>('[data-t^="af:choose:"]')
      if (!option || (e.key !== 'Enter' && e.key !== ' ')) return
      e.preventDefault()
      e.stopPropagation()
      option.click()
    })
    root.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || wrap.dataset.open !== 'true') return
      e.stopPropagation()
      press('af:close')
      fab.focus()
    })

    // ---------- 建議提問只列目前基底畫面適用的 ----------
    /** 基底的畫面,連同裡面的網頁(shadow root) */
    const baseRoots = (): (HTMLElement | ShadowRoot)[] => [baseHost, ...[...baseHost.querySelectorAll('*')].flatMap((e) => (e.shadowRoot ? [e.shadowRoot] : []))]
    const find = (selector: string): Element[] => baseRoots().flatMap((root) => [...root.querySelectorAll(selector)])
    const visible = (e: Element): boolean => !e.matches(':disabled, .is-off') && (e.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) ?? true)
    /** 用 base:ask 協定的基底:按鈕不在畫面上就是現在不適用 */
    const asksItself = def.kinds.some((k) => k.endsWith('AskClose'))
    /** asks.when 有寫就照它;沒寫看這個提示詞的觸發點(triggers、data-bw-press、基底的 …:ask:代號)看不看得到;完全沒有觸發點的一直列 */
    const applies = (id: string): boolean => {
      const when = asks[id]?.when
      if (when) return find(when).some(visible)
      const own = (props.triggers ?? []).filter((t) => t.ask === id)
      const found = [
        ...own.flatMap((t) => (t.on ? find(t.on) : [base.target(t.target!, baseView())].filter((e) => !!e))),
        ...find(`[data-bw-press="af:ask:${CSS.escape(id)}"], [data-t$=":ask:${CSS.escape(id)}"]`),
      ]
      return found.length ? found.some(visible) : !own.length && !asksItself
    }

    /** 現在可以交代的事(AI 正在忙、等按確認卡、已經帶入提示詞時沒有) */
    const choices = (): string[] => (!state || busy || asking(state) || state.pending || incoming(state) ? [] : unsent(state).filter(applies))
    /** 輪到用 AI 了(腳本寫了 when 的提示詞現在適用):浮動按鈕呼吸,點開直接列出這一句 */
    const due = (): boolean => choices().some((id) => !!asks[id].when)
    fab.addEventListener('click', () => {
      if (due() && takeOver(dock)) menu = true
    })
    const footHtml = (st: AiFloatState, busy: boolean): string => {
      if (busy || asking(st) || st.pending || incoming(st)) return ''
      const chip = (id: string): string => `<button type="button" class="af-chip" data-t="af:ask:${esc(id)}">${esc(st.asks[id].label ?? st.asks[id].prompt)}</button>`
      // 基底已經換畫面、結果套不回去時不給按
      const apply = st.ready && doable(st, { aiApply: st.ready }) ? `<button type="button" class="af-main" data-t="af:apply:${esc(st.ready)}">${esc(st.asks[st.ready].resultLabel ?? '套用到畫面')}</button>` : ''
      return apply + (menu ? choices().map(chip).join('') : '')
    }

    /** 工具列不要蓋到基底自己的按鈕(連網頁裡的):垂直置中會蓋到就往上或往下挪 */
    const avoid = (): void => {
      // 工具列留在安全區內(flat 舞台:這一格就是安全區,不往外挪;其他舞台這一格左右有留白、又佔了大半個視窗時,才往外挪到視窗右緣),開合面板不移動
      const box = wrap.getBoundingClientRect()
      const scale = box.width / (wrap.offsetWidth || 1) || 1
      const page = document.documentElement.clientWidth
      const gap = !safeSize(root).flat && box.width > page * 0.6 ? Math.max(0, (page - box.right) / scale) : 0
      bar.style.right = gap ? `calc(${-gap.toFixed(1)}px + max(0.4em, env(safe-area-inset-right)))` : ''
      // session 側欄:面板所在區域夠寬才顯示(窄畫面與手機不顯示)
      wrap.dataset.sessions = String(sessionsOn && wrap.clientWidth >= SESSIONS_MIN_PX)
      // 浮動面板讓出工具列伸進這一格的寬度
      const reserve = bar.offsetWidth + 14 - gap
      root.style.setProperty('--af-reserve', `max(1em, calc(${reserve.toFixed(1)}px + env(safe-area-inset-right)))`)
      // 基底讓出的寬度只看收合時的工具列:展開(出現文字)是浮在畫面上,不把基底往左擠。展開中就暫時收合量一次(同步量,不會畫出來)
      let collapsedW = bar.offsetWidth
      if (bar.dataset.expanded === 'true') {
        bar.dataset.expanded = 'false'
        collapsedW = bar.offsetWidth
        bar.dataset.expanded = 'true'
      }
      const collapsedReserve = collapsedW + 14 - gap
      root.style.setProperty('--af-reserve-base', `max(1em, calc(${collapsedReserve.toFixed(1)}px + env(safe-area-inset-right)))`)
      if (wrap.dataset.panel === 'true') return
      bar.style.marginTop = ''
      const buttons = find('button').filter(visible).map((b) => b.getBoundingClientRect()).filter((r) => r.width)
      const covered = (): number => {
        const f = bar.getBoundingClientRect()
        return buttons.filter((r) => r.right > f.left && r.left < f.right && r.bottom > f.top && r.top < f.bottom).length
      }
      let best = { n: covered(), at: '' }
      for (const k of [-0.27, 0.27]) {
        if (!best.n) break
        bar.style.marginTop = `${Math.round(wrap.offsetHeight * k)}px`
        const n = covered()
        if (n < best.n) best = { n, at: bar.style.marginTop }
      }
      bar.style.marginTop = best.at
    }
    let busy = false
    /** 建議提問與浮動按鈕的位置都看基底現在的畫面:每次重畫,以及基底自己變了(學員點了網頁、切分頁)都重算 */
    if (props.avoid === 'shrink' || tools.some((t) => t.avoid === 'shrink')) wrap.dataset.avoid = 'shrink'
    const refresh = (): void => {
      if (!state) return
      kit.setIf(foot, 'html', footHtml(state, busy))
      if (!typed.textContent) kit.setIf(placeholder, 'text', choices().length ? '點這裡挑要交代的事' : emptyText)
      fab.classList.toggle('af-attend', !(state.open || incoming(state)) && due())
      const tool = openTool(state)
      let panelShown = false
      for (const t of tools) {
        const b = q(`.af-tool[data-t="af:tool:${CSS.escape(t.pane)}"]`)
        const on = toolOn(t)
        b.hidden = !on
        const isOpen = on && (t.actor ? state.panel === t.pane && panelOn(t) : tool === t.pane)
        if (t.actor && isOpen) panelShown = true
        b.setAttribute('aria-expanded', String(isOpen))
        b.classList.toggle('af-attend', !isOpen && on && !busy && !!t.when && find(t.when).some(visible))
      }
      // session 側欄的列(claude-desktop 每次重畫都換掉):可用鍵盤聚焦,hover 與聚焦樣式在 actor.css
      for (const r of chatHost.querySelectorAll<HTMLElement>('.cd-sessions .sess')) {
        r.tabIndex = 0
        r.setAttribute('role', 'button')
        if (r.classList.contains('on')) r.setAttribute('aria-current', 'true')
      }
      toolClose.hidden = !tool && !panelShown
      // toolbar: 'used' 的課:打開過 AI 面板、或開著任一獨立工具時才出現浮動工具列(工具開著卻沒有工具列,面板會蓋到右緣、也沒有地方切換)
      // 用 visibility 藏(不用 hidden):工具列藏著時仍佔位,基底讓出的寬度不會在它出現的那一刻突然縮窄
      q('.af-bar').dataset.off = String(props.toolbar === 'used' && !state.open && !state.chat.length && !state.panel && !tool && !panelShown)
      wrap.dataset.panel = String(!!tool || panelShown || wrap.dataset.open === 'true')
      avoid()
      makeRoom(panelShown)
    }
    /** avoid: shrink 的面板開著時:量面板佔的位置,基底(.af-base)的內距讓出同樣大小;寬畫面讓右邊,窄畫面(底部抽屜)讓下方 */
    const makeRoom = (toolShown: boolean): void => {
      let el: HTMLElement | null = null
      // 置中的面板不讓位(基底從右邊縮的算法對置中沒有意義)
      if (props.place === 'center') el = null
      else if (wrap.dataset.open === 'true') el = props.avoid === 'shrink' ? panel : null
      else if (toolShown && state?.panel) {
        const t = tools.find((x) => x.pane === state!.panel)
        el = t?.avoid === 'shrink' ? toolActors.get(t.pane)?.panel ?? null : null
      }
      const { r, b } = dockRoom({ width: wrap.clientWidth, height: wrap.clientHeight }, el ? { left: el.offsetLeft, top: el.offsetTop } : null)
      wrap.style.setProperty('--af-dock-r', `${r}px`)
      wrap.style.setProperty('--af-dock-b', `${b}px`)
    }
    // 視窗縮放、手機旋轉時面板位置會變:容器尺寸變了就重算(沒有 destroy 掛鉤,元素脫離文件後自己 disconnect)
    const sizeWatch = typeof ResizeObserver === 'function' ? new ResizeObserver(() => (root.isConnected ? refresh() : sizeWatch?.disconnect())) : null
    sizeWatch?.observe(wrap)
    const observer = new MutationObserver(() => refresh())
    const watched = new WeakSet<Node>()
    const watch = (): void => {
      for (const node of baseRoots()) {
        if (watched.has(node)) continue
        watched.add(node)
        observer.observe(node, { subtree: true, childList: true, attributes: true })
      }
    }

    return {
      render(frame, ms) {
        fit()
        const v = frame.view
        if (!v?.state) return
        state = v.state
        // aiLook:換 AI 介面外觀(沒寫 ai.looks 的腳本 look 永遠是 null,不會重掛)
        // 基底帶進來、還沒送出的提示詞若指定了外觀,面板先照那個外觀畫(送出時 state 才真的換外觀、清掉舊對話)
        const incomingLook = incoming(state) ? asks[incoming(state)!.id]?.look : undefined
        const wantLook = incomingLook ?? state.look
        if (wantLook !== mountedLook) {
          const next = chatOf(wantLook)
          if (bodyOf(next.props as Record<string, unknown>) === mountedBody) {
            // 同一個 Claude:只切聊天模式(class 與介面文字),面板不重掛、輸入框與對話內容不動
            chatOn = !!(next.props as { chat?: boolean }).chat
            mountedLook = wantLook
          } else mountChat(wantLook)
        }
        const ev = v.ev
        const kind = ev ? KINDS.find((k) => k in (ev.step as Step)) : undefined

        // 基底
        if (fixed) {
          const k = Math.min(baseHost.parentElement!.clientWidth / 1920, baseHost.parentElement!.clientHeight / 1080) || 1
          baseHost.style.transform = `translate(-50%, -50%) scale(${k.toFixed(4)})`
        }
        const bf = baseFrameAt(state, kind === 'base' || kind === 'aiApply' ? ev!.p : null, ms)
        // 工具列的安全區要在基底排版之前就定好,不然基底先寬後窄(或相反),內容會橫向跳一下
        avoid()
        // 結果送回基底時,學員自己操作過的網頁(data-held)要讓出來,改動才看得到。其他時候不動:那是學員手上的畫面
        if (kind === 'aiApply' && state.base.log.length > logShown) for (const el of baseHost.querySelectorAll<HTMLElement>('[data-held]')) delete el.dataset.held
        logShown = state.base.log.length
        base.render(bf as ActorFrame<unknown>, ms)

        // AI 面板
        const open = state.open || !!incoming(state)
        const toggled = ev && state.open !== state.from.open ? kit.ease.inOutCubic(kit.progress(ev.local, 0, 260)) : 1
        const shown = state.open ? toggled : open ? 1 : 1 - toggled
        wrap.dataset.open = String(open)
        fab.setAttribute('aria-expanded', String(open))
        dot.hidden = !state.ready
        panel.style.visibility = shown > 0 ? 'visible' : 'hidden'
        panel.style.opacity = shown.toFixed(3)
        panel.style.transform = shown < 1 ? `translateY(${((1 - shown) * 2).toFixed(3)}em)` : 'none'
        panel.inert = !open
        // 獨立工具的面板:開關淡入淡出,各工具演員照基底(sync)或自己的步驟演到哪一格
        for (const t of actorTools) {
          const rec = toolActors.get(t.pane)!
          const isOpen = state.panel === t.pane
          const was = state.from.panel === t.pane
          const fade = ev && isOpen !== was ? kit.ease.inOutCubic(kit.progress(ev.local, 0, 260)) : 1
          const vis = isOpen ? fade : was ? 1 - fade : 0
          const on = panelOn(t)
          rec.panel.style.visibility = vis > 0 && on ? 'visible' : 'hidden'
          rec.panel.style.opacity = vis.toFixed(3)
          rec.panel.style.transform = vis < 1 ? `translateY(${((1 - vis) * 2).toFixed(3)}em)` : 'none'
          rec.panel.inert = !(isOpen && on)
          rec.inst.render(toolFrameAt(state, t.pane, kind === 'tool' ? ev!.p : null, bf, ms) as unknown as ActorFrame<unknown>, ms)
        }
        chatHost.classList.toggle('dark', ai.dark ?? (typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches))
        const sending = kind === 'aiSend' && ev!.p < 1 ? sendAt(state, ev!.p) : null
        const talk = sending ?? chatAt(state, kind === 'ai' || (kind === 'aiChoose' && ev!.p < 1) ? ev!.p : null)
        drawChat(incomingLook && incomingLook !== state.look ? [] : talk.chat, talk.p, ms)
        busy = (kind === 'aiSend' || kind === 'aiChoose') && ev!.p < 1
        if (!isHeld(dock)) menu = false
        watch()
        const from = incoming(state)
        // 輸入框與送出鈕:送出中照時間表;腳本帶入提示詞時逐字打;其他時候整段放著等人按
        let composer = from ? inlineAsk(from, asks).prompt : state.pending ? state.asks[state.pending].prompt : null
        let pressing: number | null = null
        if (sending) {
          composer = sending.composer
          pressing = sending.press
        } else if (kind === 'aiOpen' && state.from.lead === 'type' && ev!.p < 1) {
          const prompt = state.asks[state.pending!].prompt
          composer = typedPart(prompt, ev!.p * (TOGGLE_MS + typeMs(prompt)) - TOGGLE_MS)
        } else if (kind === 'ai' && ev!.p < 1 && 'user' in (ev!.step as { ai: object }).ai) {
          // 腳本直接寫的發話:claude-desktop 自己打字,送出前一樣按一下
          const left = ev!.dur * (1 - ev!.p)
          if (left < PRESS_MS) pressing = 1 - left / PRESS_MS
        }
        fillComposer(composer, !sending && !(kind === 'aiOpen' && ev!.p < 1))
        pressSend(pressing)
        refresh()
        // 確認卡由學員按:選項掛上可以點的名稱
        const options = [...(chatHost.querySelectorAll<HTMLElement>('.cd-log .ask.pending'))].at(-1)?.querySelectorAll<HTMLElement>('[data-opt]')
        for (const o of options ?? []) {
          if (busy || !asking(state)) {
            delete o.dataset.t
            continue
          }
          o.dataset.t = `af:choose:${o.dataset.opt}`
          o.tabIndex = 0
          o.setAttribute('role', 'button')
        }
        // 學員自己做的:做到哪告訴基底(env-tabs 收到 ai:state 會讓主幹跟著走)與互動模式的時間軸。
        // 看狀態不看事件:演完之後舞台不再帶事件
        if (!state.flow) told = ''
        else if (!sending?.composer) {
          const phase = ev && (kind === 'aiSend' || kind === 'aiChoose') && ev.p < 1 ? 'work' : asking(state) ? 'ask' : 'done'
          const key = `${state.chat.length}:${phase}`
          if (told !== key) {
            told = key
            const done = phase === 'done' ? asks[state.flow]?.cue : undefined
            setTimeout(() => {
              if (phase !== 'done') baseHost.dispatchEvent(new CustomEvent('ai:state', { detail: phase }))
              else if (done) root.dispatchEvent(new CustomEvent('bw:cue', { bubbles: true, detail: done }))
            })
          }
        }
        if (resultCue && state.applied.includes(resultCue) && !(kind === 'aiApply' && ev!.p < 1)) {
          const cue = asks[resultCue].resultCue!
          resultCue = null
          setTimeout(() => root.dispatchEvent(new CustomEvent('bw:cue', { bubbles: true, detail: cue })))
        }
        // 學員點基底引出的詢問:不用再按送出
        if (from && state.byLearner && autoSent !== inlineAsk(from).key) {
          autoSent = inlineAsk(from).key
          setTimeout(() => press('af:send'))
        }
      },
      press(name) {
        if (!state) return null
        const from = incoming(state)
        if (from && name === 'af:send') return [{ aiSend: inlineAsk(from, asks), auto: true }] as unknown as ScriptStep[]
        if (name === 'af:close') {
          // 基底還在問的話一起收掉(套用過的基底自己會收)
          const inner = asked && closeStep(asked, def.kinds)
          const steps = [...(inner ? [{ base: inner }] : []), ...(state.open || !inner ? [{ aiClose: true }] : [])]
          return steps as unknown as ScriptStep[]
        }
        const step = ((): Step | null => {
          if (name === 'af:open') return { aiOpen: true }
          const home = { base: { pane: state!.float.home }, auto: true }
          if (name === 'af:tool-close') return state!.panel ? { toolClose: true } : openTool(state!) ? home : null
          if (name.startsWith('af:tool:') && Object.hasOwn(state!.tools, name.slice(8))) return state!.panel === name.slice(8) ? { toolClose: true } : { toolOpen: name.slice(8) }
          if (name.startsWith('af:tool:')) return openTool(state!) === name.slice(8) ? home : { base: { pane: name.slice(8) }, auto: true }
          if (name === 'af:send') return { aiSend: true, auto: true }
          // 學員選的提示詞直接帶入並送出;送過的只打開面板
          if (name.startsWith('af:ask:')) return state!.sent.includes(name.slice(7)) ? { aiOpen: true } : { aiSend: name.slice(7), auto: true }
          if (name.startsWith('af:choose:')) return { aiChoose: Number(name.slice(10)), auto: true }
          if (name.startsWith('af:apply:')) {
            const id = name.slice(9)
            if (asks[id]?.resultCue) resultCue = id
            return { aiApply: id }
          }
          return null
        })()
        if (!step) return (base.press?.(name)?.map((s) => ({ base: s, auto: true })) ?? null) as ScriptStep[] | null
        // 現在做不了(例如沒有待送出的提示詞、結果套用過了):不動
        return doable(state, step) ? [step as ScriptStep] : null
      },
      target(name) {
        if (name === 'window') return root
        if (name === 'fab') return fab
        if (name === 'panel') return panel
        if (name === 'prompt') return chatHost.querySelector<HTMLElement>('.cd-input')
        if (name === 'send') return send
        if (name === 'apply') return root.querySelector<HTMLElement>('.af-foot [data-t^="af:apply:"]')
        if (name.startsWith('base:')) return base.target(name.slice(5), baseView())
        if (name.startsWith('tool:')) {
          const [, id, ...rest] = name.split(':')
          const rec = toolActors.get(id)
          if (!rec) return null
          return rest.length ? rec.inst.target(rest.join(':') as never, null as never) : rec.panel
        }
        return claude.target(name as never, null as never)
      },
    }
  },
})

/** 掛載過的基底演員的 interrupts(這個演員的 interrupts 拿不到 props) */
const baseInterrupts: Record<string, (s: Step) => boolean> = {}

export default actor
