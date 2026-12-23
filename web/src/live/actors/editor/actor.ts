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
//                                    可寫 cps(每秒幾字)、pause(段落停頓毫秒)、lead / tail(打字前後的停留毫秒;同步演出時要和基底那一步的前後停留一致)
//   操作對不上(還沒打開檔案就輸入、沒有建議就 accept、沒有 draft 就 write)時載入就報錯。
//
// 其他 props:
//   look      "vscode":VS Code 風格的小面板(左側活動列、檔案分頁、行號、程式碼區、底下藍色狀態列),給舞台的工具面板用;沒寫是原本的深色編輯器視窗
//   theme     "dark"(預設)或 "light":只對 look: vscode
//   draft     { file, lines, hand? }:write 要打的程式(file 是檔名、lines 是每一行、hand 同 then-now 的 write.hand:missed、wrong、breaks);一開始就開著這個檔案(空白)
//   status    { left?, right? }:look: vscode 的狀態列字句,可用 {lines}(目前行數)、{ln}(游標第幾行)、{col}(第幾欄);沒寫就不畫狀態列
//   empty     還沒打開檔案時的提示字(預設「打開一個檔案開始寫程式」)
//
//   bug       找錯玩法(見 bug.ts、INTERFACE.md 第 3.2 節):動作 { "look": 行號 }、{ "mend": "符號" };status 可用 {looks}、{tries}
//
//   git       { commits?, work?, ignore?, view?, name? }(要 look: vscode):VS Code 的 Git 畫面——活動列切三個視圖:檔案總管(files)、原始檔控制(scm:訊息框與「✓ 提交」、
//             已暫存的變更與變更兩組,每列有「忽略」「＋」「－」)、Git 圖表(graph:左邊線與點、右邊訊息、分支與標籤);底部是終端機(可以打 git status、add、commit、log…)。
//             狀態與操作和 fc2-git 共用同一份邏輯(../fc2-git/core.ts)。commits、work(M、U、D)、ignore 同 fc2-git 的 props;view 是一開始的視圖(預設 scm);name 是專案資料夾名
//   git 動作:change、create、remove、add、unstage、commit、restore、ignore、unignore、revert(寫要還原的 commit 訊息裡的一段字,多一個「還原」commit,圖上標橘色;略過「還原」commit 與已被還原過的)、branch、switch、merge、tag(同 fc2-git);view("files"｜"scm"｜"graph");
//             term("git status"):在終端機打這行指令並印出輸出(只能放不改狀態的指令:git status、git log、git check-ignore、ls、cat)。
//             學員自己按列上的小按鈕、打終端機,走和腳本同一條路(data-t 為 git:<動作>:<參數> 的點擊轉成這裡的動作)
//
// 目標:window、code(程式碼區)、caret(游標所在的那一行)、ghost(灰色建議的第一行)、tab:<檔名>、status(狀態列);
//       有 git 時另有 scm(側欄)、graph(圖表)、term(終端機)、msg(訊息框)、submit(提交鈕)、file:<檔名>(原始檔控制或檔案總管的那一列)、commit:<雜湊或 last>、view:<視圖>(活動列的按鈕)
import { kit } from '../../kit'
import { defineActor, type CommonStepFields, type CursorPlan, type ScriptStep } from '../../types'
import { HAND_CPS, HAND_PAUSE_MS, handFrame, handMs } from '../then-now/handEdit'
import type { HandProps, TestRun } from '../then-now/content'
import { fixStart, passed, rerunStart, testLength } from '../then-now/sample'
import { applyCore, emptyCore, hashOf, initCore, riskNote, type CoreKind, type GitCore, type Status } from '../fc2-git/core'
import { historyStep, runTerminal } from '../../../gitPractice/terminal'
import { filesHtml, graphHtml, GIT_VIEWS, scmHtml, termLogHtml, type GitView, type ScmLabels, type TermEntry } from './git'
import { bugLineParts, initBug, look as lookBug, mend as mendBug, type BugProps, type BugState } from './bug'
import { PAGE_SIGNAL } from '../../probe'
import './actor.css'

