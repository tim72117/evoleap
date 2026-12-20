// claude-desktop 的網頁大小呈現(look: card)與可操作(props.try):iOS／macOS 樣式的標題列與輸入框、模式選單,
// 以及學員接手後自己往下跑。畫面一樣交給演員的 paint,這裡只負責排出「事件」。
import { kit } from '../../kit'
import { markHandled, markLive, takeOver, watchSurface } from '../../liveSurface'
import type { ActorEvent } from '../../types'
import type { ClaudeKind, ClaudeProps, ClaudeStep } from './actor'

export type Mode = 'auto' | 'ask' | 'plan' | 'accept'
/** then:學員每個確認都同意、跑完後要按的按鈕(data-t 名稱) */
export type TryTask = { prompt: string; then?: string; flows: Record<Mode, ClaudeStep[]> }
/** blank:一開始輸入框是空的(學員自己從任務選單挑);預設放著第一個任務 */
export type TryProps = { tasks: TryTask[]; blank?: boolean }
/** 事件之外的畫面:顯示的模式(null 照事件)、輸入框裡預備的任務、開著的浮層 */
export type View = { mode: Mode | null; draft: string; popup: 'mode' | 'tasks' | null; hover: Mode | null; only?: number | null; hint?: string }
type Ev = ActorEvent<ClaudeStep, ClaudeKind>

/** 示範選模式:停在要選的那一項、換過去、整段長度 */
export const PICK = { hover: 600, done: 1100, dur: 1300 }
export const NO_ANSWER = '沒有回答'

const MODE_MENU: { id: Mode; label: string; hint: string }[] = [
  { id: 'ask', label: 'Manual', hint: '改檔案、跑指令之前都先問你' },
  { id: 'accept', label: 'Accept edits', hint: '改檔案、搬檔案不問，其他指令多半會問' },
  { id: 'plan', label: 'Plan mode', hint: '只讀資料、提計畫，你同意才離開這個模式動手' },
  { id: 'auto', label: 'Auto', hint: '自己做完，有風險的會擋下來（看不到代表帳號沒開放）' },
]

/** 輸入框的線條圖示(24×24,顏色跟著文字) */
const icon = (d: string, cls = ''): string => `<svg class="cm-ic${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`
const ICON = {
  plus: 'M12 5.5v13M5.5 12h13',
  folder: 'M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z',
  chevron: 'm7.5 10 4.5 4.5L16.5 10',
  send: 'M12 18.5v-13M6.5 11 12 5.5l5.5 5.5',
  back: 'M14.5 5.5 8 12l6.5 6.5',
  more: 'M6 12h.01M12 12h.01M18 12h.01',
  mic: 'M12 4a2.75 2.75 0 0 1 2.75 2.75v4.5a2.75 2.75 0 0 1-5.5 0v-4.5A2.75 2.75 0 0 1 12 4zM6.5 11a5.5 5.5 0 0 0 11 0M12 16.5V20',
}

/** card 的標題列、對話區與輸入框(class 和一般版相同,演員的 paint 不用分兩套);interactive 時控制項是按鈕 */
export function cardMain(c: { folder: string; branch: string | null; model: string; labels: { placeholder: string } }, interactive: boolean): string {
  const esc = kit.esc
  const folder = esc(c.folder.split('/').pop())
  const control = (cls: string, attrs: string, body: string): string => (interactive ? `<button type="button" class="${cls}" ${attrs}>${body}</button>` : `<span class="${cls}">${body}</span>`)
  return `<header class="cd-head"><span class="cm-navbtn" aria-hidden="true">${icon(ICON.back)}</span><div class="cm-title"><div class="cd-sessTitle"></div><div class="cd-sessMeta"></div></div><span class="cd-panelBtn" hidden title="Panel">▤</span><span class="cm-navbtn" aria-hidden="true">${icon(ICON.more)}</span></header>
    <div class="cd-scroll"><div class="cd-log"><div class="cd-blocks"></div><div class="cd-status"></div><div class="cd-tail"></div></div></div>
    <div class="cm-dock"><div class="cm-pop"></div><div class="cd-composer">
      ${control('cd-input', 'data-open="tasks" aria-label="輸入框：挑一個任務"', '<span class="cd-typed"></span><span class="cd-caret off"></span><span class="cd-placeholder"></span>')}
      <div class="cd-bar">
        <span class="cm-plus" aria-hidden="true">${icon(ICON.plus)}</span>
        <span class="chip cd-folder">${icon(ICON.folder)}${folder}</span>
        <span class="chip cd-branch"${c.branch ? '' : ' hidden'}>⑂ ${esc(c.branch || '')}</span>
        <span class="grow"></span>
        <span class="cm-model cd-model">${esc(c.model)}</span>
        ${control('chip cd-mode', 'data-open="mode" aria-haspopup="menu"', `<i class="cm-dot"></i><span class="cm-modename"></span>${icon(ICON.chevron, ' cm-chev')}`)}
        <span class="cm-mic" aria-hidden="true">${icon(ICON.mic)}</span>
        ${control('cd-send', 'data-send aria-label="送出"', icon(ICON.send))}
      </div>
    </div></div>`
}

