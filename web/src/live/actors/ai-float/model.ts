// ai-float 的狀態規則(純函式,README「浮動 AI(ai-float)」)。基底是任何一位已載入的演員,這裡只透過它的 init / apply / duration 操作。
import { ACTORS } from '../index'
import { kit } from '../../kit'
import type { ActorEvent, AnyActor } from '../../types'
import claudeDesktop, { type ClaudeProps, type ClaudeStep } from '../claude-desktop/actor'
import { DOCK_MS } from './dock'

export type Step = Record<string, unknown>

export interface Ask {
  /** 帶進 AI 介面的提示詞 */
  prompt: string
  /** 建議選項上的短字,沒寫就用 prompt */
  label?: string
  /** AI 的回覆:claude-desktop 的 thinking、say、tool、edit、todos、ask(要寫 select)、choose、mode */
  reply?: ClaudeStep[]
  /** 送回基底的動作(基底演員自己的動作);要改獨立工具的畫面寫 { "tool": { "<工具代號>": <工具演員的動作> } }(和腳本的 tool 步驟一樣),套用時那個工具的面板打開 */
  result?: Step[]
  /** 送回按鈕上的字 */
  resultLabel?: string
  /** 建議提問什麼時候列出:基底畫面上看得到這個 CSS 選擇器才列;沒寫就照基底的觸發點自動判斷 */
  when?: string
  /** 學員做完這一輪(回覆走完、確認卡都按過)時發的互動模式代號(bw:cue),例如 "end" */
  cue?: string
  /** 學員按結果套用鈕、基底演完之後發的互動模式代號(bw:cue) */
  resultCue?: string
  /** 帶入或送出這句時先換成 ai.looks 的這個外觀(對話從空白開始);沒寫就沿用目前的 */
  look?: string
  /**
   * true:回覆演完直接把 result 演出來(不顯示套用鈕)。學員點這句時接著自動 aiApply;腳本要自己寫 { "aiApply": "<代號>" }。
   * 可以重複問(問過仍列在建議提問,每次送出都重演 result)
   */
  autoApply?: boolean
}
/** 腳本步驟裡直接帶內容的提示詞(基底用 base:ask 事件問的就是這種):key 是它的代號 */
export type InlineAsk = Ask & { key: string }

/** 基底根元素發的 CustomEvent('base:ask') 的 detail(null 是收起) */
export interface BaseAsk {
  base?: string
  id: string
  seq?: number
  prompt: string
  reply?: string
  applyLabel?: string
  /** 套用結果的基底動作 */
  apply?: Step
  /** 收起詢問的基底動作;沒給就找基底名字結尾是 AskClose 的動作 */
  close?: Step
}

/** 把基底的詢問轉成提示詞;腳本 asks 有同一個 id 就用它寫的欄位蓋過去 */
export function inlineAsk(d: BaseAsk, asks: Record<string, Ask> = {}): InlineAsk {
  return {
    key: `${d.id}@${d.seq ?? 0}`,
    prompt: d.prompt,
    reply: d.reply ? [{ say: d.reply } as ClaudeStep] : [],
    result: d.apply ? [d.apply] : undefined,
    resultLabel: d.applyLabel,
    ...(Object.hasOwn(asks, d.id) ? asks[d.id] : {}),
  }
}

export function closeStep(d: BaseAsk, kinds: readonly string[]): Step | null {
  if (d.close) return d.close
  const kind = kinds.find((k) => k.endsWith('AskClose'))
  return kind ? { [kind]: true } : null
}

/** 基底的詢問要不要由面板主動顯示:還沒被帶入、送出,也沒有在它之後按過收合 */
export const showsBaseAsk = (st: AiFloatState, d: BaseAsk): boolean => {
  const keys = [inlineAsk(d).key, d.id]
  return st.closedAt !== st.base.log.length && !keys.some((k) => st.pending === k || st.sent.includes(k))
}

/** 還沒問過的提示詞代號(基底用 base:ask 問過的同一個 id 也算;臨時帶內容的不列) */
export const unsent = (st: AiFloatState): string[] =>
  Object.keys(st.asks).filter((id) => !id.includes('@') && (!st.offer || st.offer.includes(id)) && (st.asks[id].autoApply || !st.sent.some((k) => k === id || k.startsWith(`${id}@`))))

/**
 * 工具列上的浮動面板工具,兩種:
 * 1. 基底(env-tabs)的一個分頁改成浮在上面的面板,例如終端機(`pane` 是基底的分頁代號)。
 * 2. 獨立的工具演員(寫了 `actor`):面板裡掛另一位演員(例如 VS Code 風格的 editor),基底可以是任何演員(包括瀏覽器);`pane` 只是工具的代號,`props` 是那位演員的登場設定。
 * when:輪到用它的時候(圖示呼吸)。show:CSS 選擇器,基底畫面看得到才顯示這個工具(圖示與面板);沒寫就一直顯示。panelShow:CSS 選擇器,基底畫面看得到,面板才畫出來(圖示照 show);沒寫就跟 show 一樣。
 * sync:(只有獨立工具)基底做了某個動作時,這個工具同步做的動作 { 基底動作名稱: 工具演員的動作 };時間跟基底那一步一樣長。
 *       值也可以是清單 [{ when?, is?, step }]:when 是基底做完那一步之後的狀態欄位({ "mode": "frame", "framed": 2 }),全部相等才算;is 是基底那一步的值(例如 click 的選擇器,寫清單 = 其中任一個),相等才算;清單裡第一個符合的 step 生效(沒有符合的就不動)。
 */
