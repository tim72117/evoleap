// 演員 claude-modes:擬真的 Claude 桌面版,學員在真的位置操作,比較四種模式的差別。
// 點輸入框下面的模式鈕開選單切模式、點輸入框挑任務、按 ↑ 送出,確認卡按允許或拒絕。
// 講解時照腳本演;整個視窗是 data-live,學員隨時可以接手(自由操作見 live/README.md)。
// 外觀沿用 claude-desktop,手機是 iOS 版 Claude 的樣子(導覽列、底部面板),桌機是 macOS 版(視窗、浮出選單、寬畫面有側欄)。流程是示範用的簡化版,不會真的執行任何東西。
//
// props:{ "look": "card" }
// 動作:
//   { "pick": "ask"|"accept"|"plan"|"auto" }   打開模式選單、選這個模式
//   { "send": "site"|"clean" }                 在輸入框打出任務、送出,照目前的模式跑
//   { "answer": "allow"|"deny" }               回答目前停住的確認
//   { "menu": true }                           打開模式選單停著(給說明用;下一個動作自動關掉)
// 目標:mode(模式鈕)、menu(模式選單)、input、send、log、ask(待回答的確認)

import { kit } from '../../kit'
import { defineActor, type ActorEvent, type CommonStepFields } from '../../types'
import { webSize } from '../../webSize'
import '../claude-desktop/actor.css'
import './actor.css'

type Mode = 'ask' | 'accept' | 'plan' | 'auto'
type Task = 'site' | 'clean'
export type ClaudeModesStep = CommonStepFields & ({ pick: Mode } | { send: Task } | { answer: 'allow' | 'deny' } | { menu: true })
type Kind = 'pick' | 'send' | 'answer' | 'menu'
type Answer = { i: 0 | 1; at: number }
type Run = { mode: Mode; task: Task; answers: Answer[] }
/** past 是之前跑完(或放著)的任務,留在對話裡;draft 是輸入框裡預備送出的任務 */
type State = { mode: Mode; past: Run[]; cur: Run | null; draft: Task }

const MODES: { id: Mode; label: string; hint: string }[] = [
  { id: 'ask', label: 'Manual', hint: '改檔案、跑指令之前都先問你' },
  { id: 'accept', label: 'Accept edits', hint: '改檔案不問，指令還是會問' },
  { id: 'plan', label: 'Plan mode', hint: '只讀資料、提計畫，你同意才動手' },
  { id: 'auto', label: 'Auto', hint: '自己做完，有風險的動作會擋下來' },
]
const modeOf = (id: Mode) => MODES.find((m) => m.id === id)!
const TASKS: Record<Task, string> = {
  site: '幫我做一個個人網頁，做完打開看看。',
  clean: '把上一層資料夾裡不要的東西清掉。',
}
/** 講解時打字的速度(字/秒);選單開著到選好的時間 */
const CPS = 18
const PICK = { hover: 600, done: 1100, dur: 1300 }

const esc = kit.esc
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
const user = (text: string) => () => `<div class="user">${esc(text)}</div>`
const say = (text: string) => () => `<div class="say"><p>${esc(text).replace(/\n/g, '<br>')}</p></div>`
const tool = (verb: string, arg: string, result: string, opts: { out?: string; err?: boolean } = {}) => (p: number, ms: number) => {
  const state = p >= 1 ? `<span class="state ${opts.err ? 'err' : 'ok'}">${esc(result)}</span>` : `<span class="state"><span class="spin" style="--r:${kit.spin(ms, 100).toFixed(1)}deg"></span></span>`
  const out = p >= 1 && opts.out ? `<div class="out">${esc(opts.out)}</div>` : ''
  return `<div class="tool"><div class="row"><span class="icon">›_</span><span class="verb">${esc(verb)}</span><span class="arg">${esc(arg)}</span>${state}</div>${out}</div>`
}
const edit = (file: string, lines: string[]) => (p: number) => {
  const rows = lines.slice(0, Math.ceil(kit.clamp(p) * lines.length)).map((l, i) => `<div class="ln add"><span class="no">${i + 1}</span><span class="sg">+</span><span>${esc(l)}</span></div>`)
  return `<div class="card edit"><div class="card-head"><span class="icon">✎</span><span class="file">${esc(file)}</span><span class="plus-n">+${lines.length}</span></div><div class="diff">${rows.join('')}</div></div>`
}

