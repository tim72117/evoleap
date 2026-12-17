// 演員 editor:通用的程式碼編輯器(深色主題,不仿任何品牌),用來演出「以前要自己一行一行寫程式」。
// 規格見 ../../README.md「演員」(2A.1)、「動作要是操作」(2A.4)、「init/apply」(2A.5)。
//
// props(登場設定):
//   project   專案資料夾名稱,顯示在標題列與檔案清單上方(預設 bakery)
//   files     一開始就有的檔案 { 檔名: 內容 },依序開成分頁;最後一個是目前的檔案
//
// 動作:
//   { "open": "index.html" }      打開檔案(沒有就新增一個空白檔案),切到它的分頁
//   { "type": "<h1>小森烘焙</h1>\n" }  在目前檔案的最後逐字輸入(\n 換行);依副檔名上色(html、css、js)
//   { "paste": "<p>…</p>\n" }        把一段文字一次貼到目前檔案的最後(從別處複製過來)
//   { "suggest": "  <p>…</p>\n" }    AI 補全:游標後面出現灰色的建議文字,還沒真的寫進檔案
//   { "accept": true }               按 Tab 接受建議,灰字變成程式碼;open、type、paste 會清掉沒接受的建議
//   { "write": true }                把 props.draft 的程式「手打」出來:一段一段打、漏了的行回頭用滑鼠點回去補、寫錯的行刪掉重打(時間與動作同 then-now 的 handwrite,共用 handEdit.ts);
//                                    可寫 cps(每秒幾字)、pause(段落停頓毫秒)、lead / tail(打字前後的停留毫秒;跟著 ai-float 的基底動作 sync 時要和基底那一步的前後停留一致)
//   操作對不上(還沒打開檔案就輸入、沒有建議就 accept、沒有 draft 就 write)時載入就報錯。
//
// 其他 props:
//   look      "vscode":VS Code 風格的小面板(左側活動列、檔案分頁、行號、程式碼區、底下藍色狀態列),給 ai-float 的浮動工具用;沒寫是原本的深色編輯器視窗
//   theme     "dark"(預設)或 "light":只對 look: vscode
//   draft     { file, lines, hand? }:write 要打的程式(file 是檔名、lines 是每一行、hand 同 then-now 的 write.hand:missed、wrong、breaks);一開始就開著這個檔案(空白)
//   status    { left?, right? }:look: vscode 的狀態列字句,可用 {lines}(目前行數)、{ln}(游標第幾行)、{col}(第幾欄);沒寫就不畫狀態列
//   empty     還沒打開檔案時的提示字(預設「打開一個檔案開始寫程式」)
//
// 目標:window、code(程式碼區)、caret(游標所在的那一行)、ghost(灰色建議的第一行)、tab:<檔名>、status(狀態列)
import { kit } from '../../kit'
import { defineActor, type CommonStepFields } from '../../types'
import { HAND_CPS, HAND_PAUSE_MS, handFrame, handMs } from '../then-now/handEdit'
import type { HandProps, TestRun } from '../then-now/content'
import { fixStart, passed, rerunStart, testLength } from '../then-now/sample'
import './actor.css'