export type Tool = { pane: string; label: string; /** 一開始就停靠在基底展示區並開著(常駐;AI 面板打開時共存,不收起它) */ dock?: boolean; icon?: 'terminal' | 'code' | 'devtools' | 'folder'; when?: string; show?: string; panelShow?: string; actor?: string; props?: Record<string, unknown>; sync?: Record<string, SyncRule> }
/** is:基底那一步的值(例如 click 的選擇器)等於它(寫清單 = 其中任一個)才算,給「基底點了哪個元素,工具就選到哪個節點」用 */
export type SyncRule = Step | { when?: Record<string, unknown>; is?: unknown; step: Step }[]

/** 基底上的哪個互動打開 AI:on 是 CSS 選擇器(含網頁裡的元素),target 是基底演員的目標名稱;沒寫 ask 只打開 */
export type Trigger = { on?: string; target?: string; ask?: string }

export interface AiFloatProps {
  /** 基底演員與它的 props;沒寫(或沒寫 actor)就用 mac-screen(擬真的 macOS 桌面),props 照樣交給它 */
  base?: { actor?: string; props?: Record<string, unknown> }
  /** button 是浮動按鈕的字,其他是 claude-desktop 的 props(title、folder、branch、mode、model、dark…;固定 look: card,不支援 try) */
  ai?: Omit<ClaudeProps, 'look' | 'try'> & { button?: string; /** 具名的外觀:{ 名稱: 覆蓋 ai 的 props },腳本用 aiLook 切換 */ looks?: Record<string, Omit<ClaudeProps, 'look' | 'try'>> }
  asks?: Record<string, Ask>
  triggers?: Trigger[]
  tools?: Tool[]
  /** 'used' = 浮動工具列等 AI 面板打開過或有獨立工具開著才出現(預設一直都在) */
  toolbar?: 'used'
  /** 面板的水平位置:right(預設)= 靠右浮在工具列旁;center = 水平置中(工具列仍在右側安全區,面板寬度扣掉兩側工具列的位置,不與它重疊)。窄畫面(底部抽屜)不受影響 */
  place?: 'right' | 'center'
  /** 面板左側顯示 claude-desktop 的 session 側欄(外觀同舊版視窗):true = 用 ai.title(目前的 session)加 ai.sessions;字串陣列 = 其他 session 的名稱(同 ai.sessions)。點選不切換(教學用),寬度不夠(面板所在區域不到 760px)或手機窄版時不顯示 */
  sessions?: boolean | string[]
}

/** 基底演過的一步 */
export type Entry = { kind: string; step: Step; prev: unknown; state: unknown; dur: number }
/** 獨立工具演過的一步:ref 是它跟著基底紀錄的哪一筆(sync),null 是工具自己的動作 */
export type ToolEntry = Entry & { ref: number | null }
export type ToolRun = { actor: string; props: Record<string, unknown>; start: unknown; sync: Record<string, SyncRule>; log: ToolEntry[] }
export interface AiFloatState {
  base: { actor: string; props: Record<string, unknown>; start: unknown; log: Entry[] }
  asks: Record<string, Ask>
  open: boolean
  /** 已帶入、還沒送出的提示詞代號 */
  pending: string | null
  chat: ClaudeStep[]
  sent: string[]
  /** 回覆完、有結果可以送回基底的代號 */
  ready: string | null
  applied: string[]
  /** 按收合時基底演到第幾步 */
  closedAt: number | null
  /** 最後一個動作從哪裡開始新增(畫進場動畫用);lead 是送出前輸入框怎麼帶入提示詞 */
  from: { chat: number; log: number; open: boolean; lead?: Lead; /** 這一步之前開著的獨立工具 */ panel: string | null; /** 這一步是工具自己的動作:哪個工具、從它紀錄的第幾筆開始 */ tool: { id: string; at: number } | null; /** 這一步是停靠或放開:哪個工具、動畫多久、有沒有動畫(面板原本沒開就直接是目標狀態) */ dock?: { id: string; ms: number; animate: boolean }; /** 這一步的種類:chat = AI 自己的聊天動作、work = 基底或工具在演;prevCat 是上一步的(手機版 AI 面板自動滑出滑回用,見 awayAt) */ cat?: 'chat' | 'work'; prevCat?: 'chat' | 'work' }
  /** 最後一個基底動作是學員自己點的(它引出的 base:ask 直接送出) */
  byLearner?: boolean
  /** 學員送出的那一輪:代號,和停在確認卡時還沒演的回覆 */
  flow: string | null
  queue: ClaudeStep[]
  /** 浮動工具的分頁代號,和它們都收起時基底停在哪一頁 */
  float: { panes: string[]; home: string }
  /** 獨立工具(tools[].actor):各自的狀態與演過的紀錄;panel 是現在開著的那一個 */
  tools: Record<string, ToolRun>
  panel: string | null
  /** 停靠在基底展示區的獨立工具(其餘是浮動);停靠是工具自己的狀態,面板收起、換成別的面板時仍記得 */
  docked: string[]
  /** 目前的 AI 介面外觀名稱(null = ai 本身的設定);可用的名稱(ai.looks 的鍵) */
  look: string | null
  looks: string[]
  /** 腳本用 asksOn 指定的「現在可以列出的建議提問」(null = 沒指定,全部照原本的規則) */
  offer: string[] | null
}
/** type:腳本播放,逐字打;auto:學員點的,整段直接帶入、自己送出;ready:輸入框裡已經有了 */
export type Lead = 'type' | 'auto' | 'ready'

