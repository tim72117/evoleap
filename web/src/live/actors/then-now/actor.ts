// 演員 then-now:「以前自己寫程式」對「現在說一句話」的動手體驗(序章 B 版的開場互動)。
// 規格見 ../../README.md「演員」(2A.1)、「動作要是操作」(2A.4)、「init/apply」(2A.5)、「互動腳本」(2A.7)。
//
// 畫面:左邊是工作區,右邊是瀏覽器預覽。
//   以前:四行 HTML,第 3 行的 class="order 少了結尾的引號,按鈕和地址從畫面上消失。
//         學員一行一行檢查(look),找到之後從幾個符號裡挑一個補上(mend),補對才會好。
//   現在:工作區換成對 AI 說話的輸入框,說一句話(tell),AI 當場做出來(craft)。
//   對照:最後把兩邊的字數、要顧的符號、步驟數並排(tally)。
//
// props(登場設定):內容全部由腳本傳入,欄位見 ./INTERFACE.md 與 ./content.ts(缺了會報錯,沒有預設內容)。
//
// 動作:
//   { "handwrite": true }      (task 是 write)打出下一段;{ "handwrite": "all" } 把剩下的一次寫完
//   { "look": 2 }              (task 是 fix)檢查第 2 行
//   { "mend": "\"" }           (task 是 fix)在找到的地方補一個符號(fix.keys 裡的);要先 look 找到才行
//   { "replay": 3 }            (task 是 write)回到目前這一邊的第 3 個階段重新演
//   { "turn": "frame" }        (task 是 write)換到中間的「後來」;"now" / "then" 換到另外兩邊;各自的進度保留
//   write.editor 是 "tool" 時:以前手寫程式的編輯器不在這裡畫(由 ai-float 的獨立工具 editor 同步演,見 ../ai-float/INTERFACE.md 的 tools[].sync),這裡只演狀態、預覽與測試。
//   { "tell": "…", "want": "x" }   對 AI 說一句話(逐字打出);want 是這句話要的東西,沒寫時用 asks 裡同一句的 want
//   { "craft": true }          AI 動手,預覽上長出成品;要先 tell
//   { "tally": true }          把各個時代並排對照;要先 craft
//
// 目標:window、code、preview、note、meter、line:N、keys、key:名稱、next、prompt、ask:N、said、result、tally、tab:then|frame|now
import { kit } from '../../kit'
import { defineActor, type CommonStepFields } from '../../types'
import './actor.css'
import { chatFrame } from './chatEra'
import { contentOf, fill, type AgentProps, type Content, type Seg, type TestItem, type TestRun, type ThenNowProps } from './content'
import { chatArea, share, type Area } from './focus'
import { handMs } from './handEdit'
import browser from '../browser/actor'
import { FIX_T, fixStart, passed, rerunStart, testLength, chunkText, chunksOf, codeHtml, fixHtml, siteOf, previewParts, spent, symbolCount, testsHtml, timeText, writtenChars, type Era } from './sample'

export type Want = string
type Kind = 'handwrite' | 'replay' | 'look' | 'mend' | 'turn' | 'tell' | 'craft' | 'tally'
export type ThenNowStep = CommonStepFields & { /** 手寫示範的打字速度(每秒幾字)與段落停頓(毫秒) */ cps?: number; pause?: number; handwrite?: boolean | 'all'; replay?: number; look?: number; mend?: string; turn?: string; tell?: string; want?: string; craft?: boolean; tally?: boolean }
export type { ThenNowProps, AgentProps }
type Tone = 'hint' | 'ok' | 'bad' | 'good'
export interface ThenNowState {
  mode: 'then' | 'frame' | 'now'
  /** task 是 write:對話式 AI 時代做到第幾段(0–3) */
  framed: number
  task: 'fix' | 'write'
  /** task 是 write:寫了幾段(0–4) */
  written: number
  /** 登場設定的 asks(tell 沒寫 want 時用來查) */
  asks: { text: string; want: Want }[]
  /** 整理好的內容(init 時檢查 props 得到;所有課程內容都在這裡面) */
  c: Content
  /** 檢查過、沒寫錯的行(依檢查的順序,不重複) */
  looked: number[]
  found: boolean
  /** 補過但不對的符號(不重複) */
  tried: string[]
  fixed: boolean
  /** 「以前」那一段總共做了幾個動作(每次檢查、每次補符號都算) */
  moves: number
  note: { tone: Tone; text: string }
  told: string | null
  want: Want | null
  made: boolean
  tallied: boolean
  /** 「現在」AI Agent 做的事有幾件(replay 檢查用) */
  agentSteps: number
}
type Target = 'window' | 'code' | 'preview' | 'note' | 'meter' | 'keys' | 'next' | 'prompt' | 'said' | 'result' | 'tally' | `line:${number}` | `key:${string}` | `ask:${number}` | 'write' | `tab:${'then' | 'now'}`

const KINDS: readonly Kind[] = ['handwrite', 'replay', 'look', 'mend', 'turn', 'tell', 'craft', 'tally']
const plain = (line: Seg[]): string => line.map((s) => s[1]).join('')
/** AI Agent 測試的時間點(毫秒,從 craft 開始):第一次跑、修正、再跑;ticks 是做完每件事的時間(演出節奏,不含課程內容;腳本的 props.agent.t 可以改) */
const AGENT_T_DEFAULT = { run1: 1600, fix: 4500, run2: 7600, ticks: [500, 1400, 9200], total: 9800 }
type AgentTiming = typeof AGENT_T_DEFAULT
/** 畫面上正在測哪裡:游標移到 at,state 是移動中、通過、失敗 */
type Probe = { at: string; state: 'move' | 'pass' | 'fail'; part: number; /** agent:發光的游標,掛名牌;script:自動腳本,沒有游標只框住目標 */ who?: 'agent' | 'script' }
/** 跑一輪測試、從開始過了 t 毫秒時的游標;跑完停在失敗的地方(全過就收掉) */
function probeOf(run: TestRun, t: number): Probe | null {
  if (t < 0) return null
  const failed = run.items.findIndex((x: TestItem) => !x.ok)
  const last = run.stopOnFail && failed >= 0 ? failed : run.items.length - 1
  const i = Math.floor(t / run.each)
  // 不開畫面的測試(沒有 at)網頁上沒有東西可框
  if (i > last) return failed >= 0 && run.items[failed].at ? { at: run.items[failed].at, state: 'fail', part: 1 } : null
  const part = (t - i * run.each) / run.each
  const at = run.items[i].at
  return at ? { at, state: part < 0.6 ? 'move' : run.items[i].ok ? 'pass' : 'fail', part } : null
}
const agentT = (agent: AgentProps | undefined): AgentTiming => ({ ...AGENT_T_DEFAULT, ...agent?.t })
function agentProbe(agent: AgentProps | undefined, t: number): Probe | null {
  if (!agent) return null
  const T = agentT(agent)
  const again = t >= T.run2
  const probe = probeOf(again ? agent.again : agent.first, t - (again ? T.run2 : T.run1))
  return probe && { ...probe, who: 'agent' }
}
const aiSteps = (st: ThenNowState, agent: AgentProps | undefined): readonly string[] => (st.task === 'write' ? agent?.steps ?? [] : st.c.fix!.aiSteps)
const noteDone = (c: Content, era: Era, n: number, last: string): ThenNowState['note'] => {
  const list = chunksOf(c, era)
  return n >= list.length ? { tone: 'bad', text: last } : { tone: 'ok', text: fill(c.text.noteDone, { name: list[n - 1].name, next: list[n].name }) }
}
const noteWritten = (c: Content, n: number): ThenNowState['note'] => (n === 0 ? { tone: 'hint', text: c.text.noteWrite } : noteDone(c, 'then', n, c.text.noteFail))

