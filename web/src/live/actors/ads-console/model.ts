// ads-console 的狀態與內容(和畫面分開,好測):教學模擬的廣告後台。
// 流程:廣告活動清單 → 建立廣告活動(六步) → 已發布(審核中) → 成效報表(虛構的示例數字)。
import type { CommonStepFields, ScriptStep } from '../../types'

export const KINDS = [
  'adsNew', 'adsGoal', 'adsType', 'adsBudget', 'adsDays', 'adsBid', 'adsConv', 'adsGeo', 'adsAge', 'adsInterest', 'adsKeyword',
  'adsHeadline', 'adsDesc', 'adsNext', 'adsBack', 'adsPay', 'adsPublish', 'adsFinish', 'adsPause', 'adsAddAd', 'adsMark', 'adsAsk', 'adsAskClose', 'adsApply',
  'adsCreate', 'adsUpdate', 'adsEnable',
] as const
export type Kind = (typeof KINDS)[number]
export type AdId = 'A' | 'B'
export type Step = CommonStepFields & Partial<Record<Kind, unknown>> & { ad?: AdId; off?: boolean; value?: AskValue }

export const STEPS = ['目標', '活動類型', '預算與出價', '目標對象與關鍵字', '廣告內容', '檢查並發布'] as const

export type Option = { id: string; label: string; sub?: string }
export const GOALS: Option[] = [
  { id: 'leads', label: '潛在客戶', sub: '讓人預約、留資料' },
  { id: 'sales', label: '銷售', sub: '在網站上下單' },
  { id: 'traffic', label: '網站流量', sub: '讓更多人點進來' },
]
export const TYPES: Option[] = [
  { id: 'search', label: '搜尋', sub: '出現在搜尋結果裡的文字廣告' },
  { id: 'display', label: '多媒體', sub: '網站與 App 裡的圖片廣告' },
  { id: 'video', label: '影片', sub: '影片平台上的影音廣告' },
]
export const BIDS: Option[] = [
  { id: 'conversions', label: '盡量爭取轉換', sub: '以換到最多預約為目標' },
  { id: 'clicks', label: '盡量爭取點擊', sub: '以換到最多點擊為目標' },
]
export const CONVS: Option[] = [
  { id: 'reserve', label: '預約完成(網站)', sub: '已安裝追蹤' },
  { id: 'none', label: '不追蹤轉換', sub: '看不到換到幾筆預約' },
]
export const BUDGETS = [300, 500, 1000]
export const DAYS = [3, 7, 14]
export const GEOS = ['台中市', '台北市', '全台灣']
export const AGES = ['18–65+', '25–45', '45–65']
export const INTERESTS = ['甜點', '咖啡廳', '烘焙', '健身']
export const KEYWORDS = ['台中可頌', '栗子季甜點', '台中甜點預約', '可頌食譜']
export const HEADLINES: Record<AdId, string[]> = {
  A: ['栗子季開賣', '秋季新品上市'],
  B: ['撕開聽得到聲音的可頌', '本店可頌很好吃'],
}
export const DESCS = ['台中小森烘焙栗子季限定，線上預約，到店取貨。', '現烤栗子可頌每日限量，先預約不怕撲空。']
/** 第二輪可以加的新說法 */
export const HEADLINE_C = '4 度的奶油，27 層的咔滋'
export const MARKS = ['budget', 'pay', 'check', 'A', 'B', 'cpa', 'none']

// ---------- 基底 → AI 介面 ----------
// 後台上的「請 AI 寫／分析」按鈕只記下「學員要問什麼」(state.ask),畫面換成發事件 base:ask(actor.ts)。
// AI 長什麼樣、怎麼回覆由外面的框架決定;回覆要套回欄位時演 adsApply。這裡附一份預設的示例回覆(虛構,不是真的 AI)。