export const KINDS = ['base', 'ai', 'aiOpen', 'aiClose', 'aiSend', 'aiApply', 'aiChoose', 'aiLook', 'tool', 'toolOpen', 'toolClose', 'toolDock', 'toolFloat', 'asksOn'] as const
export type Kind = (typeof KINDS)[number]

/** 一則回覆和下一則之間的停頓 */
const GAP = 300
/** 開關面板 */
export const TOGGLE_MS = 400
/** 面板打開的淡入(毫秒):桌機、手機同一套 */
export const ENTER_MS = 260
/** 面板收起(aiClose、aiApply、換基底顯示)往右側滑出並淡出的時間(毫秒):桌機、手機同一套,不讀版面 */
export const EXIT_MS = 280

/**
 * AI 面板的開關姿態(純函式,seek 到哪一格都由 local 決定,不用 CSS transition)。shown 是不透明度(0 = 已 hidden)。
 * 桌機(narrow = false):淡入、淡出,同時 translateY 2em(ENTER_MS、inOutCubic)——與改動前完全相同。
 * 手機窄版(narrow = true):打開同上;收起改為 easeIn 往右滑出(slide 0–1,= 面板寬的 110%)並淡出(EXIT_MS)。
 * local 是這一步已經過的毫秒;null(或這一步沒有開關)就是目前狀態的終點
 */
export function panelPose(open: boolean, wasOpen: boolean, local: number | null, narrow = false): { shown: number; lift: number; slide: number } {
  if (local === null || open === wasOpen) return { shown: open ? 1 : 0, lift: 0, slide: 0 }
  if (!open && narrow) {
    const p = kit.ease.inCubic(kit.clamp(local / EXIT_MS))
    return { shown: 1 - p, lift: 0, slide: p }
  }
  const t = kit.ease.inOutCubic(kit.clamp(local / ENTER_MS))
  return open ? { shown: t, lift: (1 - t) * 2, slide: 0 } : { shown: 1 - t, lift: t * 2, slide: 0 }
}

/**
 * 手機窄版:AI 面板開著時,由「最近一步的種類」決定在前或退到右側(0 = 在前、1 = 完全退開);桌機一律 0。
 * 規則:最近一步是 AI 的聊天(ai、aiOpen、aiSend、aiChoose、aiLook)→ 在前;是工具或基底在演(tool、toolDock、toolFloat、toolOpen、base…)→ 退開。
 * 連續同類的步驟之間不重複動畫(只有種類換的那一步演滑出/滑回);動畫在該步的開頭,長度 min(EXIT_MS/ENTER_MS, 步驟長度)。
 * 不讀版面:narrow 由呼叫端傳入,時間表(durationOf)完全不看它
 */
export function awayAt(narrow: boolean, st: AiFloatState, local: number | null, dur: number): number {
  if (!narrow || !st.open) return 0
  const away = st.from.cat === 'work'
  const wasAway = st.from.open && st.from.prevCat === 'work'
  if (local === null || !st.from.open || away === wasAway) return away ? 1 : 0
  const t = kit.clamp(local / Math.max(1, Math.min(away ? EXIT_MS : ENTER_MS, dur)))
  return away ? kit.ease.inCubic(t) : 1 - kit.ease.outCubic(t)
}
/** 送出鈕按下的效果 */
export const PRESS_MS = 350
/** 送出前停一下:學員點的要看得到帶入了什麼 */
const HOLD: Record<'auto' | 'ready', number> = { auto: 550, ready: 150 }
/** 腳本播放時把提示詞打完要多久(和 claude-desktop 打字一樣快) */
export const typeMs = (prompt: string): number => Math.max(1, chatStepMs({ user: prompt } as ClaudeStep) - 450)
const REPLY_KINDS: readonly string[] = ['thinking', 'say', 'tool', 'edit', 'todos', 'ask', 'choose', 'mode']

const fail = (m: string): never => {
  throw new Error(`ai-float:${m}`)
}
/** 沒指定基底時的預設:擬真的 macOS 桌面 */
export const DEFAULT_BASE = 'mac-screen'
/** 腳本的基底:沒寫 base 或沒寫 base.actor 就是 mac-screen */
export const baseOf = (props: Pick<AiFloatProps, 'base'>): { actor: string; props?: Record<string, unknown> } => ({ ...props.base, actor: props.base?.actor || DEFAULT_BASE })
export function baseDef(name: string): AnyActor {
  return (Object.hasOwn(ACTORS, name) && ACTORS[name]) || fail(`找不到基底演員「${name}」(還沒載入或名稱打錯)`)
}
const baseKind = (def: AnyActor, step: Step): string => def.kinds.find((k) => k in step) ?? fail(`基底演員「${def.name}」沒有這個動作:${JSON.stringify(step).slice(0, 80)}`)
export const toolDef = (name: string): AnyActor => (Object.hasOwn(ACTORS, name) && ACTORS[name]) || fail(`找不到工具演員「${name}」(還沒載入或名稱打錯)`)

/** { "工具代號": 工具演員的動作 } 拆成代號與動作(只能一個鍵) */
function toolOf(v: unknown, where: string): [string, Step] {
  const entries = typeof v === 'object' && v ? Object.entries(v) : []
  if (entries.length !== 1 || typeof entries[0][1] !== 'object' || !entries[0][1]) fail(`${where}:tool 要寫成 { "工具代號": 工具演員的動作 }`)
  return entries[0] as [string, Step]
}

