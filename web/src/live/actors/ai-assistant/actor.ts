// 演員 ai-assistant:AI 助手的「流程」。讀腳本的提示詞(asks)與動作,管狀態(開著沒、送出了沒、回覆演到哪、確認卡),
// 把畫面交給「展示員」(presenters.ts:claude 等)演;自己只畫面板外殼。右側的浮動按鈕(工具列)是舞台的,不在這裡:演員只宣告預設按鈕(toolbar)並回報狀態(toolState)。
// 它是舞台上的頂層演員:位置、大小、前後順序、顯示與否由舞台排位(layout.place);基底(編輯器、瀏覽器…)、播放器、工具面板都是別的演員。
// 動作:ai(對話多一則)、aiOpen(打開;帶代號就填入提示詞)、aiClose、aiSend(送出並回覆)、aiChoose(按確認卡)、aiApply(套用結果:result 由 dispatch 派給別的演員)、
//   aiLook(換外觀)、chatMode(聊天模式就地切換,轉給展示員)、asksOn(換現在可以列出的建議提問)。
// 訊號:hear 收基底(cast listens)的 base:ask,基底問提示詞時面板直接列出。
// 目標:window、panel、prompt、send、apply、其他交給展示員;fab(它在工具列上的按鈕)、bar(整條工具列)由舞台提供。
// 規格與設計見 ../../AI-ASSISTANT-DESIGN.md、INTERFACE.md。
import { defineActor, type ScriptStep } from '../../types'
import { kit } from '../../kit'
import { applyUnitPose, isCompactWidth } from '../../flatStage'
import { panelPose } from '../../stageUnits'
import { isHeld, markHandled, markLive, takeOver } from '../../liveSurface'
import { aiPropsOf, autoApplyOf, askTriggerSelector, phaseOf, triggersVisible, applyStep, asking, chatAt, chatModeOf, claimApply, dispatchOf, durationOf, initState, inlineAsk, KINDS, PRESS_MS, resultCueOf, sendAt, showsBaseAsk, TOGGLE_MS, typedPart, typeMs, unsent, type AiAssistantProps, type AiState, type BaseAsk, type InlineAsk, type Kind, type Step } from './model'
import { isDockedSlot, panelShown } from './model'
import { presenterOf, type PresenterHandle } from './presenters'
import './actor.css'

export type { AiAssistantProps, Ask } from './model'

