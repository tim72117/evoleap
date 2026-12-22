// claude-desktop 的「會議(Meeting)」畫面:Meet 視窗、Claude 側欄(Chat / Transcript)、Claude 工作區(文件、白板、簡報、儀表板)。
// 純函式:reduceMeeting 把事件重播成狀態,meetingHtml 把狀態畫成 HTML;時間一樣畫面就一樣,可任意拖曳。
// 內容(逐字稿、簡報頁、白板方塊、儀表板數字)都由腳本帶入;這裡只有示範用的虛構預設資料(小明、小美、週會)。
import { kit } from '../../kit'
import type { ActorEvent } from '../../types'
import { icon } from './icons'

// ---------- 型別 ----------

export interface MeetingUi {
  chat: string
  transcript: string
  external: string
  notice: string
  change: string
  wantsAnswer: string
  changeSetting: string
  dontAnswer: string
  answer: string
  willSee: string
  answered: string
  skipped: string
  placeholder: string
  teamOnly: string
  agenda: string
  addAgenda: string
  emptyTranscript: string
  emptyDoc: string
  meetingNotes: string
  invite: string
  editing: string
  askClaude: string
  /** 會議頁(claude.ai/meetings) */
  /** 側欄(真實介面是英文) */
  sbNew: string
  sbSearch: string
  sbProjects: string
  sbArtifacts: string
  sbOnCall: string
  sbPlugins: string
  sbMore: string
  sbScheduled: string
  sbMeetings: string
  sbExplore: string
  sbEdit: string
  sbBeta: string
  sbNoFolder: string
  newChatTitle: string
  homeTitle: string
  homeUrl: string
  upcoming: string
  past: string
  connected: string
  connect: string
  addClaude: string
  added: string
  emptyUpcoming: string
  emptyPast: string
  team: string
  today: string
}

export interface Person { name: string; role?: string; claude?: boolean; external?: boolean }
export interface MeetingProps {
  /** 會議名稱(Meet 左上與側欄標題),預設「週會」 */
  title?: string
  /** 「你」是誰(預設 people 的第一位) */
  me?: string
  /** 參與者名單(逐字稿、聊天的人名檢查與 External 標籤用;Meet 畫面由 meet-call 演員畫);預設 小明、Claude、小美(external) */
  people?: Person[]
  /** 工作區第一個分頁(會議筆記)的名稱,預設取 lang 的 meetingNotes */
  notesTitle?: string
  /** 窄容器(浮動矩形、手機直式)展示區的預設:auto 跟最近的動作、side、work、both;寬容器一律並排。預設 auto */
  focus?: MeetFocus
  /** 側欄的專案群組與最近對話;預設 demo(整理報告)、No folder(開會講稿) */
  sidebar?: { groups?: SideGroup[] }
  /** true:一開始就是會議視圖(不用等 meet 動作;浮動矩形出現的同時就已經是會議畫面,不會先閃一下 Code 畫面)。meet:false 仍可關 */
  open?: boolean
}

export type DocBlock =
  | { h: string }
  | { p: string }
  | { quote: string }
  | { todo: [text: string, done?: boolean][] }
  | { table: { head: string[]; rows: string[][] } }
export interface BoardBox { id: string; text: string; x: number; y: number; w?: number; h?: number; tone?: 'a' | 'b' | 'c' }
export interface Slide { title: string; bullets?: string[] }
export interface DashCard { label: string; value: string; delta?: string }
export interface DashChart { type: 'line' | 'bar' | 'donut'; title: string; data: number[]; labels?: string[] }

export type MeetSide = 'chat' | 'transcript'
export type MeetWork = 'notes' | 'doc' | 'board' | 'slides' | 'dash'
export type MeetPick = 'answer' | 'skip'
export type MeetFocus = 'side' | 'work' | 'both' | 'auto'
export const MEET_FOCUS: MeetFocus[] = ['side', 'work', 'both', 'auto']
/** 側欄內容(它們出現時展示區自動切到側欄)與工作區內容(切到工作區) */
const SIDE_KINDS = ['transcript', 'meetChat', 'meetNotice', 'meetAnswer', 'meetPick', 'meetSide', 'say', 'user']
const WORK_KINDS = ['meetDoc', 'meetBoard', 'meetSlides', 'meetPage', 'meetDash', 'meetWork']
export type HomeTab = 'upcoming' | 'past'
export type SideItem = 'Scheduled' | 'Meetings' | 'Explore' | 'Edit sidebar'
export const SIDE_ITEMS: SideItem[] = ['Scheduled', 'Meetings', 'Explore', 'Edit sidebar']
export interface SideGroup { name: string; chats: string[] }
export interface MeetRow { title: string; time?: string; end?: string; day?: string; source?: string; people?: string[]; status?: string }

export const MEET_KINDS = ['meetFocus', 'sideMore', 'meetHome', 'meetList', 'meetTab', 'meetSelect', 'meetAdd', 'meet', 'meetSide', 'transcript', 'meetChat', 'meetNotice', 'meetAnswer', 'meetPick', 'meetWork', 'meetDoc', 'meetBoard', 'meetSlides', 'meetPage', 'meetDash'] as const
export type MeetKind = (typeof MEET_KINDS)[number]
export const isMeetKind = (k: string): k is MeetKind => (MEET_KINDS as readonly string[]).includes(k)