export function initState(props: AiFloatProps): AiFloatState {
  if (props.place !== undefined && props.place !== 'right' && props.place !== 'center') fail('props.place 要寫 "right" 或 "center"')
  if (props.sessions !== undefined && typeof props.sessions !== 'boolean' && !(Array.isArray(props.sessions) && props.sessions.every((n) => typeof n === 'string' && n))) fail('props.sessions 要寫 true、false 或 session 名稱的字串陣列')
  const baseSpec = baseOf(props)
  const def = baseDef(baseSpec.actor)
  const asks = props.asks ?? {}
  for (const [id, a] of Object.entries(asks)) {
    if (!a.prompt) fail(`asks.${id} 缺 prompt`)
    for (const r of a.reply ?? []) if (!REPLY_KINDS.includes(chatKindOf(r) ?? '')) fail(`asks.${id}.reply 只能是 ${REPLY_KINDS.join('、')}`)
    if (a.look !== undefined && !Object.hasOwn(props.ai?.looks ?? {}, a.look)) fail(`asks.${id}.look「${a.look}」不在 ai.looks 裡`)
    if (a.autoApply && !a.result?.length) fail(`asks.${id}.autoApply 要有 result`)
  }
  for (const t of props.triggers ?? []) {
    if (!t.on && !t.target) fail('triggers 每一筆要寫 on 或 target')
    if (t.ask !== undefined && !Object.hasOwn(asks, t.ask)) fail(`triggers 指到不存在的 ask「${t.ask}」`)
  }
  const baseProps = baseSpec.props ?? {}
  // 基底分頁改成的浮動面板(沒寫 actor)與獨立工具(寫了 actor)
  const panes = (props.tools ?? []).filter((t) => !t.actor).map((t) => t.pane)
  const tabs = panes.length ? ((baseProps.tabs as { id: string }[] | undefined) ?? fail('tools 只能用在 env-tabs 基底')) : []
  const tools: Record<string, ToolRun> = {}
  for (const t of props.tools ?? []) {
    if (!t.pane || !t.label) fail('tools 每一筆要寫 pane(代號)和 label')
    if (Object.hasOwn(tools, t.pane) || (props.tools ?? []).filter((x) => x.pane === t.pane).length > 1) fail(`tools 的代號「${t.pane}」重複`)
    if (!t.actor) {
      if (!tabs.some((x) => x.id === t.pane)) fail(`tools:基底沒有分頁「${t.pane}」或沒寫 label`)
      continue
    }
    if (t.dock !== undefined && typeof t.dock !== 'boolean') fail(`tools「${t.pane}」dock 要寫 true 或 false`)
    const def_ = toolDef(t.actor)
    const toolProps = t.props ?? {}
    for (const [kind, rule] of Object.entries(t.sync ?? {})) {
      if (!def.kinds.includes(kind)) fail(`tools「${t.pane}」sync 的「${kind}」不是基底的動作`)
      for (const r of Array.isArray(rule) ? rule : [{ step: rule }]) baseKind(def_, r.step)
    }
    tools[t.pane] = { actor: def_.name, props: toolProps, start: def_.init?.(toolProps), sync: t.sync ?? {}, log: [] }
  }
  const initialDocked = (props.tools ?? []).filter((t) => t.actor && t.dock).map((t) => t.pane)
  if (initialDocked.length > 1) fail('tools 一開始停靠的工具(dock: true)最多一個')
  // 提示詞的結果:基底自己的動作,或 { tool: { 工具代號: 工具演員的動作 } }
  for (const [id, a] of Object.entries(asks)) {
    for (const r of a.result ?? []) {
      if (!('tool' in r)) baseKind(def, r)
      else {
        const [pane, inner] = toolOf(r.tool, `asks.${id}.result`)
        if (!Object.hasOwn(tools, pane)) fail(`asks.${id}.result 的工具「${pane}」不是 tools 裡有 actor 的工具`)
        baseKind(toolDef(tools[pane].actor), inner)
      }
    }
  }
  const home = tabs.find((x) => !panes.includes(x.id))?.id ?? (panes.length ? fail('tools 之外要留一個分頁當基底') : '')
  return {
    base: { actor: def.name, props: baseProps, start: def.init?.(baseProps), log: [] },
    asks,
    open: false,
    pending: null,
    chat: [],
    sent: [],
    ready: null,
    applied: [],
    closedAt: null,
    from: { chat: 0, log: 0, open: false, panel: null, tool: null },
    flow: null,
    queue: [],
    float: { panes, home },
    tools,
    panel: initialDocked[0] ?? null,
    docked: initialDocked,

    look: null,
    looks: Object.keys(props.ai?.looks ?? {}),
    offer: null,
  }
}

export const chatKindOf = (s: ClaudeStep): (typeof claudeDesktop.kinds)[number] | undefined => claudeDesktop.kinds.find((k) => k in s)
/** 一則對話要演多久 */
export const chatStepMs = (s: ClaudeStep): number => s.ms ?? claudeDesktop.duration(chatKindOf(s)!, s, {}, undefined)

export const baseState = (st: AiFloatState): unknown => st.base.log.at(-1)?.state ?? st.base.start

