// ai-assistant 的狀態規則(純函式)。只管「AI 助手的流程」:提示詞、送出、回覆演到哪、確認卡、建議提問;
// 不認得基底、工具、工具列、版位(那些是舞台上別的演員與舞台自己的事),也不認得畫面長什麼樣(畫面是展示員,見 presenters.ts)。
// 設計見 ../../AI-ASSISTANT-DESIGN.md。
import { kit } from '../../kit'
import claudeDesktop, { type ClaudeStep } from '../claude-desktop/actor'
import { MEET_KINDS } from '../claude-desktop/meeting'
import type { DispatchOut } from '../../stageBridge'

export type Step = Record<string, unknown>
/** 回覆的共通詞彙(展示員要會演):thinking、say、tool、edit、todos、ask(要寫 select)、choose、mode。目前就是 claude-desktop 的步驟 */
export type ReplyStep = ClaudeStep

export interface Ask {
  /** 帶進輸入框的提示詞 */
  prompt: string
  /** 建議選項上的短字,沒寫就用 prompt */
  label?: string
  /** AI 的回覆(共通詞彙) */
  reply?: ReplyStep[]
  /** 建議提問什麼時候列出:舞台上看得到這個 CSS 選擇器才列;沒寫就一直列(asksOn 另外決定可列的清單) */
  when?: string
  /** 學員做完這一輪(回覆走完、確認卡都按過)時發的互動模式代號(bw:cue) */
  cue?: string
  /**
   * AI 回覆後要送給其他演員演出的結果(動作清單):每項用 `on` 指定演員代號,其餘是那位演員自己的動作,
   * 例如 `{ "on": "code", "open": "a.js" }`。套用(aiApply)時由 dispatch 交給舞台派送,ai-assistant 不碰別的演員的畫面
   */
  result?: ResultItem[]
  /** 套用鈕上的字,沒寫 = 「套用到畫面」 */
  resultLabel?: string
  /** 套用完(aiApply 演完)時發的互動模式代號(bw:cue) */
  resultCue?: string
  /** 帶入或送出這句時先換成 ai.looks 的這個外觀(對話從空白開始);沒寫就沿用目前的 */
  look?: string
  /** true:學員送出、回覆演完後自動套用(不顯示套用鈕;要有 result;可重複問)。腳本自己寫 { "aiApply": "<代號>" } */
  autoApply?: boolean
  /**
   * 學員自己做的這一輪,自動套用之後接著演的對話:{ "ai": <一則> } 或 { "aiClose": true }(要有 autoApply)。
   * 只在學員操作時接;腳本播放的那條路照樣由腳本自己寫 ai / aiClose。
   */
  follow?: ({ ai: ReplyStep } | { aiClose: true })[]
}
/** result 的一項:on 是目標演員代號,其餘欄位是那位演員的動作 */
export type ResultItem = { on: string } & Record<string, unknown>

/** 基底(如 ads-console)用 signals 的 base:ask 發出的詢問(null 是收起);hear 收到後轉成提示詞 */
export interface BaseAsk {
  id: string
  seq?: number
  prompt: string
  /** 預設回覆文字 */
  reply?: string
  applyLabel?: string
  /** 套用結果時在來源演員上演的動作(例如 { adsApply: "budget", value }) */
  apply?: Record<string, unknown>
}
/** 步驟裡直接帶內容的提示詞(基底詢問用):key 是它在 state.asks 裡的代號(含 @,不列在建議提問) */
export type InlineAsk = Ask & { key: string }

/** 基底的詢問 → 提示詞;腳本 asks 有同一個 id 就用它寫的欄位蓋過去。from 是來源演員代號(套用的動作演在它身上) */
export function inlineAsk(from: string, d: BaseAsk, asks: Record<string, Ask> = {}): InlineAsk {
  return {
    key: `${d.id}@${d.seq ?? 0}`,
    prompt: d.prompt,
    reply: d.reply ? [{ say: d.reply } as ReplyStep] : [],
    result: d.apply ? [{ on: from, ...d.apply }] : undefined,
    resultLabel: d.applyLabel,
    ...(Object.hasOwn(asks, d.id) ? asks[d.id] : {}),
  }
}

