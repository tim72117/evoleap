// ai-float 的狀態規則(純函式,README「浮動 AI(ai-float)」)。基底是任何一位已載入的演員,這裡只透過它的 init / apply / duration 操作。
import { ACTORS } from '../index'
import { kit } from '../../kit'
import type { ActorEvent, AnyActor } from '../../types'
import claudeDesktop, { type ClaudeProps, type ClaudeStep } from '../claude-desktop/actor'

export type Step = Record<string, unknown>

export interface Ask {
  /** 帶進 AI 介面的提示詞 */
  prompt: string
  /** 建議選項上的短字,沒寫就用 prompt */
  label?: string
  /** AI 的回覆:claude-desktop 的 thinking、say、tool、edit、todos、ask(要寫 select)、choose、mode */
  reply?: ClaudeStep[]
  /** 送回基底的動作(基底演員自己的動作) */
  result?: Step[]
  /** 送回按鈕上的字 */
  resultLabel?: string
  /** 建議提問什麼時候列出:基底畫面上看得到這個 CSS 選擇器才列;沒寫就照基底的觸發點自動判斷 */
  when?: string
  /** 學員做完這一輪(回覆走完、確認卡都按過)時發的互動模式代號(bw:cue),例如 "end" */
  cue?: string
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
export const unsent = (st: AiFloatState): string[] => Object.keys(st.asks).filter((id) => !id.includes('@') && !st.sent.some((k) => k === id || k.startsWith(`${id}@`)))

/** 工具列上的浮動面板工具:基底(env-tabs)的一個分頁改成浮在上面的面板,例如終端機。when:輪到用它的時候(圖示呼吸) */
export type Tool = { pane: string; label: string; icon?: 'terminal'; when?: string }

/** 基底上的哪個互動打開 AI:on 是 CSS 選擇器(含網頁裡的元素),target 是基底演員的目標名稱;沒寫 ask 只打開 */
export type Trigger = { on?: string; target?: string; ask?: string }

export interface AiFloatProps {
  base: { actor: string; props?: Record<string, unknown> }
  /** button 是浮動按鈕的字,其他是 claude-desktop 的 props(title、folder、branch、mode、model、dark…;固定 look: card,不支援 try) */
  ai?: Omit<ClaudeProps, 'look' | 'try'> & { button?: string }
  asks?: Record<string, Ask>
  triggers?: Trigger[]
  tools?: Tool[]
  /** 'used' = 浮動工具列等 AI 面板打開過才出現(預設一直都在) */
  toolbar?: 'used'
}

/** 基底演過的一步 */
export type Entry = { kind: string; step: Step; prev: unknown; state: unknown; dur: number }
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
  from: { chat: number; log: number; open: boolean; lead?: Lead }
  /** 最後一個基底動作是學員自己點的(它引出的 base:ask 直接送出) */
  byLearner?: boolean
  /** 學員送出的那一輪:代號,和停在確認卡時還沒演的回覆 */
  flow: string | null
  queue: ClaudeStep[]
  /** 浮動工具的分頁代號,和它們都收起時基底停在哪一頁 */
  float: { panes: string[]; home: string }
}
/** type:腳本播放,逐字打;auto:學員點的,整段直接帶入、自己送出;ready:輸入框裡已經有了 */
export type Lead = 'type' | 'auto' | 'ready'

export const KINDS = ['base', 'ai', 'aiOpen', 'aiClose', 'aiSend', 'aiApply', 'aiChoose'] as const
export type Kind = (typeof KINDS)[number]

/** 一則回覆和下一則之間的停頓 */
const GAP = 300
/** 開關面板 */
export const TOGGLE_MS = 400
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
export function baseDef(name: string): AnyActor {
  return (Object.hasOwn(ACTORS, name) && ACTORS[name]) || fail(`找不到基底演員「${name}」(還沒載入或名稱打錯)`)
}
const baseKind = (def: AnyActor, step: Step): string => def.kinds.find((k) => k in step) ?? fail(`基底演員「${def.name}」沒有這個動作:${JSON.stringify(step).slice(0, 80)}`)