function runBase(st: AiFloatState, steps: Step[]): Entry[] {
  const def = baseDef(st.base.actor)
  let prev = baseState(st)
  return steps.map((step) => {
    const kind = baseKind(def, step)
    const dur = typeof step.ms === 'number' ? step.ms : def.duration(kind, step, st.base.props, prev)
    const state = def.apply ? def.apply(prev, kind, step) : undefined
    const entry = { kind, step, prev, state, dur }
    prev = state
    return entry
  })
}

/** true 代表「現在那一個」,字串是指定代號 */
function askId(st: AiFloatState, value: unknown, current: string | null, what: string): string {
  const id = value === true ? current : value
  if (typeof id !== 'string' || !Object.hasOwn(st.asks, id)) fail(`${what}:${id === null ? '目前沒有可用的提示詞' : `沒有 ask「${String(id)}」`}`)
  return id as string
}

/** 步驟直接帶提示詞內容的,先登記成一個代號 */
function register(st: AiFloatState, step: Step, kind: Kind): [AiFloatState, Step] {
  const v = step[kind]
  if ((kind !== 'aiOpen' && kind !== 'aiSend') || typeof v !== 'object' || !v) return [st, step]
  const { key, ...ask } = v as InlineAsk
  if (!key || !ask.prompt) fail(`${kind} 帶內容時要有 key 和 prompt`)
  return [{ ...st, asks: { ...st.asks, [key]: ask } }, { ...step, [kind]: key }]
}

/** 停在確認卡、等學員按 */
export const asking = (st: AiFloatState): boolean => {
  const last = st.chat.at(-1) as { ask?: string; select?: number } | undefined
  return !!last && 'ask' in last && last.select === undefined
}

/** 回覆演到下一張確認卡為止(含),其餘留著 */
function untilAsk(steps: ClaudeStep[]): [ClaudeStep[], ClaudeStep[]] {
  const at = steps.findIndex((s) => 'ask' in s)
  return at < 0 ? [steps, []] : [steps.slice(0, at + 1), steps.slice(at + 1)]
}

/** 現在打開著哪一個浮動工具(沒有是 null) */
export const openTool = (st: AiFloatState): string | null => {
  const pane = (baseState(st) as { pane?: string } | undefined)?.pane
  return pane && st.float.panes.includes(pane) ? pane : null
}

/** 獨立工具演一組動作(ref:跟著基底紀錄的哪一筆;null 是工具自己的動作) */
function runTool(st: AiFloatState, id: string, steps: Step[], ref: number | null): AiFloatState {
  const run = st.tools[id] ?? fail(`沒有獨立工具「${id}」(tools 要寫 actor)`)
  const def = toolDef(run.actor)
  let prev = run.log.at(-1)?.state ?? run.start
  const entries = steps.map((step): ToolEntry => {
    const kind = baseKind(def, step)
    const dur = typeof step.ms === 'number' ? step.ms : def.duration(kind, step, run.props, prev)
    const state = def.apply ? def.apply(prev, kind, step) : undefined
    const entry = { kind, step, prev, state, dur, ref }
    prev = state
    return entry
  })
  return { ...st, tools: { ...st.tools, [id]: { ...run, log: [...run.log, ...entries] } } }
}

/** 基底演了這幾筆(從紀錄第 at 筆起):有同步的工具就跟著演,時間和基底那一筆一樣長;工具的狀態有變就把它的面板打開 */
function syncTools(st: AiFloatState, entries: Entry[], at: number): AiFloatState {
  let out = st
  entries.forEach((e, i) => {
    for (const [id, run] of Object.entries(st.tools)) {
      const rule = run.sync[e.kind]
      if (!rule) continue
      // 清單:依基底這一步做完的狀態挑第一個符合 when 的
      const st_ = e.state as Record<string, unknown> | undefined
      const val = (e.step as Record<string, unknown>)[e.kind]
      const isOk = (is: unknown): boolean => is === undefined || (Array.isArray(is) ? is.includes(val) : is === val)
      const step = Array.isArray(rule) ? rule.find((r) => isOk(r.is) && Object.entries(r.when ?? {}).every(([k, v]) => st_?.[k] === v))?.step : rule
      if (!step) continue
      out = runTool(out, id, [{ ...step, ms: e.dur }], at + i)
      const last = out.tools[id].log.at(-1)!
      if (last.state !== last.prev) out = { ...out, open: false, panel: id }
    }
  })
  return out
}

/** 這個工具的面板開著而且停靠在基底裡(工具列圖示用顏色標示、不可點) */
export const toolDocked = (st: Pick<AiFloatState, 'panel' | 'docked'>, pane: string): boolean => st.panel === pane && st.docked.includes(pane)

const toolId = (st: AiFloatState, v: unknown, what: string): string => (typeof v === 'string' && Object.hasOwn(st.tools, v) ? v : fail(`${what}:要寫獨立工具的代號(有:${Object.keys(st.tools).join('、') || '沒有'})`))

/** 換 AI 介面外觀:就是換一個新的介面,對話從空白開始(之前問過的不帶過去) */
function switchLook(st: AiFloatState, look: string): AiFloatState {
  if (!st.looks.includes(look)) fail(`外觀「${look}」不在 ai.looks 裡(有:${st.looks.join('、') || '沒有'})`)
  return { ...st, look, chat: [], pending: null, ready: null, flow: null, queue: [], from: { ...st.from, chat: 0 } }
}