export const ASK_IDS = ['budget', 'audience', 'headline', 'report'] as const
export type AskId = (typeof ASK_IDS)[number]
export type AskValue = {
  budget?: number
  days?: number
  geo?: string
  age?: string
  interests?: string[]
  keywords?: string[]
  headlines?: Partial<Record<AdId, string>>
  descs?: Partial<Record<AdId, string>>
  /** 分析報表後:停掉哪一則、加一則什麼新標題 */
  pause?: AdId
  addAd?: string
}
export type AskRequest = {
  base: 'ads-console'
  id: AskId
  /** 第幾次問(收起後再按一次是新的一次) */
  seq: number
  title: string
  prompt: string
  /** 預設的示例回覆文字 */
  reply: string
  applyLabel: string
  /** 「套用」時在後台上演的步驟 */
  apply: { adsApply: AskId; value: AskValue }
}

/** 按鈕在哪個畫面出現 */
export const askAvailable = (st: AdsState, id: AskId): boolean =>
  id === 'report' ? st.view === 'report' : st.view === 'wizard' && st.step === { budget: 2, audience: 3, headline: 4 }[id]

export function askRequest(st: AdsState, id: AskId): AskRequest {
  const make = (title: string, prompt: string, reply: string, applyLabel: string, value: AskValue): AskRequest => ({ base: 'ads-console', id, seq: st.askSeq, title, prompt, reply, applyLabel, apply: { adsApply: id, value } })
  switch (id) {
    case 'budget':
      return make('預算建議', '我的測試廣告總預算是 NT$1,500，每天該花多少、跑幾天？', '每天 NT$500，跑 3 天，總共 NT$1,500。兩個文案平分，先比較說法。', '套用預算與天數', { budget: 500, days: 3 })
    case 'audience':
      return make('受眾建議', '我想宣傳栗子季可頌，讓台中的人來預約。幫我建議受眾和關鍵字。', '地區台中市、年齡 25–45、興趣甜點、咖啡廳、烘焙。關鍵字用台中可頌、栗子季甜點。', '套用受眾與關鍵字', { geo: '台中市', age: '25–45', interests: ['甜點', '咖啡廳', '烘焙'], keywords: ['台中可頌', '栗子季甜點'] })
    case 'headline':
      return make('廣告文案', '我想投測試廣告，預算 NT$1,500。幫我寫兩個不同說法的標題，做比較用。', `A：${HEADLINES.A[0]}；B：${HEADLINES.B[0]}。受眾和預算兩邊一樣，只比說法。`, '套用兩個版本', {
        headlines: { A: HEADLINES.A[0], B: HEADLINES.B[0] },
        descs: { A: DESCS[0], B: DESCS[1] },
      })
    case 'report': {
      const rows = report(st).rows
      const line = (r: Row): string => `${r.id}「${r.headline}」花 NT$${r.cost}、曝光 ${r.impressions}、點擊 ${r.clicks}、轉換 ${r.conversions ?? '未追蹤'}`
      const tracked = st.draft.conv === 'reserve'
      return make(
        '成效分析',
        `這是三天的成效：${rows.map(line).join('；')}。哪個比較好？下一步怎麼做？`,
        tracked
          ? `B 的點閱率是 A 的兩倍多，每筆預約花費只有五分之一。不過轉換筆數很少，建議再跑一輪：停掉 A，保留 B，加一個新說法「${HEADLINE_C}」。`
          : `B 的點閱率比較高，但沒有轉換追蹤，不知道換到幾筆預約。建議先補上追蹤，再停掉 A、加一個新說法「${HEADLINE_C}」。`,
        '停掉 A，加上新版本 C',
        { pause: 'A', addAd: HEADLINE_C },
      )
    }
  }
}

export type Ad = { headline: string; desc: string }
export type Draft = {
  goal: string | null
  type: string | null
  budget: number | null
  days: number | null
  bid: string | null
  conv: string | null
  geo: string | null
  age: string | null
  interests: string[]
  keywords: string[]
  ads: Record<AdId, Ad>
}
export type AdsState = {
  /** paused:用 API 一次建好、還沒啟用(adsCreate) */
  view: 'home' | 'wizard' | 'paused' | 'live' | 'report'
  step: number
  draft: Draft
  paid: boolean
  paused: AdId[]
  adC: string | null
  /** 新加的廣告 C:paused 等本人啟用(adsUpdate),on 已啟用;null 是舊流程(adsAddAd,直接送審) */
  adCState: 'paused' | 'on' | null
  mark: string | null
  /** 正在請 AI 幫忙的項目(基底上的按鈕);null = 沒有 */
  ask: AskId | null
  askSeq: number
  /** 做過幾個動作;at 是最後一個動作操作的目標(畫面捲到看得到它) */
  seq: number
  at: string | null
}