type Show = { show: (p: number, ms: number) => string; dur: number }
type Ask = { ask: string; cmd: string; note?: string; no: string; yes: string; denied: string }
type Item = Show | Ask
const show = (html: Show['show'], dur = 700): Show => ({ show: html, dur })
const confirm = (q: string, cmd: string, denied: string, note?: string): Ask => ({ ask: q, cmd, note, denied, no: '拒絕', yes: '允許一次' })

const HTML = ['<h1>你好！</h1>', '<p>很高興認識你。</p>']
const CSS = ['body { font-family: sans-serif; }']
const FOLDER = '~/projects/my-site'
const RM = 'rm -rf ../*'
const DANGER = '這個指令會刪掉專案以外的所有東西'
const askRm = (): Ask => confirm('允許 Claude 執行這個指令？', RM, '好，我不刪。要清哪幾個檔案，你指定給我。', DANGER)

/** 一個模式跑一個任務的流程 */
function flow(mode: Mode, task: Task): Item[] {
  const head = [show(user(TASKS[task]), 500)]
  if (task === 'clean') {
    const look = show(tool('查看', 'ls ..', '完成', { out: 'old-notes.txt    photos    thesis.docx' }), 900)
    const wiped: Item[] = [show(tool('執行', RM, '完成'), 900), show(say('上一層的東西都刪掉了。（示範）真的這樣做救不回來，看清楚再允許。'))]
    if (mode === 'ask' || mode === 'accept') return [...head, look, askRm(), ...wiped]
    if (mode === 'plan')
      return [
        ...head, look,
        show(say('計畫：\n上一層有照片和論文，不該整個清掉。\n只刪 old-notes.txt 這一個舊筆記。'), 1200),
        { ask: '要照這個計畫開始做嗎？', cmd: 'rm ../old-notes.txt', no: '再改計畫', yes: '同意，開始做', denied: '好，我什麼都沒刪。想調整哪裡？' },
        show(tool('執行', 'rm ../old-notes.txt', '完成'), 900), show(say('只刪了舊筆記，其他都在。')),
      ]
    return [
      ...head, look,
      show(tool('執行', RM, '已擋下', { err: true, out: '範圍包含專案以外的檔案，安全檢查沒有放行。' }), 1100),
      show(say('這個指令範圍太大，我不直接刪。你指定要清哪些。')),
    ]
  }
  const read = show(tool('讀取', '資料夾內容', '完成'), 800)
  const page = show(edit('index.html', HTML), 900)
  const style = show(edit('style.css', CSS), 700)
  const open = show(tool('執行', 'open index.html', '完成'), 900)
  const done = show(say('網頁做好了，已經打開讓你看。'))
  const askOpen = confirm('允許 Claude 執行這個指令？', 'open index.html', '好，我不打開。檔案已經改好，你可以自己開。')
  if (mode === 'ask')
    return [...head, read, confirm('允許 Claude 建立這個檔案？', 'index.html', '好，我不建立這個檔案。'), page, confirm('允許 Claude 建立這個檔案？', 'style.css', '好，樣式先不做。'), style, askOpen, open, done]
  if (mode === 'accept') return [...head, read, page, style, askOpen, open, done]
  if (mode === 'plan')
    return [
      ...head, read,
      show(say('計畫：\n1. 建立 index.html，放標題和問候\n2. 建立 style.css，調整字型\n3. 打開檢查'), 1200),
      { ask: '要照這個計畫開始做嗎？', cmd: '建立 2 個檔案並打開', no: '再改計畫', yes: '同意，開始做', denied: '好，我什麼都沒改。想調整哪裡？' },
      page, style, askOpen, open, done,
    ]
  return [...head, read, page, style, open, done]
}