const CHAT_KINDS: readonly string[] = ['ai', 'aiOpen', 'aiSend', 'aiChoose', 'aiLook', 'aiClose']
/** 這一步演的是 AI 的聊天(面板在前),還是基底、工具在演(手機版面板退到右側) */
export const catOf = (kind: string): 'chat' | 'work' => (CHAT_KINDS.includes(kind) ? 'chat' : 'work')

export function applyStep(prev: AiFloatState, kind: Kind, raw: Step): AiFloatState {
  // { "asksOn": [代號…] | null }:換「現在可以列出的建議提問」(跟著課程段落);不動畫面,其他狀態原封不動
  if (kind === 'asksOn') {
    const v = raw.asksOn
    if (v !== null && !(Array.isArray(v) && v.every((id) => typeof id === 'string' && Object.hasOwn(prev.asks, id)))) fail(`asksOn 要寫 asks 裡有的代號清單,或 null(有:${Object.keys(prev.asks).join('、')})`)
    return { ...prev, offer: v as string[] | null }
  }
  const st = applyCore(prev, kind, raw)
  return { ...st, from: { ...st.from, cat: catOf(kind), prevCat: prev.from.cat } }
}

function applyCore(prev: AiFloatState, kind: Kind, raw: Step): AiFloatState {
  let [st, step] = register(prev, raw, kind)
  // 提示詞指定了外觀:先換過去(帶入、送出同一句時只換一次)
  if ((kind === 'aiOpen' || kind === 'aiSend') && typeof step[kind] === 'string') {
    const look = st.asks[step[kind] as string]?.look
    if (look && look !== st.look) st = switchLook(st, look)
  }
  // AI 面板和工具面板(基底分頁、獨立工具)同時間只開一個
  if ((kind === 'ai' || kind === 'aiOpen' || kind === 'aiSend' || kind === 'aiChoose' || kind === 'toolOpen' || kind === 'tool' || kind === 'toolDock' || kind === 'toolFloat') && openTool(st)) st = { ...st, base: { ...st.base, log: [...st.base.log, ...runBase(st, [{ pane: st.float.home }])] } }
  if ((kind === 'ai' || kind === 'aiOpen' || kind === 'aiSend' || kind === 'aiChoose') && st.panel && !toolDocked(st, st.panel)) st = { ...st, panel: null }
  const next: AiFloatState = { ...st, from: { chat: st.chat.length, log: st.base.log.length, open: st.open, panel: st.panel, tool: null } }
  switch (kind) {
    case 'asksOn':
      return st
    case 'base': {
      const added = runBase(st, [step.base as Step])
      const after = syncTools({ ...next, byLearner: !!step.auto, base: { ...st.base, log: [...st.base.log, ...added] } }, added, st.base.log.length)
      return openTool(after) && !openTool(st) ? { ...after, open: false, panel: null } : after
    }
    case 'toolOpen':
      return { ...next, open: false, panel: toolId(st, step.toolOpen, 'toolOpen') }
    case 'toolClose':
      return { ...next, panel: null, docked: st.docked.filter((x) => x !== st.panel) }
    case 'toolDock':
    case 'toolFloat': {
      // { "toolDock": "<工具代號>", "ms"?: 毫秒 }:面板飛到基底的展示區;toolFloat 飛回浮動。面板原本沒開就直接以那個狀態打開
      const id = toolId(st, step[kind], kind)
      const ms = step.ms === undefined ? DOCK_MS : step.ms
      if (typeof ms !== 'number' || !(ms > 0)) fail(`${kind}:ms 要寫大於 0 的毫秒數`)
      const on = kind === 'toolDock'
      const was = st.docked.includes(id)
      return { ...next, open: false, panel: id, docked: on ? (was ? st.docked : [...st.docked, id]) : st.docked.filter((x) => x !== id), from: { ...next.from, dock: { id, ms: ms as number, animate: st.panel === id && on !== was } } }
    }
    case 'tool': {
      // { "tool": { "<工具代號>": <工具演員的動作> } }
      const [id, inner] = toolOf(step.tool, 'tool')
      toolId(st, id, 'tool')
      return { ...runTool(next, id, [inner], null), open: toolDocked(st, id) ? st.open : false, panel: id, from: { ...next.from, tool: { id, at: st.tools[id].log.length } } }
    }
    case 'ai': {
      // 腳本直接寫發話(ai 的 user)講過的:AI 開始回了就算問過
      const said = (st.chat.at(-1) as { user?: string } | undefined)?.user
      const id = said && !('user' in (step.ai as object)) ? Object.keys(st.asks).find((k) => st.asks[k].prompt === said && !st.sent.includes(k)) : undefined
      return { ...next, open: true, chat: [...st.chat, step.ai as ClaudeStep], sent: id ? [...st.sent, id] : st.sent }
    }
    case 'aiOpen': {
      const pending = step.aiOpen === true ? st.pending : askId(st, step.aiOpen, null, 'aiOpen')
      return { ...next, open: true, pending, from: { ...next.from, lead: pending === st.pending ? 'ready' : 'type' } }
    }
    case 'aiLook': {
      const look = step.aiLook
      if (typeof look !== 'string' || !st.looks.includes(look)) fail(`aiLook 要寫 ai.looks 裡有的外觀名稱(有:${st.looks.join('、') || '沒有'})`)
      return { ...switchLook(next, look as string) }
    }
    case 'aiClose':
      return { ...next, open: false, closedAt: st.base.log.length }
    case 'aiSend': {
      const id = askId(st, step.aiSend, st.pending, 'aiSend')
      const ask = st.asks[id]
      // 學員送出的:確認卡不自動選,停著等他按
      const all = ask.reply ?? []
      const [reply, queue] = step.auto
        ? untilAsk(all.map((r) => {
            if (!('ask' in r)) return r
            const card = { ...r } as ClaudeStep & { select?: number }
            delete card.select
            return card as ClaudeStep
          }))
        : [all, []]
      // 互動模式在示範剛送出同一句時接手:那一則收回,由學員這一次送
      const repeat = step.auto && (st.chat.at(-1) as { user?: string } | undefined)?.user === ask.prompt
      const before = repeat ? st.chat.slice(0, -1) : st.chat
      return {
        ...next,
        from: { ...next.from, chat: before.length, lead: step.auto ? 'auto' : st.pending === id ? 'ready' : 'type' },
        open: true,
        pending: null,
        chat: [...before, { user: ask.prompt } as ClaudeStep, ...reply],
        sent: [...st.sent, id],
        ready: ask.result?.length && !ask.autoApply && !st.applied.includes(id) ? id : st.ready,
        flow: step.auto ? id : null,
        queue,
      }
    }
    case 'aiChoose': {
      if (!asking(st)) fail('aiChoose:現在沒有等著按的確認卡')
      const n = Number(step.aiChoose)
      const chat = [...st.chat, { choose: n } as ClaudeStep]
      // 拒絕:這一輪到此為止,同一句可以再交代一次
      if (n === 0) {
        const denied = (st.chat.at(-1) as { denied?: string }).denied
        return { ...next, chat: denied ? [...chat, { say: denied } as ClaudeStep] : chat, sent: st.sent.filter((x) => x !== st.flow), ready: null, flow: null, queue: [] }
      }
      const [reply, queue] = untilAsk(st.queue)
      return { ...next, chat: [...chat, ...reply], queue }
    }
    case 'aiApply': {
      const id = askId(st, step.aiApply, st.ready, 'aiApply')
      const result = st.asks[id].result
      if (!result?.length) fail(`aiApply:ask「${id}」沒有 result`)
      if (!st.sent.includes(id)) fail(`aiApply:ask「${id}」還沒送出,沒有結果可以套用`)
      if (st.applied.includes(id) && !st.asks[id].autoApply) fail(`aiApply:ask「${id}」的結果已經套用過`)
      // 結果裡基底的動作接在基底的紀錄後面;工具的動作(tool)演在那個工具上,套用完那個工具的面板打開
      let out: AiFloatState = { ...next, open: false, ready: st.ready === id ? null : st.ready, applied: st.applied.includes(id) ? st.applied : [...st.applied, id] }
      const added: Entry[] = []
      let shown: { id: string; at: number } | null = null
      for (const r of result!) {
        if ('tool' in r) {
          const [pane, inner] = toolOf(r.tool, 'aiApply')
          toolId(st, pane, 'aiApply')
          shown ??= { id: pane, at: out.tools[pane].log.length }
          out = runTool(out, pane, [inner], null)
        } else {
          const more = runBase({ ...out, base: { ...st.base, log: [...st.base.log, ...added] } }, [r])
          added.push(...more)
        }
      }
      out = syncTools({ ...out, base: { ...st.base, log: [...st.base.log, ...added] } }, added, st.base.log.length)
      return shown ? { ...out, panel: shown.id, from: { ...out.from, tool: shown } } : out
    }
  }
}