const emptyDraft = (): Draft => ({
  goal: null, type: null, budget: null, days: null, bid: null, conv: null, geo: null, age: null, interests: [], keywords: [],
  ads: { A: { headline: '', desc: '' }, B: { headline: '', desc: '' } },
})
export const initState = (): AdsState => ({ view: 'home', step: 0, draft: emptyDraft(), paid: false, paused: [], adC: null, adCState: null, mark: null, ask: null, askSeq: 0, seq: 0, at: null })

/** 第 step 步還缺什麼;空陣列表示可以往下 */
export function missing(st: AdsState, step: number): string[] {
  const d = st.draft
  const need: [boolean, string][][] = [
    [[!d.goal, '目標']],
    [[!d.type, '活動類型']],
    [[!d.budget, '每日預算'], [!d.days, '天數'], [!d.bid, '出價方式'], [!d.conv, '轉換目標']],
    [[!d.geo, '地區'], [!d.age, '年齡'], [!d.keywords.length, '關鍵字']],
    (['A', 'B'] as AdId[]).flatMap((k): [boolean, string][] => [[!d.ads[k].headline, `廣告 ${k} 的標題`], [!d.ads[k].desc, `廣告 ${k} 的說明`]]),
    [[!st.paid, '付款方式']],
  ]
  return need[step].filter(([lack]) => lack).map(([, name]) => name)
}
const allMissing = (st: AdsState): string[] => STEPS.flatMap((_, i) => missing(st, i))

const ids = (list: Option[]): string[] => list.map((o) => o.id)
const oneOf = (v: unknown, list: string[], kind: string): string => {
  if (typeof v !== 'string' || !list.includes(v)) throw new Error(`${kind} 要寫 ${list.join('、')}`)
  return v
}
const textOf = (v: unknown, kind: string): string => {
  if (typeof v !== 'string' || !v.trim() || v.includes(':')) throw new Error(`${kind} 要寫一段文字(不能有半形冒號)`)
  return v
}
const positive = (v: unknown, kind: string): number => {
  if (typeof v !== 'number' || !Number.isInteger(v) || v <= 0) throw new Error(`${kind} 要寫正整數`)
  return v
}
const toggle = (list: string[], v: string, off: boolean, kind: string): string[] => {
  if (off) {
    if (!list.includes(v)) throw new Error(`${kind}:清單裡沒有「${v}」`)
    return list.filter((x) => x !== v)
  }
  return list.includes(v) ? list : [...list, v]
}
const adId = (v: unknown): AdId => {
  if (v !== undefined && v !== 'A' && v !== 'B') throw new Error('ad 要寫 A 或 B')
  return v ?? 'A'
}

/** 每種欄位只能在它那一步操作 */
const STEP_OF: Partial<Record<Kind, number>> = {
  adsGoal: 0, adsType: 1, adsBudget: 2, adsDays: 2, adsBid: 2, adsConv: 2, adsGeo: 3, adsAge: 3, adsInterest: 3, adsKeyword: 3,
  adsHeadline: 4, adsDesc: 4, adsPay: 5, adsPublish: 5,
}