const actor = defineActor<Kind, Step, AiAssistantProps, AiState, string>({
  name: 'ai-assistant',
  kinds: KINDS,
  page: true,
  bare: true,
  // 浮動工具:舞台保證外框 z 在所有基底之上(stageLayout.stackFloats)
  floating: true,
  selfPress: true,
  // 操作分類:開關面板、收合是觀看類;送出、提示詞、選項是觸發腳本類
  pressClass: (name) => (name === 'af:open' || name === 'af:close' ? 'view' : 'advance'),
  interrupts: (step) => !('aiClose' in step),
  init: initState,
  apply: applyStep,
  duration: (kind, step, props, prev) => durationOf(kind, step, props, prev),
  // 套用結果:舞台在 aiApply 之後多演 result 的每一項({ ...動作, on })
  dispatch: (kind, _step, _props, state) => dispatchOf(kind, state),
  autoFocus: () => undefined,
  // 右側工具列上的預設按鈕(按鈕由舞台畫);字可以用 props.ai.button 換
  toolbar: (props) => ({ label: props.ai?.button ?? '交給 AI', icon: 'spark', press: 'af:open' }),
  // 虛擬滑鼠:浮動按鈕是手指,輸入框是輸入游標,送出鈕是手指
  cursor(kind) {
    if (kind === 'aiOpen') return { moves: [{ at: 0, target: 'fab', shape: 'pointer' }], clickAt: 300 }
    if (kind === 'aiSend') return { moves: [{ at: 0, target: 'prompt', shape: 'text' }, { at: 900, target: 'send', shape: 'pointer' }], clickAt: 1200 }
    if (kind === 'aiApply') return { moves: [{ at: 0, target: 'apply', shape: 'pointer' }], clickAt: 300 }
    return null
  },

  mount(root, props) {
    const asks = props.asks ?? {}
    const presenter = presenterOf(props.presenter)
    root.classList.add('A-ai-assistant')
    const esc = kit.esc
    // 藏著的按鈕:觸發、網頁素材的 data-bw-press="af:ask:代號" 都點它,走一般的自由操作
    const hidden = ['af:send', ...Object.keys(asks).map((id) => `af:ask:${id}`)].map((n) => `<button type="button" hidden tabindex="-1" data-t="${esc(n)}"></button>`).join('')
    root.innerHTML = `${hidden}<div class="aa-wrap" data-slot="frame" data-open="false">
      <section class="af-panel" data-slot="panel" data-unit="chat"${props.place && props.place !== 'right' ? ` data-place="${props.place}"` : ''} aria-label="AI 對話" data-flow>
        <div class="af-chat-host"></div>
        <button type="button" class="af-close" data-t="af:close" aria-label="收合">✕</button>
      </section>
    </div>`
    const q = <E extends HTMLElement = HTMLElement>(s: string): E => root.querySelector<E>(s)!
    const wrap = q('.aa-wrap')
    /** 工具列上的「交給 AI」按鈕(舞台畫的):找得到才用,輸入框的鍵盤收合要把焦點還給它 */
    const fabOf = (): HTMLElement | null => root.closest('.live-stage')?.querySelector<HTMLElement>('.af-fab') ?? null
    const panel = q('.af-panel')
    const chatHost = q('.af-chat-host')
    // 展示員掛在面板裡;送出鈕、輸入框用展示員自己的。外觀(ai.looks)的內容不同時重掛一個新的展示員
    const foot = document.createElement('div')
    foot.className = 'af-foot'
    let ui!: PresenterHandle
    let input!: HTMLElement
    let typed!: HTMLElement
    let placeholder!: HTMLElement
    let send!: HTMLElement
    let dock!: HTMLElement
    let mountedBody = ''
    /** 外觀的 props 去掉 chat 之後的內容:一樣就只切聊天模式,不重掛 */
    const bodyOf = (p: Record<string, unknown>): string => JSON.stringify({ ...p, chat: undefined })
    let menu = false
    let busy = false
    let state: AiState | null = null
    let told = ''
    /** 對外訊號 'ai:state' 的目前準位(每次 render 由狀態推導;seek/回溯一致) */
    let aiPhase: 'work' | 'ask' | null = null
    const mountUi = (look: string | null): void => {
      const p = aiPropsOf(props, look)
      ui = presenter.mount(chatHost, p)
      ;({ input, typed, placeholder, send, dock } = ui.composer)
      mountedBody = bodyOf(p)
      // 建議提問與按鈕放在輸入框上方
      dock.prepend(foot)
      markLive(dock)
      input.addEventListener('click', (e) => {
        markHandled(e)
        if (!choices().length || !takeOver(dock, { view: true })) return
        menu = !menu
        refresh()
      })
      send.addEventListener('keydown', (e) => {
        if ((e.key !== 'Enter' && e.key !== ' ') || !send.dataset.t) return
        e.preventDefault()
        e.stopPropagation()
        send.click()
      })
    }
    // 基底(cast listens)發的詢問:hear 只記下來,下一次 render 才畫;dismissed 是學員收合過的那一次
    let asked: { from: string; ask: BaseAsk } | null = null
    let dismissed = ''
    /** resultCue 已處理到第幾次套用(null = 還沒看過狀態);已經排隊、還沒進時間軸的套用(連點只算一次) */
    let toldApply: number | null = null
    const queuedApply = new Map<string, { seq: number; at: number }>()
    const press = (name: string): void => q<HTMLButtonElement>(`button[data-t="${CSS.escape(name)}"]`).click()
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
      fabOf()?.focus()
    })

    // ---------- 建議提問只列目前畫面適用的(asks.when:舞台上看得到那個 CSS 選擇器) ----------
    const stageEl = (): ParentNode => root.closest('.fs-root') ?? document
    /** 舞台上演員 DOM 裡的 shadow root(browser 演員把網頁掛在裡面);結構很少變,快取 1 秒,避免每次 render 掃全部元素 */
    let shadows: { at: number; list: ShadowRoot[] } | null = null
    const shadowRoots = (): ShadowRoot[] => {
      const now = Date.now()
      if (!shadows || now - shadows.at > 1000) shadows = { at: now, list: [...stageEl().querySelectorAll('*')].flatMap((e) => (e.shadowRoot && !root.contains(e) ? [e.shadowRoot] : [])) }
      return shadows.list
    }
    const find = (selector: string, deep = false): Element[] =>
      [stageEl(), ...(deep ? shadowRoots() : [])].flatMap((r) => [...r.querySelectorAll(selector)]).filter((e) => !root.contains(e))
    const visible = (e: Element): boolean => !e.matches(':disabled, .is-off') && (e.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) ?? true)
    /** asks.when 有寫就照它;沒寫看這個提示詞的觸發點(data-bw-press="af:ask:代號"、[data-t$=":ask:代號"],含網頁裡的)看不看得到;找不到任何觸發點的一直列 */
    const applies = (id: string): boolean => {
      const when = asks[id]?.when
      if (when) return find(when).some(visible)
      return triggersVisible(find(askTriggerSelector(id), true).map(visible))
    }
    /** 現在可以交代的事(AI 正在忙、等按確認卡、已經帶入提示詞時沒有) */
    const choices = (): string[] => (!state || busy || asking(state) || state.pending ? [] : unsent(state).filter(applies))
    /** 輪到用 AI 了(腳本寫了 when 的提示詞現在適用,或 asksOn 指定了清單):浮動按鈕呼吸,點開直接列出這一句 */
    const due = (): boolean => choices().some((id) => !!asks[id].when) || (!!state?.offer && choices().length > 0)
    /** 基底現在問的、面板要主動顯示的詢問(還沒帶入/送出、學員沒收合過);步驟用的提示詞內容 */
    const incoming = (st: AiState): InlineAsk | null => (asked && showsBaseAsk(st, asked.ask) && inlineAsk(asked.from, asked.ask).key !== dismissed ? inlineAsk(asked.from, asked.ask, asks) : null)
    /** 套用鈕:等學員按的結果(ready),或這一步正在套用的那一句(讓示範游標找得到 apply) */
    const applyHtml = (st: AiState, applying: string | null): string => {
      const id = applying ?? st.ready
      return id ? `<button type="button" class="af-main" data-t="af:apply:${esc(id)}">${esc(st.asks[id].resultLabel ?? '套用到畫面')}</button>` : ''
    }
    const footHtml = (st: AiState, isBusy: boolean, applying: string | null): string => {
      if (isBusy || asking(st) || st.pending || incoming(st)) return ''
      const chip = (id: string): string => `<button type="button" class="af-chip" data-t="af:ask:${esc(id)}">${esc(st.asks[id].label ?? st.asks[id].prompt)}</button>`
      return applyHtml(st, applying) + (menu ? choices().map(chip).join('') : '')
    }

    /** 帶入輸入框的提示詞(null:輸入框照展示員自己畫的);ready 時送出鈕才能按 */
    const fillComposer = (text: string | null, ready: boolean): void => {
      if (text !== null) {
        kit.setIf(typed, 'text', text)
        kit.setIf(placeholder, 'text', text ? '' : ui.composer.emptyText)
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
    const pressSend = (v: number | null): void => {
      if (v === null) send.style.transform = send.style.boxShadow = send.style.filter = ''
      else if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) send.style.filter = 'brightness(0.75)'
      else {
        send.style.transform = `scale(${(1 - 0.22 * Math.sin(Math.PI * Math.min(1, v * 1.6))).toFixed(3)})`
        send.style.boxShadow = `0 0 0 ${(v * 0.9).toFixed(3)}em color-mix(in srgb, var(--claude) ${Math.round((1 - v) * 55)}%, transparent)`
      }
    }
    /** 建議提問與浮動按鈕的狀態:每次重畫都重算 */
    let applying: string | null = null
    const refresh = (): void => {
      if (!state) return
      kit.setIf(foot, 'html', footHtml(state, busy, applying))
      if (!typed.textContent) kit.setIf(placeholder, 'text', choices().length ? '點這裡挑要交代的事' : ui.composer.emptyText)
      // 輸入框現在有東西可挑 = 要點選的地方:游標顯示點選(手形)
      input.style.cursor = choices().length ? 'pointer' : ''
      input.classList.toggle('af-attend-input', state.open && !menu && !busy && due())
    }

    mountUi(null)
    // 外觀:要的外觀(提示詞指定的優先)內容和現在掛的不一樣就重掛;只差聊天模式就地切換
    const syncLook = (st: AiState, want: string | null): void => {
      if (bodyOf(aiPropsOf(props, want)) !== mountedBody) mountUi(want)
      ui.setChatMode?.(want === st.look ? chatModeOf(st, props) : !!aiPropsOf(props, want).chat)
    }

    return {
      render(frame, ms) {
        const v = frame.view
        if (!v?.state) return
        state = v.state
        const st = state
        const ev = v.ev
        const kind = ev ? KINDS.find((k) => k in (ev.step as Step)) : undefined
        const from = incoming(st)
        // 腳本收合面板(aiClose)時,基底還在問的那一句不再主動顯示
        if (from && kind === 'aiClose') dismissed = from.key
        const incomingLook = from ? from.look : undefined
        const wantLook = incomingLook ?? st.look
        syncLook(st, wantLook ?? null)
        applying = kind === 'aiApply' && ev!.p < 1 ? (st.from.apply ?? null) : null

        // AI 面板:開關姿態由時間算(桌機淡入淡出 + translateY;窄畫面收起往右滑出)
        const narrow = isCompactWidth(wrap.clientWidth)
        const toggling = ev && st.open !== st.from.open ? ev.local : null
        // 基底的詢問由面板接手(不是 state.open)時整個顯示,不演開關
        // 停靠模式:整位演員被腳本用 layout.place 排進 base/dock/rail/overlay/full 版位(舞台寫 data-place-slot)時,面板填滿那個版位、一直顯示(不需要 aiOpen、沒有 ✕);沒排位或用矩形/panel 時維持浮動面板
        const docked = isDockedSlot(root.closest<HTMLElement>('.slot')?.dataset.placeSlot)
        wrap.dataset.docked = String(docked)
        const open = panelShown(st.open, !!from, docked)
        const pose = !st.open && open ? { shown: 1, lift: 0, slide: 0 } : panelPose(st.open, st.from.open, toggling, narrow)
        wrap.dataset.open = String(open)
        applyUnitPose(panel, pose)
        panel.inert = !open
        ui.setDark((aiPropsOf(props, wantLook ?? null) as { dark?: boolean }).dark ?? false)
        const sending = kind === 'aiSend' && ev!.p < 1 ? sendAt(st, ev!.p) : null
        const talk = sending ?? chatAt(st, kind === 'ai' || (kind === 'aiChoose' && ev!.p < 1) ? ev!.p : null)
        ui.draw(incomingLook && incomingLook !== st.look ? [] : talk.chat, talk.p, ms)
        busy = (kind === 'aiSend' || kind === 'aiChoose') && ev!.p < 1
        if (!isHeld(dock)) menu = false
        // 輸入框與送出鈕:送出中照時間表;腳本帶入提示詞時逐字打;其他時候整段放著等人按
        let composer: string | null = from ? from.prompt : st.pending ? st.asks[st.pending].prompt : null
        let pressing: number | null = null
        if (sending) {
          composer = sending.composer
          pressing = sending.press
        } else if (kind === 'aiOpen' && st.from.lead === 'type' && ev!.p < 1) {
          const prompt = st.asks[st.pending!].prompt
          composer = typedPart(prompt, ev!.p * (TOGGLE_MS + typeMs(prompt)) - TOGGLE_MS)
        } else if (kind === 'ai' && ev!.p < 1 && 'user' in (ev!.step as { ai: object }).ai) {
          // 腳本直接寫的發話:展示員自己打字,送出前一樣按一下
          const left = ev!.dur * (1 - ev!.p)
          if (left < PRESS_MS) pressing = 1 - left / PRESS_MS
        }
        fillComposer(composer, !sending && !(kind === 'aiOpen' && ev!.p < 1))
        pressSend(pressing)
        // 示範游標(studio/interactive/cursor.ts)看它決定什麼時候點:還在打字 wait、按鈕按下中 press
        const typing = sending ? sending.composer !== null : kind === 'ai' && ev!.p < 1 && 'user' in (ev!.step as { ai: object }).ai
        if (pressing !== null) send.dataset.sending = 'press'
        else if (typing) send.dataset.sending = 'wait'
        else delete send.dataset.sending
        refresh()
        // 確認卡由學員按:選項掛上可以點的名稱
        for (const o of ui.choices()) {
          if (busy || !asking(st)) {
            delete o.dataset.t
            continue
          }
          o.dataset.t = `af:choose:${o.dataset.opt}`
          o.tabIndex = 0
          o.setAttribute('role', 'button')
        }
        // 學員做完這一輪:告訴互動模式(bw:cue)。看狀態不看事件:演完之後舞台不再帶事件
        aiPhase = sending?.composer ? null : phaseOf(st, busy)
        if (!st.flow) told = ''
        else if (!sending?.composer) {
          const phase = ev && (kind === 'aiSend' || kind === 'aiChoose') && ev.p < 1 ? 'work' : asking(st) ? 'ask' : 'done'
          const key = `${st.chat.length}:${phase}`
          if (told !== key) {
            told = key
            const cue = phase === 'done' ? asks[st.flow]?.cue : undefined
            if (cue) setTimeout(() => root.dispatchEvent(new CustomEvent('bw:cue', { bubbles: true, detail: cue })))
          }
        }
        // 套用完(aiApply 走完)發 resultCue:看狀態的套用次數,學員按的、autoApply、腳本寫的都一樣。這是 aiApply 這一步結束,不等派送出去的動作演完
        const done = resultCueOf(st, toldApply, kind === 'aiApply' && ev!.p < 1)
        toldApply = done.seq
        if (done.cue) {
          const cue = done.cue
          setTimeout(() => root.dispatchEvent(new CustomEvent('bw:cue', { bubbles: true, detail: cue })))
        }
      },
      // 對外的訊號:學員送出的那一輪做到哪(work 在做、ask 停在確認卡;沒有進行中的對話是 null)。env-tabs 的 hear 讀 'ai:state' 讓主幹跟著走
      signals: () => ({ 'ai:state': aiPhase }),
      // 基底的詢問(signals 的 base:ask;null = 收起):只記下來,下一次 render 才畫
      hear(fromId, signals) {
        const ask = signals['base:ask'] as BaseAsk | null | undefined
        if (ask && typeof ask === 'object' && typeof ask.prompt === 'string' && typeof ask.id === 'string') asked = { from: fromId, ask }
        else if (asked?.from === fromId) asked = null
      },
      press(name) {
        if (!state) return null
        const inbound = incoming(state)
        // 基底問的提示詞:按送出就把那句帶內容送出(不用先在 asks 登記)
        if (inbound && name === 'af:send') return [{ aiSend: inbound, auto: true }] as unknown as ScriptStep[]
        const step = ((): Step | null => {
          if (name === 'af:close' || (name === 'af:open' && state!.open)) {
            // 基底還在問的那一句收合後不再主動顯示(基底自己的詢問狀態不動)
            if (inbound) dismissed = inbound.key
            return { aiClose: true }
          }
          if (name === 'af:open') {
            // 輪到用 AI(腳本寫了 when 的提示詞現在適用):打開時直接列出建議
            if (due() && takeOver(dock, { view: true })) menu = true
            return { aiOpen: true }
          }
          if (name === 'af:send') return { aiSend: true, auto: true }
          // 學員選的提示詞直接帶入並送出;送過的只打開面板
          if (name.startsWith('af:ask:')) return state!.sent.includes(name.slice(7)) && !asks[name.slice(7)]?.autoApply ? { aiOpen: true } : { aiSend: name.slice(7), auto: true }
          if (name.startsWith('af:choose:')) return { aiChoose: Number(name.slice(10)), auto: true }
          if (name.startsWith('af:apply:')) {
            return { aiApply: name.slice(9) }
          }
          return null
        })()
        if (!step) return null
        // 現在做不了(例如沒有待送出的提示詞):不動
        let after: AiState
        try {
          after = applyStep(state, KINDS.find((k) => k in step)!, step)
        } catch {
          return null
        }
        // 連點:同一句的套用已經排進去、畫面還沒更新時不再排第二個(驗證都過了才記,回 null 不留副作用)
        if ('aiApply' in step && !claimApply(queuedApply, state, String(step.aiApply), Date.now())) return null
        // autoApply 的提示詞:回覆演完接著套用(回覆裡有確認卡的,最後一張按過、回覆走完才接)
        const auto = autoApplyOf(step, after)
        if (auto) {
          if (!claimApply(queuedApply, state, auto, Date.now())) return null
          return [step, { aiApply: auto, auto: true }, ...(asks[auto].follow ?? [])] as unknown as ScriptStep[]
        }
        return [step as ScriptStep]
      },
      // 工具列上的按鈕回報:開著沒、用過沒(聊過)、輪到用 AI 或腳本已經帶入提示詞等學員打開面板(按鈕呼吸)
      toolState() {
        if (!state) return null
        return { open: state.open, used: state.open || state.chat.length > 0, attend: !state.open && (due() || (!!state.pending && !busy) || !!state.ready || !!(asked && incoming(state))) }
      },
      target(name) {
        if (name === 'window') return root
        if (name === 'panel') return panel
        if (name === 'prompt') return input
        if (name === 'send') return send
        // 提示詞按鈕(場景進場目標 "as:ask:<代號>"):只在面板開著、這個提示詞列出時存在
        if (name.startsWith('ask:')) return panel.querySelector<HTMLElement>(`.af-chip[data-t="af:ask:${CSS.escape(name.slice(4))}"]`)
        if (name === 'apply') return foot.querySelector<HTMLElement>('.af-main')
        return ui.target(name)
      },
    }
  },
})

export default actor