export function durationOf(kind: Kind, step: Step, props: AiFloatProps, prev: AiFloatState | undefined): number {
  const st = prev ?? initState(props)
  if (kind === 'aiClose' || kind === 'toolOpen' || kind === 'toolClose') return TOGGLE_MS
  if (kind === 'asksOn') return 1
  if (kind === 'ai') return chatStepMs(step.ai as ClaudeStep)
  const after = applyStep(st, kind, step)
  if (kind === 'tool') return Math.max(1, after.tools[after.panel!].log.at(-1)!.dur)
  if (kind === 'toolDock' || kind === 'toolFloat') return after.from.dock!.ms
  if (kind === 'aiChoose') return after.chat.slice(after.from.chat).reduce((n, s) => n + chatStepMs(s) + GAP, 0)
  if (kind === 'aiOpen') return TOGGLE_MS + (after.from.lead === 'type' ? typeMs(after.asks[after.pending!].prompt) : 0)
  if (kind === 'aiSend') return sendTimes(after).total
  // 工具自己的動作(aiApply 結果裡的 tool)也算進去
  const own = after.from.tool ? after.tools[after.from.tool.id].log.slice(after.from.tool.at).reduce((n, e) => n + (e.ref === null ? e.dur : 0), 0) : 0
  return Math.max(1, after.base.log.slice(after.from.log).reduce((n, e) => n + e.dur, 0) + own)
}

/** aiSend 的時間表:帶入提示詞(lead)→ 按下送出 → 訊息出現 → 一則一則回覆 */
function sendTimes(st: AiFloatState): { lead: number; total: number } {
  const [user, ...reply] = st.chat.slice(st.from.chat)
  const mode = st.from.lead ?? 'type'
  const lead = mode === 'type' ? typeMs((user as { user: string }).user) : HOLD[mode]
  return { lead, total: lead + PRESS_MS + GAP + reply.reduce((n, s) => n + chatStepMs(s) + GAP, 0) }
}

/** 打到第 t 毫秒時看得到的字 */
export const typedPart = (prompt: string, t: number): string => {
  const chars = [...prompt]
  return chars.slice(0, Math.ceil(chars.length * kit.clamp(t / typeMs(prompt)))).join('')
}