/** 面板位置:right/center = 原本的靠右/置中;其餘四個 = 浮動小視窗貼該角落(無拖移,只由腳本指定) */
export const AI_PLACES = ['right', 'center', 'side', 'bottom-left', 'bottom-right', 'top-left', 'top-right'] as const
export type AiPlace = (typeof AI_PLACES)[number]

export interface AiAssistantProps {
  /** 展示員:怎麼畫對話。沒寫 = claude(Claude 桌面版的卡片) */
  presenter?: string
  /** button 是浮動按鈕的字,其他交給展示員(claude:title、folder、branch、mode、model、dark、labels、cps…) */
  ai?: Record<string, unknown> & { button?: string; /** 具名外觀 { 名稱: 覆蓋 ai 的 props(chat:true 是聊天模式) },腳本用 aiLook 或 asks.<代號>.look 切換 */ looks?: Record<string, Record<string, unknown>> }
  asks?: Record<string, Ask>
  /** 面板位置:right(預設)靠右;center 水平置中;四個角落 = 浮動小視窗。沒寫時窄畫面仍是底部抽屜 */
  place?: AiPlace
}

export interface AiState {
  asks: Record<string, Ask>
  open: boolean
  /** 已帶入、還沒送出的提示詞代號 */
  pending: string | null
  chat: ReplyStep[]
  sent: string[]
  /** 最後一個動作從哪裡開始新增(畫進場動畫用);lead 是送出前輸入框怎麼帶入提示詞 */
  from: { chat: number; open: boolean; lead?: Lead; /** aiApply 這一步套用的是哪個提示詞(dispatch 用) */ apply?: string }
  /** 學員送出的那一輪:代號,和停在確認卡時還沒演的回覆 */
  flow: string | null
  queue: ReplyStep[]
  /** 腳本用 asksOn 指定的「現在可以列出的建議提問」(null = 沒指定,全部照原本的規則) */
  offer: string[] | null
  /** 回覆走完、等學員按「套用」的提示詞代號(有 result 且不是 autoApply) */
  ready: string | null
  /** 已經套用過的提示詞代號 */
  applied: string[]
  /** 目前的外觀(ai.looks 的鍵;null = ai 本身的設定)與可用的外觀 */
  look: string | null
  looks: string[]
  /** 聊天模式的就地切換(chatMode 動作;null = 照外觀/ai.chat) */
  chatMode: boolean | null
  /** 第幾次套用(aiApply 每演一次加 1)與最近一次套用的提示詞(resultCue 由狀態推導用) */
  applySeq: number
  lastApply: string | null
}
/** type:腳本播放,逐字打;auto:學員點的,整段直接帶入、自己送出;ready:輸入框裡已經有了 */
export type Lead = 'type' | 'auto' | 'ready'

export const KINDS = ['ai', 'aiOpen', 'aiClose', 'aiSend', 'aiChoose', 'aiApply', 'aiLook', 'chatMode', 'asksOn'] as const
export type Kind = (typeof KINDS)[number]

/** 一則回覆和下一則之間的停頓 */
const GAP = 300
/** 開關面板 */
export const TOGGLE_MS = 400
/** 送出鈕按下的效果 */
export const PRESS_MS = 350
const HOLD: Record<'auto' | 'ready', number> = { auto: 550, ready: 150 }
/** 舞台寫在演員外框上的 data-place-slot:整位演員排在這些版位 = 停靠(和 stageToolbar 的 atBase + DOCKED_SLOTS 同一組) */
export const isDockedSlot = (slot: string | undefined): boolean => slot === 'base' || slot === 'dock' || slot === 'rail' || slot === 'overlay' || slot === 'full'
/** 面板要不要畫成顯示中:停靠時一律顯示(aiOpen/aiSend 就地用這個畫面、aiClose 不收起、不另開浮動面板);浮動時照狀態 */
export const panelShown = (open: boolean, incoming: boolean, docked: boolean): boolean => docked || open || incoming
// 會議畫面的動作(claude-desktop 的 meet*、transcript 等)也能當回覆:展示員 claude 畫的就是同一個 claude-desktop,props.meeting.open 時整個面板是會議視圖
const REPLY_KINDS: readonly string[] = ['thinking', 'say', 'tool', 'edit', 'todos', 'ask', 'choose', 'mode', ...MEET_KINDS]

const fail = (m: string): never => {
  throw new Error(`ai-assistant:${m}`)
}