type EditorKind = 'open' | 'type' | 'paste' | 'suggest' | 'accept' | 'write' | 'play' | 'run'
type EditorStep = CommonStepFields & { run?: string; play?: string; open?: string; type?: string; paste?: string; suggest?: string; accept?: boolean; write?: boolean; cps?: number; pause?: number; lead?: number; tail?: number }
interface Draft {
  file: string
  lines: string[]
  hand?: HandProps
}
/** play 裡的一個事件:at(play 自己的時間,毫秒)那一刻把檔案換成 text、存檔/打開的狀態改掉、標出某一行;mouse 是滑鼠在 [at, at+ms) 移到 code、save 或 open 並按下 */
type PlayText = string | { draft: true; omit?: string }
interface PlayEvent {
  at: number
  ms?: number
  mouse?: 'code' | 'save' | 'open'
  text?: PlayText
  saved?: boolean
  opened?: boolean
  mark?: string | null
}
/** 一段命名的示範:events 依 at 演;lead、scale 把 play 的時間換成實際毫秒(實際 = lead + scale × at;預設 0、1) */
interface Play {
  lead?: number
  scale?: number
  events: PlayEvent[]
}
/** 底部終端機:runs 是命名的測試(格式同 then-now 的 TestRun),run 動作演一遍;button 是還沒跑時的執行按鈕(data-t 是互動模式按下去推進的名稱,只在互動頁出現) */
interface Terminal {
  title?: string
  button?: { label: string; press: string }
  runs: Record<string, TestRun>
}
interface Buttons {
  save?: { label: string; done: string }
  open?: { label: string; done: string }
}
interface EditorProps {
  terminal?: Terminal
  plays?: Record<string, Play>
  buttons?: Buttons
  project?: string
  files?: Record<string, string>
  look?: 'vscode'
  theme?: 'dark' | 'light'
  draft?: Draft
  status?: { left?: string; right?: string }
  empty?: string
}
interface EditorState {
  files: Record<string, string>
  tabs: string[]
  active: string | null
  /** AI 補全的灰色建議(還沒接受) */
  ghost: string | null
  /** props.draft(write 要打的程式),和它打完了沒 */
  draft: Draft | null
  written: boolean
  terminal: Terminal | null
  plays: Record<string, Play>
  /** 跑過的測試名稱 */
  ran: string | null
  saved: boolean
  opened: boolean
  /** 標出來的那一行(用行內容的一部分指認) */
  mark: string | null
}
type EditorTarget = 'window' | 'code' | 'caret' | 'ghost' | 'status' | `tab:${string}`

const KINDS: readonly EditorKind[] = ['open', 'type', 'paste', 'suggest', 'accept', 'write', 'play', 'run']

/** 終端機輸出:測試跑到 t 毫秒的樣子(有 fix 的:失敗後停一下、改程式、重跑) */
function termHtml(run: TestRun, t: number): string {
  const e = kit.esc
  const list = (r: TestRun, shown: number): string => {
    const stop = r.stopOnFail ? r.items.findIndex((x) => !x.ok) : -1
    const stopped = stop >= 0 && shown > stop
    const rows = r.items
      .map((x, i) => {
        const s = stopped && i > stop ? 'skip' : i < shown ? (x.ok ? 'pass' : 'fail') : i === shown ? 'run' : 'wait'
        const m = s === 'pass' ? '✓' : s === 'fail' ? '✗' : s === 'run' ? '…' : s === 'skip' ? '–' : '○'
        return `<li data-s="${s}"><b>${m}</b><span>${e(x.name)}${s === 'fail' && x.why ? `<em>${e(x.why)}</em>` : ''}</span></li>`
      })
      .join('')
    const sum = stopped || shown >= r.items.length ? `<p class="ed-sum" data-ok="${r.items.every((x) => x.ok) ? 1 : 0}">${e(r.summary)}</p>` : ''
    return `<p class="ed-how">${e(r.how)}</p><ul class="ed-tl">${rows}</ul>${sum}`
  }
  const fix = run.fix
  if (fix && t >= rerunStart(run)) return list(passed(run, fix), Math.floor((t - rerunStart(run)) / run.each))
  if (fix && t >= fixStart(run)) {
    const added = fix.add.join('\n')
    const all = kit.graphemes(added)
    const n = Math.floor(all.length * kit.progress(t, fixStart(run), 1800))
    const rows = all.slice(0, n).join('').split('\n')
    const row = (c: string, m: string, x: string): string => `<div class="ed-df ${c}"><b>${m}</b><code>${e(x)}</code></div>`
    return `<p class="ed-how">${e(fix.how)}</p>${fix.before.map((l) => row('', ' ', l)).join('')}${row('del', '−', fix.remove)}${rows.map((l) => row('add', '+', l)).join('')}`
  }
  return list(run, Math.floor(t / run.each))
}