/** aiSend 演到進度 p:輸入框裡的字(null 是已送出)、送出鈕按到哪(0–1)、看得到的對話 */
export function sendAt(st: AiFloatState, p: number): { composer: string | null; press: number | null; chat: ClaudeStep[]; p: number } {
  const before = st.chat.slice(0, st.from.chat)
  const [user, ...reply] = st.chat.slice(st.from.chat)
  const prompt = (user as { user: string }).user
  const { lead, total } = sendTimes(st)
  let t = p * total
  if (t < lead + PRESS_MS) {
    const composer = st.from.lead === 'type' ? typedPart(prompt, t) : prompt
    return { composer, press: t < lead ? null : (t - lead) / PRESS_MS, chat: before, p: 1 }
  }
  t -= lead + PRESS_MS + GAP
  if (t < 0 || !reply.length) return { composer: null, press: null, chat: [...before, user], p: 1 }
  let i = 0
  while (i < reply.length - 1 && t >= chatStepMs(reply[i]) + GAP) t -= chatStepMs(reply[i++]) + GAP
  return { composer: null, press: null, chat: [...before, user, ...reply.slice(0, i + 1)], p: kit.clamp(t / chatStepMs(reply[i])) }
}

/** 這一步演到進度 p 時,看得到的對話,以及最後一則演到哪 */
export function chatAt(st: AiFloatState, p: number | null): { chat: ClaudeStep[]; p: number } {
  if (p === null || st.chat.length === st.from.chat) return { chat: st.chat, p: 1 }
  const added = st.chat.slice(st.from.chat)
  let t = p * added.reduce((n, s) => n + chatStepMs(s) + (added.length > 1 ? GAP : 0), 0)
  let i = 0
  while (i < added.length - 1 && t >= chatStepMs(added[i]) + GAP) t -= chatStepMs(added[i++]) + GAP
  return { chat: st.chat.slice(0, st.from.chat + i + 1), p: kit.clamp(t / chatStepMs(added[i])) }
}

/** 這一步演到進度 p 時,交給基底演員的那一格(事件與狀態) */
export function baseFrameAt(st: AiFloatState, p: number | null, ms: number): { events: ActorEvent[]; view: { state: unknown; prev: unknown; ev: ActorEvent | null } | null; /** 演到基底紀錄的哪一筆(-1 還沒有)、那一筆演到哪(0–1) */ last: number; q: number } {
  const { log, start } = st.base
  let last = log.length - 1
  let q = 1
  if (p !== null && log.length > st.from.log) {
    const added = log.slice(st.from.log)
    let t = p * added.reduce((n, e) => n + e.dur, 0)
    let i = 0
    while (i < added.length - 1 && t >= added[i].dur) t -= added[i++].dur
    last = st.from.log + i
    q = kit.clamp(t / (added[i].dur || 1))
  }
  const events: ActorEvent[] = log.slice(0, last + 1).map((e, i) => {
    const k = i === last ? q : 1
    return { kind: e.kind, step: e.step, start: ms - k * e.dur, dur: e.dur, local: k * e.dur, p: k }
  })
  if (start === undefined) return { events, view: null, last, q }
  const cur = log[last]
  return { events, view: cur ? { state: cur.state, prev: cur.prev, ev: q < 1 ? events[last] : null } : { state: start, prev: start, ev: null }, last, q }
}

/**
 * 這一步演到進度 p 時,交給獨立工具演員的那一格(事件與狀態)。
 * 跟著基底的紀錄(sync)照基底演到哪一筆、那一筆演到 base.q 算;工具自己的動作(kind 是 tool)照 p 算。
 */
export function toolFrameAt(st: AiFloatState, id: string, own: number | null, base: { last: number; q: number }, ms: number): { events: ActorEvent[]; view: { state: unknown; prev: unknown; ev: ActorEvent | null } | null } {
  const run = st.tools[id]
  const from = st.from.tool?.id === id ? st.from.tool.at : null
  const items = run.log.flatMap((e, i) => {
    let k = 1
    if (e.ref !== null) {
      if (e.ref > base.last) return []
      if (e.ref === base.last) k = base.q
    } else if (own !== null && from !== null && i >= from) k = own
    return [{ e, k }]
  })
  const events: ActorEvent[] = items.map(({ e, k }) => ({ kind: e.kind, step: e.step, start: ms - k * e.dur, dur: e.dur, local: k * e.dur, p: k }))
  if (run.start === undefined) return { events, view: null }
  const cur = items.at(-1)
  return { events, view: cur ? { state: cur.e.state, prev: cur.e.prev, ev: cur.k < 1 ? events.at(-1)! : null } : { state: run.start, prev: run.start, ev: null } }
}

/** 底部抽屜的寬度門檻:和 actor.css 的 `@container (max-width: 640px)` 同一個數字(容器是 .af-wrap) */
export const DRAWER_MAX_WIDTH = 640

/** 腳本有沒有用到聊天模式(ai.chat 或任何一個 ai.looks 有 chat):沒用到就不注入 chatMode 事件,claude-desktop 維持原本的分頁與模式 */
export const usesChatMode = (ai: { chat?: boolean; looks?: Record<string, { chat?: boolean } | undefined> } | undefined): boolean =>
  !!ai?.chat || Object.values(ai?.looks ?? {}).some((l) => !!l?.chat)