export const chatKindOf = (s: ReplyStep): (typeof claudeDesktop.kinds)[number] | undefined => claudeDesktop.kinds.find((k) => k in s)
/** 一則對話要演多久 */
export const chatStepMs = (s: ReplyStep): number => s.ms ?? claudeDesktop.duration(chatKindOf(s)!, s, {}, undefined)
/** 腳本播放時把提示詞打完要多久(和展示員打字一樣快) */
export const typeMs = (prompt: string): number => Math.max(1, chatStepMs({ user: prompt } as ReplyStep) - 450)

/** 舊的結果寫法({ tool:{…} }、{ base:{…} })明確報錯並指向新寫法 */
function checkResult(id: string, result: unknown): void {
  const where = `asks.${id}.result`
  if (!Array.isArray(result) || !result.length) fail(`${where} 要是動作清單(每項 { "on": "<演員代號>", …那位演員的動作… })`)
  for (const [i, r] of (result as unknown[]).entries()) {
    if (!r || typeof r !== 'object' || Array.isArray(r)) fail(`${where}[${i}] 要是物件`)
    const item = r as Record<string, unknown>
    if (typeof item.on !== 'string' || !item.on) fail(`${where}[${i}] 要用 on 指定演員代號:{ "on": "<演員代號>", …動作… }(舊的 { "tool": { "代號": {…} } }、{ "base": {…} } 已取消,改成 on 指到 cast 裡的演員)`)
    if (Object.keys(item).every((k) => k === 'on')) fail(`${where}[${i}] 只有 on,沒有動作`)
  }
}

export function initState(props: AiAssistantProps): AiState {
  if (props.place !== undefined && !(AI_PLACES as readonly string[]).includes(props.place)) fail(`props.place 要寫 ${AI_PLACES.map((p) => `"${p}"`).join('、')} 其中一個(收到 ${JSON.stringify(props.place)})`)
  const asks = props.asks ?? {}
  const looks = props.ai?.looks
  if (looks !== undefined && (!looks || typeof looks !== 'object' || Array.isArray(looks) || !Object.values(looks).every((l) => l && typeof l === 'object'))) fail('ai.looks 要是 { 外觀名稱: { 覆蓋 ai 的 props } }')
  for (const [id, a] of Object.entries(asks)) {
    if (!a.prompt) fail(`asks.${id} 缺 prompt`)
    for (const r of a.reply ?? []) if (!REPLY_KINDS.includes(chatKindOf(r) ?? '')) fail(`asks.${id}.reply 只能是 ${REPLY_KINDS.join('、')}`)
    if (a.result !== undefined) checkResult(id, a.result)
    if (a.autoApply && !a.result?.length) fail(`asks.${id}.autoApply 要有 result`)
    if (a.follow !== undefined) {
      if (!a.autoApply) fail(`asks.${id}.follow 要搭配 autoApply`)
      const ok = (f: object): boolean => ('ai' in f ? REPLY_KINDS.includes(chatKindOf(f.ai as ReplyStep) ?? '') : 'aiClose' in f)
      if (!Array.isArray(a.follow) || !a.follow.every((f) => !!f && typeof f === 'object' && ok(f))) fail(`asks.${id}.follow 每項要是 { "ai": <一則回覆> } 或 { "aiClose": true }`)
    }
    if ((a.resultLabel !== undefined || a.resultCue !== undefined) && !a.result?.length) fail(`asks.${id} 寫了 resultLabel/resultCue 要有 result`)
    if (a.look !== undefined && !Object.hasOwn(looks ?? {}, a.look)) fail(`asks.${id}.look「${a.look}」不在 ai.looks 裡`)
  }
  return { asks, open: false, pending: null, chat: [], sent: [], from: { chat: 0, open: false }, flow: null, queue: [], offer: null, ready: null, applied: [], look: null, looks: Object.keys(looks ?? {}), chatMode: null, applySeq: 0, lastApply: null }
}

/** 還沒問過的提示詞代號(asksOn 指定了就只在清單裡的) */
export const unsent = (st: AiState): string[] =>
  Object.keys(st.asks).filter((id) => !id.includes('@') && (!st.offer || st.offer.includes(id)) && (st.asks[id].autoApply || !st.sent.some((k) => k === id || k.startsWith(`${id}@`))))

