// 演員 claude-desktop:仿 Claude 桌面版(Code 分頁)。規格見 ../../README.md「演員」。
//
// 演員只負責「自己長什麼樣、每個動作畫成什麼樣子」;章節卡、聚光燈、鏡頭、滑鼠、旁白時間由舞台處理。
//
// props(登場設定,寫在腳本 cast 裡):
//   title、folder、branch(null 不顯示)、model、mode(auto|ask|plan|accept)、
//   sessions(側欄其他項目)、lang(介面語言,預設 zh-TW;文字檔在 lang/<語言>.json,加一個檔案就多一種語言)、
//   labels(個別覆寫介面文字)、cps({ user, say } 打字/回覆速度)、dark、noframe
//   look("card":網頁大小呈現,和 fc1-terminal、chat 的 card 一致:不畫側欄、窗欄與分頁,對話佔滿寬度,字維持網頁大小、上方留安全區)、
//   plain(配 card:通用的 AI 對話,不畫產品分頁;手機上也不畫模式與附件按鈕)、
//   chat(true:聊天模式,起始就是;像 claude.ai 的對話視窗,固定 card,換聊天版樣式、預設模型名與輸入框提示;可用 chatMode 動作在同一個實例上就地切換)、
//   側欄左下角的帳號固定是 evoleap(標誌與名稱),不用設定。
//
// 動作(腳本 steps 裡,鍵名就是動作種類):
//   { "user": "幫我…" }                         在輸入框打字後送出
//   { "thinking": true | "Thinking", "ms": 1500 } 對話最新內容下方的思考中狀態(跟著對話走,不固定在輸入框上方)
//   { "say": "回覆,支援 `程式碼` 與 **粗體**" }    逐字出現
//   { "tool": "Read", "arg": "…", "result": "…", "out": "…", "tone": "err" }   tone: "err" 表示失敗,結果字樣變紅
//   { "edit": "檔名", "lines": [[行號, "+"|"-"|" ", "內容"], …] }
//   { "todos": [["內容", "pending"|"doing"|"done"], …] }
//   { "ask": "hello.txt", "q": "…", "where": "~/…", "preview": "…", "note": "…", "options": [...], "select": 1 }
//       沒有 select:提示停住,等下一個 choose
//   { "choose": 1, "hover": [2] }               (滑鼠)先停在 hover 的選項,再按下 choose 的選項
//   { "mode": "plan" }                          切換權限模式(card:先打開模式選單、選中再換)
//   { "chatMode": true | false }               就地切換聊天模式(只換樣式與介面文字,不重掛、對話內容不動;要 look: "card")
//   { "modeMenu": true }                        card:打開模式選單停著(給說明用;下一個動作自動關掉)
//   ask 另有 "denied": "…"(學員自己試時按拒絕後的回覆)、"approve": "accept"(同意後換成這個模式,例如 Plan mode 的計畫確認)
//
// 可操作(props.try,要 look: "card"):整個視窗是 data-live,學員隨時可以接手:開模式選單、點輸入框挑任務、按送出、回答確認。
//   props.try = { "tasks": [ { "prompt": "…", "flows": { "ask": [步驟…], "accept": […], "plan": […], "auto": […] } } ] }
//   flows 的步驟用上面的 tool、edit、say、ask;講解的示範步驟要和 flows 一樣,接手時才接得上(try.ts)。
//   多個 session(側欄項目是 title 加上 sessions;每個 session 有自己的對話、分支與權限模式):
//   { "newSession": "名稱", "branch": "…" }     (滑鼠)按新增 session,切過去
//   { "session": "名稱" }                       (滑鼠)點側欄切換 session
//   { "menu": "名稱" }                          (滑鼠)按該列的 ⋯ 打開選單,停住等下一個 fork
//   { "fork": "新名稱", "branch": "…" }         (滑鼠)按選單的 Fork:帶著對話開新的巢狀 session,切過去
//   { "state": "run"|"ok"|"wait"|"idle" }       設定 session 的狀態燈(送出 user 時自動變 run)
//   跨 session 通訊(Claude 用 SendMessage 把訊息傳給另一個 session):
//   { "tell": "對象 session", "message": "…", "open": true }
//       目前的 session(或 "in" 指定的)傳訊息出去。照真的桌面版:對話裡只是一行灰色的活動摘要
//       (這邊「Messaged @對象 ›」,對方「Received a message ›」),之後 Claude 用一般的 say 說明;
//       open 是把那一行展開,看得到訊息內容。送達後對方的狀態燈變成 run。回覆就是對方再 send 回來。
//   新版的右側窗欄(只有腳本用到 panel、remote 才會出現,其他腳本的畫面不變):
//   { "panel": true }                           (滑鼠)按標題列右邊的窗欄圖示,打開右側窗欄(Environment、Context、Changes、背景工作)
//   { "remote": true }                          (滑鼠)按窗欄 Environment 裡的 Remote Control 那一列,把這個 session 的遠端控制打開(要先 panel)
//   會議畫面(會議側欄 Chat/Transcript 與右側工作區;動作與參數見 INTERFACE.md 第 4 節與 meeting.ts;props.meeting 設定參與者):
//   { "meet": true|false }   開關會議視圖(保留左側窄 Claude 側欄與外框,主區換成「會議側欄 + 工作區」;Meet 通話畫面是 meet-call 演員)
//   { "meetSide": "chat"|"transcript"|false }  { "transcript": "文字", "who": "小美" }  { "meetChat": "文字", "who": "Claude" }
//   { "sideMore": true, "hover"?: "Meetings", "pick"?: "Meetings" }  側欄 More 與浮動選單;pick:滑鼠按 More、選單展開、移到該項按下(Meetings 接著進會議頁)
//   會議頁(claude.ai/meetings):{ "meetHome": true, "tab": "upcoming" } { "meetList": [{title,time,end,day,source,people,status}], "connected": true } { "meetTab": "past" } { "meetSelect": "名稱" } { "meetAdd": "名稱" }(滑鼠按 Add Claude)
//   { "meetFocus": "side"|"work"|"both"|"auto" }  窄容器(浮動矩形)只展開一區,另一區縮成窄條;auto 跟最近的動作
//   { "meetNotice": "小美" }  { "meetAnswer": "…", "sees": "小美", "pick": "answer" }  { "meetPick": "answer"|"skip" }
//   { "meetWork": "notes"|"doc"|"board"|"slides"|"dash" }  { "meetDoc": "標題", "blocks": [...] }  { "meetBoard": "標題", "boxes": [...], "arrows": [...] }
//   { "meetSlides": [{title,bullets}], "page": 0 }  { "meetPage": 1 }  { "meetDash": "標題", "cards": [...], "charts": [...] }
//   會議開著時,{ "say": "…" } 是 Claude 在會議側欄 Chat 的回覆(語音由 voice 流程播)。
//   上面的 user、say、tool 等動作可以加 "in": "名稱":瞬間記到那個背景 session,不切畫面,不佔時間(pause 要自己寫 0)。
//   名稱對不上、沒開選單就 fork 時,載入就報錯並指出第幾步。
//
// 目標(給鏡頭、聚光燈、滑鼠用,腳本裡寫成「演員代號:目標」,例如 claude:ask):
//   composer、input、send、mode、model、head、panel(右側窗欄)、remote(窗欄裡的 Remote Control 那一列)、sidebar、log、latest(對話最底下那一帶)、ask(最後一個確認提示)、
//   option:N(待選提示的第 N 個選項)、user(最後一則使用者訊息)、say、tool、edit、todos、
//   new(新增 session 按鈕)、sessions(側欄整份清單)、session:名稱(側欄那一列)、more:名稱(那一列的 ⋯)、menu(選單)、menuitem:項目(例如 menuitem:Fork)、
//   sent(最後一張傳出的訊息卡)、inbox(最後一則收到的訊息)
import { kit } from '../../kit'
import { defineActor, type ActorEvent, type CommonStepFields, type CursorPlan, type Hotspot } from '../../types'
import './actor.css'
import './chat.css'
import './meeting.css'
import { MEET_FOCUS, ADD_PICK, SIDE_ITEMS, SIDE_PICK, ANSWER_PICK, DEFAULT_PEOPLE, meetCase, meetCtx, meetDuration, meetingHtml, MEET_KINDS, PICK_ONLY, reduceMeeting, type MeetingProps, type MeetingUi, type MeetKind, type MeetStep } from './meeting'
import { attachTry, checkTry, cardMain, NO_ANSWER, PICK, popupHtml, scriptView, type TryProps, type View } from './try'
import { webSize } from '../../webSize'
import { isNarrowSafe, isWideSafe } from '../../flatStage'
import LOGO_SVG from '../../../../public/favicon.svg?raw'