/** play 的 text 換成檔案內容 */
function playText(t: PlayText, draft: Draft | null): string {
  if (typeof t === 'string') return t
  if (!draft) throw new Error('play:text 寫 draft 時 props 要有 draft')
  return draft.lines.filter((l) => !t.omit || !l.includes(t.omit)).join('\n')
}
/** 把 play 演到它自己的時間 t(含 t 那一刻),從 st 接著算:檔案內容、存檔/打開、標出的行 */
function foldPlay(st: EditorState, play: Play, t: number): { text: string; saved: boolean; opened: boolean; mark: string | null } {
  let text = st.active ? st.files[st.active] : ''
  let { saved, opened, mark } = st
  for (const e of [...play.events].sort((a, b) => a.at - b.at)) {
    if (e.at > t) break
    if (e.text !== undefined) text = playText(e.text, st.draft)
    if (e.saved !== undefined) saved = e.saved
    if (e.opened !== undefined) opened = e.opened
    if (e.mark !== undefined) mark = e.mark
  }
  return { text, saved, opened, mark }
}
const playEnd = (p: Play): number => Math.max(0, ...p.events.map((e) => e.at + (e.ms ?? 0)))
const CPS = 28
const T = { open: 500, typeLead: 250, typeTail: 500, paste: 600, suggest: 700, accept: 500, write: 0 }
const NO_HAND: HandProps = { missed: [], breaks: [] }
/** write 前後的停留(毫秒)預設 */
const WRITE_LEAD = 250
const WRITE_TAIL = 500
const fillText = (s: string, vars: Record<string, number>): string => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''))