/** 會議動作的欄位(steps 裡的鍵名就是動作) */
export type MeetStep =
  | { meetHome: boolean; tab?: HomeTab }
  | { meetFocus: MeetFocus }
  | { sideMore: boolean; hover?: SideItem; pick?: SideItem }
  | { meetList: MeetRow[]; tab?: HomeTab; connected?: boolean }
  | { meetTab: HomeTab }
  | { meetSelect: string }
  | { meetAdd: string }
  | { meet: boolean }
  | { meetSide: MeetSide | false }
  | { transcript: string; who: string }
  | { meetChat: string; who?: string }
  | { meetNotice: string }
  | { meetAnswer: string; sees?: string; pick?: MeetPick }
  | { meetPick: MeetPick }
  | { meetWork: MeetWork }
  | { meetDoc: string; date?: string; blocks?: DocBlock[] }
  | { meetBoard: string; boxes?: BoardBox[]; arrows?: [from: string, to: string, label?: string][] }
  | { meetSlides: Slide[]; title?: string; page?: number }
  | { meetPage: number }
  | { meetDash: string; cards?: DashCard[]; charts?: DashChart[] }

// ---------- 預設資料 ----------

/** 使用者自己(user 動作送出的話)的內部名稱 */
const ME = '\u0000me'
export const DEFAULT_PEOPLE: Person[] = [{ name: '小明', role: 'host' }, { name: 'Claude', claude: true, role: 'guest' }, { name: '小美', external: true }]
export const DEFAULT_DOC: DocBlock[] = [
  { h: '會議概要' },
  { p: '本次週會討論下週的上線時程,並由 Claude 即時整理重點。' },
  { quote: '**重點提醒**:小美是外部來賓,Claude 會先詢問再回覆。' },
  { h: '待辦清單' },
  { todo: [['確認上線日期', true], ['整理客戶回饋', false], ['更新簡報', false]] },
]
export const DEFAULT_BOARD: { boxes: BoardBox[]; arrows: [string, string, string?][] } = {
  boxes: [
    { id: 'a', text: '收集需求', x: 40, y: 200, tone: 'a' },
    { id: 'b', text: '討論決定', x: 380, y: 200, tone: 'b' },
    { id: 'c', text: '整理待辦', x: 720, y: 200, tone: 'c' },
  ],
  arrows: [['a', 'b'], ['b', 'c']],
}
export const DEFAULT_SLIDES: Slide[] = [
  { title: '週會重點', bullets: ['上線日期', '客戶回饋', '下週分工'] },
  { title: '下週分工', bullets: ['小明:簡報', '小美:客戶回覆'] },
]
export const DEFAULT_DASH: { cards: DashCard[]; charts: DashChart[] } = {
  cards: [{ label: '參與人數', value: '3' }, { label: '待辦項目', value: '8', delta: '+2' }, { label: '完成率', value: '62%' }],
  charts: [
    { type: 'line', title: '每週完成數', data: [3, 5, 4, 7, 9] },
    { type: 'bar', title: '各組待辦', data: [4, 7, 3, 5], labels: ['A', 'B', 'C', 'D'] },
    { type: 'donut', title: '完成比例', data: [62, 38] },
  ],
}

// ---------- 事件重播成狀態 ----------

interface Chunk<T> { data: T; p: number }
export interface ChatItem {
  type: 'msg' | 'notice' | 'answer'
  who: string
  text: string
  /** 逐字出現的進度 0–1 */
  frac: number
  /** answer */
  sees?: string
  state?: 'pending' | MeetPick
  hover?: MeetPick | null
  press?: boolean
}
export interface HomeState {
  /** chat:一般對話畫面(只有側欄動作時);meetings:會議頁 */
  mode: 'chat' | 'meetings'
  /** More 列是否選中、浮動選單開著、選單項目 hover/按下 */
  more: { on: boolean; hover: boolean; menu: boolean; item: SideItem | null; press: boolean }
  tab: HomeTab
  lists: { upcoming: Chunk<MeetRow[]> | null; past: Chunk<MeetRow[]> | null }
  /** null = 不顯示;true = 已連接;false = 顯示連接按鈕 */
  connected: boolean | null
  selected: string | null
  /** 每個 Add Claude 按鈕:hover/press 中或已加入 */
  adds: Record<string, { hover: boolean; press: boolean; done: boolean }>
}
export interface MeetState {
  on: boolean
  /** meetFocus 指定的展示區(null = 沒指定,用 props.meeting.focus) */
  focus: MeetFocus | null
  /** 最近一個動作屬於哪一區(auto 時窄容器展示這一區) */
  area: 'side' | 'work'
  /** 側欄有新內容、但展示區停在工作區(縮合的側欄窄條畫一個點) */
  unread: boolean
  /** 會議頁(claude.ai/meetings)開著:畫會議頁,優先於會議視圖 */
  home: HomeState | null
  side: MeetSide | false
  transcript: { who: string; text: string; p: number }[]
  chat: ChatItem[]
  work: MeetWork
  tabs: MeetWork[]
  doc: Chunk<{ title: string; date?: string; blocks: DocBlock[] }> | null
  board: Chunk<{ title: string; boxes: BoardBox[]; arrows: [string, string, string?][] }> | null
  slides: Chunk<{ title: string; slides: Slide[] }> | null
  page: number
  dash: Chunk<{ title: string; cards: DashCard[]; charts: DashChart[] }> | null
}