const yes = (v: unknown, name: string): void => {
  if (v !== true) throw new Error(`${name} 要寫 true`)
}

export function init(props: ThenNowProps): ThenNowState {
  const c = contentOf(props)
  const task = c.task
  return { mode: 'then', task, c, written: 0, framed: 0, asks: c.asks, looked: [], found: false, tried: [], fixed: false, moves: 0, note: { tone: 'hint', text: task === 'write' ? c.text.noteWrite : c.text.noteStart }, told: null, want: null, made: false, tallied: false, agentSteps: props.agent?.steps.length ?? 0 }
}

/** 換到某一邊時要顯示的訊息:照那一邊目前做到哪裡 */
/** 目前這個時代寫了幾段 */
const countOf = (st: ThenNowState): number => (st.mode === 'frame' ? st.framed : st.written)
const noteFramed = (c: Content, n: number): ThenNowState['note'] => (n === 0 ? { tone: 'hint', text: c.text.noteFrame } : noteDone(c, 'frame', n, c.text.noteFrameFail))

function noteOf(st: ThenNowState, mode: ThenNowState['mode']): ThenNowState['note'] {
  if (mode === 'frame') return noteFramed(st.c, st.framed)
  if (mode === 'then') {
    if (st.task === 'write') return noteWritten(st.c, st.written)
    if (st.fixed) return { tone: 'good', text: st.c.text.noteFixed }
    return st.found ? { tone: 'ok', text: st.c.text.noteFound } : { tone: 'hint', text: st.c.text.noteStart }
  }
  if (st.made) return { tone: 'good', text: st.c.text.noteMade }
  return { tone: 'hint', text: st.told ? st.c.text.noteTold : st.task === 'write' ? st.c.text.noteSay : st.c.text.noteNow }
}

export function apply(st: ThenNowState, kind: Kind, s: ThenNowStep): ThenNowState {
  switch (kind) {
    case 'handwrite': {
      if (s.handwrite !== true && s.handwrite !== 'all') throw new Error('handwrite 要寫 true 或 "all"')
      if (st.task !== 'write') throw new Error('handwrite:這位演員的 task 不是 write')
      if (st.mode === 'now') throw new Error('handwrite:已經換到「現在」')
      const total = chunksOf(st.c, eraOf(st.mode)).length
      const written = s.handwrite === 'all' ? total : Math.min(total, countOf(st) + 1)
      if (written === countOf(st)) return st
      if (st.mode === 'frame') return { ...st, framed: written, moves: st.moves + 1, note: noteFramed(st.c, written) }
      return { ...st, written, fixed: written === total, moves: st.moves + 1, note: noteWritten(st.c, written) }
    }
    case 'replay': {
      const k = s.replay
      if (st.task !== 'write') throw new Error('replay:這位演員的 task 不是 write')
      if (typeof k !== 'number' || !Number.isInteger(k) || k < 1 || k > (st.mode === 'now' ? st.agentSteps + 1 : chunksOf(st.c, eraOf(st.mode)).length)) throw new Error('replay 要寫目前這一邊有的第幾個階段')
      if (st.mode === 'now') {
        const ask = st.asks[0]
        if (!ask) return st
        const next: ThenNowState = k === 1 ? { ...st, told: null, want: null, made: false } : { ...st, told: ask.text, want: ask.want, made: false }
        return { ...next, note: noteOf(next, 'now') }
      }
      if (st.mode === 'frame') return { ...st, framed: k - 1, note: noteFramed(st.c, k - 1) }
      return { ...st, written: k - 1, fixed: false, note: noteWritten(st.c, k - 1) }
    }
    case 'look': {
      const n = s.look
      if (typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > st.c.fix!.code.length) throw new Error(`look 要寫第幾行(1 到 ${st.c.fix!.code.length})`)
      if (st.task !== 'fix') throw new Error('look:這位演員的 task 不是 fix')
      if (st.mode !== 'then') throw new Error('look:已經換到「現在」,沒有程式碼可以檢查')
      // 修好之後再點:不算動作,畫面不變
      if (st.fixed) return st
      if (n === st.c.fix!.bugLine) return { ...st, found: true, moves: st.moves + 1, note: { tone: 'ok', text: st.c.text.noteFound } }
      return { ...st, looked: st.looked.includes(n) ? st.looked : [...st.looked, n], moves: st.moves + 1, note: { tone: 'hint', text: st.c.fix!.looks[n] ?? '' } }
    }
    case 'mend': {
      const c = s.mend
      if (typeof c !== 'string' || !Object.values(st.c.fix?.keys ?? {}).includes(c)) throw new Error(`mend 要寫補上的符號(${Object.values(st.c.fix?.keys ?? {}).join(' ')})`)
      if (st.mode !== 'then') throw new Error('mend:已經換到「現在」')
      if (!st.found) throw new Error('mend:還不知道哪裡少了符號,先 look 找到那一行')
      if (st.fixed) throw new Error('mend:已經修好了')
      if (c === st.c.fix!.right) return { ...st, fixed: true, moves: st.moves + 1, note: { tone: 'good', text: st.c.text.noteFixed } }
      return { ...st, tried: st.tried.includes(c) ? st.tried : [...st.tried, c], moves: st.moves + 1, note: { tone: 'bad', text: fill(st.c.text.noteWrong, { c }) } }
    }
    case 'turn': {
      if (s.turn !== 'now' && s.turn !== 'then' && !(s.turn === 'frame' && st.task === 'write')) throw new Error('turn 要寫 "now" 或 "then"(task 是 write 時還有 "frame")')
      if (st.mode === s.turn) return st
      return { ...st, mode: s.turn, note: noteOf(st, s.turn) }
    }
    case 'tell': {
      if (typeof s.tell !== 'string' || !s.tell.trim()) throw new Error('tell 要寫對 AI 說的一句話')
      if (st.mode !== 'now') throw new Error('tell:還在「以前」,先 turn')
      if (st.told) throw new Error('tell:已經說過了')
      const want = s.want ?? st.asks.find((a) => a.text === s.tell)?.want
      if (!want || !st.c.wantNames.includes(want)) throw new Error(`tell 要寫 want(${st.c.wantNames.join('、')}),或用 asks 裡的句子`)
      return { ...st, told: s.tell.trim(), want, note: { tone: 'hint', text: st.c.text.noteTold } }
    }
    case 'craft':
      yes(s.craft, 'craft')
      if (!st.told) throw new Error('craft:還沒說要做什麼,先 tell')
      if (st.made) throw new Error('craft:已經做好了')
      return { ...st, made: true, note: { tone: 'good', text: st.c.text.noteMade } }
    case 'tally':
      yes(s.tally, 'tally')
      if (!st.made) throw new Error('tally:「現在」還沒做完,先 craft')
      if (st.tallied) throw new Error('tally:已經在對照了')
      return { ...st, tallied: true }
  }
}