/** 基底的詢問要不要由面板主動顯示:還沒被帶入、送出(同代號的腳本提示詞送過也算) */
export const showsBaseAsk = (st: AiState, d: BaseAsk): boolean => {
  const keys = [`${d.id}@${d.seq ?? 0}`, d.id]
  return !keys.some((k) => st.pending === k || st.sent.includes(k))
}

/** 換外觀:就是換一個新的介面,對話從空白開始 */
function switchLook(st: AiState, look: string): AiState {
  if (!st.looks.includes(look)) fail(`外觀「${look}」不在 ai.looks 裡(有:${st.looks.join('、') || '沒有'})`)
  return { ...st, look, chatMode: null, chat: [], pending: null, ready: null, flow: null, queue: [], from: { ...st.from, chat: 0 } }
}

/** 步驟帶內容的提示詞(InlineAsk)先登記進 state.asks,步驟改成代號 */
function register(st: AiState, step: Step, kind: Kind): [AiState, Step] {
  const v = step[kind]
  if ((kind !== 'aiOpen' && kind !== 'aiSend') || typeof v !== 'object' || !v) return [st, step]
  const { key, ...ask } = v as InlineAsk
  if (!key || !ask.prompt) fail(`${kind} 帶內容時要有 key 和 prompt`)
  if (ask.result !== undefined) checkResult(key, ask.result)
  return [{ ...st, asks: { ...st.asks, [key]: ask } }, { ...step, [kind]: key }]
}

/** 停在確認卡、等學員按 */
export const asking = (st: AiState): boolean => {
  const last = st.chat.at(-1) as { ask?: string; select?: number } | undefined
  return !!last && 'ask' in last && last.select === undefined
}

/** 回覆演到下一張確認卡為止(含),其餘留著 */
function untilAsk(steps: ReplyStep[]): [ReplyStep[], ReplyStep[]] {
  const at = steps.findIndex((s) => 'ask' in s)
  return at < 0 ? [steps, []] : [steps.slice(0, at + 1), steps.slice(at + 1)]
}

function askId(st: AiState, value: unknown, current: string | null, what: string): string {
  const id = value === true ? current : value
  if (typeof id !== 'string' || !Object.hasOwn(st.asks, id)) fail(`${what}:${id === null ? '目前沒有可用的提示詞' : `沒有 ask「${String(id)}」`}`)
  return id as string
}