// ---------- 介面文字(lang/<語言>.json) ----------

/** 一種語言的介面文字;{name}、{title}、{option} 會換成實際的內容 */
export interface ClaudeUi {
  title: string
  labels: Labels
  tools: Record<string, string>
  done: string
  todos: string
  askQuestion: string
  /** 確認提示的預設選項;第 0 個是拒絕 */
  askOptions: string[]
  resolved: string
  forked: string
  switchTo: string
  menuOf: string
  input: string
  /** 跨 session 訊息的活動摘要:傳出({name} 是對象)、傳送中、收到;展開後寄件者那一行({name} 是寄件的 session) */
  sent: string
  sending: string
  received: string
  from: string
  /** 會議畫面的介面文字 */
  meeting: MeetingUi
}
const LANGS: Record<string, ClaudeUi> = Object.fromEntries(
  Object.entries(import.meta.glob('./lang/*.json', { eager: true, import: 'default' }) as Record<string, ClaudeUi>).map(([f, ui]) => [f.replace(/^.*\/|\.json$/g, ''), ui]),
)
export const CLAUDE_LANGS = Object.keys(LANGS)
function uiOf(lang: string | undefined): ClaudeUi {
  const ui = LANGS[lang ?? 'zh-TW']
  if (!ui) throw new Error(`claude-desktop 沒有「${lang}」的介面文字(有:${CLAUDE_LANGS.join('、')};要加就新增 lang/${lang}.json)`)
  return ui
}
const fill = (t: string, v: Record<string, string>): string => t.replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m)

// 側欄左下角的帳號頭像:evoleap 的標誌(favicon 的同一份 SVG;拿掉跟著系統深色模式換色的樣式,固定用墨綠黑)
const LOGO = LOGO_SVG.replace(/<style>.*?<\/style>/s, '').replace('<svg ', '<svg aria-hidden="true" style="color:#10231f" ')

// ---------- 型別 ----------

type Mode = 'auto' | 'ask' | 'plan' | 'accept'
type TodoState = 'pending' | 'doing' | 'done'
type DiffLine = [no: number | null, sign: '+' | '-' | ' ', text: string]
type SessionState = 'run' | 'ok' | 'wait' | 'idle'

/** 腳本 steps 裡的動作(鍵名就是動作種類) */
export type ClaudeStep = CommonStepFields & { in?: string } &
  (
    | MeetStep
    | { user: string }
    | { thinking: true | string }
    | { say: string }
    | { tool: string; arg?: string; result?: string; out?: string; tone?: 'err' }
    | { edit: string; lines: DiffLine[] }
    | { todos: [text: string, state: TodoState][] }
    | { ask: string; q?: string; where?: string; preview?: string; note?: string; options?: string[]; select?: number; denied?: string; approve?: Mode }
    | { choose: number; hover?: number[] }
    | { mode: Mode }
    | { chatMode: boolean }
    | { modeMenu: true }
    | { newSession: string; branch?: string | null }
    | { session: string }
    | { menu: string }
    | { fork: string; branch?: string | null }
    | { state: SessionState }
    | { tell: string; message: string; open?: boolean }
    | { panel: true }
    | { remote: true }
  )
export type ClaudeKind = 'user' | 'thinking' | 'say' | 'tool' | 'edit' | 'todos' | 'ask' | 'choose' | 'mode' | 'chatMode' | 'modeMenu' | 'newSession' | 'session' | 'menu' | 'fork' | 'state' | 'tell' | 'panel' | 'remote' | MeetKind
const KINDS: readonly ClaudeKind[] = ['user', 'thinking', 'say', 'tool', 'edit', 'todos', 'ask', 'choose', 'mode', 'chatMode', 'modeMenu', 'newSession', 'session', 'menu', 'fork', 'state', 'tell', 'panel', 'remote', ...MEET_KINDS]
type StepOf<K extends ClaudeKind> = Extract<ClaudeStep, Record<K, unknown>>
type Ev<K extends ClaudeKind = ClaudeKind> = ActorEvent<ClaudeStep, K>

/** 目標名稱(給鏡頭、聚光燈、滑鼠用) */
export type ClaudeTarget =
  | 'composer' | 'input' | 'send' | 'mode' | 'model' | 'head' | 'sidebar' | 'log' | 'latest'
  | 'ask' | 'user' | 'say' | 'tool' | 'edit' | 'todos'
  | `option:${number}`
  | 'panel' | 'panelbtn' | 'remote' | 'new' | 'menu' | 'sessions' | `session:${string}` | `more:${string}` | `menuitem:${string}`
  | 'sent' | 'inbox'
  | 'meet' | 'meetSide' | 'transcript' | 'meetChat' | 'answer' | 'sideMore' | 'sideMenu' | `sideItem:${string}` | 'addBtn' | 'meetRow' | 'answerBtn' | 'skipBtn' | 'work' | 'doc' | 'board' | 'slides' | 'dash'

interface Labels { new: string; recent: string; placeholder: string; thinking: string }
/** 聊天模式的預設:模型名、輸入框提示(提示只在預設語言 zh-TW 生效;腳本的 model、labels 蓋得掉) */
export const CHAT_DEFAULTS = { model: 'Sonnet 5.5', placeholder: '和 Claude 聊聊…' }
interface Cps { user: number; say: number }
export interface ClaudeProps {
  title?: string
  folder?: string
  /** null 不顯示 */
  branch?: string | null
  model?: string
  mode?: Mode
  sessions?: string[]
  /** 介面語言(lang/ 底下的檔名),預設 zh-TW */
  lang?: string
  labels?: Partial<Labels>
  cps?: Partial<Cps>
  dark?: boolean
  noframe?: boolean
  /** 網頁大小呈現 */
  look?: 'card'
  /** 通用的 AI 對話(配 card):不畫產品分頁 */
  plain?: boolean
  /** 聊天模式:Claude 桌面視窗的 Chat 分頁(外框與分頁列不變,內容區是聊天版:不顯示資料夾、分支、權限模式)。起始就是;固定 card。腳本用 chatMode 動作就地切換 */
  chat?: boolean
  /** 可操作:學員自己切模式、挑任務、送出、回答確認 */
  try?: TryProps
  /** 會議畫面的設定(名稱、時間、參與者…);會議動作見 meeting.ts */
  meeting?: MeetingProps
}
interface Conf {
  title: string
  folder: string
  branch: string | null
  model: string
  mode: Mode
  sessions: string[]
  ui: ClaudeUi
  labels: Labels
  cps: Cps
  dark: boolean
  noframe: boolean
}

// ---------- 文字處理 ----------

const esc = kit.esc
const inline = (s: unknown): string => esc(s).replace(/`([^`]+)`/g, '<span class="code">$1</span>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
const paras = (s: unknown): string =>
  String(s)
    .split(/\n{2,}/)
    .map((p) => `<p>${inline(p).replace(/\n/g, '<br>')}</p>`)
    .join('')
// 逐字顯示時不要把 `程式碼` 或 **粗體** 切在中間:先切字再補上缺的結尾記號
const cut = (s: string, n: number): string => {
  let out = [...s].slice(0, n).join('')
  if ((out.match(/`/g) || []).length % 2) out += '`'
  if ((out.match(/\*\*/g) || []).length % 2) out += '**'
  return out
}
const len = (x: unknown): number => [...String(x || '')].length