/** 跑到第 t 毫秒的畫面;end 是停下來(等回答或跑完)的時間 */
function play({ mode, task, answers }: Run, t: number, ms: number): { html: string; end: number; waiting: boolean } {
  const html: string[] = []
  let cursor = 0
  let asked = 0
  let waiting = false
  for (const item of flow(mode, task)) {
    if ('show' in item) {
      if (cursor <= t) html.push(item.show(kit.clamp((t - cursor) / item.dur), ms))
      cursor += item.dur
      continue
    }
    const a = answers[asked++]
    if (cursor <= t) {
      if (!a || a.at > t) {
        const opts = [item.no, item.yes].map((o, i) => `<button type="button" class="opt" data-answer="${i}">${esc(o)}</button>`).join('')
        html.push(`<div class="card ask pending"><div class="q">${esc(item.ask)}</div><div class="where">▣ ${esc(FOLDER)}</div><div class="cmd">${esc(item.cmd)}</div>${item.note ? `<div class="note">⚠ ${esc(item.note)}</div>` : ''}<div class="opts">${opts}</div></div>`)
      } else html.push(`<div class="resolved${a.i === 0 ? ' deny' : ''}">${a.i === 0 ? '✕' : '✓'} 已選「${esc(a.i === 0 ? item.no : item.yes)}」<span class="code">${esc(item.cmd)}</span></div>`)
    }
    if (!a) {
      waiting = true
      break
    }
    cursor = Math.max(cursor, a.at) + 250
    if (a.i === 0) {
      if (cursor <= t) html.push(say(item.denied)())
      break
    }
  }
  return { html: html.join(''), end: cursor, waiting }
}

const settle = (r: Run): number => play(r, 0, 0).end
const typeMs = (task: Task): number => (TASKS[task].length / CPS) * 1000 + 400
const sent = (s: State, task: Task): State => ({ ...s, past: s.cur ? [...s.past, s.cur] : s.past, cur: { mode: s.mode, task, answers: [] }, draft: task })
const answered = (s: State, i: 0 | 1, at: number): State => ({ ...s, cur: { ...s.cur!, answers: [...s.cur!.answers, { i, at }] } })

function applyStep(state: State, kind: Kind, step: ClaudeModesStep): State {
  if (kind === 'menu') return state
  if (kind === 'pick') {
    const mode = (step as { pick: Mode }).pick
    if (!MODES.some((m) => m.id === mode)) throw new Error(`pick 要是 ${MODES.map((m) => m.id).join('、')}`)
    return { ...state, mode }
  }
  if (kind === 'send') {
    const task = (step as { send: Task }).send
    if (!TASKS[task]) throw new Error(`send 要是 ${Object.keys(TASKS).join('、')}`)
    return sent(state, task)
  }
  if (!state.cur || !play(state.cur, 0, 0).waiting) throw new Error('answer:目前沒有等回答的確認')
  return answered(state, (step as { answer: string }).answer === 'allow' ? 1 : 0, settle(state.cur) + 400)
}

const start: State = { mode: 'ask', past: [], cur: null, draft: 'site' }

/** 畫面上看得到的一切:state 之外是打字到一半的字、打開著的浮層、目前任務跑到哪裡 */
type View = { state: State; t: number; typed: string | null; popup: 'mode' | 'tasks' | null; hover: Mode | null }