export function applyStep(prev: AiState, kind: Kind, raw: Step): AiState {
  // { "asksOn": [代號…] | null }:換「現在可以列出的建議提問」(跟著課程段落);不動畫面,其他狀態原封不動
  if (kind === 'asksOn') {
    const v = raw.asksOn
    if (v !== null && !(Array.isArray(v) && v.every((id) => typeof id === 'string' && Object.hasOwn(prev.asks, id)))) fail(`asksOn 要寫 asks 裡有的代號清單,或 null(有:${Object.keys(prev.asks).join('、')})`)
    return { ...prev, offer: v as string[] | null }
  }
  const [reg, step] = register(prev, raw, kind)
  let st = reg
  // 提示詞指定了外觀:先換過去(帶入、送出同一句時只換一次)
  if ((kind === 'aiOpen' || kind === 'aiSend') && typeof step[kind] === 'string') {
    const look = st.asks[step[kind] as string]?.look
    if (look && look !== st.look) st = switchLook(st, look)
  }
  const next: AiState = { ...st, from: { chat: st.chat.length, open: st.open } }
  switch (kind) {
    case 'aiLook': {
      const look = step.aiLook
      if (typeof look !== 'string' || !st.looks.includes(look)) fail(`aiLook 要寫 ai.looks 裡有的外觀名稱(有:${st.looks.join('、') || '沒有'})`)
      return switchLook(next, look as string)
    }
    case 'chatMode': {
      if (typeof step.chatMode !== 'boolean') fail('chatMode 要寫 true 或 false')
      return { ...next, chatMode: step.chatMode as boolean }
    }
    case 'aiApply': {
      const id = askId(st, step.aiApply, st.ready, 'aiApply')
      if (!st.asks[id].result?.length) fail(`aiApply:ask「${id}」沒有 result`)
      if (!st.sent.includes(id)) fail(`aiApply:ask「${id}」還沒送出,沒有結果可以套用`)
      if (st.applied.includes(id) && !st.asks[id].autoApply) fail(`aiApply:ask「${id}」的結果已經套用過`)
      return { ...next, open: false, ready: st.ready === id ? null : st.ready, applied: st.applied.includes(id) ? st.applied : [...st.applied, id], from: { ...next.from, apply: id }, applySeq: st.applySeq + 1, lastApply: id }
    }
    case 'ai': {
      // 腳本直接寫發話(ai 的 user)講過的:AI 開始回了就算問過
      const said = (st.chat.at(-1) as { user?: string } | undefined)?.user
      const id = said && !('user' in (step.ai as object)) ? Object.keys(st.asks).find((k) => st.asks[k].prompt === said && !st.sent.includes(k)) : undefined
      return { ...next, open: true, chat: [...st.chat, step.ai as ReplyStep], sent: id ? [...st.sent, id] : st.sent }
    }
    case 'aiOpen': {
      const pending = step.aiOpen === true ? st.pending : askId(st, step.aiOpen, null, 'aiOpen')
      return { ...next, open: true, pending, from: { ...next.from, lead: pending === st.pending ? 'ready' : 'type' } }
    }
    case 'aiClose':
      return { ...next, open: false }
    case 'aiSend': {
      const id = askId(st, step.aiSend, st.pending, 'aiSend')
      const ask = st.asks[id]
      // 學員送出的:確認卡不自動選,停著等他按
      const all = ask.reply ?? []
      const [reply, queue] = step.auto
        ? untilAsk(all.map((r) => {
            if (!('ask' in r)) return r
            const card = { ...r } as ReplyStep & { select?: number }
            delete card.select
            return card as ReplyStep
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
        chat: [...before, { user: ask.prompt } as ReplyStep, ...reply],
        sent: [...st.sent, id],
        ready: ask.result?.length && !ask.autoApply && !st.applied.includes(id) ? id : st.ready,
        flow: step.auto ? id : null,
        queue,
      }
    }
    case 'aiChoose': {
      if (!asking(st)) fail('aiChoose:現在沒有等著按的確認卡')
      const n = Number(step.aiChoose)
      const chat = [...st.chat, { choose: n } as ReplyStep]
      // 拒絕:這一輪到此為止,同一句可以再交代一次
      if (n === 0) {
        const denied = (st.chat.at(-1) as { denied?: string }).denied
        return { ...next, chat: denied ? [...chat, { say: denied } as ReplyStep] : chat, sent: st.sent.filter((x) => x !== st.flow), ready: null, flow: null, queue: [] }
      }
      const [reply, queue] = untilAsk(st.queue)
      return { ...next, chat: [...chat, ...reply], queue }
    }
  }
}

export function durationOf(kind: Kind, step: Step, props: AiAssistantProps, prev: AiState | undefined): number {
  const st = prev ?? initState(props)
  if (kind === 'aiClose') return TOGGLE_MS
  if (kind === 'asksOn' || kind === 'aiLook' || kind === 'chatMode') return 1
  if (kind === 'aiApply') return TOGGLE_MS
  if (kind === 'ai') return chatStepMs(step.ai as ReplyStep)
  const after = applyStep(st, kind, step)
  if (kind === 'aiChoose') return after.chat.slice(after.from.chat).reduce((n, s) => n + chatStepMs(s) + GAP, 0)
  if (kind === 'aiOpen') return TOGGLE_MS + (after.from.lead === 'type' ? typeMs(after.asks[after.pending!].prompt) : 0)
  return sendTimes(after).total
}

/** aiSend 的時間表:帶入提示詞(lead)→ 按下送出 → 訊息出現 → 一則一則回覆 */
function sendTimes(st: AiState): { lead: number; total: number } {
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
export function sendAt(st: AiState, p: number): { composer: string | null; press: number | null; chat: ReplyStep[]; p: number } {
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
export function chatAt(st: AiState, p: number | null): { chat: ReplyStep[]; p: number } {
  if (p === null || st.chat.length === st.from.chat) return { chat: st.chat, p: 1 }
  const added = st.chat.slice(st.from.chat)
  let t = p * added.reduce((n, s) => n + chatStepMs(s) + (added.length > 1 ? GAP : 0), 0)
  let i = 0
  while (i < added.length - 1 && t >= chatStepMs(added[i]) + GAP) t -= chatStepMs(added[i++]) + GAP
  return { chat: st.chat.slice(0, st.from.chat + i + 1), p: kit.clamp(t / chatStepMs(added[i])) }
}

/**
 * 結果派送(Actor.dispatch):aiApply 演完,把那句 ask 的 result 每一項(on = 目標演員)交給舞台,
 * 舞台在這一步之後多演 { ...動作, on }。state 是 aiApply 演完後的狀態
 */
export function dispatchOf(kind: Kind, state: AiState): DispatchOut[] {
  if (kind !== 'aiApply' || !state.from.apply) return []
  return (state.asks[state.from.apply].result ?? []).map(({ on, ...action }) => ({ to: on, action }))
}

/** 這個外觀(或 chatMode 動作)現在要不要是聊天模式 */
export const chatModeOf = (st: AiState, props: AiAssistantProps): boolean => st.chatMode ?? !!(st.look ? props.ai?.looks?.[st.look]?.chat : props.ai?.chat)

/** 外觀 look 的 ai props(ai 去掉 button、looks,再蓋上外觀的欄位) */
export const aiPropsOf = (props: AiAssistantProps, look: string | null): Record<string, unknown> => {
  const { button: _b, looks, ...ai } = props.ai ?? {}
  return { ...ai, ...((look && looks?.[look]) || {}) }
}

/**
 * resultCue 由狀態推導:套用次數(applySeq)比上次通知的多、而且 aiApply 這一步已經演完,就回要發的 cue(沒寫 resultCue 回 cue: undefined,但仍要記下次數)。
 * told 是上次處理到第幾次(null = 還沒處理過:第一次看到的狀態不發,例如拖進度條落在套用之後);往回拖 told 跟著降,往前再走才會再發一次,靜止時不重複。
 */
export function resultCueOf(st: AiState, told: number | null, applying: boolean): { seq: number; cue?: string } {
  if (told === null) return { seq: st.applySeq }
  if (st.applySeq < told) return { seq: st.applySeq }
  if (st.applySeq === told || applying) return { seq: applying ? told : st.applySeq }
  return { seq: st.applySeq, cue: st.lastApply ? st.asks[st.lastApply]?.resultCue : undefined }
}

/**
 * 學員做的這一步(送出或按確認卡)之後要不要接著自動套用:回要套用的提示詞代號,不用就是 null。
 * after 是做完這一步的狀態。送出鈕送的是 aiSend: true(輸入框裡已帶入),代號看 after.flow。
 */
export function autoApplyOf(step: Step, after: AiState): string | null {
  const flow = after.flow
  const id = 'aiSend' in step ? (typeof step.aiSend === 'string' ? step.aiSend : flow) : 'aiChoose' in step ? flow : null
  return id && flow === id && after.asks[id]?.autoApply && !asking(after) && !after.queue.length ? id : null
}

/** 連點套用:同一句在畫面還沒更新(applySeq 沒變)前只讓第一次通過;記下的超過 ttl 毫秒就當排隊失敗、放行 */
export function claimApply(queued: Map<string, { seq: number; at: number }>, st: AiState, id: string, now: number, ttl = 2000): boolean {
  const q = queued.get(id)
  if (q && q.seq === st.applySeq && now - q.at < ttl) return false
  queued.set(id, { seq: st.applySeq, at: now })
  return true
}

/** 對外訊號 'ai:state'(與舊 ai-float 發給 env-tabs 的值相同):學員送出的那一輪 AI 正在做('work')、停在確認卡('ask');沒有進行中的對話(或這一輪已走完)是 null。純由狀態推導 */
export const phaseOf = (st: AiState, busy: boolean): 'work' | 'ask' | null => (!st.flow ? null : busy ? 'work' : asking(st) ? 'ask' : null)

/** asks 沒寫 when 時,找這個提示詞觸發點的選擇器(按鈕 data-bw-press、基底的 …:ask:代號) */
export const askTriggerSelector = (id: string): string => `[data-bw-press="af:ask:${CSS.escape(id)}"], [data-t$=":ask:${CSS.escape(id)}"]`

/** 觸發點的可見狀態 → 要不要列:找不到任何觸發點(空)維持列出;找得到就要至少一個看得到 */
export const triggersVisible = (visible: boolean[]): boolean => !visible.length || visible.some(Boolean)