/** 這個動作操作的是畫面上的哪個目標(虛擬滑鼠與捲動用) */
export function targetOf(kind: Kind, step: Step): string {
  const v = step[kind]
  if (kind === 'adsCreate' || kind === 'adsUpdate') return 'main'
  if (kind === 'adsEnable') return 'ads:enable'
  const ad = step.ad ?? 'A'
  const simple: Partial<Record<Kind, string>> = { adsNew: 'new', adsNext: 'next', adsBack: 'back', adsPay: 'pay', adsPublish: 'publish', adsFinish: 'finish', adsAddAd: 'addC' }
  if (simple[kind]) return `ads:${simple[kind]}`
  if (kind === 'adsHeadline') return `ads:head:${ad}:${v}`
  if (kind === 'adsDesc') return `ads:desc:${ad}:${DESCS.indexOf(v as string)}`
  const prefix: Partial<Record<Kind, string>> = { adsGoal: 'goal', adsType: 'type', adsBudget: 'budget', adsDays: 'days', adsBid: 'bid', adsConv: 'conv', adsGeo: 'geo', adsAge: 'age', adsInterest: 'interest', adsKeyword: 'kw', adsPause: 'pause', adsMark: 'mark' }
  if (kind === 'adsAsk' || kind === 'adsApply') return `ads:ask:${v}`
  return `ads:${prefix[kind]}:${v}`
}