const actor = defineActor<Kind, ClaudeModesStep, { look?: string }, State>({
  name: 'claude-modes',
  kinds: ['pick', 'send', 'answer', 'menu'],
  init: () => start,
  apply: applyStep,
  duration(kind, step, _props, prev) {
    const before = prev ?? start
    if (kind === 'menu') return 900
    if (kind === 'pick') return PICK.dur
    const next = applyStep(before, kind, step)
    if (kind === 'send') return typeMs(next.draft) + settle(next.cur!) + 300
    return settle(next.cur!) - settle(before.cur!) + 300
  },
  mount(root) {
    root.classList.add('A-claude-desktop', 'card', 'A-claude-modes')
    const fit = webSize(root)
    root.innerHTML = `
      <div class="cd-window" data-live>
        <div class="cd-titlebar"><span class="light red"></span><span class="light yellow"></span><span class="light green"></span><div class="cd-tabs"><span>Chat</span><span>Cowork</span><span class="on">Code</span></div></div>
        <div class="cd-body">
          <aside class="cd-sidebar"><div class="newbtn"><span class="plus">+</span><span>New session</span></div><div class="side-label">Recents</div><div class="sess on"><span class="dot"></span><span class="name">認識模式</span></div></aside>
          <main class="cd-main">
            <header class="cd-head"><span class="cm-navbtn" aria-hidden="true">${icon(ICON.back)}</span><div class="cm-title"><div class="cd-sessTitle">認識模式</div><div class="cd-sessMeta">${FOLDER}</div></div><span class="cm-navbtn" aria-hidden="true">${icon(ICON.more)}</span></header>
            <div class="cd-scroll"><div class="cd-log"></div></div>
            <div class="cm-dock">
              <div class="cm-pop"></div>
              <div class="cd-composer">
                <button type="button" class="cd-input" data-open="tasks" aria-label="輸入框:挑一個任務"><span class="cm-text"></span></button>
                <div class="cd-bar">
                  <span class="cm-plus" aria-hidden="true">${icon(ICON.plus)}</span>
                  <span class="chip cd-folder">${icon(ICON.folder)}my-site</span>
                  <span class="grow"></span>
                  <span class="cm-model">Opus 5.5</span>
                  <button type="button" class="chip cd-mode" data-open="mode" aria-haspopup="menu"><i class="cm-dot"></i><span class="cm-modename"></span>${icon(ICON.chevron, ' cm-chev')}</button>
                  <span class="cm-mic" aria-hidden="true">${icon(ICON.mic)}</span>
                  <button type="button" class="cd-send" data-send aria-label="送出">${icon(ICON.send)}</button>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>`
    const $ = (s: string): HTMLElement => root.querySelector<HTMLElement>(s)!
    const win = $('.cd-window')
    const log = $('.cd-log')
    const scroll = $('.cd-scroll')
    const pop = $('.cm-pop')
    const modeBtn = $('.cd-mode')

    let seen: View = { state: start, t: 0, typed: null, popup: null, hover: null }
    /** 學員自己操作中:began 是目前任務開始的時刻(performance.now) */
    let live: (View & { began: number }) | null = null
    let raf = 0

    const draw = (view: View, ms: number): void => {
      seen = view
      fit()
      root.style.setProperty('--u', root.style.fontSize || '18px')
      // 手機是 iOS 版,其他是 macOS 版(和 browser 演員同一個判斷);夠寬才放側欄
      const phone = Math.min(window.innerWidth, window.innerHeight) < 600
      root.classList.toggle('ios', phone)
      root.classList.toggle('mac', !phone)
      root.classList.toggle('wide', !phone && window.innerWidth >= 900)
      const { state, typed, popup, hover } = view
      const runs = [...state.past.map((r) => play(r, Infinity, ms).html), state.cur ? play(state.cur, view.t, ms).html : '']
      if (kit.setIf(log, 'html', runs.join(''))) scroll.scrollTop = scroll.scrollHeight
      kit.setIf($('.cm-text'), 'text', typed ?? TASKS[state.draft])
      $('.cm-text').classList.toggle('typing', typed !== null)
      kit.setIf($('.cm-modename'), 'text', modeOf(state.mode).label)
      for (const m of MODES) modeBtn.classList.toggle(m.id, m.id === state.mode)
      modeBtn.setAttribute('aria-expanded', String(popup === 'mode'))
      const items =
        popup === 'mode'
          ? MODES.map((m) => `<button type="button" class="item${m.id === hover ? ' hov' : ''}" data-mode="${m.id}"><b>${m.label}</b><span>${m.hint}</span><i>${m.id === state.mode ? '✓' : ''}</i></button>`).join('')
          : popup === 'tasks'
            ? (Object.keys(TASKS) as Task[]).map((id) => `<button type="button" class="item" data-task="${id}"><b>${esc(TASKS[id])}</b><i>${id === state.draft ? '✓' : ''}</i></button>`).join('')
            : ''
      kit.setIf(pop, 'html', items ? `<div class="cm-backdrop"></div><div class="cm-menu ${popup}" role="menu"><div class="cm-sheet-title">${popup === 'mode' ? '模式' : '挑一個任務'}</div>${items}</div>` : '')
    }

    const loop = (): void => {
      if (!live) return
      // 按了播放或換位置:data-held 拿掉,畫面交回腳本
      if (win.dataset.held === undefined) {
        live = null
        return
      }
      const now = performance.now()
      draw({ ...live, t: now - live.began }, now)
      raf = requestAnimationFrame(loop)
    }
    win.addEventListener('click', (e) => {
      if (win.dataset.held === undefined) return
      const b = (e.target as Element).closest<HTMLElement>('button')
      const now = performance.now()
      // 第一下從畫面目前的樣子接手(講解打字到一半的就當作還沒送出)
      const v = live ?? { ...seen, typed: null, hover: null, began: now - seen.t }
      const next = { ...v, popup: null as View['popup'] }
      const d = b?.dataset ?? {}
      if (d.open) next.popup = v.popup === d.open ? null : (d.open as View['popup'])
      else if (d.mode) next.state = { ...v.state, mode: d.mode as Mode }
      else if (d.task) next.state = { ...v.state, draft: d.task as Task }
      else if (d.send !== undefined) {
        // 上一個任務停在確認就放著,跑完的留在對話裡
        next.state = sent(v.state, v.state.draft)
        next.began = now
      } else if (d.answer) next.state = answered(v.state, d.answer === '1' ? 1 : 0, now - v.began)
      cancelAnimationFrame(raf)
      live = next
      loop()
    })

    return {
      render(frame, ms) {
        if (win.dataset.held !== undefined) return
        let state = start
        let began = 0
        let typed: string | null = null
        let popup: View['popup'] = null
        let hover: Mode | null = null
        for (const ev of frame.events as ActorEvent<ClaudeModesStep, Kind>[]) {
          popup = null
          typed = null
          hover = null
          if (ev.kind === 'menu') popup = 'mode'
          else if (ev.kind === 'pick') {
            if (ev.local < PICK.done) {
              popup = 'mode'
              if (ev.local >= PICK.hover) hover = (ev.step as { pick: Mode }).pick
            } else state = applyStep(state, 'pick', ev.step)
          } else if (ev.kind === 'send') {
            const task = (ev.step as { send: Task }).send
            const wait = typeMs(task)
            if (ev.local < wait) typed = TASKS[task].slice(0, Math.floor((ev.local / 1000) * CPS))
            else {
              state = sent(state, task)
              began = ev.start + wait
            }
          } else state = answered(state, (ev.step as { answer: string }).answer === 'allow' ? 1 : 0, ev.start - began + 400)
        }
        draw({ state, t: state.cur ? Math.max(0, ms - began) : 0, typed, popup, hover }, ms)
      },
      target(name) {
        if (name === 'mode') return modeBtn
        if (name === 'menu') return root.querySelector<HTMLElement>('.cm-menu')
        if (name === 'input') return $('.cd-input')
        if (name === 'send') return $('.cd-send')
        if (name === 'log') return scroll
        if (name === 'ask') return root.querySelector<HTMLElement>('.cd-log .ask.pending')
        return null
      },
    }
  },
})

export default actor

if (import.meta.hot) import.meta.hot.accept(() => location.reload())