const DEFAULTS: Omit<Conf, 'ui' | 'labels' | 'title'> = {
  folder: '~/projects/demo',
  branch: 'main',
  model: 'Opus 5.5',
  mode: 'auto',
  sessions: [],
  cps: { user: 14, say: 45 },
  dark: false,
  noframe: false,
}
const MODES: Record<Mode, string> = { auto: 'Auto', ask: 'Manual', plan: 'Plan mode', accept: 'Accept edits' }
// 工具圖示:線條圖(24×24),外框與後面疊的色片在 actor.css(.tool .icon)
const FILE = '<path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20z"/><path d="M14 3.5V8h4M10 12.5h5M10 16h5"/>'
const PEN = '<path d="M4.5 19.5l1-4L16 5a2.1 2.1 0 0 1 3 3L8.5 18.5z"/><path d="m14 7 3 3"/>'
const FIND = '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>'
const WEB = '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 2.6 14.6 0 17M12 3.5c-2.6 2.4-2.6 14.6 0 17"/>'
const TERMINAL = '<path d="m5 7.5 5 4.5-5 4.5M12.5 17h6.5"/>'
const ICONS: Record<string, string> = { Read: FILE, Write: PEN, Edit: PEN, Bash: TERMINAL, Grep: FIND, Glob: FIND, WebFetch: WEB, WebSearch: WEB }
const toolIcon = (paths: string): string =>
  `<span class="icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths || '<circle cx="12" cy="12" r="2.5"/>'}</svg></span>`
const askOptions = (s: StepOf<'ask'>, ui: ClaudeUi): string[] => s.options || ui.askOptions
const conf = (props: ClaudeProps): Conf => {
  const ui = uiOf(props.lang)
  return {
    ...DEFAULTS,
    title: ui.title,
    ...props,
    ui,
    branch: props.branch === undefined ? DEFAULTS.branch : props.branch,
    sessions: props.sessions ?? DEFAULTS.sessions,
    labels: { ...ui.labels, ...(props.labels || {}) },
    cps: { ...DEFAULTS.cps, ...(props.cps || {}) },
  }
}

// 選擇確認提示的時間表:先依序停在 hover 的選項(每個停 700ms),最後移到要選的選項按下
interface ChoosePlan {
  moves: { idx: number; at: number; arrive: number; target: `option:${number}` }[]
  clickAt: number
  dur: number
}
function choosePlan(s: StepOf<'choose'>): ChoosePlan {
  const targets = [...(s.hover || []), s.choose]
  const moves: ChoosePlan['moves'] = []
  let t = 300
  targets.forEach((idx, i) => {
    moves.push({ idx, at: t, arrive: t + 550, target: `option:${idx}` })
    t += 550 + (i === targets.length - 1 ? 250 : 700)
  })
  return { moves, clickAt: t, dur: t + 650 }
}

const SIDES = ['chat', 'transcript']
const WORKS = ['notes', 'doc', 'board', 'slides', 'dash']
/** 會議動作的檢查:值不合法或名稱對不上就載入時報錯 */
function applyMeet(st: Check, kind: MeetKind, s: Record<string, unknown>): Check {
  const person = (name: unknown, field: string): void => {
    if (typeof name !== 'string' || !st.people.includes(name)) throw new Error(`${kind} 的 ${field}「${String(name)}」不在參與者裡(有:${st.people.join('、')};人名用 props.meeting.people 設定)`)
  }
  switch (kind) {
    case 'meet':
      if (typeof s.meet !== 'boolean') throw new Error('meet 只能是 true 或 false(Meet 通話畫面是另一個演員 meet-call)')
      return st
    case 'meetSide':
      if (s.meetSide !== false && !SIDES.includes(s.meetSide as string)) throw new Error('meetSide 只能是 "chat"、"transcript" 或 false')
      return st
    case 'transcript':
      person(s.who, 'who')
      return st
    case 'meetChat':
      if (s.who != null && s.who !== 'Claude') person(s.who, 'who')
      return st
    case 'meetNotice':
      person(s.meetNotice, 'meetNotice')
      return st
    case 'meetAnswer':
      if (s.sees != null) person(s.sees, 'sees')
      if (s.pick != null && s.pick !== 'answer' && s.pick !== 'skip') throw new Error('pick 只能是 "answer" 或 "skip"')
      return { ...st, meetPending: s.pick == null }
    case 'sideMore':
      if (typeof s.sideMore !== 'boolean') throw new Error('sideMore 只能是 true 或 false')
      for (const f of ['hover', 'pick'] as const) if (s[f] != null && !(SIDE_ITEMS as string[]).includes(s[f] as string)) throw new Error(`sideMore 的 ${f} 只能是 ${SIDE_ITEMS.join('、')}`)
      return { ...st, meetRows: st.meetRows }
    case 'meetFocus':
      if (!MEET_FOCUS.includes(s.meetFocus as never)) throw new Error(`meetFocus 只能是 ${MEET_FOCUS.join('、')}`)
      return st
    case 'meetHome':
      if (typeof s.meetHome !== 'boolean') throw new Error('meetHome 只能是 true 或 false')
      if (s.tab != null && s.tab !== 'upcoming' && s.tab !== 'past') throw new Error('tab 只能是 "upcoming" 或 "past"')
      return st
    case 'meetList': {
      if (!Array.isArray(s.meetList)) throw new Error('meetList 要是會議陣列 [{title, time?, end?, day?, source?, people?, status?}]')
      if (s.tab != null && s.tab !== 'upcoming' && s.tab !== 'past') throw new Error('tab 只能是 "upcoming" 或 "past"')
      const titles = (s.meetList as { title?: string }[]).map((r) => {
        if (!r || typeof r.title !== 'string' || !r.title) throw new Error('meetList 每一列都要有 title')
        return r.title
      })
      return { ...st, meetRows: [...st.meetRows, ...titles] }
    }
    case 'meetTab':
      if (s.meetTab !== 'upcoming' && s.meetTab !== 'past') throw new Error('meetTab 只能是 "upcoming" 或 "past"')
      return st
    case 'meetSelect':
    case 'meetAdd': {
      const t = kind === 'meetSelect' ? s.meetSelect : s.meetAdd
      if (typeof t !== 'string' || !st.meetRows.includes(t)) throw new Error(`${kind}「${String(t)}」要先出現在 meetList 裡(目前有:${st.meetRows.join('、') || '沒有'})`)
      return st
    }
    case 'meetPick':
      if (!st.meetPending) throw new Error('meetPick 之前要有還沒回答的 meetAnswer(沒寫 pick 的)')
      if (s.meetPick !== 'answer' && s.meetPick !== 'skip') throw new Error('meetPick 只能是 "answer" 或 "skip"')
      return { ...st, meetPending: false }
    case 'meetWork':
      if (!WORKS.includes(s.meetWork as string)) throw new Error(`meetWork 只能是 ${WORKS.join('、')}`)
      return st
    case 'meetSlides':
      if (s.meetSlides != null && !Array.isArray(s.meetSlides)) throw new Error('meetSlides 要是投影片陣列 [{title, bullets?}]')
      return st
    case 'meetPage':
      if (!Number.isInteger(s.meetPage) || (s.meetPage as number) < 0) throw new Error('meetPage 要是 0 起算的整數')
      return st
    default:
      return st
  }
}

// 點側欄、選單的時間表:滑鼠移過去、停一下、按下,commit 時畫面才真的改變
const CLICK = { at: 300, arrive: 850, clickAt: 1050, commit: 1200, dur: 1500 }
const clickTarget = (kind: ClaudeKind, step: ClaudeStep): string | null => {
  switch (kind) {
    case 'newSession': return 'new'
    case 'session': return `session:${(step as StepOf<'session'>).session}`
    case 'menu': return `more:${(step as StepOf<'menu'>).menu}`
    case 'fork': return 'menuitem:Fork'
    case 'panel': return 'panelbtn'
    case 'remote': return 'remote'
    default: return null
  }
}

// 側欄 ⋯ 選單的項目:[名稱, 右側提示];null 是分隔線
const MENU_ITEMS: ([label: string, hint: string] | null)[] = [
  ['Open in', '›'], ['Pin', 'P'], ['Mark as unread', 'U'], ['Rename', 'R'], ['Fork', 'F'], null,
  ['Move to section', '›'], null, ['Archive', 'A'], ['Delete', 'D'],
]

/** 載入時檢查 session 操作對不對得上(畫面仍由 render 重播 events 決定) */
interface Check {
  names: string[]
  menu: string | null
  active: string
  /** 等待選擇的確認提示有哪些選項 */
  asking: string[] | null
  /** 右側窗欄打開了(remote 要先 panel) */
  panel: boolean
  /** 會議:有等待選擇的回答卡、參與者名單 */
  meetPending: boolean
  /** 會議頁列表上已有的會議名稱(meetSelect、meetAdd 要對得上) */
  meetRows: string[]
  people: string[]
  /** 介面文字(互動熱點的標籤用) */
  ui: ClaudeUi
}