/** 各動作的長度與畫面切換的時間點(毫秒)。tell:打完字停 pressAt 按下送出,再到 sendAt 變成送出的泡泡 */
const T = { writeLead: 150, writeTail: 900, writeAll: 600, writeMax: 1100, replay: 250, look: 900, lookAt: 320, mend: 1500, mendAt: 520, turn: 1100, turnAt: 450, tellLead: 300, pressAt: 350, sendAt: 600, tellTail: 1000, craft: 3400, craftTicks: [500, 1400, 2500], craftShow: 1400, tally: 1400 }
/** 自動示範(寫程式、跑測試、AI Agent 做事)放慢幾倍:原速看不清楚在做什麼 */
const SLOW = 1.6
const isDemo = (kind: Kind | undefined, task: unknown): boolean => kind === 'handwrite' || (kind === 'craft' && task === 'write')
/** 打字速度(每秒幾個字):慢到看得出是一個字一個字打 */
const CPS = 11
/** 自己寫程式的打字速度(一段很長,打快一點) */
const CODE_CPS = 90
/** 重跑:每一項都通過 */
/** 測試開始後 t 毫秒的畫面:跑測試 → (有失敗要改的)改程式 → 重跑 */
function testStage(run: TestRun, t: number): { fixing: boolean; html: string } {
  const fix = run.fix
  if (fix && t >= rerunStart(run)) return { fixing: false, html: testsHtml(passed(run, fix), Math.floor((t - rerunStart(run)) / run.each)) }
  if (fix && t >= fixStart(run)) {
    const total = kit.graphemes(fix.add.join('\n')).length
    return { fixing: true, html: fixHtml(fix, Math.floor(total * kit.progress(t, fixStart(run), FIX_T.type))) }
  }
  return { fixing: false, html: testsHtml(run, Math.floor(t / run.each)) }
}
const writeTyping = (c: Content, era: Era, n: number, step?: ThenNowStep): number => {
  const chunk = chunksOf(c, era)[n - 1]
  const run = chunk?.tests
  // 手寫那一段:長度照打字速度與段落停頓算(畫面裡的刻度,播放時再乘 SLOW)
  if (era === 'then' && n === 1) return handMs(chunk.lines, c.write!.hand, step?.cps, step?.pause) / SLOW
  if (chunk?.edits) return chunk.ms!
  // 程式再長也很快帶過;測試那一段一項一項跑
  return run ? testLength(run) : Math.min(chunksOf(c, era)[n - 1]?.ms ?? T.writeMax, kit.typeDuration(chunkText(c, era, n), CODE_CPS))
}
const eraOf = (mode: ThenNowState['mode']): Era => (mode === 'frame' ? 'frame' : 'then')
const span = (cls: string, text: string): string => `<span class="tn-${cls}">${kit.esc(text)}</span>`
/** 一行程式的 HTML;壞掉時第 3 行從引號起、第 4 行整行都是字串色。mark 是正在補上去的符號 */
function lineHtml(code: Seg[][], bug: number, n: number, fixed: boolean, mark: string): string {
  const line = code[n - 1]
  if (fixed || n < bug) return line.map(([c, t]) => span(c, t)).join('')
  if (n > bug) return span('s', plain(line))
  const cut = line.findIndex(([c]) => c === 's')
  const head = line.slice(0, cut).map(([c, t]) => span(c, t)).join('')
  const str = line[cut][1].slice(0, -1)
  return `${head}${span('s', str)}<span class="tn-slot">${mark}</span>${span('s', line.slice(cut + 1).map((s) => s[1]).join(''))}`
}

const CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'