export function popupHtml(popup: View['popup'], mode: Mode, draft: string, trial: TryProps | undefined, only?: number | null, note?: string): string {
  if (!popup) return ''
  const item = (attrs: string, checked: boolean, body: string): string => `<button type="button" class="item" role="menuitemradio" aria-checked="${checked}" ${attrs}>${body}<i>${checked ? '✓' : ''}</i></button>`
  const items =
    popup === 'mode'
      ? MODE_MENU.map((m) => item(`data-mode="${m.id}"`, m.id === mode, `<b>${m.label}</b><span>${m.hint}</span>`))
      : (trial?.tasks ?? []).flatMap((t, i) => (only === undefined || only === i ? [item(`data-task="${i}"`, t.prompt === draft, `<b>${kit.esc(t.prompt)}</b>`)] : []))
  if (popup === 'tasks' && !items.length) items.push(item('disabled', false, `<b>${kit.esc(note ?? '這一步沒有要交代 AI 的事')}</b>`))
  return `<div class="cm-backdrop"></div><div class="cm-menu ${popup}" role="menu"><div class="cm-sheet-title">${popup === 'mode' ? '模式' : '挑一個任務'}</div>${items.join('')}</div>`
}

/** 講解時的畫面(只看事件):模式選單開合;輸入框一開始放著第一個任務(blank 時是空的),送出後清空 */
export function scriptView(events: Ev[], card: boolean, trial: TryProps | undefined): View {
  const view: View = { mode: null, draft: trial?.blank ? '' : (trial?.tasks[0]?.prompt ?? ''), popup: null, hover: null }
  if (!card) return view
  // 送出後輸入框清空(打字打到一半的那一段由演員自己畫)
  for (const e of events) if (e.kind === 'user' && trial?.tasks.some((t) => t.prompt === (e.step as { user: string }).user)) view.draft = ''
  const last = events.at(-1)
  // 停著開到下一個動作(旁白比動作長時,多出來的時間也開著)
  if (last?.kind === 'modeMenu') view.popup = 'mode'
  if (last?.kind === 'mode' && last.local < PICK.done) {
    view.popup = 'mode'
    if (last.local >= PICK.hover) view.hover = (last.step as { mode: Mode }).mode
  }
  return view
}

/** 事件的排程(沒有 local、p) */
type Planned = { kind: ClaudeKind; step: ClaudeStep; start: number; dur: number }
type Answer = { i: number; at: number }
/** starts:接手時畫面上已經演到的步驟各自開始的時間(照講解);joined:接手的那一刻,之後的步驟從這裡往下排 */
type Run = { task: number; mode: Mode; start: number; answers: Answer[]; starts?: number[]; joined?: number; fired?: boolean; told?: string }
type Session = { history: Planned[]; run: Run | null; mode: Mode; draft: string; popup: View['popup'] }