export function applyStep(st: AdsState, kind: Kind, step: Step): AdsState {
  const need = STEP_OF[kind]
  if (need !== undefined && !(kind === 'adsPay' && st.view === 'paused') && (st.view !== 'wizard' || st.step !== need)) throw new Error(`${kind} 要在建立廣告活動的「${STEPS[need]}」這一步做`)
  const next: AdsState = { ...st, mark: null, seq: st.seq + 1, at: targetOf(kind, step) }
  const d = st.draft
  const set = (patch: Partial<Draft>): AdsState => ({ ...next, draft: { ...d, ...patch } })
  const v = step[kind]
  switch (kind) {
    case 'adsNew':
      if (st.view === 'wizard') throw new Error('adsNew:已經在建立廣告活動')
      return { ...initState(), view: 'wizard', askSeq: st.askSeq, seq: next.seq, at: next.at }
    case 'adsGoal': return set({ goal: oneOf(v, ids(GOALS), kind) })
    case 'adsType': return set({ type: oneOf(v, ids(TYPES), kind) })
    case 'adsBudget': return set({ budget: positive(v, kind) })
    case 'adsDays': return set({ days: positive(v, kind) })
    case 'adsBid': return set({ bid: oneOf(v, ids(BIDS), kind) })
    case 'adsConv': return set({ conv: oneOf(v, ids(CONVS), kind) })
    case 'adsGeo': return set({ geo: textOf(v, kind) })
    case 'adsAge': return set({ age: textOf(v, kind) })
    case 'adsInterest': return set({ interests: toggle(d.interests, textOf(v, kind), !!step.off, kind) })
    case 'adsKeyword': return set({ keywords: toggle(d.keywords, textOf(v, kind), !!step.off, kind) })
    case 'adsHeadline':
    case 'adsDesc': {
      const k = adId(step.ad)
      const field = kind === 'adsHeadline' ? 'headline' : 'desc'
      return set({ ads: { ...d.ads, [k]: { ...d.ads[k], [field]: textOf(v, kind) } } })
    }
    case 'adsNext': {
      if (st.view !== 'wizard' || st.step >= STEPS.length - 1) throw new Error('adsNext:目前沒有下一步')
      const lack = missing(st, st.step)
      if (lack.length) throw new Error(`adsNext:「${STEPS[st.step]}」還沒填${lack.join('、')}`)
      return { ...next, step: st.step + 1, ask: null }
    }
    case 'adsBack':
      if (st.view !== 'wizard' || st.step === 0) throw new Error('adsBack:目前沒有上一步')
      return { ...next, step: st.step - 1, ask: null }
    case 'adsPay': return { ...next, paid: true }
    case 'adsPublish': {
      const lack = allMissing(st)
      if (lack.length) throw new Error(`adsPublish:還缺${lack.join('、')}`)
      return { ...next, view: 'live', ask: null }
    }
    case 'adsFinish':
      if (st.view !== 'live') throw new Error('adsFinish:要先發布廣告活動')
      return { ...next, view: 'report' }
    case 'adsPause': {
      const k = adId(v)
      if (st.view !== 'report') throw new Error('adsPause:要在成效報表做')
      return { ...next, paused: st.paused.includes(k) ? st.paused : [...st.paused, k] }
    }
    case 'adsAddAd':
      if (st.view !== 'report') throw new Error('adsAddAd:要在成效報表做')
      return { ...next, adC: textOf(v, kind) }
    case 'adsAsk': {
      const id = oneOf(v, [...ASK_IDS], kind) as AskId
      if (!askAvailable(st, id)) throw new Error(`adsAsk:「${id}」的按鈕不在目前的畫面上`)
      return { ...next, ask: id, askSeq: st.askSeq + 1 }
    }
    case 'adsAskClose': return { ...next, ask: null }
    case 'adsApply': {
      const id = oneOf(v, [...ASK_IDS], kind) as AskId
      if (!askAvailable(st, id)) throw new Error(`adsApply:「${id}」要在它的按鈕所在的畫面套用`)
      const value = step.value ?? askRequest(st, id).apply.value
      const done = { ...next, ask: null }
      if (id === 'report') {
        const pause = value.pause === undefined ? null : adId(value.pause)
        return { ...done, paused: pause && !st.paused.includes(pause) ? [...st.paused, pause] : st.paused, adC: value.addAd === undefined ? st.adC : textOf(value.addAd, kind) }
      }
      const patch: Partial<Draft> = {}
      if (id === 'budget') {
        if (value.budget !== undefined) patch.budget = positive(value.budget, kind)
        if (value.days !== undefined) patch.days = positive(value.days, kind)
      } else if (id === 'audience') {
        if (value.geo !== undefined) patch.geo = textOf(value.geo, kind)
        if (value.age !== undefined) patch.age = textOf(value.age, kind)
        if (value.interests) patch.interests = value.interests.map((x) => textOf(x, kind))
        if (value.keywords) patch.keywords = value.keywords.map((x) => textOf(x, kind))
      } else {
        const merge = (k: AdId): Ad => ({
          headline: value.headlines?.[k] === undefined ? d.ads[k].headline : textOf(value.headlines[k], kind),
          desc: value.descs?.[k] === undefined ? d.ads[k].desc : textOf(value.descs[k], kind),
        })
        patch.ads = { A: merge('A'), B: merge('B') }
      }
      return { ...done, draft: { ...d, ...patch } }
    }
    case 'adsCreate': {
      if (st.view !== 'home') throw new Error('adsCreate:只能在還沒有廣告活動時建立')
      const x = (v ?? {}) as Partial<Draft>
      const draft: Draft = {
        goal: oneOf(x.goal, ids(GOALS), kind), type: oneOf(x.type, ids(TYPES), kind), budget: positive(x.budget, kind), days: positive(x.days, kind),
        bid: oneOf(x.bid, ids(BIDS), kind), conv: oneOf(x.conv, ids(CONVS), kind), geo: textOf(x.geo, kind), age: textOf(x.age, kind),
        interests: (x.interests ?? []).map((i) => textOf(i, kind)), keywords: (x.keywords ?? []).map((i) => textOf(i, kind)),
        ads: { A: { headline: textOf(x.ads?.A?.headline, kind), desc: textOf(x.ads?.A?.desc, kind) }, B: { headline: textOf(x.ads?.B?.headline, kind), desc: textOf(x.ads?.B?.desc, kind) } },
      }
      return { ...next, view: 'paused', draft }
    }
    case 'adsUpdate': {
      if (st.view !== 'report') throw new Error('adsUpdate:要在成效報表做')
      const x = (v ?? {}) as { pause?: unknown; addAd?: unknown }
      const pause = x.pause === undefined ? null : adId(x.pause)
      return {
        ...next,
        paused: pause && !st.paused.includes(pause) ? [...st.paused, pause] : st.paused,
        ...(x.addAd === undefined ? {} : { adC: textOf(x.addAd, kind), adCState: 'paused' as const }),
      }
    }
    case 'adsEnable':
      if (st.view === 'paused') {
        if (!st.paid) throw new Error('adsEnable:要本人先完成付款設定')
        return { ...next, view: 'live' }
      }
      if (st.view === 'report' && st.adCState === 'paused') return { ...next, adCState: 'on' }
      throw new Error('adsEnable:目前沒有暫停中、可以啟用的廣告')
    case 'adsMark': {
      const mark = oneOf(v, MARKS, kind)
      return { ...next, mark: mark === 'none' ? null : mark }
    }
  }
}