function tallyHtml(st: ThenNowState): string {
  const c = st.c
  const said = kit.graphemes(st.told ?? '').length
  const typed = c.task === 'write' ? { chars: writtenChars(c, 'then', chunksOf(c, 'then').length), symbols: symbolCount(c, 'then') } : fixTyped(c)
  const value = (col: 'then' | 'frame' | 'now', v: string | { calc: string }): string => {
    if (typeof v === 'string') return v
    if (v.calc === 'time') return timeText(c, spent(c, col, 9))
    if (v.calc === 'chars') return String(typed.chars)
    if (v.calc === 'symbols') return String(typed.symbols)
    return String(said)
  }
  const flow = (steps: string[]): string => steps.map((s) => `<i>${kit.esc(s)}</i>`).join('')
  const col = (cls: string, key: 'then' | 'frame' | 'now'): string => {
    const spec = c.tally[key]!
    return `<section class="tn-col ${cls}"><h3>${kit.esc(spec.title)}</h3>${spec.rows.map((r) => `<div class="tn-row"><span>${kit.esc(r.label)}</span><strong><b class="tn-num">${kit.esc(value(key, r.value))}</b>${kit.esc(r.unit ?? '')}</strong></div>`).join('')}<div class="tn-row tn-flow"><span>${kit.esc(c.tally.stepsLabel)}</span><strong><b class="tn-num">${spec.steps.length}</b> ${kit.esc(c.tally.stepsUnit)}</strong><div class="tn-steps">${flow(spec.steps)}</div></div></section>`
  }
  return col('then', 'then') + (c.task === 'write' && c.tally.frame && st.framed === chunksOf(c, 'frame').length ? col('then', 'frame') : '') + col('now', 'now')
}
/** task 是 fix:要打的字數與要顧的符號數(照修好的程式算) */
function fixTyped(c: Content): { chars: number; symbols: number } {
  const text = c.fix!.code.map(plain).join('')
  return { chars: kit.graphemes(text).length, symbols: [...text].filter((ch) => c.tally.symbolChars.includes(ch)).length }
}