const kindOf = (s: ClaudeStep): ClaudeKind => (['user', 'say', 'tool', 'edit', 'todos', 'ask', 'choose'] as const).find((k) => k in s)!
/** props.try 寫錯在載入時就報出來 */
export function checkTry(trial: TryProps): void {
  if (!trial.tasks?.length) throw new Error('claude-desktop 的 props.try 要有 tasks')
  for (const [n, task] of trial.tasks.entries()) {
    const where = `props.try.tasks[${n}]`
    if (!task.prompt) throw new Error(`${where} 要有 prompt`)
    for (const m of MODE_MENU) {
      const flow = task.flows?.[m.id]
      if (!flow) throw new Error(`${where}.flows 少了 ${m.id}`)
      for (const step of flow) {
        if (!(['tool', 'edit', 'say', 'todos', 'ask'] as const).some((k) => k in step)) throw new Error(`${where}.flows.${m.id} 只能用 tool、edit、say、todos、ask:${JSON.stringify(step).slice(0, 60)}`)
        if ('select' in step) throw new Error(`${where}.flows.${m.id} 的 ask 不能寫 select(學員自己回答)`)
      }
    }
  }
}

/** 兩格之間時間倒退或往前跳超過這麼多毫秒:是換了位置,不是正常播放 */
const JUMP_BACK = 50
const JUMP_AHEAD = 1000
/** 跑完到按 then 之間留給學員看結果的時間 */
const THEN_MS = 1200

type Options = {
  window: HTMLElement
  trial: TryProps
  props: ClaudeProps
  duration: (kind: ClaudeKind, step: ClaudeStep) => number
  /** 示範回答按下去的時間(choose 這一步開始後):在這之前接手,這個回答不算 */
  clickAt: (step: ClaudeStep) => number
  draw: (events: Ev[], ms: number, view: View) => void
}