// ---------- 上色(極簡,只求看起來像程式碼) ----------
const span = (cls: string, s: string) => `<span class="ed-${cls}">${kit.esc(s)}</span>`
function tokenize(line: string, re: RegExp, classes: string[]): string {
  let out = ''
  let last = 0
  for (const m of line.matchAll(re)) {
    out += kit.esc(line.slice(last, m.index))
    const g = m.slice(1).findIndex((x) => x !== undefined)
    out += span(classes[g], m[0])
    last = m.index! + m[0].length
  }
  return out + kit.esc(line.slice(last))
}
const HTML_RE = /(<\/?[\w!-]+)|((?<=\s)[\w-]+(?==))|("[^"]*"?)|(\/?>)/g
const CSS_RE = /(^[^{}:]+(?=\{))|([\w-]+(?=\s*:))|(#[0-9a-fA-F]{3,8}\b|\b\d+(?:\.\d+)?(?:px|%|em)?\b)/g
const JS_RE = /(\b(?:const|let|function|return|if|else|=>)\b)|('[^']*'?|"[^"]*"?)|(\b\d+\b)/g
function highlight(line: string, file: string): string {
  if (/\.html?$/.test(file)) return tokenize(line, HTML_RE, ['tag', 'attr', 'str', 'tag'])
  if (/\.css$/.test(file)) return tokenize(line, CSS_RE, ['sel', 'prop', 'n'])
  if (/\.js$/.test(file)) return tokenize(line, JS_RE, ['kw', 'str', 'n'])
  return kit.esc(line)
}
const extOf = (f: string) => (/\.(\w+)$/.exec(f)?.[1] ?? '').toLowerCase()

const actor = defineActor<EditorKind, EditorStep, EditorProps, EditorState, EditorTarget>({
  name: 'editor',
  kinds: KINDS,
  parts: { bar: '.ed-bar', files: '.ed-side', tabs: '.ed-tab', lineNumbers: '.ed-num' },

  hotspots(st) {
    const tabs = st.tabs.filter((f) => f !== st.active).map((f) => ({ target: `tab:${f}`, label: `切換到 ${f}`, step: { open: f } }))
    if (!st.active) return tabs
    if (st.ghost) return [...tabs, { target: 'ghost', label: '按 Tab 接受建議', step: { accept: true } }]
    return [...tabs, { target: 'code', label: '輸入程式碼', input: { placeholder: '打一行程式碼', step: (text: string) => ({ type: `${text}\n` }) } }]
  },

  init(props) {
    const files = { ...(props.files ?? {}) }
    const draft = props.draft ?? null
    if (draft) {
      if (!draft.file || !Array.isArray(draft.lines) || !draft.lines.length) throw new Error('editor props.draft 要寫 file 和 lines')
      files[draft.file] ??= ''
    }
    const tabs = Object.keys(files)
    return { files, tabs, active: draft?.file ?? tabs.at(-1) ?? null, ghost: null, draft, written: false, terminal: props.terminal ?? null, plays: props.plays ?? {}, ran: null, saved: false, opened: false, mark: null }
  },

  apply(st, kind, s) {
    if (kind === 'open') {
      const f = s.open
      if (typeof f !== 'string' || !f.trim()) throw new Error('open 要給檔名')
      return { ...st, files: { ...st.files, [f]: st.files[f] ?? '' }, tabs: st.tabs.includes(f) ? st.tabs : [...st.tabs, f], active: f, ghost: null }
    }
    if (kind === 'write') {
      if (s.write !== true) throw new Error('write 要寫 true')
      if (!st.draft) throw new Error('write:props 要寫 draft(file、lines)')
      // 打完之後再 write 不動(例如跟著基底的別的手寫動作)
      if (st.written) return st
      const f = st.draft.file
      return { ...st, files: { ...st.files, [f]: st.draft.lines.join('\n') }, tabs: st.tabs.includes(f) ? st.tabs : [...st.tabs, f], active: f, ghost: null, written: true }
    }
    if (kind === 'run') {
      if (typeof s.run !== 'string' || !st.terminal?.runs[s.run]) throw new Error(`run:props.terminal.runs 沒有「${String(s.run)}」(有:${Object.keys(st.terminal?.runs ?? {}).join('、') || '沒有'})`)
      return { ...st, ran: s.run }
    }
    if (kind === 'play') {
      const p = typeof s.play === 'string' ? st.plays[s.play] : undefined
      if (!p) throw new Error(`play:props.plays 沒有「${String(s.play)}」(有:${Object.keys(st.plays).join('、') || '沒有'})`)
      if (!st.active) throw new Error('play:還沒打開檔案')
      const end = foldPlay(st, p, Infinity)
      return { ...st, files: { ...st.files, [st.active]: end.text }, saved: end.saved, opened: end.opened, mark: end.mark, ghost: null }
    }
    if (!st.active) throw new Error(`${kind}:還沒打開檔案,先用 open`)
    if (kind === 'accept') {
      if (!st.ghost) throw new Error('accept:沒有建議可以接受,先用 suggest')
      return { ...st, files: { ...st.files, [st.active]: st.files[st.active] + st.ghost }, ghost: null }
    }
    const text = s[kind]
    if (typeof text !== 'string' || !text) throw new Error(`${kind} 要給文字`)
    if (kind === 'suggest') return { ...st, ghost: text }
    return { ...st, files: { ...st.files, [st.active]: st.files[st.active] + text }, ghost: null }
  },

  duration(kind, step, props) {
    if (kind === 'run') {
      const r = props.terminal?.runs[step.run ?? '']
      return r ? testLength(r) + 400 : 1
    }
    if (kind === 'play') {
      const p = props.plays?.[step.play ?? '']
      return p ? (p.lead ?? 0) + (p.scale ?? 1) * playEnd(p) + 1 : 1
    }
    if (kind === 'write') return (step.lead ?? WRITE_LEAD) + handMs(props.draft?.lines ?? [], props.draft?.hand ?? NO_HAND, step.cps, step.pause) + (step.tail ?? WRITE_TAIL)
    if (kind === 'type') return T.typeLead + kit.typeDuration(step.type ?? '', CPS) + T.typeTail
    return T[kind]
  },

  mount(root, props) {
    const vs = props.look === 'vscode'
    root.classList.add('A-editor')
    const project = props.project || 'bakery'
    if (vs) {
      root.classList.add('ed-vscode')
      root.dataset.theme = props.theme === 'light' ? 'light' : 'dark'
      // VS Code 風格:活動列、檔案分頁、程式碼區、狀態列(圖示只是示意,沒有功能)
      const ico = (d: string): string => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`
      root.innerHTML =
        `<div class="ed-window"><div class="ed-vsmain"><div class="ed-act">${ico('M7 3h7l4 4v14H7zM14 3v4h4')}${ico('M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5')}${ico('M6 4v10M18 8v6M6 14a4 4 0 0 0 4 4h4a4 4 0 0 0 4-4')}</div>` +
        `<div class="ed-pane"><div class="ed-tabs"></div><div class="ed-code"><div class="ed-scroll"><div class="ed-lines"></div></div><div class="ed-empty"></div></div></div></div>` +
        `<div class="ed-term" hidden><div class="ed-term-bar"><span class="ed-term-t"></span></div><div class="ed-term-out"></div></div>` +
        `<div class="ed-status" hidden><span class="ed-st-l"></span><span class="ed-st-r"></span></div></div>`
    } else {
      root.innerHTML =
        `<div class="ed-window"><div class="ed-bar"><span class="light red"></span><span class="light yellow"></span><span class="light green"></span><span class="ed-title"></span></div>` +
        `<div class="ed-main"><div class="ed-side"><div class="ed-proj">${kit.esc(project.toUpperCase())}</div><div class="ed-files"></div></div>` +
        `<div class="ed-pane"><div class="ed-tabs"></div><div class="ed-code"><div class="ed-scroll"><div class="ed-lines"></div></div><div class="ed-empty"></div></div></div></div></div>`
    }
    const $ = (s: string) => root.querySelector<HTMLElement>(s)!
    const title = vs ? null : $('.ed-title')
    const files = vs ? null : $('.ed-files')
    const tabs = $('.ed-tabs')
    const code = $('.ed-code')
    const scroll = $('.ed-scroll')
    const lines = $('.ed-lines')
    const empty = $('.ed-empty')
    empty.textContent = props.empty ?? '打開一個檔案開始寫程式'
    const status = vs ? $('.ed-status') : null
    if (status) status.hidden = !props.status
    const draft = props.draft
    const term = vs ? $('.ed-term') : null
    const termOut = vs ? $('.ed-term-out') : null
    if (term) {
      term.hidden = !props.terminal
      $('.ed-term-t').textContent = props.terminal?.title ?? '終端機'
    }
    // 存檔、打開兩顆按鈕(只有 look: vscode 且有 props.buttons):放在分頁列右邊
    const btns = vs && props.buttons ? document.createElement('div') : null
    if (btns) {
      btns.className = 'ed-btns'
      tabs.after(btns)
      tabs.parentElement!.classList.add('ed-hasbtns')
    }
    const ptr = vs ? document.createElement('div') : null
    if (ptr) code.appendChild(ptr)

    return {
      render(frame, ms) {
        const v = frame.view
        if (!v) return
        const ev = v.ev && KINDS.includes(v.ev.kind as EditorKind) ? v.ev : null
        const st = v.ev?.kind === 'hide' ? v.prev : v.state
        const active = st.active
        let text = active ? st.files[active] : ''
        let typing = false
        // 手打(write):照進度算出目前的字、游標在哪、滑鼠在哪
        let at: { line: number; col: number } | null = null
        let mouse: { away: number; press: boolean } | undefined
        let blink = false
        // play:照它自己的時間算出檔案內容、存檔/打開、標出的行,和滑鼠現在在哪
        let saved = st.saved
        let opened = st.opened
        let mark = st.mark
        let target: 'code' | 'save' | 'open' | null = null
        // play 的滑鼠(游標畫在按鈕或 ptr 上,不跟著文字游標畫第二個)
        let playMouse: { away: number; press: boolean } | undefined
        if (ev?.kind === 'play') {
          const p = st.plays[(ev.step as EditorStep).play!]
          const sc = p.scale ?? 1
          const t = (ev.local - (p.lead ?? 0)) / sc
          const f = foldPlay(v.prev, p, t)
          text = f.text
          saved = f.saved
          opened = f.opened
          mark = f.mark
          for (const e of p.events) {
            if (!e.mouse || t < e.at || t >= e.at + (e.ms ?? 0)) continue
            const q = Math.min(1, Math.max(0, (t - e.at) / ((e.ms ?? 1) * 0.7)))
            playMouse = { away: 1 - kit.ease.outCubic(q), press: t >= e.at + (e.ms ?? 0) * 0.7 }
            target = e.mouse
          }
        }
        if (ev?.kind === 'write' && draft && !v.prev.written) {
          const s = ev.step as EditorStep
          const lead = s.lead ?? WRITE_LEAD
          const span_ = Math.max(1, ev.dur - lead - (s.tail ?? WRITE_TAIL))
          const hf = handFrame(draft.lines, draft.hand ?? NO_HAND, kit.clamp((ev.local - lead) / span_), s.cps ?? HAND_CPS, s.pause ?? HAND_PAUSE_MS)
          text = hf.lines.join('\n')
          at = hf.caret
          mouse = hf.mouse
          blink = !!hf.blink
          typing = !!draft && ev.local < ev.dur - (s.tail ?? WRITE_TAIL)
        }
        if (ev?.kind === 'type' && active) {
          const t = kit.typewriter((ev.step as EditorStep).type ?? '', ev.local, { start: T.typeLead, cps: CPS })
          text = v.prev.files[active] + t.text
          typing = !t.done
        }
        // 終端機:還沒跑 → 執行按鈕(互動頁才看得到);跑的時候照時間演;跑過了 → 停在結果
        if (term && termOut && props.terminal) {
          const tr = props.terminal
          if (ev?.kind === 'run') kit.setIf(termOut, 'html', termHtml(tr.runs[(ev.step as EditorStep).run!], ev.local))
          else if (st.ran) kit.setIf(termOut, 'html', termHtml(tr.runs[st.ran], testLength(tr.runs[st.ran]) + 1e6))
          else kit.setIf(termOut, 'html', tr.button ? `<button type="button" class="ed-run" data-t="${kit.esc(tr.button.press)}" data-attend>▶ ${kit.esc(tr.button.label)}</button>` : '')
        }
        if (title) kit.setIf(title, 'text', active ? `${active} — ${project}` : project)
        if (files) kit.setIf(files, 'html', st.tabs.map((f) => `<div class="ed-file${f === active ? ' on' : ''}"><i class="ed-ico ed-${extOf(f)}"></i>${kit.esc(f)}</div>`).join(''))
        const hand = playMouse && target ? `<i class="ed-mouse${playMouse.press ? ' press' : ''}" style="--away:${playMouse.away.toFixed(3)}"></i>` : ''
        if (btns && props.buttons) {
          const b = (id: 'save' | 'open', on: boolean): string => {
            const c = props.buttons![id]
            return c ? `<span class="ed-btn${on ? ' done' : ''}" data-b="${id}">${kit.esc(on ? c.done : c.label)}${target === id ? hand : ''}</span>` : ''
          }
          kit.setIf(btns, 'html', b('save', saved) + b('open', opened))
        }
        if (ptr) kit.setIf(ptr, 'html', target === 'code' ? hand : '')
        if (ptr) ptr.className = 'ed-ptr'
        kit.setIf(tabs, 'html', st.tabs.map((f) => `<div class="ed-tab${f === active ? ' on' : ''}" data-f="${kit.esc(f)}"><i class="ed-ico ed-${extOf(f)}"></i>${kit.esc(f)}</div>`).join(''))
        empty.hidden = !!active
        const rows = active ? text.split('\n') : []
        // 游標:手打時由 handFrame 指定,其他時候在最後一行的最後
        const caretLine = at ? Math.min(at.line, rows.length - 1) : rows.length - 1
        const caretCol = at ? at.col : Infinity
        // 灰色建議:第一段接在游標後面,其餘各自一行;出現時淡入,被接受的那一下亮一下
        const ghost = ev?.kind === 'accept' ? null : st.ghost
        const ghostRows = ghost ? ghost.split('\n') : []
        const ghostOp = ev?.kind === 'suggest' ? kit.progress(ev.local, 150, 450) : 1
        const flash = ev?.kind === 'accept' || ev?.kind === 'paste' ? 1 - kit.progress(ev.local, 100, T[ev.kind]) : 0
        const added = ev?.kind === 'accept' ? (v.prev.ghost ?? '') : ev?.kind === 'paste' ? ((ev.step as EditorStep).paste ?? '') : ''
        const firstAdded = added ? v.prev.files[active!]?.split('\n').length ?? 1 : 0
        // 游標:輸入中一直亮著,停下來時閃爍
        const caretOn = !blink && (typing || Math.floor(ms / 530) % 2 === 0)
        const caretHtml = `<span class="ed-caret"${caretOn ? '' : ' data-off'}></span>${mouse ? `<i class="ed-mouse${mouse.press ? ' press' : ''}" style="--away:${mouse.away.toFixed(3)}"></i>` : ''}`
        kit.setIf(
          lines,
          'html',
          rows
            .map((r, i) => {
              const cur = i === caretLine
              const last = i === rows.length - 1
              const lit = flash > 0 && i + 1 >= firstAdded && i < rows.length - (added.endsWith('\n') ? 1 : 0)
              const g = last && ghostRows.length ? `<span class="ed-ghost" style="opacity:${ghostOp.toFixed(3)}">${kit.esc(ghostRows[0])}</span>` : ''
              const body = cur && caretCol < r.length ? `${highlight(r.slice(0, caretCol), active!)}${caretHtml}${highlight(r.slice(caretCol), active!)}` : `${highlight(r, active!)}${cur ? caretHtml : ''}`
              const marked = !!mark && r.includes(mark)
              return `<div class="ed-row${cur ? ' cur' : ''}${marked ? ' ed-mark' : ''}"${lit ? ` style="background:rgba(120,180,255,${(0.22 * flash).toFixed(3)})"` : ''}><span class="ed-num">${i + 1}</span><span class="ed-src">${body}${g}</span></div>`
            })
            .concat(
              ghostRows.slice(1).filter((r, i, a) => r || i < a.length - 1).map(
                (r, i) => `<div class="ed-row ed-ghost-row" style="opacity:${ghostOp.toFixed(3)}"><span class="ed-num">${rows.length + i + 1}</span><span class="ed-src"><span class="ed-ghost">${kit.esc(r)}</span></span></div>`,
              ),
            )
            .join(''),
        )
        // 狀態列(look: vscode):字句由腳本的 props.status 決定
        if (status && props.status) {
          const vars = { lines: active ? rows.length : 0, ln: caretLine + 1, col: Math.min(caretCol, rows[caretLine]?.length ?? 0) + 1 }
          kit.setIf($('.ed-st-l'), 'text', fillText(props.status.left ?? '', vars))
          kit.setIf($('.ed-st-r'), 'text', fillText(props.status.right ?? '', vars))
        }
        // 打開新分頁時程式碼區淡入
        kit.css(lines, { opacity: ev?.kind === 'open' ? kit.progress(ev.local, 0, 250).toFixed(3) : '1' })
        // 游標那一行保持在畫面裡(超出時往上捲)
        const row = lines.querySelector<HTMLElement>('.ed-row.cur')
        const lh = row?.offsetHeight || 1
        const visible = Math.floor(code.clientHeight / lh)
        const over = Math.max(0, caretLine + 3 - visible)
        kit.css(scroll, { transform: `translateY(${(-over * lh).toFixed(1)}px)` })
      },

      target(name) {
        if (name === 'window') return $('.ed-window')
        if (name === 'code') return code
        if (name === 'caret') return lines.querySelector<HTMLElement>('.ed-row.cur')
        if (name === 'ghost') return lines.querySelector<HTMLElement>('.ed-ghost')
        if (name === 'status') return status
        if (name.startsWith('tab:')) return [...tabs.children].find((t) => (t as HTMLElement).dataset.f === name.slice(4)) as HTMLElement | null
        return null
      },
    }
  },
})

export default actor

// 開發時引擎的程式一改就整頁重新載入(見 ../index.ts 的說明)。
if (import.meta.hot) import.meta.hot.accept(() => location.reload())