/** Git 畫面(props.git)可以做的操作:和 fc2-git 共用 ../fc2-git/core.ts */
const GIT_KINDS = ['change', 'create', 'remove', 'add', 'unstage', 'commit', 'restore', 'ignore', 'unignore', 'revert', 'branch', 'switch', 'merge', 'tag'] as const satisfies readonly CoreKind[]
type GitKind = (typeof GIT_KINDS)[number]
const isGitKind = (k: string): k is GitKind => (GIT_KINDS as readonly string[]).includes(k)
type EditorKind = 'open' | 'type' | 'paste' | 'suggest' | 'accept' | 'write' | 'play' | 'run' | 'look' | 'mend' | 'view' | 'term' | GitKind
type EditorStep = CommonStepFields & Partial<Record<GitKind, string>> & { look?: number; mend?: string; view?: GitView; term?: string; run?: string; play?: string; open?: string; type?: string; paste?: string; suggest?: string; accept?: boolean; write?: boolean; cps?: number; pause?: number; lead?: number; tail?: number }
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
/** props.git:起始狀態(同 fc2-git 的 commits、work、ignore)、一開始的視圖、專案資料夾名 */
interface GitProps {
  commits?: string[]
  work?: Record<string, Status>
  ignore?: string[]
  view?: GitView
  name?: string
}
interface EditorProps {
  git?: GitProps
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
  /** 找錯玩法(bug.ts) */
  bug?: BugProps
}
interface EditorState {
  bug: BugState | null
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
  /** props.git 的狀態(沒有就是 null)、目前的視圖、終端機裡腳本打過的指令 */
  git: GitCore | null
  view: GitView
  termLog: TermEntry[]
}
type EditorTarget = 'window' | 'code' | 'caret' | 'ghost' | 'status' | 'scm' | 'graph' | 'term' | 'msg' | 'submit' | `tab:${string}` | `file:${string}` | `commit:${string}` | `view:${string}` | 'note' | 'keys' | `line:${number}` | `key:${string}`

const KINDS: readonly EditorKind[] = ['open', 'type', 'paste', 'suggest', 'accept', 'write', 'play', 'run', 'look', 'mend', 'view', 'term', ...GIT_KINDS]
/** look、mend:動作長度,與畫面換成結果的時間點(毫秒) */
const BUG_T = { look: 900, lookAt: 320, mend: 1500, mendAt: 520, wrongGone: 1150 }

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
/** Git 操作演多久(毫秒):畫面只是換成新的狀態,留一點時間讓人看得到 */
const GIT_MS: Record<GitKind | 'view' | 'term', number> = { change: 400, create: 400, remove: 400, add: 500, unstage: 500, commit: 900, restore: 500, ignore: 600, unignore: 600, revert: 800, branch: 700, switch: 700, merge: 800, tag: 600, view: 300, term: 1100 }
/** Git 畫面固定的介面文字 */
const SCM_LABELS: ScmLabels = { title: '原始檔控制', placeholder: '訊息(Ctrl+Enter 在「main」提交)', commit: '提交', staged: '已暫存的變更', changes: '變更', restore: '還原', stage: '暫存', unstage: '取消暫存', clean: '沒有變更' }
const VIEW_TITLE: Record<GitView, string> = { files: '檔案總管', scm: SCM_LABELS.title, graph: 'Git 圖表' }
const GRAPH_LABELS = { empty: '還沒有任何 commit', uncommitted: '未提交的變更', hash: '提交', desc: '說明' }
const NO_HAND: HandProps = { missed: [], breaks: [] }
/** write 前後的停留(毫秒)預設 */
const WRITE_LEAD = 250
const WRITE_TAIL = 500
const fillText = (s: string, vars: Record<string, number | string>): string => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''))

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

/** 活動列(Git 畫面)的圖示 */
const VIEW_ICON: Record<GitView, string> = { files: 'M8 3h7l4 4v11a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM15 3v4h4M4 7v13a1 1 0 0 0 1 1h10', scm: 'M6 3v12.5M6 18m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M18 5.5m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M18 8c0 5-6 4-11.2 8', graph: 'M6 4v16M6 12c0 6 12 0 12 6M6 4h.01M6 20h.01M18 18h.01' }