export function attachTry({ window: win, trial, props, duration, clickAt, draw }: Options) {
  markLive(win)
  // 捲動對話也是畫面變化(沒接手的話,講解會一直捲回最下面)
  watchSurface(win, win, { scrollOnly: true })
  /** 畫面上現在的樣子(學員接手時從這裡接) */
  let last: { events: Ev[]; ms: number; view: View } = { events: [], ms: 0, view: { mode: null, draft: trial.blank ? '' : (trial.tasks[0]?.prompt ?? ''), popup: null, hover: null } }
  let session: Session | null = null
  /** 外面的主幹(例如架構圖)走到哪一步:只列、只預填第幾個任務。undefined:沒有主幹,照舊;null:這一步沒有任務 */
  let only: number | null | undefined
  /** 有主幹時輸入框空著時的提示 */
  let hint: string | undefined
  /** 講解畫的最後一格(還沒套主幹) */
  let scripted: View = last.view
  const staged = (view: View): View => {
    if (only === undefined) return view
    // 有主幹時不預填:輸入框空著,學員自己點開挑(示範播放只演打字和送出,不開清單)
    return { ...view, only, hint, draft: '' }
  }
  /** 一個做完(每個確認都同意)的任務在對話裡留下的紀錄 */
  const record = (i: number): Planned[] =>
    [{ user: trial.tasks[i].prompt } as ClaudeStep, ...trial.tasks[i].flows.ask.flatMap((s) => ('ask' in s ? [s, { choose: 1 } as ClaudeStep] : [s]))].map((step) => ({ kind: kindOf(step), step, start: 0, dur: 1 }))
  /** 還沒接手時學員打開的浮層:只是看看,畫面內容沒變,影片照播 */
  let peek: View['popup'] = null
  /** 講解自己開著的浮層被學員關掉了:到講解的浮層結束前都不畫 */
  let dismissed = false
  /** 時間軸時間和 performance.now 的差 */
  let offset = 0
  let raf = 0

  /** 一輪任務排成事件;排到停在確認、或整個跑完 */
  const expand = (run: Run): { events: Planned[]; waiting: ClaudeStep | null } => {
    const task = trial.tasks[run.task]
    const events: Planned[] = [{ kind: 'user', step: { user: task.prompt }, start: run.start, dur: 1 }]
    let t = run.start + 400
    let asked = 0
    for (const [k, step] of task.flows[run.mode].entries()) {
      const kind = kindOf(step)
      const dur = duration(kind, step)
      t = run.starts?.[k] ?? Math.max(t, run.joined ?? 0)
      events.push({ kind, step, start: t, dur })
      if (kind !== 'ask') {
        t += dur + 150
        continue
      }
      const a = run.answers[asked++]
      if (!a) return { events, waiting: step }
      const at = Math.max(t, a.at)
      // 學員自己按的:回答這一步排在已經演完的位置
      const choose = { choose: a.i }
      const len = duration('choose', choose)
      events.push({ kind: 'choose', step: choose, start: at - len, dur: len })
      t = at + 250
      if (a.i === 0) {
        const denied = (step as { denied?: string }).denied
        if (denied) events.push({ kind: 'say', step: { say: denied }, start: t, dur: duration('say', { say: denied }) })
        break
      }
    }
    return { events, waiting: null }
  }
  const eventsAt = (s: Session, v: number): Ev[] =>
    [...s.history, ...(s.run ? expand(s.run).events : [])]
      .filter((e) => e.start <= v)
      .map((e) => ({ ...e, local: v - e.start, p: kit.clamp((v - e.start) / e.dur) }))

  /** 從畫面目前的樣子接手:跑到一半的任務照 flows 接著跑,還沒按下的示範回答不算 */
  const fromScreen = (): Session => {
    const { events, ms, view } = last
    let mode: Mode = view.mode ?? props.mode ?? 'auto'
    let draft = view.draft
    let run: Run | null = null
    let from = events.length
    events.forEach((e, i) => {
      if (e.kind === 'mode' && e.local >= PICK.done) mode = (e.step as { mode: Mode }).mode
      if (e.kind === 'user') {
        const task = trial.tasks.findIndex((t) => t.prompt === (e.step as { user: string }).user)
        if (task < 0) return
        // 打字打到一半:算已經放進輸入框,還沒送出
        if (e.p < 1) {
          draft = trial.tasks[task].prompt
          from = Math.min(from, i)
          return
        }
        run = { task, mode, start: e.start + e.dur - 1, answers: [], starts: [], joined: ms }
        from = i
      }
      if (run && i > from && (e.kind === 'tool' || e.kind === 'edit' || e.kind === 'say' || e.kind === 'todos' || e.kind === 'ask')) (run as Run).starts!.push(e.start)
      if (e.kind === 'choose' && run && e.local >= clickAt(e.step)) {
        const choice = (e.step as { choose: number }).choose
        const current: Run = run
        const waiting = expand(current).waiting as { approve?: Mode } | null
        current.answers.push({ i: choice, at: e.start + clickAt(e.step) })
        if (waiting?.approve && choice > 0) mode = waiting.approve
      }
    })
    return { history: events.slice(0, from), run, mode, draft, popup: null }
  }

  /** 任務寫了 then:學員每個確認都同意、整段跑完後,按一次演員身上 data-t 是那個名稱的按鈕(例如切回另一個分頁) */
  const finished = (run: Run | null, v: number): void => {
    const then = run && trial.tasks[run.task].then
    if (!run || !then || run.fired || run.answers.some((a) => a.i === 0)) return
    // 流程裡有確認卡的,要學員答過才算;沒有確認卡的,跑完就按
    if (!run.answers.length && trial.tasks[run.task].flows[run.mode].some((s) => 'ask' in s)) return
    const { events, waiting } = expand(run)
    const last = events[events.length - 1]
    if (waiting || !last || v < last.start + last.dur + THEN_MS) return
    run.fired = true
    win.closest('.slot')?.querySelector<HTMLElement>(`[data-t="${CSS.escape(then)}"]`)?.click()
  }
  /** 學員送出的任務現在到哪裡(work 在做、ask 停在確認卡、stop 被拒絕),有變就往外講:架構圖(主幹)照這個走,不超前 */
  const tell = (run: Run | null, v: number): void => {
    if (!run) return
    const { events, waiting } = expand(run)
    const asked = waiting && events[events.length - 1].start <= v
    const state = run.answers.some((a) => a.i === 0) ? 'stop' : asked ? 'ask' : 'work'
    if (run.told === state) return
    run.told = state
    told = state
    // 只叫舞台(或外面的容器)現在來問 signals():訊號本身由狀態推導,不帶在事件裡
    win.dispatchEvent(new CustomEvent('actor:signal', { bubbles: true, composed: true }))
  }
  /** 學員送出的任務現在到哪裡(tell 最近告訴的;學員不在操作就是 null):對外的訊號 'ai:state' */
  let told: string | null = null
  const frame = (): void => {
    if (!session) return
    // 按了播放或換位置:data-held 拿掉,畫面交回腳本
    if (win.dataset.held === undefined) {
      session = null
      if (told !== null) {
        told = null
        win.dispatchEvent(new CustomEvent('actor:signal', { bubbles: true, composed: true }))
      }
      return
    }
    const v = performance.now() + offset
    tell(session.run, v)
    finished(session.run, v)
    draw(eventsAt(session, v), v, { mode: session.mode, draft: session.draft, popup: session.popup, hover: null, only, hint })
    raf = requestAnimationFrame(frame)
  }
  const show = (s: Session): void => {
    cancelAnimationFrame(raf)
    session = s
    frame()
  }
  const focus = (selector: string): void => win.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true })

  /** 浮層開合只重畫目前這一格(暫停中播放器不會自己重畫) */
  const setPeek = (popup: View['popup']): void => {
    const opener = shownPopup()
    peek = popup
    dismissed = !popup && !!last.view.popup
    draw(last.events, last.ms, overlay(last.view))
    // 鍵盤:開選單把焦點帶進去,選完回到打開它的按鈕(不掉到頁面上,空白鍵才不會變成播放)
    if (popup) focus('.cm-menu [aria-checked="true"]')
    else if (opener) focus(`[data-open="${opener}"]`)
  }
  const overlay = (view: View): View => (peek ? { ...view, popup: peek, hover: null } : dismissed ? { ...view, popup: null, hover: null } : view)
  /** 還沒接手時,畫面上現在開著哪個浮層(學員開的,或講解開的) */
  const shownPopup = (): View['popup'] => overlay(last.view).popup

  win.addEventListener('click', (e) => {
    const d = (e.target as Element).closest<HTMLElement>('button')?.dataset ?? {}
    const popup = session ? session.popup : shownPopup()
    // 這一下有作用(按到按鈕,或關掉浮層):播放器不用再拿它叫控制列
    if (popup || d.open || d.mode || d.task || d.send !== undefined || d.opt !== undefined) markHandled(e)
    if (!session) {
      const now = fromScreen()
      // 開、關浮層,或選了本來就是的模式和任務:內容沒變,不打斷影片
      // 有主幹的任務清單要接手(影片停下來)才開,播放中不出現清單
      if (d.open && !(d.open === 'tasks' && only !== undefined)) return setPeek(popup === d.open ? null : (d.open as View['popup']))
      const same = (d.mode && d.mode === now.mode) || (d.task && trial.tasks[Number(d.task)].prompt === now.draft)
      if (same || (d.mode === undefined && d.task === undefined && d.send === undefined && d.opt === undefined)) return popup ? setPeek(null) : undefined
      offset = last.ms - performance.now()
    }
    const s = session ?? fromScreen()
    const v = performance.now() + offset
    const next: Session = { ...s, popup: null }
    if (d.open) next.popup = popup === d.open ? null : (d.open as View['popup'])
    else if (d.mode) next.mode = d.mode as Mode
    else if (d.task) next.draft = trial.tasks[Number(d.task)].prompt
    else if (d.send !== undefined) {
      const task = trial.tasks.findIndex((t) => t.prompt === s.draft)
      if (task >= 0) {
        // 上一個任務停在確認就放著,跑完的留在對話裡
        next.history = [...s.history, ...(s.run ? expand(s.run).events.filter((x) => x.start <= v) : [])]
        next.run = { task, mode: s.mode, start: v, answers: [] }
        next.draft = '' // 送出後輸入框清空
      }
    } else if (d.opt !== undefined && s.run) {
      const waiting = expand(s.run).waiting as { approve?: Mode } | null
      if (waiting) {
        const i = Number(d.opt)
        next.run = { ...s.run, answers: [...s.run.answers, { i, at: v }] }
        if (waiting.approve && i > 0) next.mode = waiting.approve
      }
    }
    // 接手(影片停下來)只在內容真的要變的時候
    const changes = !!s.popup || !!next.popup || next.mode !== s.mode || next.draft !== s.draft || next.run !== s.run
    if (!changes) return
    // 這個播放器沒有接自由操作:不能改畫面,至少把浮層關掉
    if (!takeOver(win)) return setPeek(null)
    peek = null
    dismissed = false
    const opener = popup
    show(next)
    if (next.popup) focus('.cm-menu [aria-checked="true"]')
    else if (opener) focus(`[data-open="${opener}"]`)
  })
  win.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !(session ? session.popup : shownPopup())) return
    e.stopPropagation()
    if (!session) return setPeek(null)
    const opener = session.popup
    show({ ...session, popup: null })
    focus(`[data-open="${opener}"]`)
  })

  return {
    /** 對外的訊號('ai:state':work 在做、ask 停在確認卡、stop 被拒絕;學員不在操作是 null) */
    told: (): string | null => told,
    held: (): boolean => win.dataset.held !== undefined,
    /** 外面(例如另一個分頁的按鈕)幫學員把第 i 個任務的那句話放進輸入框(送出由學員按);
     * send = true 直接送出,用「詢問權限」模式跑,學員在確認卡上回答 */
    fill(i: number, send = false): void {
      const task = trial.tasks[i]
      if (!task) return
      if (!session) offset = last.ms - performance.now()
      const s = session ?? fromScreen()
      if (!takeOver(win)) return
      peek = null
      dismissed = false
      const v = performance.now() + offset
      // 上一句打字打到一半的拿掉,輸入框一律換成這次的
      const history = s.history.filter((e) => e.kind !== 'user' || e.start + e.dur <= v)
      const next: Session = { ...s, history, popup: null, draft: task.prompt }
      if (send) {
        next.history = [...history, ...(s.run ? expand(s.run).events.filter((x) => x.start <= v) : [])]
        next.run = { task: i, mode: 'ask', start: v, answers: [] }
        next.mode = 'ask'
        next.draft = ''
      }
      show(next)
    },
    /** 主幹走到某一步:第 current 個任務是現在要做的(null 沒有),done 是之前已經做完的。
     * held:學員自己在操作主幹,對話也跟著變成「到這一步為止」的內容 */
    stage(current: number | null, done: number[], held: boolean, note?: string): void {
      only = current
      hint = note
      if (!held) {
        // 主幹回到示範(按了播放、切回自動播放):學員那份對話收掉,不要再接手把影片停住
        session = null
        return draw(last.events, last.ms, overlay((last.view = staged(scripted))))
      }
      if (!session) offset = last.ms - performance.now()
      const s = session ?? fromScreen()
      if (!takeOver(win)) return
      const v = performance.now() + offset
      const shown = [...s.history, ...(s.run ? expand(s.run).events.filter((e) => e.start <= v) : [])]
      const has = trial.tasks.flatMap((t, i) => (i !== current && shown.some((e) => e.kind === 'user' && (e.step as { user: string }).user === t.prompt) ? [i] : []))
      const same = String(has) === String([...done].sort((a, b) => a - b))
      const running = s.run?.task === current
      // 學員自己挑好的那句留著,其他一律清空(不代填)
      const draft = current !== null && !running && s.draft === trial.tasks[current].prompt ? s.draft : ''
      show(same ? { ...s, popup: null, draft } : { ...s, history: done.flatMap(record), run: null, popup: null, draft })
    },
    /** 講解畫的每一格:記下來,回傳要畫的畫面(疊上學員打開的浮層) */
    seen(events: Ev[], ms: number, view: View): View {
      // 拖了時間軸或重播:學員打開(或關掉)的浮層不跟過去
      if (ms < last.ms - JUMP_BACK || ms > last.ms + JUMP_AHEAD) peek = null, dismissed = false
      if (!view.popup) dismissed = false
      scripted = view
      last = { events, ms, view: staged(view) }
      return overlay(last.view)
    },
  }
}