const newHome = (): HomeState => ({ mode: 'meetings', more: { on: false, hover: false, menu: false, item: null, press: false }, tab: 'upcoming', lists: { upcoming: null, past: null }, connected: null, selected: null, adds: {} })
const emptyState = (): MeetState => ({
  on: false, focus: null, area: 'side', unread: false, home: null, side: 'chat', transcript: [], chat: [], work: 'notes', tabs: ['notes'],
  doc: null, board: null, slides: null, page: 0, dash: null,
})

/** 這個事件算不算會議事件(會議開著時,say 也進會議側欄) */
export const meetCase = (kind: string, on: boolean): boolean => isMeetKind(kind) || ((kind === 'say' || kind === 'user') && on)

// 回答卡的點擊時間表(同 step 內帶 pick:前面先等、滑鼠移到按鈕、按下)
export const ANSWER_PICK = { arrive: 1100, click: 1500, dur: 2400 }
export const SIDE_PICK = { moreArrive: 500, moreClick: 900, menuOpen: 1000, itemArrive: 1700, itemClick: 2100, commit: 2300, dur: 2600 }
export const ADD_PICK = { arrive: 600, click: 1000, commit: 1200, dur: 1800 }
export const PICK_ONLY = { arrive: 450, click: 850, commit: 1050, dur: 1400 }
const pickPhase = (local: number, arrive: number, click: number, commit: number, pick: MeetPick): Pick<ChatItem, 'state' | 'hover' | 'press'> =>
  local >= commit ? { state: pick, hover: null, press: false } : local >= click ? { state: 'pending', hover: pick, press: true } : { state: 'pending', hover: local >= arrive ? pick : null, press: false }

/** 事件重播成這一格的會議狀態;沒有會議事件時回傳 null */
export function reduceMeeting(events: ActorEvent[], open = false, focusDefault: MeetFocus = 'auto'): MeetState | null {
  const st = emptyState()
  st.on = open
  let any = open
  for (const ev of events) {
    const { kind, p, local } = ev
    if (!meetCase(kind, st.on)) continue
    any = true
    const s = ev.step as Record<string, unknown>
    if (SIDE_KINDS.includes(kind)) {
      st.area = 'side'
      st.unread = (st.focus ?? focusDefault) === 'work'
    } else if (WORK_KINDS.includes(kind)) st.area = 'work'
    const touch = (w: MeetWork): void => {
      if (!st.tabs.includes(w)) st.tabs.push(w)
      st.work = w
    }
    switch (kind) {
      case 'meet':
        st.on = !!s.meet
        break
      case 'meetFocus':
        st.focus = s.meetFocus as MeetFocus
        if (st.focus !== 'work') st.unread = false
        break
      case 'meetHome':
        if (!s.meetHome) st.home = null
        else {
          st.home ??= newHome()
          st.home.mode = 'meetings'
          if (s.tab) st.home.tab = s.tab as HomeTab
        }
        break
      case 'sideMore': {
        const h = (st.home ??= { ...newHome(), mode: 'chat' })
        const pick = s.pick as SideItem | undefined
        const hover = s.hover as SideItem | undefined
        if (!s.sideMore) {
          h.more = { on: false, hover: false, menu: false, item: null, press: false }
        } else if (pick) {
          const t = SIDE_PICK
          if (local >= t.commit) {
            h.more = { on: pick === 'Meetings', hover: false, menu: false, item: null, press: false }
            if (pick === 'Meetings') h.mode = 'meetings'
          } else if (local >= t.itemArrive) h.more = { on: true, hover: false, menu: true, item: pick, press: local >= t.itemClick }
          else if (local >= t.menuOpen) h.more = { on: true, hover: false, menu: true, item: null, press: false }
          else h.more = { on: local >= t.moreClick, hover: local >= t.moreArrive, menu: false, item: null, press: false }
        } else h.more = { on: true, hover: false, menu: true, item: hover ?? null, press: false }
        break
      }
      case 'meetList': case 'meetTab': case 'meetSelect': case 'meetAdd': {
        const h = (st.home ??= newHome())
        if (kind === 'meetList') {
          const tab = (s.tab as HomeTab | undefined) ?? 'upcoming'
          h.lists[tab] = { data: s.meetList as MeetRow[], p }
          h.tab = tab
          if ('connected' in s) h.connected = !!s.connected
        } else if (kind === 'meetTab') h.tab = s.meetTab as HomeTab
        else if (kind === 'meetSelect') h.selected = String(s.meetSelect)
        else {
          const title = String(s.meetAdd)
          h.selected = title
          const t = ADD_PICK
          h.adds[title] = local >= t.commit ? { hover: false, press: false, done: true } : local >= t.click ? { hover: true, press: true, done: false } : { hover: local >= t.arrive, press: false, done: false }
        }
        break
      }
      case 'meetSide':
        st.side = s.meetSide as MeetSide | false
        break
      case 'transcript':
        st.transcript.push({ who: String(s.who), text: String(s.transcript), p })
        break
      case 'user':
        // 會議視圖開著:使用者送出的話變成側欄 Chat 的「我」的氣泡(打字中的字顯示在側欄輸入框,見 actor.ts)
        if (p >= 1) st.chat.push({ type: 'msg', who: ME, text: String(s.user), frac: 1 })
        break
      case 'meetChat':
      case 'say': {
        const text = String(kind === 'say' ? s.say : s.meetChat)
        const who = kind === 'say' ? 'Claude' : String(s.who ?? 'Claude')
        st.chat.push({ type: 'msg', who, text, frac: p })
        break
      }
      case 'meetNotice':
        st.chat.push({ type: 'notice', who: String(s.meetNotice), text: '', frac: 1 })
        break
      case 'meetAnswer': {
        const pick = s.pick as MeetPick | undefined
        const item: ChatItem = { type: 'answer', who: 'Claude', text: String(s.meetAnswer), frac: 1, sees: s.sees as string | undefined, state: 'pending', hover: null, press: false }
        if (pick) {
          const t = ANSWER_PICK
          if (p >= 1) Object.assign(item, { state: pick, hover: null, press: false })
          else Object.assign(item, pickPhase(local, t.arrive, t.click, t.click + 300, pick))
        }
        st.chat.push(item)
        break
      }
      case 'meetPick': {
        const a = st.chat.filter((x) => x.type === 'answer' && x.state === 'pending').at(-1)
        if (a) Object.assign(a, pickPhase(local, PICK_ONLY.arrive, PICK_ONLY.click, PICK_ONLY.commit, s.meetPick as MeetPick))
        break
      }
      case 'meetWork':
        touch(s.meetWork as MeetWork)
        break
      case 'meetDoc':
        st.doc = { p, data: { title: String(s.meetDoc), date: s.date as string | undefined, blocks: (s.blocks as DocBlock[] | undefined) ?? DEFAULT_DOC } }
        touch('doc')
        break
      case 'meetBoard':
        st.board = { p, data: { title: String(s.meetBoard), boxes: (s.boxes as BoardBox[] | undefined) ?? DEFAULT_BOARD.boxes, arrows: (s.arrows as [string, string, string?][] | undefined) ?? DEFAULT_BOARD.arrows } }
        touch('board')
        break
      case 'meetSlides':
        st.slides = { p, data: { title: String(s.title ?? ''), slides: (s.meetSlides as Slide[] | undefined) ?? DEFAULT_SLIDES } }
        st.page = Number(s.page ?? 0)
        touch('slides')
        break
      case 'meetPage':
        st.page = Number(s.meetPage)
        break
      case 'meetDash':
        st.dash = { p, data: { title: String(s.meetDash), cards: (s.cards as DashCard[] | undefined) ?? DEFAULT_DASH.cards, charts: (s.charts as DashChart[] | undefined) ?? DEFAULT_DASH.charts } }
        touch('dash')
        break
    }
  }
  return any ? st : null
}