export function initState(props: AiFloatProps): AiFloatState {
  if (!props.base?.actor) fail('props.base.actor 要寫基底演員的名稱')
  const def = baseDef(props.base.actor)
  const asks = props.asks ?? {}
  for (const [id, a] of Object.entries(asks)) {
    if (!a.prompt) fail(`asks.${id} 缺 prompt`)
    for (const r of a.reply ?? []) if (!REPLY_KINDS.includes(chatKindOf(r) ?? '')) fail(`asks.${id}.reply 只能是 ${REPLY_KINDS.join('、')}`)
    for (const s of a.result ?? []) baseKind(def, s)
  }
  for (const t of props.triggers ?? []) {
    if (!t.on && !t.target) fail('triggers 每一筆要寫 on 或 target')
    if (t.ask !== undefined && !Object.hasOwn(asks, t.ask)) fail(`triggers 指到不存在的 ask「${t.ask}」`)
  }
  const baseProps = props.base.props ?? {}
  const panes = (props.tools ?? []).map((t) => t.pane)
  const tabs = panes.length ? ((baseProps.tabs as { id: string }[] | undefined) ?? fail('tools 只能用在 env-tabs 基底')) : []
  for (const t of props.tools ?? []) if (!t.label || !tabs.some((x) => x.id === t.pane)) fail(`tools:基底沒有分頁「${t.pane}」或沒寫 label`)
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
    from: { chat: 0, log: 0, open: false },
    flow: null,
    queue: [],
    float: { panes, home },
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

export function applyStep(prev: AiFloatState, kind: Kind, raw: Step): AiFloatState {
  let [st, step] = register(prev, raw, kind)
  // AI 面板和工具面板同時間只開一個
  if ((kind === 'ai' || kind === 'aiOpen' || kind === 'aiSend' || kind === 'aiChoose') && openTool(st)) st = { ...st, base: { ...st.base, log: [...st.base.log, ...runBase(st, [{ pane: st.float.home }])] } }
  const next: AiFloatState = { ...st, from: { chat: st.chat.length, log: st.base.log.length, open: st.open } }
  switch (kind) {
    case 'base': {
      const after = { ...next, byLearner: !!step.auto, base: { ...st.base, log: [...st.base.log, ...runBase(st, [step.base as Step])] } }
      return openTool(after) && !openTool(st) ? { ...after, open: false } : after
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
        ready: ask.result?.length && !st.applied.includes(id) ? id : st.ready,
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
      if (st.applied.includes(id)) fail(`aiApply:ask「${id}」的結果已經套用過`)
      return { ...next, open: false, ready: st.ready === id ? null : st.ready, applied: [...st.applied, id], base: { ...st.base, log: [...st.base.log, ...runBase(st, result!)] } }
    }
  }
}

export function durationOf(kind: Kind, step: Step, props: AiFloatProps, prev: AiFloatState | undefined): number {
  const st = prev ?? initState(props)
  if (kind === 'aiClose') return TOGGLE_MS
  if (kind === 'ai') return chatStepMs(step.ai as ClaudeStep)
  const after = applyStep(st, kind, step)
  if (kind === 'aiChoose') return after.chat.slice(after.from.chat).reduce((n, s) => n + chatStepMs(s) + GAP, 0)
  if (kind === 'aiOpen') return TOGGLE_MS + (after.from.lead === 'type' ? typeMs(after.asks[after.pending!].prompt) : 0)
  if (kind === 'aiSend') return sendTimes(after).total
  return Math.max(1, after.base.log.slice(after.from.log).reduce((n, e) => n + e.dur, 0))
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
export function baseFrameAt(st: AiFloatState, p: number | null, ms: number): { events: ActorEvent[]; view: { state: unknown; prev: unknown; ev: ActorEvent | null } | null } {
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
  if (start === undefined) return { events, view: null }
  const cur = log[last]
  return { events, view: cur ? { state: cur.state, prev: cur.prev, ev: q < 1 ? events[last] : null } : { state: start, prev: start, ev: null } }
}