const actor = defineActor<Kind, ThenNowStep, ThenNowProps, ThenNowState, Target>({
  name: 'then-now',
  page: true,
  // 預覽用共通的 browser 演員:網頁版本(props 裡寫的版本代號)先下載
  load: browser.load,
  kinds: KINDS,

  init,
  apply,

  duration(kind, step, _props, prev) {
    if (kind === 'replay') return T.replay
    if (kind === 'craft' && prev?.task === 'write') return agentT(_props.agent).total * SLOW
    if (kind === 'handwrite') {
      const c = prev?.c ?? contentOf(_props)
      const era = eraOf(prev?.mode ?? 'then')
      return step.handwrite === 'all' ? T.writeAll * SLOW : SLOW * (T.writeLead + writeTyping(c, era, Math.min(chunksOf(c, era).length, (prev ? countOf(prev) : 0) + 1), step) + T.writeTail)
    }
    if (kind === 'tell') return T.tellLead + kit.typeDuration(step.tell ?? '', CPS) + T.tellTail
    return T[kind]
  },
  autoFocus() {
    return false
  },

  mount(root, props) {
    const c = contentOf(props)
    const asks = c.asks
    const tx = c.text
    const code = c.fix?.code ?? []
    const bug = c.fix?.bugLine ?? -1
    // 減少動態效果:只留淡入淡出,不位移、不縮放
    const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    root.classList.add('A-then-now')
    root.innerHTML = `<div class="tn-frame">
      <header class="tn-head"><div class="tn-tabs"><span class="tn-tab" data-m="then" data-t="tab:then">${kit.esc(tx.tabThen)}</span><span class="tn-tab" data-m="now" data-t="tab:now">${kit.esc(tx.tabNow)}</span></div><div class="tn-meter"></div></header>
      <div class="tn-body">
        <section class="tn-work"></section>
        <section class="tn-view"><div class="tn-browser"></div></section>
      </div>
      <div class="tn-tally"></div>
    </div>`
    const q = <E extends HTMLElement = HTMLElement>(sel: string): E | null => root.querySelector<E>(sel)
    const frame = q('.tn-frame')!
    const body = q('.tn-body')!
    const isTall = kit.tallWatch(root)
    const work = q('.tn-work')!
    const browserHost = q('.tn-browser')!
    // 預覽是共通的 browser 演員(card:網頁大小呈現),網頁版本由 props.preview 指定
    const bw = browser.mount(browserHost, { site: c.preview.steps[0], look: 'card', fill: true, width: 'desktop', url: c.preview.url, contentMaxWidth: c.preview.contentMaxWidth, maxWidth: c.preview.maxWidth })
    const meter = q('.tn-meter')!
    const tally = q('.tn-tally')!
    // 畫面測試的框與游標:疊在右邊網頁上(不放進會重畫的網頁內容裡)
    const view_ = q('.tn-view')!
    const probeBox = document.createElement('div')
    probeBox.className = 'tn-probe'
    probeBox.hidden = true
    probeBox.innerHTML = '<span class="tn-pointer"><i class="tn-ring"></i><i class="tn-arrow"></i></span><span class="tn-verdict"></span>'
    // AI Agent 測試:遮罩蓋住預覽,只在正在操作的地方穿透(共通的 kit.spotlightLayer);放在游標框之前,游標在遮罩上面
    const spot = kit.spotlightLayer(view_)
    view_.appendChild(probeBox)
    // 用 offset 量在預覽框裡的位置(舞台整張縮放時也正確;不含捲動)
    const offsetIn = (el: HTMLElement): { x: number; y: number } => {
      let x = 0
      let y = 0
      for (let e: HTMLElement | null = el; e && e !== view_; e = e.offsetParent as HTMLElement | null) {
        x += e.offsetLeft
        y += e.offsetTop
      }
      return { x, y }
    }
    const showProbe = (probe: Probe | null): void => {
      // 目標在 browser 演員的網頁裡(data-v 標的元素)或網址列;browser 給的是內容區裡的替身
      const el = probe ? ((probe.at === 'bar' ? bw.target?.('addressbar', null) : bw.target?.(`sel:[data-v="${probe.at}"]`, null)) as HTMLElement | null | undefined) ?? null : null
      probeBox.hidden = !el
      if (!el || !probe) {
        spot.show(null)
        return
      }
      const { x, y } = offsetIn(el)
      // 遮罩只蓋在瀏覽器視窗上(視窗外的留白、陰影不蓋)
      const win = view_.querySelector<HTMLElement>('.bw-window')
      const wp = win ? offsetIn(win) : null
      spot.show(probe.who === 'agent' ? { x, y, w: el.offsetWidth, h: el.offsetHeight } : null, win && wp ? { x: wp.x, y: wp.y, w: win.offsetWidth, h: win.offsetHeight, radius: parseFloat(getComputedStyle(win).borderTopLeftRadius) || 0 } : undefined)
      Object.assign(probeBox.style, { left: `${x}px`, top: `${y}px`, width: `${el.offsetWidth}px`, height: `${el.offsetHeight}px` })
      probeBox.dataset.s = probe.state
      probeBox.dataset.who = probe.who ?? 'you'
      probeBox.querySelector('.tn-verdict')!.textContent = probe.state === 'fail' ? '✗' : probe.state === 'pass' ? '✓' : ''
      // 游標從框外滑進來,到了點一下
      const p = kit.ease.outCubic(Math.min(1, probe.part / 0.5))
      const pointer = probeBox.querySelector<HTMLElement>('.tn-pointer')!
      pointer.style.transform = `translate(${((1 - p) * 60).toFixed(1)}px, ${((1 - p) * 40).toFixed(1)}px) scale(${probe.part > 0.5 && probe.part < 0.65 ? 0.8 : 1})`
      // 點下去的光圈:依時間算(不用 CSS 動畫)
      const ripple = Math.min(1, Math.max(0, (probe.part - 0.5) / 0.4))
      const ring = probeBox.querySelector<HTMLElement>('.tn-ring')!
      ring.style.transform = `scale(${(0.4 + ripple * 1.8).toFixed(2)})`
      ring.style.opacity = ripple > 0 && ripple < 1 ? (1 - ripple).toFixed(2) : '0'
    }
    const pressable = !!root.closest('[data-pressable]')
    frame.dataset.task = props.task ?? 'fix'
    if (props.task === 'write') {
      const tab = document.createElement('span')
      tab.className = 'tn-tab'
      tab.dataset.m = 'frame'
      tab.dataset.t = 'tab:frame'
      tab.textContent = tx.tabFrame
      q('.tn-tab[data-m="now"]')!.before(tab)
          }
    // 自己寫(task: write):行數和時間單獨一條,放在上方進度條與瀏覽器(預覽)之間;分頁不顯示(換時代走上方共通進度條)

    const thenHtml = (st: ThenNowState, mark: string, markBad: boolean): string => {
      const lines = code
        .map((_, i) => {
          const n = i + 1
          const state = st.fixed ? (n === bug ? 'fixed' : '') : n === bug && st.found ? 'found' : st.looked.includes(n) ? 'ok' : ''
          const slot = n === bug && mark ? `<b class="tn-mark${markBad ? ' bad' : ''}">${kit.esc(mark)}</b>` : ''
          return `<${pressable && !st.fixed ? 'button type="button"' : 'div'} class="tn-line" data-t="line:${n}" data-s="${state}"><span class="tn-no tn-num">${n}</span><code>${lineHtml(code, bug, n, st.fixed, slot)}</code><span class="tn-flag">${state === 'ok' || state === 'fixed' ? CHECK : ''}</span></${pressable && !st.fixed ? 'button' : 'div'}>`
        })
        .join('')
      const keys =
        st.found && !st.fixed
          ? `<div class="tn-keys" data-t="keys"><span class="tn-keys-label">${kit.esc(tx.keysLabel)}</span>${Object.entries(c.fix!.keys)
              .map(([name, ch]) => `<${tag} class="tn-key${st.tried.includes(ch) ? ' tried' : ''}" data-t="key:${name}" aria-label="${kit.esc(fill(tx.keyAria, { c: ch }))}">${kit.esc(ch)}</${end}>`)
              .join('')}</div>`
          : ''
      const next = st.fixed ? `<${tag} class="tn-next" data-t="next">${kit.esc(tx.next)}<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h9M8.5 4.5L12 8l-3.500 3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></${end}>` : ''
      // 訊息在上、可以按的東西緊接在程式碼下面:畫面下緣會被播放器的控制列蓋住,不放重要的東西
      return `<div class="tn-file">${kit.esc(c.fix!.file)}</div><p class="tn-note" data-t="note" data-tone="${st.note.tone}">${kit.esc(st.note.text)}</p><div class="tn-code" data-t="code">${lines}</div>${keys || next ? `<div class="tn-acts">${keys}${next}</div>` : ''}`
    }

    /** 自己寫(互動模式):「下一步」按鈕,演下一段;打字中、這個時代寫完了就不出現 */
    const nextBtn = (st: ThenNowState, typing: unknown): string => {
      const list = chunksOf(c, eraOf(st.mode))
      const n = countOf(st)
      if (!pressable || typing) return ''
      const btn = (name: string): string => `<div class="tn-acts"><button type="button" class="tn-next" data-t="write" data-attend>${kit.esc(fill(tx.pressNext, { name }))}</button></div>`
      // 下一段是 tool:true(測試在 VS Code 面板的終端機裡跑):按鈕在面板裡,這裡不畫
      if (n < list.length) return (st.mode === 'frame' && c.write!.viaAi?.includes(n + 1)) || list[n].tool ? '' : btn(list[n].name)
      // 這一邊都演完了:不畫換時代的按鈕(換時代走上方進度條,或「以前」最後一段打完自動接「後來」)
      return ''
    }
    /** 自己寫:寫好的幾段,加上正在打的那一段(自動示範,沒有按鈕) */
    const writeHtml = (st: ThenNowState, typing: { chunk: number; chars: number; cps?: number; pause?: number } | null, elapsed: number): string => {
      const era = eraOf(st.mode)
      if (era === 'frame' && st.mode === 'frame') {
        // 還沒開始:第一段的第 0 毫秒
        const now = chunksOf(c, era)[(typing ? typing.chunk : countOf(st)) - 1]
        const chat = now ? chatFrame(now.chat!, typing ? elapsed : now.ms!, c.write!.chat, c.write!.chunks[0].lines) : chatFrame(1, 0, c.write!.chat, c.write!.chunks[0].lines)
        return `<p class="tn-note" data-t="note" data-tone="${st.note.tone}">${kit.esc(st.note.text)}</p><div class="tn-code tn-chatera" data-t="code">${chat.html}</div>${nextBtn(st, typing)}`
      }
      const run = chunksOf(c, era)[(typing ? typing.chunk : countOf(st)) - 1]?.tests
      const stage = run ? testStage(run, typing ? elapsed : testLength(run)) : null
      const file = stage?.fixing ? fill(tx.fileFix, { file: run!.fix!.file }) : run ? tx.fileTests : c.write!.file
      const body = stage ? stage.html : codeHtml(c, era, countOf(st), typing)
      return `<div class="tn-file">${kit.esc(file)}</div><p class="tn-note" data-t="note" data-tone="${st.note.tone}">${kit.esc(st.note.text)}</p><div class="tn-code ${run ? 'tn-testing' : 'tn-source'}" data-t="code">${body}</div>${nextBtn(st, typing)}`
    }

    const nowHtml = (st: ThenNowState, typed: string, ticks: number, working: boolean, compose: { caret: boolean; pressed: boolean } | null): string => {
      // 打字中:輸入框裡一個字一個字出現,打完按下送出
      if (compose) {
        return `<div class="tn-file">${kit.esc(tx.sayFile)}</div><p class="tn-note" data-t="note" data-tone="hint">${kit.esc(tx.sayHint)}</p><div class="tn-prompt" data-t="prompt"><div class="tn-compose"><div class="tn-input" data-t="said">${kit.esc(typed)}<i class="tn-caret" style="opacity:${compose.caret ? 1 : 0}"></i></div><span class="tn-send${compose.pressed ? ' pressed' : ''}">${kit.esc(tx.send)}</span></div></div>`
      }
      const list =
        st.told === null
          ? `<div class="tn-asks">${asks.map((a, i) => `<${tag} class="tn-ask" data-t="ask:${i}">${kit.esc(a.text)}</${end}>`).join('')}</div>`
          : `<div class="tn-said" data-t="said">${kit.esc(typed)}</div>${
              st.made || working
                ? `<ol class="tn-ai" data-t="result">${aiSteps(st, props.agent).map((s, i) => `<li data-on="${i < ticks ? 1 : 0}"><span class="tn-flag">${i < ticks ? CHECK : ''}</span>${kit.esc(s)}</li>`).join('')}</ol>`
                : ''
            }`
      return `<div class="tn-file">${kit.esc(tx.sayFile)}</div><p class="tn-note" data-t="note" data-tone="${st.note.tone}">${kit.esc(st.note.text)}</p><div class="tn-prompt" data-t="prompt">${list}</div>`
    }

    // 自己處理點擊(靜態互動,外層標 data-pressable):可以點的畫成按鈕;影片裡維持一般元素
    const tag = pressable ? 'button type="button"' : 'span'
    const end = pressable ? 'button' : 'span'
    if (pressable) {
      for (const el of root.querySelectorAll<HTMLElement>('.tn-tab')) {
        const b = document.createElement('button')
        b.type = 'button'
        b.className = el.className
        b.dataset.m = el.dataset.m
        b.dataset.t = el.dataset.t
        b.textContent = el.textContent
        el.replaceWith(b)
      }
    }
    /** 畫面目前的狀態,點擊時依它決定做什麼 */
    let latest: ThenNowState | null = null
    /** 學員按下去、演完要通知互動點的那一步 */
    let learner: { mode: ThenNowState['mode']; n: number; turn?: ThenNowState['mode']; cue: string } | null = null

    return {
      press(name) {
        const st = latest
        if (!st) return null
        const [what, arg] = name.split(':')
        // 自己寫(task: write)換時代走上方共通進度條,沒有自己的分頁按鈕
        if (what === 'tab') return arg === st.mode || st.task === 'write' ? null : [{ turn: arg }]
        // 自己寫(互動模式):按「下一步」演下一段(以前、後來都一樣);自動播放不靠按鈕
        if (st.task === 'write' && st.mode !== 'now') {
          if (what !== 'write') return null
          const list = chunksOf(c, eraOf(st.mode))
          const cues = c.write!.cues
          if (countOf(st) >= list.length) return null
          if (st.mode === 'frame' && c.write!.viaAi?.includes(countOf(st) + 1)) return null
          // 「以前」最後一段:打完自動接「後來」(沒有換時代的按鈕)
          if (st.mode === 'then' && countOf(st) + 1 === list.length) {
            learner = { mode: st.mode, n: 0, turn: 'frame', cue: cues?.turn.frame ?? '' }
            return [{ handwrite: true }, { turn: 'frame' }, { replay: 1 }]
          }
          learner = { mode: st.mode, n: countOf(st) + 1, cue: cues?.[st.mode === 'then' ? 'then' : 'frame'][countOf(st)] ?? '' }
          return [{ handwrite: true }]
        }
        if (st.mode === 'then') {
          if (st.fixed) return null
          if (what === 'line') return [{ look: Number(arg) }]
          if (what === 'key' && st.found && c.fix!.keys[arg]) return [{ mend: c.fix!.keys[arg] }]
          return null
        }
        const ask = what === 'ask' && st.task !== 'write' ? asks[Number(arg)] : undefined
        return ask && !st.told ? [{ tell: ask.text }, { craft: true }] : null
      },

      // 自己寫版是自動示範:時代由上方進度條選,選到的那一邊自己演下去
      auto() {
        const st = latest
        if (!st || st.task !== 'write') return null
        if (st.mode !== 'now') {
          if (countOf(st) < chunksOf(c, eraOf(st.mode)).length) return [{ handwrite: true }]
          return props.tour ? [{ turn: st.mode === 'then' ? 'frame' : 'now' }, { replay: 1 }] : null
        }
        if (st.made) return null
        const ask = asks[0]
        return st.told ? [{ craft: true }] : ask ? [{ tell: ask.text }, { craft: true }] : null
      },

      render(f, ms) {
        const view = f.view
        if (!view) return
        latest = view.state
        const ev = view.ev && KINDS.includes(view.ev.kind as Kind) ? view.ev : null
        const kind = ev?.kind as Kind | undefined
        const step = (ev?.step ?? {}) as ThenNowStep
        // 畫面裡的時間照原速的刻度算:預設放慢(SLOW)、腳本用 ms 指定長短,都只是把這個刻度拉長或壓短
        const base = ev && kind ? actor.duration(kind, step, props, view.prev) / (isDemo(kind, view.state.task) ? SLOW : 1) : 0
        const local = ev?.dur ? ev.local * (base / ev.dur) : 0
        // 動作前半還是原本的畫面,過了切換點才換成結果
        const flipAt = kind === 'look' ? T.lookAt : kind === 'mend' ? T.mendAt : kind === 'turn' ? T.turnAt : 0
        const st = ev && local < flipAt ? view.prev : view.state
        const final = view.state

        frame.dataset.mode = st.mode
        frame.dataset.fixed = st.fixed || st.mode === 'now' ? '1' : '0'
        // 目前這一邊寫好幾段(ai-float 的提示詞用 when 選擇器依它決定什麼時候列出)
        frame.dataset.done = String(countOf(st))
        // 學員按的那一步演完了:通知播放器走到下一個互動點
        if (learner && !view.ev && ((learner.turn && st.mode === learner.turn) || (!learner.turn && st.mode === learner.mode && countOf(st) >= learner.n))) {
          const cue = learner.cue
          learner = null
          if (cue) setTimeout(() => root.dispatchEvent(new CustomEvent('bw:cue', { bubbles: true, detail: cue })))
        }

        // 工作區
        let html: string
        // 正在打哪一段:打完才算寫好
        const era = eraOf(view.prev.mode)
        const chunk = Math.min(chunksOf(c, era).length, countOf(view.prev) + 1)
        const busy = kind === 'handwrite' && step.handwrite === true && local < T.writeLead + writeTyping(c, era, chunk, step)
        // write.editor 是 tool:以前手寫程式、後來貼上存檔打開的編輯器都由 ai-float 的浮動工具(VS Code)畫,這裡只留預覽;以前測試那幾段才用左邊的工作區
        const shownIdx = (busy ? chunk : countOf(st)) - 1
        const solo = c.task === 'write' && c.write!.editor === 'tool' && (st.mode === 'frame' || (st.mode === 'then' && !(shownIdx >= 0 && chunksOf(c, 'then')[shownIdx]?.tests && !chunksOf(c, 'then')[shownIdx].tool)))
        frame.dataset.solo = solo ? '1' : '0'
        // 以前現在在第幾段(1 起算;腳本的 ai-float 工具用 show 選擇器依它決定什麼時候出現)
        frame.dataset.chunk = st.mode !== 'now' ? String(Math.max(1, shownIdx + 1)) : ''
        if (st.mode !== 'now' && st.task === 'write') {
          const all = busy ? kit.graphemes(chunkText(c, era, chunk)).length : 0
          const chars = busy ? Math.floor(all * kit.progress(local, T.writeLead, writeTyping(c, era, chunk, step))) : 0
          // 互動模式(pressable)還是要有「下一步」按鈕,所以只留按鈕;播放時整個工作區收起(見 actor.css 的 data-solo)
          html = solo ? nextBtn(st, busy ? { chunk } : null) : writeHtml(busy ? view.prev : st, busy ? { chunk, chars, cps: step.cps, pause: step.pause } : null, Math.max(0, local - T.writeLead))
        } else if (st.mode === 'then') {
          // 正在補的符號:先出現在缺口,補錯的變色後拿掉
          const wrong = kind === 'mend' && step.mend !== c.fix?.right
          const mark = kind === 'mend' && !st.fixed && (!wrong || local < 1150) ? String(step.mend) : ''
          html = thenHtml(st, mark, wrong && local >= T.mendAt)
        } else {
          const typing = kind === 'tell' ? kit.typewriter(final.told ?? '', local, { start: T.tellLead, cps: CPS }).text : null
          const typed = typing ?? st.told ?? ''
          const typedAt = T.tellLead + kit.typeDuration(final.told ?? '', CPS)
          // 游標:打字時常亮,打完閃
          const compose = kind === 'tell' && local < typedAt + T.sendAt ? { caret: local < typedAt || Math.floor((local - typedAt) / 250) % 2 === 0, pressed: local >= typedAt + T.pressAt } : null
          const tickAt = st.task === 'write' ? agentT(props.agent).ticks : T.craftTicks
          const ticks = kind === 'craft' ? tickAt.filter((t) => local >= t).length : st.made ? aiSteps(st, props.agent).length : 0
          // craft 進行中:訊息列等做完才換
          const shown = kind === 'craft' && local < tickAt[2] ? { ...st, note: view.prev.note } : st
          html = nowHtml(shown, typed, ticks, kind === 'craft', compose)
        }
        kit.setIf(work, 'html', html)
        // 直式版面:現在主要在看的那一區放大(橫式不變)
        // 手寫那一段只留預覽(互動模式有「下一步」按鈕時,按鈕一列、預覽撐滿剩下的)
        if (solo) body.style.gridTemplateRows = html ? 'auto minmax(0, 1fr)' : 'minmax(0, 1fr)'
        else if (st.task === 'write' && isTall()) {
          /** 某一邊做完 n 個階段、停著時看哪裡 */
          const rest = (mode: ThenNowState['mode'], s: ThenNowState): Area =>
            mode === 'now' ? (s.made ? 'view' : 'work') : mode === 'frame' ? (s.framed >= 2 ? 'view' : 'work') : s.written >= chunksOf(c, 'then').length ? 'view' : 'work'
          let zoom = rest(st.mode, busy ? view.prev : st) === 'view' ? 1 : 0
          const before = rest(view.prev.mode, view.prev) === 'view'
          if (busy) {
            const t = Math.max(0, local - T.writeLead)
            const run = chunksOf(c, era)[chunk - 1]
            if (run.chat) {
              zoom = share((x) => chatArea(run.chat!, x) === 'view', t, before)
            } else {
              // 以前:打程式、單元測試看工作區;人工測試(在網頁上點)看預覽
              zoom = share(() => !!run.tests?.items.some((x) => x.at), local, before)
            }
          } else if (kind === 'craft') zoom = share((x) => !!agentProbe(props.agent, x) || x >= agentT(props.agent).total - 300, local, false)
          else if (kind === 'turn' && view.prev.mode !== final.mode) {
            const p = kit.ease.inOutCubic(kit.progress(local, 0, T.turn))
            zoom = kit.lerp(before ? 1 : 0, rest(final.mode, final) === 'view' ? 1 : 0, p)
          }
          // 預覽是一個完整的瀏覽器視窗(手機窄版時有外框):上面那一列至少放得下它,不被下面的工作區蓋住
          const top = Math.max(kit.lerp(0.28, 0.66, zoom), Math.min(0.8, 290 / Math.max(1, body.clientHeight)))
          body.style.gridTemplateRows = `minmax(0, ${top.toFixed(3)}fr) minmax(0, ${(1 - top).toFixed(3)}fr)`
        } else body.style.gridTemplateRows = ''
        // 對話式 AI:聊天停在最新的訊息;示範進行中的網頁開了沒、正在點哪裡
        const talk = work.querySelector<HTMLElement>('.tn-cchat')
        if (talk) {
          // 平常停在最新的訊息;正在複製那段程式時,讓它的檔名列(複製鈕)露出來
          const copying = talk.querySelector('.tn-cblock .tn-mouse, .tn-cblock pre.sel')?.closest<HTMLElement>('.tn-cblock')
          const top = (el: HTMLElement): number => {
            let y = 0
            for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) y += e.offsetTop
            return y
          }
          talk.scrollTop = copying ? Math.max(0, top(copying) - top(talk) - 8) : talk.scrollHeight
        }
        // 編輯器:修正後捲到改的那一行,其他時候從頭看
        const code = work.querySelector<HTMLElement>('.tn-ced pre')
        if (code) {
          const mark = code.querySelector<HTMLElement>('mark')
          code.scrollTop = mark ? Math.max(0, mark.offsetTop - code.clientHeight / 2) : 0
        }
        const chat = busy && st.mode === 'frame' ? chatFrame(chunksOf(c, 'frame')[chunk - 1].chat!, Math.max(0, local - T.writeLead), c.write!.chat, c.write!.chunks[0].lines) : null
        // 程式越寫越長:程式區停在最新的那一行(打完重畫也一樣)
        if (st.task === 'write' && st.mode !== 'now') {
          const src = work.querySelector<HTMLElement>('.tn-source')
          // 回頭改前面的行時,捲到正在改的那一行
          const editing = src?.querySelector<HTMLElement>('.tn-editing')
          const first = src?.querySelector<HTMLElement>('.tn-src')
          if (src) src.scrollTop = editing && first ? Math.max(0, editing.offsetTop - first.offsetTop - src.clientHeight / 2) : src.scrollHeight
        }

        // 自己寫的測試清單:捲到正在跑的那一項,跑完捲到最下面的總結
        if (st.task === 'write' && st.mode !== 'now') {
          const box = work.querySelector<HTMLElement>('.tn-testing:not(.tn-agent)')
          if (box) {
            const active = [...box.querySelectorAll<HTMLElement>('.tn-run li')].filter((li) => li.dataset.s && li.dataset.s !== 'wait').at(-1)
            const done = box.querySelector('.tn-sum, .tn-fixing')
            // 用 offset 算(舞台整張縮放時也正確),直接指定位置:跳到任何時間點畫出來都一樣
            const top = (el: HTMLElement): number => {
              let y = 0
              for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) y += e.offsetTop
              return y
            }
            if (done || !active) box.scrollTop = done ? box.scrollHeight : 0
            else box.scrollTop = Math.max(0, top(active) - top(box) + active.offsetHeight - box.clientHeight + 8)
          }
        }

        // 畫面測試:游標現在在哪裡
        let probe: Probe | null = null
        if (st.task === 'write' && st.mode !== 'now') {
          const testing = busy ? chunksOf(c, era)[chunk - 1]?.tests : chunksOf(c, eraOf(st.mode))[countOf(st) - 1]?.tests
          if (testing) probe = probeOf(testing, busy ? local - T.writeLead : testLength(testing))
          if (chat) probe = chat.probe
        } else if (st.task === 'write' && st.made && kind === 'craft') probe = agentProbe(props.agent, local)
        showProbe(probe)

        // 檢查中的那一行:掃過去的底色
        if (kind === 'look') {
          const el = work.querySelector<HTMLElement>(`[data-t="line:${step.look}"]`)
          if (el) el.style.setProperty('--scan', (1 - kit.progress(local, 0, T.look)).toFixed(3))
        }
        // 換到「現在」:工作區淡出再淡入
        const fade = kind === 'turn' && view.prev.mode !== final.mode ? (local < T.turnAt ? 1 - kit.progress(local, 0, T.turnAt) : kit.progress(local, T.turnAt, T.turn - T.turnAt - 150)) : 1
        kit.setIf(work, 'opacity', fade.toFixed(3))

        // 預覽:craft 做到一半才長出新的東西
        const building = kind === 'craft' && local < T.craftShow
        const pageState = building ? { ...final, made: false } : kind === 'craft' ? final : busy ? { ...view.prev, mode: st.mode } : st
        // 「現在」一律從完整的網頁做起(不管程式修了沒);「以前」看不到 AI 做的東西
        const side = building ? st.mode : pageState.mode
        const nowSide = side === 'now'
        const total = c.preview.steps.length - 1
        const shown = c.task === 'write' ? (nowSide ? total : side === 'frame' ? (chat?.opened ? total : previewParts(c, 'frame', pageState.framed)) : previewParts(c, 'then', pageState.written)) : nowSide || pageState.fixed ? total : 0
        const site = siteOf(c, shown, nowSide && pageState.made ? pageState.want : null)
        bw.render({ events: [], view: { state: { site, width: 'desktop', scroll: 'top', clicks: [], loads: 0 }, prev: { site, width: 'desktop', scroll: 'top', clicks: [], loads: 0 }, ev: null } } as never, ms)

        // 右上角的計數
        const checked = st.looked.length + (st.found ? 1 : 0)
        const symbols = st.tried.length + (st.fixed ? 1 : 0)
        const num = (text: string, n: number | string): string => kit.esc(text).replace('{n}', `<b class="tn-num">${kit.esc(String(n))}</b>`)
        if (st.task !== 'write') {
          kit.setIf(
            meter,
            'html',
            st.mode === 'then'
              ? `<span>${num(tx.meterCheck, checked)}</span><span>${num(tx.meterTry, symbols)}</span>`
              : `<span>${num(tx.meterSay, st.told ? 1 : 0)}</span><span>${num(tx.meterCode, 0)}</span>`,
          )
        }

        // 對照表
        const showTally = final.tallied
        kit.setIf(tally, 'html', showTally ? tallyHtml(final) : '')
        const tp = kind === 'tally' ? kit.ease.outCubic(kit.progress(local, 0, 500)) : showTally ? 1 : 0
        kit.css(tally, { opacity: tp.toFixed(3), visibility: tp > 0 ? 'visible' : 'hidden' })
        if (showTally) {
          ;[...tally.querySelectorAll<HTMLElement>('.tn-col')].forEach((el, i) => {
            const p = kind === 'tally' ? kit.ease.outCubic(kit.progress(local, 200 + i * 350, 500)) : 1
            kit.css(el, { opacity: p.toFixed(3), transform: calm ? 'none' : `translateY(${((1 - p) * 0.8).toFixed(3)}em)` })
          })
        }
      },

      target(name) {
        if (name === 'window') return frame
        if (name === 'preview') return q('.tn-view')
        if (name.startsWith('sel:') || name.startsWith('section:')) return bw.target?.(name, null) ?? null
        if (name === 'meter') return meter
        if (name === 'tally') return tally.childElementCount ? tally : null
        return q(`[data-t="${name}"]`)
      },
    }
  },
})

export default actor

// 開發時引擎的程式一改就整頁重新載入(見 ../index.ts 的說明)。
if (import.meta.hot) import.meta.hot.accept(() => location.reload())