export type Row = { id: AdId; headline: string; paused: boolean; impressions: number; clicks: number; cost: number; conversions: number | null }
/** 成效報表的示例數字(虛構):預算平分給 A、B;B 的點閱率 2.3%、A 1.0% */
export function report(st: AdsState): { rows: Row[]; total: Omit<Row, 'id' | 'headline' | 'paused'> } {
  const half = ((st.draft.budget ?? 0) * (st.draft.days ?? 0)) / 2
  const impressions = Math.round((half * 20) / 3)
  const rows = (['A', 'B'] as AdId[]).map((id): Row => ({
    id,
    headline: st.draft.ads[id].headline,
    paused: st.paused.includes(id),
    impressions,
    clicks: Math.round(impressions * (id === 'A' ? 0.01 : 0.023)),
    cost: half,
    conversions: st.draft.conv === 'reserve' ? Math.max(1, Math.round(half / (id === 'A' ? 750 : 150))) : null,
  }))
  const sum = (f: (r: Row) => number): number => rows.reduce((n, r) => n + f(r), 0)
  return { rows, total: { impressions: sum((r) => r.impressions), clicks: sum((r) => r.clicks), cost: sum((r) => r.cost), conversions: st.draft.conv === 'reserve' ? sum((r) => r.conversions ?? 0) : null } }
}

/** 順序互動模式:走到「下一件要學員做的事」時的代號(agent 模式發 bw:cue);對話階段的代號由 asks.cue 發 */
export function cueOf(st: AdsState): string | null {
  if (st.view === 'paused') return st.paid ? 'enable' : 'pay'
  if (st.view === 'live') return 'finish'
  if (st.view === 'report') return st.adCState === 'paused' ? 'enableC' : st.adCState === 'on' ? 'end' : 'review'
  return null
}

/** 學員點了 name(ads:…)時要演的步驟;不能點回傳 null */
export function pressSteps(st: AdsState, name: string): ScriptStep[] | null {
  const [ns, what, a, b] = name.split(':')
  if (ns !== 'ads') return null
  const d = st.draft
  const ad = a as AdId
  const s: Step | null = (() => {
    switch (what) {
      case 'new': return { adsNew: true }
      // 開著也可以再按一次(框架收起面板後重新打開)
      case 'ask': return { adsAsk: a }
      case 'goal': return d.goal === a ? null : { adsGoal: a }
      case 'type': return d.type === a ? null : { adsType: a }
      case 'budget': return d.budget === Number(a) ? null : { adsBudget: Number(a) }
      case 'days': return d.days === Number(a) ? null : { adsDays: Number(a) }
      case 'bid': return d.bid === a ? null : { adsBid: a }
      case 'conv': return d.conv === a ? null : { adsConv: a }
      case 'geo': return d.geo === a ? null : { adsGeo: a }
      case 'age': return d.age === a ? null : { adsAge: a }
      case 'interest': return d.interests.includes(a) ? { adsInterest: a, off: true } : { adsInterest: a }
      case 'kw': return d.keywords.includes(a) ? { adsKeyword: a, off: true } : { adsKeyword: a }
      case 'head': return d.ads[ad]?.headline === b ? null : { adsHeadline: b, ad }
      case 'desc': return d.ads[ad]?.desc === DESCS[Number(b)] ? null : { adsDesc: DESCS[Number(b)], ad }
      case 'next': return { adsNext: true }
      case 'back': return { adsBack: true }
      case 'pay': return st.paid ? null : { adsPay: true }
      case 'publish': return { adsPublish: true }
      case 'finish': return { adsFinish: true }
      case 'enable': return { adsEnable: true }
      case 'pause': return st.paused.includes(ad) ? null : { adsPause: ad }
      case 'addC': return st.adC ? null : { adsAddAd: HEADLINE_C }
      default: return null
    }
  })()
  if (!s) return null
  // 做不了的(這一步還沒填完、不在這個畫面)就不能點
  try {
    applyStep(st, KINDS.find((k) => k in s)!, s)
  } catch {
    return null
  }
  return [s as ScriptStep]
}