const actor = defineActor<EditorKind, EditorStep, EditorProps, EditorState, EditorTarget>({
  // 操作分類:切換原始檔控制的檢視(ed:view:*)是觀看類,不影響腳本;其他(git 操作)是觸發類
  pressClass: (name) => (name.startsWith('ed:view:') ? 'view' : 'advance'),
  name: 'editor',
  kinds: KINDS,
  parts: { bar: '.ed-bar', files: '.ed-side', tabs: '.ed-tab', lineNumbers: '.ed-num' },

  hotspots(st) {
    const tabs = st.tabs.filter((f) => f !== st.active).map((f) => ({ target: `tab:${f}`, label: `切換到 ${f}`, step: { open: f } }))
    // 找錯進行中:可以點的是程式行與符號按鈕(press),不提供打字
    if (st.git || (st.bug && !st.bug.fixed)) return tabs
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
    let git: GitCore | null = null
    if (props.git) {
      if (props.look !== 'vscode') throw new Error('editor props.git 要搭配 look: "vscode"')
      if (props.draft || props.terminal?.runs && Object.keys(props.terminal.runs).length) throw new Error('editor props.git 不能和 draft、terminal.runs 一起用(終端機是 git 的終端機)')
      if (props.git.view !== undefined && !GIT_VIEWS.includes(props.git.view)) throw new Error(`editor props.git.view 只能是 ${GIT_VIEWS.join('、')}`)
      git = initCore(emptyCore(props.git.ignore), props.git, 'editor')
      // 起始就標修改、刪除的檔是存進版控過的
      git = { ...git, tracked: [...new Set([...git.tracked, ...Object.entries(props.git.work ?? {}).filter(([, v]) => v !== 'U').map(([n]) => n)])] }
      // .gitignore 的內容永遠是 git.rules,檔案本身只是個分頁
      files['.gitignore'] ??= ''
    }
    const tabs = Object.keys(files)
    const active = draft?.file ?? (git ? '.gitignore' : tabs.at(-1) ?? null)
    if (props.bug && git) throw new Error('editor props.bug 不能和 git 一起用')
    return { bug: props.bug ? initBug(props.bug, files, active) : null, files, tabs, active, ghost: null, draft, written: false, terminal: props.terminal ?? null, plays: props.plays ?? {}, ran: null, saved: false, opened: false, mark: null, git, view: props.git?.view ?? 'scm', termLog: [] }
  },

  apply(st, kind, s) {
    if (kind === 'look' || kind === 'mend') {
      if (!st.bug) throw new Error(`${kind}:props 要寫 bug`)
      const rows = st.files[st.bug.spec.file].split('\n')
      const bug = kind === 'look' ? lookBug(st.bug, rows, s.look) : mendBug(st.bug, s.mend)
      return { ...st, bug, active: st.bug.spec.file }
    }
    if (isGitKind(kind)) {
      if (!st.git) throw new Error(`${kind}:props 要寫 git`)
      return { ...st, git: applyCore(st.git, kind, s as Record<string, unknown>), termLog: st.termLog.map((t) => (t.stale ? t : { ...t, stale: true })) }
    }
    if (kind === 'view') {
      if (!st.git) throw new Error('view:props 要寫 git')
      if (!GIT_VIEWS.includes(s.view as GitView)) throw new Error(`view 只能是 ${GIT_VIEWS.join('、')}`)
      return { ...st, view: s.view as GitView }
    }
    if (kind === 'term') {
      if (!st.git) throw new Error('term:props 要寫 git')
      // 照這一步演到這裡的狀態算輸出;只能放讀取的指令(會改狀態的要用 add、commit、ignore 這些動作演)
      const cmd = s.term
      if (typeof cmd !== 'string' || !cmd.trim()) throw new Error('term 要給指令')
      const r = runTerminal(cmd, st.git, hashOf)
      if (r.presses.length) throw new Error(`term:「${cmd}」會改變狀態,終端機這一步只能放 git status、git log、git check-ignore、ls、cat;要改請用 add、commit、ignore 這些動作`)
      const bad = r.lines.find((l) => l.tone === 'err')
      if (bad) throw new Error(`term:「${cmd}」${bad.text}`)
      return { ...st, termLog: r.clear ? [] : [...st.termLog, { cmd, lines: r.lines }] }
    }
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
    if (kind === 'look' || kind === 'mend') return BUG_T[kind]
    if (kind === 'view' || kind === 'term' || isGitKind(kind)) return GIT_MS[kind]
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

  // 虛擬滑鼠(Git 畫面):按鈕、列、活動列是手指(pointer),訊息框與終端機是輸入游標(text)
  cursor(kind, step): CursorPlan | null {
    if (kind === 'view') return { moves: [{ at: 0, target: `view:${step.view}`, shape: 'pointer' }], clickAt: 200 }
    if (kind === 'term') return { moves: [{ at: 0, target: 'term', shape: 'text' }], clickAt: 250 }
    if (kind === 'commit') return { moves: [{ at: 0, target: 'msg', shape: 'text' }, { at: 450, target: 'submit', shape: 'pointer' }], clickAt: 800 }
    // ignore 是 AI 改 .gitignore 的演出:游標指到右邊的 .gitignore 編輯區(輸入游標),學員不能自己按忽略
    if (kind === 'ignore') return { moves: [{ at: 0, target: 'code', shape: 'text' }], clickAt: 300 }
    if (kind === 'add' || kind === 'unstage') {
      const value = step[kind]
      const file = value
      return file && file !== '.' ? { moves: [{ at: 0, target: `file:${file}`, shape: 'pointer' }], clickAt: 350 } : null
    }
    return null
  },

  mount(root, props) {
    const vs = props.look === 'vscode'
    root.classList.add('A-editor')
    const project = props.project || 'bakery'
    if (vs) {
      root.classList.add('ed-vscode')
      root.dataset.theme = props.theme === 'light' ? 'light' : 'dark'
      // 容器窄(< 400px,手機上停靠的 VS Code):樣式用 data-narrow 縮側欄與字級(CSS 看不到編輯器自己的寬度,外層的 container query 是舞台的寬)
      if (typeof ResizeObserver === 'function') {
        const narrowWatch = new ResizeObserver(() => (root.isConnected ? void (root.dataset.narrow = String(root.clientWidth > 0 && root.clientWidth < 400)) : narrowWatch.disconnect()))
        narrowWatch.observe(root)
      }
      // VS Code 風格:活動列、檔案分頁、程式碼區、狀態列(圖示只是示意,沒有功能)
      const ico = (d: string): string => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`
      const gitDom = props.git
        ? `<div class="ed-act ed-act-git">${GIT_VIEWS.map((v) => `<button type="button" class="ed-ab" data-view="${v}" data-t="ed:view:${v}" title="${VIEW_TITLE[v]}" aria-label="${VIEW_TITLE[v]}">${ico(VIEW_ICON[v])}${v === 'scm' ? '<i class="ed-badge" hidden></i>' : ''}</button>`).join('')}<span class="ed-ab ed-dec" aria-hidden="true">${ico('M8 5l10 7-10 7zM4 4v16')}</span><span class="ed-ab ed-dec" aria-hidden="true">${ico('M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM15 12l4 4-4 4-4-4z')}</span><span class="ed-sp"></span><span class="ed-ab ed-dec" aria-hidden="true">${ico('M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0')}</span><span class="ed-ab ed-dec" aria-hidden="true">${ico('M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1')}</span></div>` +
          `<div class="ed-gside"><div class="ed-gtitle"><span class="ed-gt"></span><span class="ed-tis" aria-hidden="true"><i title="提交">${ico('M5 12.5l4.5 4.5L19 7.5')}</i><i title="重新整理">${ico('M19 8a8 8 0 1 0 1 6M19 3v5h-5')}</i><i title="更多動作">${ico('M5 12h.01M12 12h.01M19 12h.01')}</i></span></div><div class="ed-gscm"><div class="ed-msgrow"><div class="ed-msgbox"><input class="ed-msg" type="text" autocomplete="off" spellcheck="false" placeholder="${kit.esc(SCM_LABELS.placeholder)}" aria-label="${kit.esc(SCM_LABELS.placeholder)}"><span class="ed-spark" aria-hidden="true">✦</span></div><div class="ed-commitrow"><button type="button" class="ed-commit" data-go="commit">✓ ${kit.esc(SCM_LABELS.commit)}</button><span class="ed-dd" aria-hidden="true">⌄</span></div></div><div class="ed-notice" role="status"></div><div class="ed-gscm-list"></div></div><div class="ed-gfiles"></div></div>`
        : ''
      const gitGraph = props.git ? '<div class="ed-graph" hidden></div>' : ''
      const gitTerm = props.git
        ? `<div class="ed-term-bar"><span class="ed-term-t"></span></div><div class="ed-term-out"><div class="ed-term-log"></div><div class="ed-term-user"></div></div><label class="ed-cmdline"><span class="ed-ps"></span><input class="ed-cmd" type="text" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="send" aria-label="終端機指令"></label>`
        : '<div class="ed-term-bar"><span class="ed-term-t"></span></div><div class="ed-term-out"></div>'
      root.innerHTML =
        `<div class="ed-window"><div class="ed-vsmain">${props.git ? gitDom : `<div class="ed-act">${ico('M7 3h7l4 4v14H7zM14 3v4h4')}${ico('M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5')}${ico('M6 4v10M18 8v6M6 14a4 4 0 0 0 4 4h4a4 4 0 0 0 4-4')}</div>`}` +
        `<div class="ed-pane"><div class="ed-tabs"></div><div class="ed-code"><div class="ed-scroll"><div class="ed-lines"></div></div><div class="ed-empty"></div></div></div>${gitGraph}</div>` +
        `<div class="ed-term" hidden>${gitTerm}</div>` +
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
      term.hidden = !props.terminal && !props.git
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

    // 找錯(props.bug):訊息在程式碼上面、可以按的符號緊接在下面
    const bugNote = props.bug ? document.createElement('p') : null
    const bugKeys = props.bug ? document.createElement('div') : null
    if (bugNote && bugKeys) {
      bugNote.className = 'ed-note'
      bugNote.dataset.t = 'note'
      bugKeys.className = 'ed-keys'
      bugKeys.dataset.t = 'keys'
      code.before(bugNote)
      code.after(bugKeys)
    }
    /** 預覽要顯示哪一版(bug.site):畫面換到結果時一起換,交給跟著的 browser */
    let signals: Record<string, unknown> = {}

    // ---------- Git 畫面(props.git):原始檔控制、檔案總管、Git 圖表、終端機 ----------
    if (props.git) root.classList.add('ed-git')
    const gitName = props.git?.name ?? props.project ?? 'project'
    const gq = <E extends HTMLElement = HTMLElement>(sel: string): E => root.querySelector<E>(sel)!
    const g = props.git
      ? { side: gq('.ed-gside'), title: gq('.ed-gt'), scm: gq('.ed-gscm'), scmList: gq('.ed-gscm-list'), filesBox: gq('.ed-gfiles'), graph: gq('.ed-graph'), pane: gq('.ed-pane'), msg: gq<HTMLInputElement>('.ed-msg'), commit: gq('.ed-commit'), notice: gq('.ed-notice'), log: gq('.ed-term-log'), user: gq('.ed-term-user'), out: gq('.ed-term-out'), cmd: gq<HTMLInputElement>('.ed-cmd'), ps: gq('.ed-ps'), acts: [...root.querySelectorAll<HTMLElement>('button.ed-ab')], badge: gq('.ed-badge') }
      : null
    /** 最近一次畫的狀態:學員按按鈕、打指令時用它判斷做不做得了 */
    let latest: EditorState | null = null
    let lastGit: GitCore | null = null
    /** 按鈕上的提示(做了什麼、為什麼不行):成功的那一句要留到狀態換掉的那一格 */
    let hold = false
    const say = (text: string, bad = false, keep = !bad): void => {
      if (!g) return
      g.notice.textContent = text
      g.notice.dataset.bad = bad ? '1' : '0'
      hold = keep
    }
    // 學員的操作:寫在代理元素的 data-t 上送出 click,走和腳本一樣的路(轉成動作)
    const send = props.git ? document.createElement('i') : null
    if (send) {
      send.hidden = true
      root.append(send)
    }
    const fire = (name: string): void => {
      if (!send) return
      send.dataset.t = name
      send.click()
      delete send.dataset.t
    }
    if (g) {
      const submit = (): void => {
        const text = g.msg.value.trim()
        if (!text) return say('先寫一句這次改了什麼', true)
        fire(`git:commit:${text}`)
        if (latest?.git?.stage.length) g.msg.value = ''
      }
      g.commit.addEventListener('click', (e) => {
        e.stopPropagation()
        submit()
      })
      for (const input of [g.msg, g.cmd]) {
        input.addEventListener('keyup', (e) => e.stopPropagation())
        input.addEventListener('keydown', (e) => {
          e.stopPropagation()
          if (input === g.msg && e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) submit()
        })
      }
      // 終端機:學員打的指令印在腳本打過的後面;會改狀態的指令轉成一般的操作
      const print = (list: { text: string; tone?: string }[]): void => {
        for (const l of list) {
          const row = document.createElement('div')
          row.className = 'ed-ln'
          if (l.tone) row.dataset.tone = l.tone
          row.textContent = l.text || ' '
          g.user.append(row)
        }
        g.out.scrollTop = g.out.scrollHeight
      }
      const history: string[] = []
      let at = 0
      const run = (line: string): void => {
        const echo = document.createElement('div')
        echo.className = 'ed-ln ed-echo'
        const mark = document.createElement('span')
        mark.className = 'ed-ps'
        mark.textContent = g.ps.textContent
        echo.append(mark, ` ${line}`)
        g.user.append(echo)
        if (!line.trim() || !latest?.git) return print([])
        if (history[history.length - 1] !== line) history.push(line)
        at = history.length
        const result = runTerminal(line, latest.git, hashOf)
        if (result.clear) {
          g.user.replaceChildren()
          g.log.replaceChildren()
        }
        print(result.lines)
        for (const name of result.presses) fire(name)
      }
      g.cmd.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) {
          const line = g.cmd.value
          g.cmd.value = ''
          run(line)
        } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault()
          const step = historyStep(history, at, e.key === 'ArrowUp' ? -1 : 1)
          at = step.index
          g.cmd.value = step.text
        }
      })
      gq('.ed-term').addEventListener('click', () => {
        if (!window.getSelection()?.toString()) g.cmd.focus()
      })
    }

    return {
      ...(props.bug?.site ? { signals: () => signals } : {}),

      render(frame, ms) {
        const v = frame.view
        if (!v) return
        const ev = v.ev && KINDS.includes(v.ev.kind as EditorKind) ? v.ev : null
        const st = v.ev?.kind === 'hide' ? v.prev : v.state
        const active = st.active
        latest = st
        let text = active ? (st.git && active === '.gitignore' ? st.git.rules.join('\n') : st.files[active]) : ''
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
        if (term && termOut && props.terminal && !props.git) {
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
        // 找錯:過了切換點才換成結果;正在補的符號先出現在缺口,補錯的變色後拿掉
        const flip = ev?.kind === 'look' ? BUG_T.lookAt : ev?.kind === 'mend' ? BUG_T.mendAt : 0
        const bug = ev && ev.local < flip ? v.prev.bug : st.bug
        const puzzle = bug && bug.spec.file === active ? bug : null
        const trying = ev?.kind === 'mend' ? String((ev.step as EditorStep).mend) : ''
        const wrong = !!trying && trying !== bug?.spec.right
        const slot = trying && !puzzle?.fixed && (!wrong || ev!.local < BUG_T.wrongGone) ? trying : ''
        const source = puzzle ? st.files[puzzle.spec.file].split('\n') : []
        const bugBody = (i: number): string | null => {
          const parts = puzzle && bugLineParts(puzzle, source, i + 1)
          return parts
            ? parts.map((p) => (p.kind === 'slot' ? `<b class="ed-slot${wrong && ev!.local >= BUG_T.mendAt ? ' bad' : ''}">${kit.esc(slot)}</b>` : p.kind === 'str' ? span('str', p.text) : highlight(p.text, active!))).join('')
            : null
        }
        if (bugNote && bugKeys && bug) {
          const c = bug.spec
          kit.setIf(bugNote, 'text', bug.note.text)
          bugNote.dataset.tone = bug.note.tone
          bugKeys.hidden = !bug.found || bug.fixed
          kit.setIf(
            bugKeys,
            'html',
            bugKeys.hidden
              ? ''
              : `<span>${kit.esc(c.text.keys)}</span>${Object.entries(c.choices).map(([name, ch]) => `<button type="button" class="ed-key${bug.tried.includes(ch) ? ' tried' : ''}" data-t="key:${kit.esc(name)}" aria-label="${kit.esc((c.text.keyAria ?? '{c}').split('{c}').join(ch))}">${kit.esc(ch)}</button>`).join('')}`,
          )
          if (c.site) signals = { [PAGE_SIGNAL]: { site: bug.fixed ? c.site.fixed : c.site.broken } }
        }
        const caretHtml = puzzle && !puzzle.fixed ? '' : `<span class="ed-caret"${caretOn ? '' : ' data-off'}></span>${mouse ? `<i class="ed-mouse${mouse.press ? ' press' : ''}" style="--away:${mouse.away.toFixed(3)}"></i>` : ''}`
        kit.setIf(
          lines,
          'html',
          rows
            .map((r, i) => {
              const cur = i === caretLine
              const last = i === rows.length - 1
              const lit = flash > 0 && i + 1 >= firstAdded && i < rows.length - (added.endsWith('\n') ? 1 : 0)
              const g = last && ghostRows.length ? `<span class="ed-ghost" style="opacity:${ghostOp.toFixed(3)}">${kit.esc(ghostRows[0])}</span>` : ''
              const body = bugBody(i) ?? (cur && caretCol < r.length ? `${highlight(r.slice(0, caretCol), active!)}${caretHtml}${highlight(r.slice(caretCol), active!)}` : `${highlight(r, active!)}${cur ? caretHtml : ''}`)
              const marked = !!mark && r.includes(mark)
              const n = i + 1
              const state = !puzzle ? '' : puzzle.fixed ? (n === puzzle.spec.line ? 'fixed' : '') : n === puzzle.spec.line && puzzle.found ? 'found' : puzzle.looked.includes(n) ? 'ok' : ''
              const tag = puzzle && !puzzle.fixed ? 'button' : 'div'
              const scan = ev?.kind === 'look' && (ev.step as EditorStep).look === n ? `box-shadow:inset 0 0 0 99em rgba(120,180,255,${(0.25 * (1 - kit.progress(ev.local, 0, BUG_T.look))).toFixed(3)});` : ''
              const style = `${lit ? `background:rgba(120,180,255,${(0.22 * flash).toFixed(3)});` : ''}${scan}`
              return `<${tag}${tag === 'button' ? ' type="button"' : ''} class="ed-row${puzzle ? ' ed-line' : ''}${cur && !puzzle ? ' cur' : ''}${marked ? ' ed-mark' : ''}"${puzzle ? ` data-t="line:${n}" data-s="${state}"` : ''}${style ? ` style="${style}"` : ''}><span class="ed-num">${n}</span><span class="ed-src">${body}${g}</span></${tag}>`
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
          const vars = { lines: active ? rows.length : 0, ln: caretLine + 1, col: Math.min(caretCol, rows[caretLine]?.length ?? 0) + 1, branch: st.git?.head ?? '', changes: st.git ? st.git.work.length + st.git.stage.length : 0, looks: bug ? bug.looked.length + (bug.found ? 1 : 0) : 0, tries: bug ? bug.tried.length + (bug.fixed ? 1 : 0) : 0 }
          kit.setIf($('.ed-st-l'), 'text', fillText(props.status.left ?? '', vars))
          kit.setIf($('.ed-st-r'), 'text', fillText(props.status.right ?? '', vars))
        }
        // Git 畫面:側欄(檔案總管或原始檔控制)、圖表、終端機;視圖由 state.view 決定
        if (g && st.git) {
          const gs = st.git
          const view = st.view
          kit.setIf(g.title, 'text', VIEW_TITLE[view])
          g.side.hidden = view === 'graph'
          g.pane.hidden = view === 'graph'
          g.graph.hidden = view !== 'graph'
          g.scm.hidden = view !== 'scm'
          g.filesBox.hidden = view !== 'files'
          for (const b of g.acts) b.classList.toggle('on', b.dataset.view === view)
          const dirty = gs.work.length + gs.stage.length
          g.badge.hidden = !dirty
          g.commit.parentElement!.dataset.dim = gs.stage.length ? '0' : '1'
          const ph = `訊息(Ctrl+Enter 在「${gs.head}」提交)`
          if (g.msg.placeholder !== ph) g.msg.placeholder = ph
          kit.setIf(g.badge, 'text', String(dirty))
          if (view === 'scm') kit.setIf(g.scmList, 'html', scmHtml(gs, SCM_LABELS))
          if (view === 'files') kit.setIf(g.filesBox, 'html', filesHtml(gs, gitName))
          if (view === 'graph') kit.setIf(g.graph, 'html', graphHtml(gs, GRAPH_LABELS))
          const prompt = `${gitName} (${gs.head}) $`
          kit.setIf(g.ps, 'text', prompt)
          const before = g.log.innerHTML
          kit.setIf(g.log, 'html', termLogHtml(st.termLog, prompt))
          if (g.log.innerHTML !== before) g.out.scrollTop = g.out.scrollHeight
          // 提示:狀態換了就清掉,只留剛按的那個操作留下的那一句
          if (gs !== lastGit) {
            lastGit = gs
            if (hold) hold = false
            else g.notice.textContent = ''
          }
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

      press(name) {
        const bug = latest?.bug
        if (bug) {
          const [what, arg] = name.split(':')
          if (bug.fixed) return null
          if (what === 'line') return [{ look: Number(arg) }] as unknown as ScriptStep[]
          if (what === 'key' && bug.found && bug.spec.choices[arg]) return [{ mend: bug.spec.choices[arg] }] as unknown as ScriptStep[]
        }
        const gs = latest?.git
        if (!g || !gs) return null
        if (name.startsWith('ed:view:')) {
          const view = name.slice('ed:view:'.length)
          return GIT_VIEWS.includes(view as GitView) ? ([{ view }] as unknown as ScriptStep[]) : null
        }
        if (!name.startsWith('git:')) return null
        const [, op, ...rest] = name.split(':')
        const arg = rest.join(':').trim()
        if (!isGitKind(op) || op === 'ignore' || op === 'unignore') return null
        if (!arg) {
          say('先寫一句這次改了什麼', true)
          return null
        }
        try {
          applyCore(gs, op, { [op]: arg })
        } catch (e) {
          say(e instanceof Error ? e.message : String(e), true)
          return null
        }
        // 照做(真的 git 也不會擋),但不該存的檔提醒一下
        if (op === 'add') {
          const risk = riskNote(arg === '.' ? gs.work.map((f) => f.name) : [arg])
          say(risk ?? `$ git add ${arg}`, !!risk)
        } else say(op === 'commit' ? `$ git commit -m "${arg}"` : `$ git ${op} ${arg}`)
        return [{ [op]: arg }] as unknown as ScriptStep[]
      },

      target(name) {
        if (name === 'scm') return g?.side ?? null
        if (name === 'graph') return g?.graph ?? null
        if (name === 'term') return term
        if (name === 'msg') return g?.msg ?? null
        if (name === 'submit') return g?.commit ?? null
        if (name.startsWith('view:')) return g?.acts.find((b) => b.dataset.view === name.slice(5)) ?? null
        if (name.startsWith('file:')) return [...root.querySelectorAll<HTMLElement>('.ed-fr, .ed-tr')].find((el) => (el.dataset.file ?? el.dataset.path) === name.slice(5)) ?? null
        if (name.startsWith('commit:')) {
          const rows = [...root.querySelectorAll<HTMLElement>('.ed-gr[data-commit]')]
          return name === 'commit:last' ? rows[0] ?? null : rows.find((el) => el.dataset.commit === name.slice(7)) ?? null
        }
        if (name === 'note') return bugNote
        if (name === 'keys') return bugKeys && !bugKeys.hidden ? bugKeys : null
        if (name.startsWith('line:') || name.startsWith('key:')) return root.querySelector<HTMLElement>(`[data-t="${CSS.escape(name)}"]`)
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