// ---------- 長度 ----------

const n = (a: unknown): number => (Array.isArray(a) ? a.length : 0)
/** 會議動作的長度(ms);say 沿用 actor 本身的算法 */
export function meetDuration(kind: MeetKind, s: Record<string, unknown>, sayCps: number): number {
  switch (kind) {
    case 'meet': return 400
    case 'meetHome': return 400
    case 'meetFocus': return 500
    case 'sideMore': return s.pick ? SIDE_PICK.dur : 400
    case 'meetList': return 400 + (n(s.meetList) || 0) * 300
    case 'meetTab': return 400
    case 'meetSelect': return 400
    case 'meetAdd': return ADD_PICK.dur
    case 'transcript': return 500
    case 'meetChat': return (s.who ?? 'Claude') === 'Claude' ? Math.max(300, ([...String(s.meetChat)].length / sayCps) * 1000) : 450
    case 'meetNotice': return 400
    case 'meetAnswer': return s.pick ? ANSWER_PICK.dur : 500
    case 'meetPick': return PICK_ONLY.dur
    case 'meetWork': return 400
    case 'meetDoc': return 500 + (n(s.blocks) || DEFAULT_DOC.length) * 400
    case 'meetBoard': return 500 + ((n(s.boxes) || DEFAULT_BOARD.boxes.length) + (n(s.arrows) || DEFAULT_BOARD.arrows.length)) * 350
    case 'meetSlides': return 600 + (n(s.meetSlides) || DEFAULT_SLIDES.length) * 300
    case 'meetPage': return 400
    case 'meetDash': return 600 + ((n(s.cards) || DEFAULT_DASH.cards.length) + (n(s.charts) || DEFAULT_DASH.charts.length)) * 300
    default: return 1
  }
}

// ---------- 畫面 ----------

const esc = kit.esc
const rich = (t: string): string => esc(t).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
const PALETTE = ['#7a4fd0', '#2f8f6b', '#c06a2b', '#3a7bd5', '#b4457a']
const colorOf = (name: string): string => PALETTE[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % PALETTE.length]
const initial = (name: string): string => [...name][0] ?? '?'
const part = (text: string, frac: number): string => {
  const chars = [...text]
  return chars.slice(0, Math.ceil(frac * chars.length)).join('')
}
const avatar = (p: Person, cls = ''): string =>
  p.claude ? `<span class="mt-av claude ${cls}" aria-hidden="true">C</span>` : `<span class="mt-av ${cls}" style="background:${colorOf(p.name)}" aria-hidden="true">${esc(initial(p.name))}</span>`