/** 一個確認提示在這一格的樣子 */
interface AskState {
  s: StepOf<'ask'>
  idx: number
  chosen: number | null
  hover: number
  press: boolean
  resolved: boolean
}

/** 一個 session 在這一格的內容 */
interface SessionLog {
  title: string
  parent: string | null
  branch: string | null
  mode: Mode
  state: SessionState
  remote: boolean
  blocks: (string | null)[]
  asks: AskState[]
  todos: StepOf<'todos'>['todos'] | null
  todosAt: number
  typed: string
  typing: boolean
  status: string
}
const emptyLog = (title: string, branch: string | null, mode: Mode, parent: string | null = null): SessionLog => ({
  title, parent, branch, mode, state: 'idle', remote: false, blocks: [], asks: [], todos: null, todosAt: -1, typed: '', typing: false, status: '',
})

const actor = defineActor<ClaudeKind, ClaudeStep, ClaudeProps, Check, ClaudeTarget>({
  name: 'claude-desktop',
  kinds: KINDS,
  collapsible: { sidebar: 900, composer: 900, titlebar: 480, head: 480 },
  parts: {
    titlebar: '.cd-titlebar',
    tabs: '.cd-tabs',
    sidebar: '.cd-sidebar',
    newSession: '.cd-new',
    sessions: '.cd-sessions, .side-label',
    account: '.cd-me',
    head: '.cd-head',
    meta: '.cd-sessMeta',
    composer: '.cd-composer',
    folder: '.cd-folder',
    branch: '.cd-branch',
    mode: '.cd-mode',
    model: '.cd-model',
  },

  init(props) {
    const c = conf(props)
    return { names: [c.title, ...c.sessions], menu: null, active: c.title, asking: null, panel: false, meetPending: false, meetRows: [], people: (props.meeting?.people ?? DEFAULT_PEOPLE).map((x) => x.name), ui: c.ui }
  },

  apply(st, kind, step) {
    const need = (name: string): void => {
      if (!st.names.includes(name)) throw new Error(`沒有叫「${name}」的 session(目前有:${st.names.join('、')})`)
    }
    const fresh = (name: string): void => {
      if (st.names.includes(name)) throw new Error(`已經有叫「${name}」的 session`)
    }
    if (step.in) {
      need(step.in)
      if (clickTarget(kind, step)) throw new Error(`${kind} 是滑鼠操作,不能加 "in"`)
    }
    if (st.menu && kind !== 'fork') throw new Error(`「${st.menu}」的選單還開著,下一步要接 fork`)
    if (MEET_KINDS.includes(kind as MeetKind)) {
      if (step.in) throw new Error(`${kind} 是會議畫面的動作,不能加 "in"`)
      return applyMeet(st, kind as MeetKind, step as unknown as Record<string, unknown>)
    }
    switch (kind) {
      case 'newSession': {
        const name = (step as StepOf<'newSession'>).newSession
        fresh(name)
        return { ...st, names: [...st.names, name], active: name }
      }
      case 'session':
        need((step as StepOf<'session'>).session)
        return { ...st, active: (step as StepOf<'session'>).session }
      case 'menu': {
        const name = (step as StepOf<'menu'>).menu
        need(name)
        return { ...st, menu: name }
      }
      case 'fork': {
        const name = (step as StepOf<'fork'>).fork
        if (!st.menu) throw new Error('fork 之前要先用 menu 打開選單')
        fresh(name)
        return { ...st, names: [...st.names, name], menu: null, active: name }
      }
      case 'panel':
        return { ...st, panel: true }
      case 'remote':
        if (!st.panel) throw new Error('remote 之前要先用 panel 打開右側窗欄')
        return st
      case 'ask':
        return (step as StepOf<'ask'>).select == null ? { ...st, asking: askOptions(step as StepOf<'ask'>, st.ui) } : st
      case 'choose':
        return { ...st, asking: null }
      case 'tell': {
        const s = step as StepOf<'tell'>
        need(s.tell)
        if (s.tell === (step.in ?? st.active)) throw new Error(`「${s.tell}」不能傳訊息給自己`)
        if (!s.message) throw new Error('tell 要寫 message')
        return st
      }
      default:
        return st
    }
  },

  hotspots(st) {
    const unique = (base: string): string => {
      let name = base
      for (let i = 2; st.names.includes(name); i++) name = `${base} ${i}`
      return name
    }
    // 選單開著時只有 Fork 接得上下一步
    if (st.menu) return [{ target: 'menuitem:Fork', label: 'Fork', step: { fork: unique(`${st.menu} (fork)`) } }]
    const spots: Hotspot<ClaudeStep>[] = [
      { target: 'new', label: st.ui.labels.new, step: { newSession: unique(st.ui.title) } },
      ...st.names.filter((n) => n !== st.active).map((n) => ({ target: `session:${n}`, label: fill(st.ui.switchTo, { name: n }), step: { session: n } })),
      ...st.names.map((n) => ({ target: `more:${n}`, label: fill(st.ui.menuOf, { name: n }), step: { menu: n }, glyph: '⋯' })),
    ]
    if (st.asking) return [...spots, ...st.asking.map((o, i) => ({ target: `option:${i}`, label: o, step: { choose: i } }))]
    return [...spots, { target: 'composer', label: st.ui.input, input: { placeholder: st.ui.labels.placeholder, step: (text: string) => ({ user: text }) } }]
  },

  duration(kind, step, props) {
    if (step.in) return 1
    if (clickTarget(kind, step)) return CLICK.dur
    const c = conf(props)
    if (MEET_KINDS.includes(kind as MeetKind)) return meetDuration(kind as MeetKind, step as unknown as Record<string, unknown>, c.cps.say)
    switch (kind) {
      case 'state': return 1
      case 'user': return (len((step as StepOf<'user'>).user) / c.cps.user) * 1000 + 450
      case 'thinking': return 1500
      case 'say': return Math.max(300, (len((step as StepOf<'say'>).say) / c.cps.say) * 1000)
      case 'tool': return (step as StepOf<'tool'>).tool === 'Bash' ? 1400 : 700
      case 'edit': return 300 + (step as StepOf<'edit'>).lines.length * 110
      case 'todos': return 350
      case 'ask': return (step as StepOf<'ask'>).select == null ? 900 : 2400
      case 'choose': return choosePlan(step as StepOf<'choose'>).dur
      case 'mode': return (props as ClaudeProps).look === 'card' ? PICK.dur : 300
      case 'modeMenu': return 900
      case 'tell': return 1100
      default: return 1
    }
  },

  // 自動鏡頭:打字看輸入框、思考中看最新內容(思考狀態跟在最新文字下方)、確認提示看提示。
  // 回覆、工具、修改、待辦、choose、mode 沿用上一個鏡頭;不用整個對話區(log):範圍太大會拉回全景,輸入後又推近確認框,來回推拉
  autoFocus(kind, step) {
    if (step.in) return undefined
    if (kind === 'user') return 'composer'
    if (kind === 'thinking') return 'latest'
    if (kind === 'ask') return 'ask'
    if (kind === 'meetAnswer' || kind === 'meetPick') return 'answer'
    return undefined
  },

  // 需要虛擬滑鼠的動作:回傳移動的時間表(時間相對於這個動作開始)
  cursor(kind, step): CursorPlan | null {
    const click = clickTarget(kind, step)
    if (click) return { moves: [{ at: CLICK.at, target: click, shape: 'pointer' }], clickAt: CLICK.clickAt }
    if (kind === 'meetAnswer' && (step as StepOf<'meetAnswer'>).pick) {
      return { moves: [{ at: ANSWER_PICK.arrive - 550, target: (step as StepOf<'meetAnswer'>).pick === 'skip' ? 'skipBtn' : 'answerBtn', shape: 'pointer' }], clickAt: ANSWER_PICK.click }
    }
    if (kind === 'sideMore' && (step as StepOf<'sideMore'>).pick) return { moves: [{ at: SIDE_PICK.moreArrive - 450, target: 'sideMore', shape: 'pointer' }, { at: SIDE_PICK.itemArrive - 450, target: `sideItem:${(step as StepOf<'sideMore'>).pick}`, shape: 'pointer' }], clickAt: SIDE_PICK.itemClick }
    if (kind === 'meetAdd') return { moves: [{ at: ADD_PICK.arrive - 500, target: 'addBtn', shape: 'pointer' }], clickAt: ADD_PICK.click }
    if (kind === 'meetPick') return { moves: [{ at: PICK_ONLY.arrive - 400, target: (step as StepOf<'meetPick'>).meetPick === 'skip' ? 'skipBtn' : 'answerBtn', shape: 'pointer' }], clickAt: PICK_ONLY.click }
    if (kind !== 'choose') return null
    const plan = choosePlan(step as StepOf<'choose'>)
    return { moves: plan.moves.map((m) => ({ at: m.at, target: m.target, shape: 'pointer' as const })), clickAt: plan.clickAt }
  },

  mount(root, props) {
    const c = conf(props)
    root.classList.add('A-claude-desktop')
    const chat0 = !!(props as ClaudeProps).chat
    const look = chat0 ? 'card' : (props as { look?: string }).look
    if (look && look !== 'card') throw new Error('claude-desktop 的 props.look 只能是 card')
    if (look === 'card') root.classList.add('card')
    const card = look === 'card'
    const trial = (props as ClaudeProps).try
    if (trial && !card) throw new Error('claude-desktop 的 props.try 要配 look: "card"')
    if (trial) checkTry(trial)
    if (trial) root.classList.add('try')
    // 聊天模式:class 與介面文字由 chatView 依目前狀態設定(起始 props.chat,之後由 chatMode 動作重播決定),不重掛
    const chatLang = !(props as ClaudeProps).lang || (props as ClaudeProps).lang === 'zh-TW'
    if ((props as ClaudeProps).plain) root.classList.add('plain')
    const chatView = (on: boolean): void => {
      root.classList.toggle('A-claude-chat', on)
      // 標題列的 Chat | Cowork | Code 分頁:聊天模式選 Chat,否則 Code(外框、視窗、分頁列都不變)
      const tabs = root.querySelectorAll('.cd-tabs span')
      tabs[0]?.classList.toggle('on', on)
      tabs[2]?.classList.toggle('on', !on)
    }
    const fit = card ? webSize(root) : null
    if (c.dark) root.classList.add('dark')
    if (c.noframe) root.classList.add('noframe')
    const meetUi = c.ui
    const mctx = meetCtx((props as ClaudeProps).meeting, meetUi.meeting)
    root.innerHTML = `
        <div class="cd-window">
          <div class="cd-titlebar">
            <span class="light red"></span><span class="light yellow"></span><span class="light green"></span>
            <div class="cd-tabs"><span>Chat</span><span>Cowork</span><span class="on">Code</span></div>
          </div>
          <div class="cd-body">
            <aside class="cd-sidebar">
              <div class="newbtn cd-new"><span class="plus">+</span><span>${esc(c.labels.new)}</span></div>
              <div class="side-label">${esc(c.labels.recent)}</div>
              <div class="cd-sessions"></div>
              <div class="cd-me"><span class="avatar">${LOGO}</span><span>evoleap</span></div>
            </aside>
            <main class="cd-main">
              ${card ? cardMain(c, !!trial) : `<header class="cd-head">
                <div class="cd-sessTitle"></div>
                <div class="cd-sessMeta"></div>
                <span class="cd-panelBtn" hidden title="Panel">▤</span>
              </header>
              <div class="cd-scroll"><div class="cd-log"><div class="cd-blocks"></div><div class="cd-status"></div><div class="cd-tail"></div></div></div>
              <div class="cd-composer">
                <div class="cd-input"><span class="cd-typed"></span><span class="cd-caret off"></span><span class="cd-placeholder"></span></div>
                <div class="cd-bar">
                  <span class="chip cd-folder">▣ ${esc(c.folder.split('/').pop())}</span>
                  <span class="chip cd-branch"${c.branch ? '' : ' hidden'}>⑂ ${esc(c.branch || '')}</span>
                  <span class="grow"></span>
                  <span class="chip cd-mode"></span>
                  <span class="chip cd-model">${esc(c.model)}</span>
                  <span class="cd-send">↑</span>
                </div>
              </div>
            `}
            </main>
            <div class="cd-meet" role="region" aria-label="${esc(mctx.title)}" hidden><div class="mt-root"></div><div class="mt-chost" hidden></div></div>
            <aside class="cd-panel" hidden>
              <div class="pn-sec">Environment</div>
              <div class="pn-row"><span class="pn-ic">▭</span><span>This computer</span><u>Save</u></div>
              <div class="pn-row"><span class="pn-ic">▣</span><span>${esc(c.folder.split('/').pop())}</span></div>
              <div class="pn-row"${c.branch ? '' : ' hidden'}><span class="pn-ic">⑂</span><span>${esc(c.branch || '')}</span></div>
              <div class="pn-row cd-remote"><span class="pn-ic">◫</span><span>Remote Control</span><b class="rc-state">Off</b></div>
              <div class="pn-line"></div>
              <div class="pn-row"><span>Context ›</span><em>19%<i class="pn-bar"><i></i></i></em></div>
              <div class="pn-line"></div>
              <div class="pn-row"><span>Outputs ›</span><em>1</em></div>
              <div class="pn-line"></div>
              <div class="pn-sec">Changes</div>
              <div class="pn-row"><span class="pn-ic">±</span><span><s class="pn-add">+262</s> <s class="pn-del">−8</s></span><u class="pn-btn">Create PR</u></div>
              <div class="pn-line"></div>
              <div class="pn-sec">Background tasks</div>
              <div class="pn-row"><span class="pn-ic">▸</span><span>39 finished</span></div>
            </aside>
          </div>
        </div>`
    const $ = (sel: string): HTMLElement => root.querySelector<HTMLElement>(sel)!
    const el = {
      log: $('.cd-log'),
      blocks: $('.cd-blocks'),
      tail: $('.cd-tail'),
      scroll: $('.cd-scroll'),
      status: $('.cd-status'),
      typed: $('.cd-typed'),
      caret: $('.cd-caret'),
      placeholder: $('.cd-placeholder'),
      send: $('.cd-send'),
      mode: $('.cd-mode'),
      modeName: card ? $('.cm-modename') : $('.cd-mode'),
      pop: card ? $('.cm-pop') : null,
      win: $('.cd-window'),
      sessions: $('.cd-sessions'),
      newBtn: $('.cd-new'),
      title: $('.cd-sessTitle'),
      meta: $('.cd-sessMeta'),
      branch: $('.cd-branch'),
      remote: $('.cd-remote'),
      panel: $('.cd-panel'),
      panelBtn: $('.cd-panelBtn'),
      meet: $('.cd-meet'),
      meetRoot: $('.mt-root'),
      chost: $('.mt-chost'),
      main: $('.cd-main'),
    }

    // ---------- 各種區塊 ----------
    const userHtml = (text: string): string => `<div class="user">${inline(text).replace(/\n/g, '<br>')}</div>`
    const sayHtml = (text: string, streaming: boolean): string =>
      `<div class="say">${paras(text).replace(/<\/p>$/, streaming ? '<span class="stream"></span></p>' : '</p>')}</div>`
    function toolHtml(s: StepOf<'tool'>, p: number, ms: number): string {
      const done = p >= 1
      const state = done
        ? `<span class="state ${s.tone === 'err' ? 'err' : 'ok'}">${esc(s.result || c.ui.done)}</span>`
        : `<span class="state"><span class="spin" style="--r:${kit.spin(ms, 100).toFixed(1)}deg"></span></span>`
      const out = done && s.out ? `<div class="out">${esc(s.out)}</div>` : ''
      return `<div class="tool"><div class="row">${toolIcon(ICONS[s.tool])}<span class="verb">${esc(c.ui.tools[s.tool] || s.tool)}</span><span class="arg">${esc(s.arg || '')}</span>${state}</div>${out}</div>`
    }
    // 修改只畫摘要列(檔名與變動量),不畫行號與逐行 diff;逐行出現的時間仍算在 duration 裡,節奏不變
    function editHtml(s: StepOf<'edit'>): string {
      const lines = s.lines ?? []
      const plus = lines.filter((l) => l[1] === '+').length
      const minus = lines.filter((l) => l[1] === '-').length
      return `<div class="card edit"><div class="card-head">${toolIcon(PEN)}<span class="file">${esc(s.edit)}</span>${plus ? `<span class="plus-n">+${plus}</span>` : ''}${minus ? `<span class="minus-n">−${minus}</span>` : ''}</div></div>`
    }
    const todosHtml = (items: StepOf<'todos'>['todos']): string =>
      `<div class="card todos-card"><div class="card-head"><span>${esc(c.ui.todos)}</span></div><div class="todos">${items.map(([text, st]) => `<div class="todo ${st}"><span class="box">${st === 'done' ? '✓' : ''}</span><span class="txt">${esc(text)}</span></div>`).join('')}</div></div>`
    function askHtml(s: StepOf<'ask'>, st: AskState): string {
      const options = askOptions(s, c.ui)
      if (st.resolved && st.chosen === null) return `<div class="resolved">— ${esc(NO_ANSWER)}<span class="code">${esc(s.ask)}</span></div>`
      if (st.resolved) {
        const chosen = st.chosen ?? 0
        // 選第 0 個,或選項文字含有這個語言的「拒絕」(例如自訂的「拒絕，先不要」)就是拒絕
        const deny = chosen === 0 || options[chosen].includes(c.ui.askOptions[0])
        return `<div class="resolved${deny ? ' deny' : ''}">${deny ? '✕' : '✓'} ${esc(fill(c.ui.resolved, { option: options[chosen] }))}<span class="code">${esc(s.ask)}</span></div>`
      }
      const opts = options
        .map((o, i) => {
          const cls = i === st.chosen ? ' sel' + (st.press ? ' press' : '') : i === st.hover ? ' hov' : ''
          const tag = trial ? 'button type="button"' : 'span'
          return `<${tag} class="opt${cls}" data-opt="${i}">${esc(o)}</${trial ? 'button' : 'span'}>`
        })
        .join('')
      return `<div class="card ask pending"><div class="q">${esc(s.q || c.ui.askQuestion)}</div>${s.where ? `<div class="where">▣ ${esc(s.where)}</div>` : ''}<div class="cmd">${esc(s.ask)}</div>${s.preview ? `<div class="preview">${esc(s.preview)}</div>` : ''}${s.note ? `<div class="note">${esc(s.note)}</div>` : ''}<div class="opts">${opts}</div></div>`
    }

    // 跨 session 訊息:照真的桌面版,對話裡是一行灰色的活動摘要(結尾 ›,可展開);open 時下面帶訊息內容
    const activity = (cls: string, label: string, open: boolean, detail: string, spin = ''): string =>
      `<div class="activity ${cls}${open ? ' open' : ''}"><div class="act-row">${spin}<span>${label}</span><span class="chev">›</span></div>${open ? `<div class="act-detail">${detail}</div>` : ''}</div>`
    const sentHtml = (s: StepOf<'tell'>, p: number, ms: number): string =>
      p >= 1
        ? activity('msg-out', esc(fill(c.ui.sent, { name: s.tell })), !!s.open, paras(s.message))
        : activity('msg-out', esc(fill(c.ui.sending, { name: s.tell })), false, '', `<span class="spin" style="--r:${kit.spin(ms, 100).toFixed(1)}deg"></span>`)
    const inboxHtml = (from: string, s: StepOf<'tell'>): string =>
      activity('msg-in', esc(c.ui.received), !!s.open, `<div class="act-from">${esc(fill(c.ui.from, { name: from }))}</div>${paras(s.message)}`)

    function menuHtml(hoverItem: string): string {
      const rows = MENU_ITEMS.map((it) => {
        if (!it) return '<div class="sep"></div>'
        const [label, hint] = it
        const cls = `item${label === 'Delete' ? ' danger' : ''}${label === hoverItem ? ' hov' : ''}`
        return `<div class="${cls}" data-item="${esc(label)}"><span>${esc(label)}</span><span class="hint">${esc(hint)}</span></div>`
      })
      return `<div class="cd-menu">${rows.join('')}</div>`
    }

    const composerEl = (card ? el.win.querySelector<HTMLElement>('.cm-dock') : null) ?? $('.cd-composer')
    const composerHome = { parent: composerEl.parentElement, next: composerEl.nextSibling }
    let composerHosted = false
    let lastLog = ''
    let lastMeet = ''
    /** 送出鈕上的 data-sending 是不是這裡標的 */
    let markedTyping = false
    let popHtml = ''
    // card:對話區的內容或高度一變就貼到最新(輸入框長高、建議按鈕出現、面板剛打開時,畫面不一定會重畫);
    // 學員自己往上捲著看就不拉,捲回底部或有新輸出時再跟上
    let stick = true
    if (card && typeof ResizeObserver === 'function') {
      el.scroll.addEventListener('scroll', () => {
        stick = el.scroll.scrollHeight - el.scroll.clientHeight - el.scroll.scrollTop < 40
      }, { passive: true })
      const follow = new ResizeObserver(() => {
        if (stick) el.scroll.scrollTop = el.scroll.scrollHeight
      })
      follow.observe(el.scroll)
      follow.observe(el.log)
    }
    const paint = (events: Ev[], ms: number, view: View): void => {
        // card:版面的尺寸都照 --u 算,跟著網頁大小的字級走;手機是 iOS 版,其他是 macOS 版
        if (fit) {
          fit()
          root.style.setProperty('--u', root.style.fontSize || '18px')
          // 窄畫面與寬版:flat 舞台看安全區,其他照視窗(flatStage.ts 的 isNarrowSafe / isWideSafe)
          const phone = isNarrowSafe(root)
          root.classList.toggle('ios', phone)
          root.classList.toggle('mac', !phone)
          root.classList.toggle('wide', !phone && isWideSafe(root))
        }
        let chatOn = chat0
        let meetOn = !!(props as ClaudeProps).meeting?.open
        const logs: SessionLog[] = [c.title, ...c.sessions].map((n) => emptyLog(n, c.branch, c.mode))
        const logOf = (name: string): SessionLog => logs.find((l) => l.title === name) as SessionLog
        let active = logs[0]
        let hoverRow = ''
        let hoverNew = false
        let hoverRemote = false
        let hoverPanelBtn = false
        let panelOpen = false
        let menuOf = ''
        let menuHover = ''
        const star = `<span class="star" style="--r:${(ms * 0.25) % 360}deg">✻</span>`
        for (const ev of events) {
          const { kind, p, local } = ev
          const log = ev.step.in ? logOf(ev.step.in) : active
          const { blocks, asks } = log
          if (kind === 'meet') meetOn = !!(ev.step as StepOf<'meet'>).meet
          if (meetCase(kind, true) && kind !== 'say') continue
          switch (kind) {
            case 'user': {
              // 可操作時:上一個任務停在確認就送了新的,舊的確認不能再按
              if (trial && p >= 1) for (const a of asks) if (!a.resolved) { a.resolved = true; a.chosen = null }
              const s = ev.step as StepOf<'user'>
              const chars = [...s.user]
              const n = Math.floor(kit.clamp(local / (ev.dur - 450)) * chars.length)
              if (p < 1) {
                log.typed = chars.slice(0, n).join('')
                log.typing = true
              } else {
                if (!meetOn) blocks.push(userHtml(s.user))
                log.state = 'run'
              }
              break
            }
            case 'thinking': {
              const s = ev.step as StepOf<'thinking'>
              if (p < 1) {
                const secs = Math.floor(local / 1000)
                log.status = `${star}<span>${esc(s.thinking === true ? c.labels.thinking : s.thinking)}…</span><span>${secs ? `${secs}s` : ''}</span>`
              }
              break
            }
            case 'say': {
              const s = ev.step as StepOf<'say'>
              // 會議開著時,Claude 的回覆畫在會議側欄(見 reduceMeeting),不進對話區
              if (meetOn) break
              blocks.push(sayHtml(cut(s.say, Math.ceil(p * len(s.say))), p < 1))
              break
            }
            case 'tool':
              blocks.push(toolHtml(ev.step as StepOf<'tool'>, p, ms))
              if (p < 1) log.status = `${star}<span>${esc(c.labels.thinking)}…</span>`
              break
            case 'edit':
              blocks.push(editHtml(ev.step as StepOf<'edit'>))
              if (p < 1) log.status = `${star}<span>${esc(c.labels.thinking)}…</span>`
              break
            case 'todos':
              // 同一份待辦清單會更新而不是重複出現:畫在第一次出現的位置,內容用最新的
              log.todos = (ev.step as StepOf<'todos'>).todos
              if (log.todosAt < 0) {
                log.todosAt = blocks.length
                blocks.push(null)
              }
              break
            case 'ask': {
              const s = ev.step as StepOf<'ask'>
              const st: AskState = { s, idx: blocks.length, chosen: null, hover: -1, press: false, resolved: false }
              if (s.select != null) {
                // 同一步裡自己選:前 55% 還沒選,接著選到要選的選項,最後 12% 是按下去的樣子
                if (p >= 1) {
                  st.resolved = true
                  st.chosen = s.select
                } else if (p >= 0.55) {
                  st.chosen = s.select
                  st.press = p > 0.88
                }
              }
              asks.push(st)
              blocks.push(null)
              break
            }
            case 'choose': {
              const s = ev.step as StepOf<'choose'>
              const a = asks.filter((x) => !x.resolved).at(-1)
              if (!a) break
              const plan = choosePlan(s)
              if (local >= plan.dur) {
                a.resolved = true
                a.chosen = s.choose
                if (a.s.approve && s.choose > 0) log.mode = a.s.approve
                break
              }
              const at = plan.moves.filter((m) => local >= m.arrive).at(-1)
              if (local >= plan.clickAt) {
                a.chosen = s.choose
                a.press = local < plan.clickAt + 220
              } else if (at) a.hover = at.idx
              break
            }
            case 'chatMode':
              if (!card) throw new Error('claude-desktop 的 chatMode 要配 look: "card"')
              chatOn = !!(ev.step as StepOf<'chatMode'>).chatMode
              break
            case 'mode':
              if (!card || local >= PICK.done) log.mode = (ev.step as StepOf<'mode'>).mode
              break
            case 'panel':
              if (local >= CLICK.commit) panelOpen = true
              else hoverPanelBtn = local >= CLICK.arrive
              break
            case 'remote':
              if (local >= CLICK.commit) log.remote = true
              else hoverRemote = local >= CLICK.arrive
              break
            case 'state':
              log.state = (ev.step as StepOf<'state'>).state
              break
            case 'tell': {
              const s = ev.step as StepOf<'tell'>
              blocks.push(sentHtml(s, p, ms))
              if (p >= 1) {
                const to = logOf(s.tell)
                to.blocks.push(inboxHtml(log.title, s))
                to.state = 'run'
              }
              break
            }
            case 'newSession': {
              const s = ev.step as StepOf<'newSession'>
              if (local < CLICK.commit) hoverNew = local >= CLICK.arrive
              else {
                active = emptyLog(s.newSession, s.branch === undefined ? c.branch : s.branch, c.mode)
                logs.unshift(active)
              }
              break
            }
            case 'session': {
              const s = ev.step as StepOf<'session'>
              if (local < CLICK.commit) hoverRow = local >= CLICK.arrive ? s.session : ''
              else active = logOf(s.session)
              break
            }
            case 'menu': {
              const s = ev.step as StepOf<'menu'>
              if (local >= CLICK.arrive && local < CLICK.clickAt) hoverRow = s.menu
              if (local >= CLICK.clickAt) menuOf = s.menu
              break
            }
            case 'fork': {
              const s = ev.step as StepOf<'fork'>
              if (local < CLICK.commit) {
                menuHover = local >= CLICK.arrive ? 'Fork' : ''
                break
              }
              // 帶著對話開新的 session:複製到這裡為止的內容,排在原本的 session 底下
              const from = logOf(menuOf)
              const child: SessionLog = {
                ...emptyLog(s.fork, s.branch === undefined ? from.branch : s.branch, from.mode, from.title),
                blocks: [...from.blocks, `<div class="forked">⑂ ${esc(fill(c.ui.forked, { title: from.title }))}</div>`],
                asks: from.asks.map((a) => ({ ...a })),
                todos: from.todos,
                todosAt: from.todosAt,
              }
              let at = logs.indexOf(from) + 1
              while (logs[at]?.parent === from.title) at++
              logs.splice(at, 0, child)
              active = child
              menuOf = ''
              menuHover = ''
              break
            }
          }
        }
        const meeting = reduceMeeting(events, !!(props as ClaudeProps).meeting?.open, (props as ClaudeProps).meeting?.focus)
        const meetShown = !!(meeting?.on || meeting?.home)
        el.meet.hidden = !meetShown
        el.win.classList.toggle('meeting', meetShown && !meeting?.home)
        el.win.classList.toggle('meetpage', !!meeting?.home)
        el.main.hidden = meetShown
        if (meeting && meetShown) {
          const html = meetingHtml(meeting, mctx)
          if (html !== lastMeet) {
            el.meetRoot.innerHTML = html
            lastMeet = html
            for (const a of el.meet.querySelectorAll<HTMLElement>('.mt-auto')) a.scrollTop = a.scrollHeight
          }
        } else lastMeet = ''
        // 會議視圖的 Chat 側欄:真正的輸入區(含展示員的建議按鈕、示範游標的目標)搬進側欄底部,離開時搬回原位;元素不重建,參照與事件都還在
        const hosted = !!(meeting && meetShown && !meeting.home && meeting.side === 'chat')
        if (hosted !== composerHosted) {
          if (hosted) el.chost.append(composerEl)
          else composerHome.parent?.insertBefore(composerEl, composerHome.next)
          composerHosted = hosted
        }
        el.chost.hidden = !hosted
        // 輸入區的寬度跟著側欄:窄容器下側欄展開 → 輸入區也佔滿側欄;側欄縮成窄條 → 輸入區跟著隱藏(仍屬側欄)
        if (meeting) {
          const f = meeting.focus ?? (props as ClaudeProps).meeting?.focus ?? 'auto'
          el.meet.dataset.eff = f === 'auto' ? meeting.area : f
        }
        if (hosted) el.meet.style.setProperty('--mt-chost-h', `${el.chost.offsetHeight}px`)
        chatView(chatOn)
        const modelEl = root.querySelector('.cd-model')
        if (modelEl) kit.setIf(modelEl as HTMLElement, 'text', chatOn ? ((props as ClaudeProps).model ?? CHAT_DEFAULTS.model) : c.model)
        const hintText = meetShown && !meeting?.home ? meetUi.meeting.placeholder : chatOn && chatLang ? (props.labels?.placeholder ?? CHAT_DEFAULTS.placeholder) : c.labels.placeholder
        const { blocks, typed, typing, status, mode } = active
        for (const l of logs) {
          if (l.todosAt >= 0 && l.todos) l.blocks[l.todosAt] = todosHtml(l.todos)
          for (const a of l.asks) l.blocks[a.idx] = askHtml(a.s, a)
        }

        const html = blocks.join('')
        const changed = html !== lastLog
        if (changed) {
          el.blocks.innerHTML = html
          lastLog = html
        }
        kit.setIf(el.status, 'html', status)
        // 沒在打字時,可操作的輸入框放著預備送出的任務
        const draft = typing ? '' : view.draft
        kit.setIf(el.typed, 'text', typed || draft)
        kit.setIf(el.placeholder, 'text', typed || draft ? '' : (view.hint ?? hintText))
        el.caret.className = `cd-caret${typing && kit.blink(ms) ? '' : ' off'}`
        el.send.classList.toggle('on', !!(typed || draft))
        // 示範游標(studio/interactive/cursor.ts):字還在打時停在送出鈕上等。只動自己標的(ai-assistant 借這個畫面時標的不碰)
        if (typing && typed) {
          el.send.dataset.sending = 'wait'
          markedTyping = true
        } else if (markedTyping) {
          delete el.send.dataset.sending
          markedTyping = false
        }
        const shown = view.mode ?? mode
        kit.setIf(el.modeName, 'text', MODES[shown] || shown)
        el.mode.className = `chip cd-mode ${shown}`
        if (el.pop) {
          el.mode.setAttribute('aria-expanded', String(view.popup === 'mode'))
          const items = popupHtml(view.popup, shown, view.draft, trial, view.only, view.hint)
          // 只有開關或內容變了才重建(重建會重播升起動畫);停在哪一項只換 class
          if (items !== popHtml) el.pop.innerHTML = popHtml = items
          for (const item of el.pop.querySelectorAll<HTMLElement>('[data-mode]')) item.classList.toggle('hov', item.dataset.mode === view.hover)
        }
        // 對話貼齊底部(像真的捲到最新);card 的對話區可以自己捲
        if (card) {
          if (changed) stick = true
          if (el.win.dataset.held === undefined || changed) el.scroll.scrollTop = el.scroll.scrollHeight
        } else el.log.style.top = `${kit.stickBottom(el.scroll.clientHeight, el.log.scrollHeight)}px`
        // 最新內容帶:貼在對話內容的底部(內容不夠高就從頂端算起)
        el.tail.style.top = `${Math.max(0, el.log.scrollHeight - el.tail.offsetHeight)}px`

        kit.setIf(el.title, 'text', active.title)
        kit.setIf(el.meta, 'text', active.branch ? `${c.folder} · ${active.branch}` : c.folder)
        kit.setIf(el.branch, 'text', `⑂ ${active.branch || ''}`)
        el.branch.hidden = !active.branch
        el.newBtn.classList.toggle('hov', hoverNew)
        // 右側窗欄:只有腳本用到 panel、remote 動作時才有圖示,按了才展開(其他腳本的畫面不變)
        el.panelBtn.hidden = !events.some((e) => e.kind === 'panel' || e.kind === 'remote')
        el.panelBtn.classList.toggle('hov', hoverPanelBtn)
        el.panel.hidden = !panelOpen
        el.remote.classList.toggle('on', active.remote)
        el.remote.classList.toggle('hov', hoverRemote)
        kit.setIf(el.remote.querySelector<HTMLElement>('.rc-state')!, 'text', active.remote ? 'On' : 'Off')

        // 只有一個 session 的腳本:燈號照舊,跟著最後一個動作;有多個 session 時每個 session 自己記狀態
        const multi = events.some((e) => e.step.in || e.kind === 'state' || e.kind === 'tell' || clickTarget(e.kind, e.step))
        const last = events.at(-1)
        const busy = last && ms < last.start + last.dur
        const single = !events.length ? '' : busy ? 'run' : 'ok'
        const pulse = (0.65 + 0.35 * Math.sin(ms / 260)).toFixed(2)
        kit.setIf(
          el.sessions,
          'html',
          logs
            .map((l, i) => {
              const dot = multi ? (l.state === 'idle' ? '' : l.state) : i === 0 ? single : ''
              const cls = `sess${l === active ? ' on' : ''}${l.title === hoverRow || l.title === menuOf ? ' hov' : ''}`
              const style = dot === 'run' && multi ? ` style="opacity:${pulse}"` : ''
              return `<div class="sess-row${l.parent ? ' nested' : ''}"><div class="${cls}" data-sess="${esc(l.title)}"><span class="dot ${dot}"${style}></span><span class="name">${esc(l.title)}</span><span class="more">⋯</span></div>${l.title === menuOf ? menuHtml(menuHover) : ''}</div>`
            })
            .join(''),
        )
    }

    const live = trial ? attachTry({ window: el.win, trial, props: props as ClaudeProps, duration: (kind, step) => actor.duration(kind, step, props, undefined), clickAt: (step) => choosePlan(step as StepOf<'choose'>).clickAt, draw: paint }) : null

    return {
      /** 見 try.ts 的 fill */
      fill: (i: number, send?: boolean): void => live?.fill(i, send),
      stage: (current: number | null, done: number[], held: boolean, note?: string): void => live?.stage(current, done, held, note),
      // 對外的訊號:學員送出的任務做到哪('ai:state');別的演員在 cast 寫 listens 聽它(見 stageBridge.ts)
      signals: (): Record<string, unknown> => ({ 'ai:state': live?.told() ?? null }),
      render(frame, ms) {
        // 學員自己操作中:畫面由 try.ts 畫
        if (live?.held()) return
        const events = frame.events as Ev[]
        const view = scriptView(events, card, trial)
        paint(events, ms, live ? live.seen(events, ms, view) : view)
      },

      target(name) {
        const lastOf = (sel: string): HTMLElement | null => [...root.querySelectorAll<HTMLElement>(sel)].at(-1) || null
        const opt = /^option:(\d+)$/.exec(name)
        if (opt) return lastOf('.cd-log .ask.pending')?.querySelector<HTMLElement>(`[data-opt="${opt[1]}"]`) || null
        const sess = /^(session|more):(.+)$/.exec(name)
        if (sess) {
          const row = [...root.querySelectorAll<HTMLElement>('[data-sess]')].find((x) => x.dataset.sess === sess[2])
          return sess[1] === 'more' ? row?.querySelector<HTMLElement>('.more') || null : row || null
        }
        const item = /^menuitem:(.+)$/.exec(name)
        if (item) return [...root.querySelectorAll<HTMLElement>('.cd-menu [data-item]')].find((x) => x.dataset.item === item[1]) || null
        const si = /^sideItem:(.+)$/.exec(name)
        if (si) return [...el.meet.querySelectorAll<HTMLElement>('[data-side]')].find((x) => x.dataset.side === si[1]) || null
        const m = (sel: string): HTMLElement | null => el.meet.querySelector<HTMLElement>(sel)
        switch (name as ClaudeTarget) {
          case 'meet': return el.meet.hidden ? null : el.meet
          case 'meetSide': return m('.mt-side')
          case 'transcript': return m('.mt-sbody[data-pane="transcript"]')
          case 'meetChat': return m('.mt-sbody[data-pane="chat"]')
          case 'answer': return m('.mt-ask')
          case 'sideMore': return m('[data-more]')
          case 'sideMenu': return m('[data-menu]')
          case 'addBtn': return m('.mt-add:not(.done)') ?? m('.mt-add')
          case 'meetRow': return m('.mt-row.sel') ?? m('.mt-row')
          case 'answerBtn': return m('[data-pick="answer"]')
          case 'skipBtn': return m('[data-pick="skip"]')
          case 'work': return m('.mt-work')
          case 'doc': return m('[data-work="doc"]')
          case 'board': return m('[data-work="board"]')
          case 'slides': return m('[data-work="slides"]')
          case 'dash': return m('[data-work="dash"]')
          case 'new': return el.newBtn
          case 'panel': return el.panel
          case 'panelbtn': return el.panelBtn
          case 'remote': return el.remote
          case 'sessions': return el.sessions
          case 'menu': return root.querySelector<HTMLElement>('.cd-menu, .cm-menu')
          case 'composer': return $('.cd-composer')
          case 'input': return $('.cd-input')
          case 'send': return $('.cd-send')
          case 'mode': return $('.cd-mode')
          case 'model': return $('.cd-model')
          case 'head': return $('.cd-head')
          case 'sidebar': return $('.cd-sidebar')
          case 'log': return $('.cd-scroll')
          // 最新內容:對話最底下那一帶(最後一個區塊和思考狀態都在裡面)。範圍固定、水平置中,
          // 不會因為思考狀態消失或最後一則是靠右的訊息,鏡頭就左右跳動
          case 'latest': return $('.cd-tail')
          case 'ask': return lastOf('.cd-log .ask, .cd-log .resolved')
          case 'user': return lastOf('.cd-log .user')
          case 'say': return lastOf('.cd-log .say')
          case 'tool': return lastOf('.cd-log .tool')
          case 'edit': return lastOf('.cd-log .edit')
          case 'todos': return lastOf('.cd-log .todos-card')
          case 'sent': return lastOf('.cd-log .msg-out')
          case 'inbox': return lastOf('.cd-log .msg-in')
        }
        return null
      },
    }
  },
})

export default actor

// 開發時引擎的程式一改就整頁重新載入:舞台、外殼、演員是掛上去就一直在跑的物件,不是 React 元件,
// 交給 LivePlayer 熱更新的話它的 effect 不會重跑,畫面仍是舊程式建出來的舊物件,看起來像沒有熱重載。
// 必須直接寫 import.meta.hot.accept(Vite 靠這段文字判斷模組會自己處理更新,包成函式它就認不得)。
if (import.meta.hot) import.meta.hot.accept(() => location.reload())