export interface MeetCtx { ui: MeetingUi; people: Person[]; me: string; title: string; notesTitle: string; groups: SideGroup[]; focus: MeetFocus }
export const meetCtx = (props: MeetingProps | undefined, ui: MeetingUi): MeetCtx => {
  const people = props?.people?.length ? props.people : DEFAULT_PEOPLE
  return { ui, people, me: props?.me ?? people[0].name, title: props?.title ?? '週會', focus: props?.focus ?? 'auto', notesTitle: props?.notesTitle ?? `${props?.title ?? '週會'} ${ui.meetingNotes}`, groups: props?.sidebar?.groups ?? [{ name: 'demo', chats: ['整理報告'] }, { name: ui.sbNoFolder, chats: ['開會講稿'] }] }
}
const externalOf = (name: string, ctx: MeetCtx): boolean => !!ctx.people.find((p) => p.name === name)?.external

// ----- 側欄 -----

function chatHtml(st: MeetState, ctx: MeetCtx): string {
  const { ui } = ctx
  return st.chat
    .map((it) => {
      if (it.type === 'notice') {
        return `<div class="mt-team">${esc(ui.teamOnly)}</div><div class="mt-note">${esc(ui.notice.replace('{name}', it.who))}<span class="mt-btn">${esc(ui.change)}</span></div>`
      }
      if (it.type === 'answer') {
        if (it.state && it.state !== 'pending') return `<div class="mt-done">${esc(it.state === 'answer' ? ui.answered : ui.skipped)}</div>`
        const who = it.sees ? `<div class="mt-sees">${esc(ui.willSee.replace('{name}', it.sees))}</div>` : ''
        return `<div class="mt-ask"><div class="mt-ah"><b>${esc(ui.wantsAnswer)}</b><u>${esc(ui.changeSetting)}</u></div><div class="mt-at">${rich(it.text)}</div>${who}<div class="mt-ab"><span role="button" aria-disabled="true" class="mt-btn${it.hover === 'skip' ? ' hov' : ''}${it.press && it.hover === 'skip' ? ' press' : ''}" data-pick="skip">${esc(ui.dontAnswer)}</span><span role="button" aria-disabled="true" class="mt-btn strong${it.hover === 'answer' ? ' hov' : ''}${it.press && it.hover === 'answer' ? ' press' : ''}" data-pick="answer">${esc(ui.answer)}</span></div></div>`
      }
      const mine = it.who === ctx.me || it.who === ME
      return `<div class="mt-msg${mine ? ' me' : ''}">${mine ? '' : `<div class="mt-who${it.who === 'Claude' ? ' cl' : ''}">${esc(it.who)}</div>`}<div class="mt-bub">${rich(part(it.text, it.frac))}</div></div>`
    })
    .join('')
}
function transcriptHtml(st: MeetState, ctx: MeetCtx): string {
  if (!st.transcript.length) return `<div class="mt-empty">${esc(ctx.ui.emptyTranscript)}</div>`
  return st.transcript
    .map((l) => `<div class="mt-line">${avatar({ name: l.who, claude: l.who === 'Claude' })}<div><div class="mt-lw"><b>${esc(l.who)}</b>${externalOf(l.who, ctx) ? `<span class="mt-tag">${esc(ctx.ui.external)}</span>` : ''}</div><div class="mt-lt">${esc(part(l.text, Math.max(l.p, 0.001)))}</div></div></div>`)
    .join('')
}
/** 縮合的側欄窄條上的提示:最後一則訊息或逐字稿 */
const lastHint = (st: MeetState): string => { const m = st.chat.filter((c) => c.type === 'msg').at(-1)?.text ?? st.transcript.at(-1)?.text ?? ''; return m.length > 40 ? `${m.slice(0, 40)}…` : m }
function sideHtml(st: MeetState, ctx: MeetCtx): string {
  const { ui } = ctx
  const tab = st.side as MeetSide
  const body = tab === 'chat' ? chatHtml(st, ctx) : transcriptHtml(st, ctx)
  return `<aside class="mt-side" aria-label="${esc(ctx.title)}"><div class="mt-strip" aria-hidden="true" title="${esc(lastHint(st))}">${icon('chat', 1.2)}${st.unread ? '<b class="mt-dot"></b>' : ''}</div><div class="mt-sh"><svg class="mt-wave" viewBox="0 0 16 12" width="16" height="12" aria-hidden="true" focusable="false"><path d="M2 5v2M5 3v6M8 1v10M11 3v6M14 5v2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" fill="none"/></svg> ${esc(ctx.title)} <span class="mt-more">${icon('more', 1)}</span></div><div class="mt-stabs" role="tablist"><span role="tab" aria-selected="${tab === 'chat'}" class="${tab === 'chat' ? 'on' : ''}">${esc(ui.chat)}</span><span role="tab" aria-selected="${tab === 'transcript'}" class="${tab === 'transcript' ? 'on' : ''}">${esc(ui.transcript)}</span></div><div class="mt-sbody mt-auto" aria-live="polite" data-pane="${tab}">${body}</div>${tab === 'chat' ? `<div class="mt-cspace" aria-hidden="true"></div>` : ''}</aside>`
}

// ----- 工作區 -----

function docHtml(c: Chunk<{ title: string; date?: string; blocks: DocBlock[] }>, ui: MeetingUi): string {
  const { blocks } = c.data
  const shown = Math.ceil(c.p * blocks.length)
  const body = blocks
    .slice(0, shown)
    .map((b) => {
      if ('h' in b) return `<h3>${esc(b.h)}</h3>`
      if ('p' in b) return `<p>${rich(b.p)}</p>`
      if ('quote' in b) return `<blockquote>${rich(b.quote)}</blockquote>`
      if ('todo' in b) return `<ul class="mt-todo">${b.todo.map(([t, d]) => `<li class="${d ? 'done' : ''}"><span class="mt-chk" aria-hidden="true">${d ? icon('check', 0.9) : ''}</span><span>${esc(t)}</span></li>`).join('')}</ul>`
      return `<table><thead><tr>${b.table.head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${b.table.rows.map((r) => `<tr>${r.map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
    })
    .join('')
  return `<article class="mt-doc"><h2>${esc(c.data.title)}</h2>${c.data.date ? `<span class="mt-date">${esc(c.data.date)}</span>` : ''}${body || `<p class="mt-faint">${esc(ui.emptyDoc)}</p>`}<div class="mt-float" aria-hidden="true"><span class="mt-fi">${icon('table', 1)}</span><span class="mt-fi">${icon('list', 1)}</span><span class="mt-fi">${icon('plus', 1)}</span><span class="ask">${icon('sparkle', 0.95)} ${esc(ui.askClaude)}</span></div></article>`
}
function boardHtml(c: Chunk<{ title: string; boxes: BoardBox[]; arrows: [string, string, string?][] }>): string {
  const { boxes, arrows } = c.data
  const total = boxes.length + arrows.length
  const upto = Math.ceil(c.p * total)
  const box = (b: BoardBox): Required<Omit<BoardBox, 'tone'>> & { tone: string } => ({ ...b, w: b.w ?? 200, h: b.h ?? 80, tone: b.tone ?? 'a' })
  const bx = boxes.map(box)
  const rects = bx.slice(0, upto).map((b) => `<g class="mt-bx t-${b.tone}"><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="14"/><text x="${b.x + b.w / 2}" y="${b.y + b.h / 2}" text-anchor="middle" dominant-baseline="middle">${esc(b.text)}</text></g>`).join('')
  const lines = arrows
    .slice(0, Math.max(0, upto - boxes.length))
    .map(([f, t, label]) => {
      const a = bx.find((x) => x.id === f)
      const z = bx.find((x) => x.id === t)
      if (!a || !z) return ''
      const ax = a.x + a.w / 2, ay = a.y + a.h / 2, zx = z.x + z.w / 2, zy = z.y + z.h / 2
      const horiz = Math.abs(zx - ax) >= Math.abs(zy - ay)
      const x1 = horiz ? (zx > ax ? a.x + a.w : a.x) : ax
      const y1 = horiz ? ay : zy > ay ? a.y + a.h : a.y
      const x2 = horiz ? (zx > ax ? z.x : z.x + z.w) : zx
      const y2 = horiz ? zy : zy > ay ? z.y : z.y + z.h
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" marker-end="url(#mt-ar)"/>${label ? `<text class="lb" x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 - 10}" text-anchor="middle">${esc(label)}</text>` : ''}`
    })
    .join('')
  return `<div class="mt-board"><h2>${esc(c.data.title)}</h2><svg viewBox="0 0 1000 560" role="img" aria-label="${esc(c.data.title)}"><defs><marker id="mt-ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path class="mt-arrow" d="M0 0L10 5L0 10z"/></marker></defs><g class="mt-ln">${lines}</g>${rects}</svg></div>`
}
const slideBody = (s: Slide, big: boolean): string => `<div class="mt-sl${big ? ' big' : ''}"><div class="t">${esc(s.title)}</div>${s.bullets?.length ? `<ul>${s.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}</div>`
function slidesView(c: Chunk<{ title: string; slides: Slide[] }>, page: number): string {
  const { slides } = c.data
  const vis = slides.slice(0, Math.max(1, Math.ceil(c.p * slides.length)))
  const cur = Math.min(Math.max(0, page), vis.length - 1)
  const thumbs = vis.map((s, i) => `<div class="mt-th${i === cur ? ' on' : ''}"><span>${i + 1}</span>${slideBody(s, false)}</div>`).join('')
  return `<div class="mt-slides" role="group" aria-label="${esc(c.data.title || vis[cur].title)}"><div class="mt-thumbs">${thumbs}</div><div class="mt-stage">${slideBody(vis[cur], true)}<div class="mt-pg" aria-hidden="true">${cur + 1} / ${slides.length}</div></div></div>`
}
function chartHtml(ch: DashChart, p: number): string {
  const max = Math.max(1, ...ch.data)
  let svg = ''
  if (ch.type === 'line') {
    const pts = ch.data.map((v, i) => `${20 + (i * 260) / Math.max(1, ch.data.length - 1)},${110 - (v / max) * 90}`)
    svg = `<polyline pathLength="1" stroke-dasharray="1" stroke-dashoffset="${(1 - p).toFixed(3)}" points="${pts.join(' ')}" class="mt-st-a" fill="none" stroke-width="3" stroke-linejoin="round"/>`
  } else if (ch.type === 'bar') {
    const w = 260 / ch.data.length
    svg = ch.data.map((v, i) => { const h = (v / max) * 90 * p; return `<rect x="${24 + i * w}" y="${110 - h}" width="${w * 0.6}" height="${h}" rx="4" class="mt-fl-a"/>` }).join('')
  } else {
    const sum = ch.data.reduce((a, b) => a + b, 0) || 1
    let acc = 0
    svg = ch.data
      .map((v, i) => {
        const len = (v / sum) * 100 * p
        const el = `<circle r="15.9155" cx="150" cy="60" fill="none" class="${['mt-st-a', 'mt-st-b', 'mt-st-c'][i % 3]}" stroke-width="7" pathLength="100" stroke-dasharray="${len.toFixed(2)} ${(100 - len).toFixed(2)}" stroke-dashoffset="${(-acc * p).toFixed(2)}" transform="rotate(-90 150 60) scale(1)"/>`
        acc += (v / sum) * 100
        return el
      })
      .join('')
    svg = `<g transform="translate(150 60) scale(2.6) translate(-150 -60)">${svg}</g>`
  }
  return `<figure class="mt-chart"><figcaption>${esc(ch.title)}</figcaption><svg viewBox="0 0 300 130" role="img" aria-label="${esc(ch.title)}">${svg}</svg></figure>`
}
function dashHtml(c: Chunk<{ title: string; cards: DashCard[]; charts: DashChart[] }>): string {
  const { cards, charts } = c.data
  const total = cards.length + charts.length
  const upto = Math.ceil(c.p * total)
  const cs = cards.slice(0, upto).map((k) => `<div class="mt-kpi"><span>${esc(k.label)}</span><b>${esc(k.value)}</b>${k.delta ? `<i>${esc(k.delta)}</i>` : ''}</div>`).join('')
  const gs = charts.slice(0, Math.max(0, upto - cards.length)).map((ch, i) => chartHtml(ch, Math.min(1, c.p * total - cards.length - i))).join('')
  return `<div class="mt-dash"><h2>${esc(c.data.title)}</h2><div class="mt-kpis">${cs}</div><div class="mt-charts">${gs}</div></div>`
}

function workHtml(st: MeetState, ctx: MeetCtx): string {
  const label = (w: MeetWork): string =>
    w === 'notes' ? ctx.notesTitle : w === 'doc' ? st.doc!.data.title : w === 'board' ? st.board!.data.title : w === 'slides' ? (st.slides!.data.title || st.slides!.data.slides[0].title) : st.dash!.data.title
  const ico: Record<MeetWork, string> = { notes: icon('doc', 1), doc: icon('doc', 1), board: icon('board', 1), slides: icon('slides', 1), dash: icon('dash', 1) }
  const tabs = st.tabs.map((w) => `<span role="tab" aria-selected="${w === st.work}" class="mt-wt${w === st.work ? ' on' : ''}" data-tab="${w}"><i aria-hidden="true">${ico[w]}</i><span class="mt-wtl">${esc(label(w))}</span></span>`).join('')
  let content = ''
  if (st.work === 'notes') content = `<article class="mt-doc"><h2>${esc(ctx.title)}</h2><h3>${esc(ctx.ui.agenda)}</h3><p class="mt-faint">${esc(ctx.ui.addAgenda)}</p></article>`
  else if (st.work === 'doc') content = docHtml(st.doc!, ctx.ui)
  else if (st.work === 'board') content = boardHtml(st.board!)
  else if (st.work === 'slides') content = slidesView(st.slides!, st.page)
  else content = dashHtml(st.dash!)
  return `<section class="mt-work" aria-label="workspace"><div class="mt-strip" aria-hidden="true">${icon('doc', 1.2)}</div><div class="mt-wtabs" role="tablist">${tabs}<span class="mt-wr" aria-hidden="true">${esc(ctx.ui.invite)}</span></div><div class="mt-wbody" data-work="${st.work}">${content}</div></section>`
}

function homeHtml(st: MeetState, ctx: MeetCtx): string {
  const h = st.home!
  const { ui } = ctx
  const m = h.more
  const bt = (t: string, beta = false): string => `${esc(t)}${beta ? `<span class="mt-beta">${esc(ui.sbBeta)}</span>` : ''}`
  const item = (ico: string, label: string, beta = false, cls = '', attr = ''): string => `<div class="mt-nav${cls}" ${attr}><i aria-hidden="true">${ico}</i>${bt(label, beta)}</div>`
  const groups = ctx.groups.map((g) => `<div class="mt-grp">${esc(g.name)}${icon('down', 0.9)}</div>${g.chats.map((c) => `<div class="mt-chat">${esc(c)}</div>`).join('')}`).join('')
  const menuItems: [SideItem, string, string, boolean][] = [['Scheduled', icon('clock', 1), ui.sbScheduled, false], ['Meetings', icon('calendar', 1), ui.sbMeetings, true], ['Explore', icon('explore', 1), ui.sbExplore, true], ['Edit sidebar', '', ui.sbEdit, false]]
  const menu = m.menu
    ? `<div class="mt-menu" role="menu" data-menu>${menuItems.map(([k, ico, label, beta]) => `<div role="menuitem" class="mt-mi${m.item === k ? ' hov' : ''}${m.item === k && m.press ? ' press' : ''}${k === 'Edit sidebar' ? ' edit' : ''}" data-side="${esc(k)}">${ico ? `<i aria-hidden="true">${ico}</i>` : ''}${bt(label, beta)}</div>`).join('')}</div>`
    : ''
  const side = `<aside class="mt-hside"><div class="mt-topbar" aria-hidden="true"><span>${icon('menu', 1.1)}</span><span>${icon('sidebar', 1.1)}</span><span>${icon('back', 1.1)}</span><span>${icon('forward', 1.1)}</span><span class="grow"></span><span class="mt-seg"><b>${icon('chat', 1)}</b><b>${icon('code', 1)}</b></span></div>${item(icon('plus', 1.1), ui.sbNew)}${item(icon('search', 1.1), ui.sbSearch)}${item(icon('folder', 1.1), ui.sbProjects, true)}${item(icon('cube', 1.1), ui.sbArtifacts)}${item(icon('bell', 1.1), ui.sbOnCall)}${item(icon('plug', 1.1), ui.sbPlugins)}<div class="mt-morewrap">${item(icon('more', 1.1), ui.sbMore, false, `${m.on || h.mode === 'meetings' ? ' on' : ''}${m.hover ? ' hov' : ''}`, 'data-more')}${menu}</div><div class="mt-groups">${groups}</div></aside>`
  const tabs = (['upcoming', 'past'] as HomeTab[]).map((t) => `<span role="tab" aria-selected="${h.tab === t}" class="${h.tab === t ? 'on' : ''}" data-hometab="${t}">${esc(t === 'upcoming' ? ui.upcoming : ui.past)}</span>`).join('')
  const conn = h.connected === null ? '' : h.connected ? `<div class="mt-conn ok">${esc(ui.connected)}</div>` : `<div class="mt-conn"><span class="mt-btn strong">${esc(ui.connect)}</span></div>`
  const list = h.lists[h.tab]
  const rows = list ? list.data.slice(0, Math.ceil(list.p * list.data.length)) : []
  const body = rows.length
    ? rows
        .map((r) => {
          const a = h.adds[r.title]
          const day = r.day ? `<div class="mt-day">${esc(r.day)}</div>` : ''
          const faces = (r.people ?? []).map((nm) => avatar({ name: nm, claude: nm === 'Claude' })).join('')
          const btn = h.tab === 'past' ? '' : a?.done ? `<span role="button" aria-disabled="true" class="mt-add done" data-add="${esc(r.title)}">${esc(ui.added)}</span>` : `<span role="button" aria-disabled="true" class="mt-add${a?.hover ? ' hov' : ''}${a?.press ? ' press' : ''}" data-add="${esc(r.title)}">${esc(ui.addClaude)}</span>`
          return `${day}<div class="mt-row${h.selected === r.title ? ' sel' : ''}" data-row="${esc(r.title)}"><div class="mt-time"><b>${esc(r.time ?? '')}</b><span>${esc(r.end ?? '')}</span></div><div class="mt-info"><b>${esc(r.title)}</b><span>${esc([r.source, r.people?.length ? r.people.join('、') : ''].filter(Boolean).join(' ・ '))}</span></div>${r.status ? `<span class="mt-status">${esc(r.status)}</span>` : ''}<div class="mt-faces">${faces}</div>${btn}</div>`
        })
        .join('')
    : `<div class="mt-empty">${esc(h.tab === 'upcoming' ? ui.emptyUpcoming : ui.emptyPast)}</div>`
  if (h.mode === 'chat') return `<div class="mt-home">${side}<section class="mt-hmain mt-chatmain" aria-label="${esc(ui.newChatTitle)}"><div class="mt-hhead"><h2>${esc(ui.newChatTitle)}</h2></div><div class="mt-compose"><span class="mt-ctext" data-ph="${esc(ui.placeholder)}">${esc(ui.placeholder)}</span><span class="mt-up">${icon('send', 1)}</span></div></section></div>`
  return `<div class="mt-home">${side}<section class="mt-hmain" aria-label="${esc(ui.homeTitle)}"><div class="mt-hhead"><h2>${esc(ui.homeTitle)}</h2><span class="mt-url">${esc(ui.homeUrl)}</span></div><div class="mt-htabs" role="tablist">${tabs}</div>${conn}<div class="mt-rows">${body}</div></section></div>`
}

/** 會議畫面的 HTML(整個 .cd-meet 的內容) */
export function meetingHtml(st: MeetState, ctx: MeetCtx): string {
  if (st.home) return homeHtml(st, ctx)
  return `<div class="mt-claude" data-focus="${st.focus ?? ctx.focus}" data-area="${st.area}">${st.side ? sideHtml(st, ctx) : ''}${workHtml(st, ctx)}</div>`
}
