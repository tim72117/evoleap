// 演員 ads-console:教學模擬的廣告後台(如何獲利 · 投放廣告)。左側導覽、上方列、建立廣告活動的六步、發布後的成效報表。
// 不連任何廣告平台,不使用任何平台的標誌或圖檔,數字是虛構示例,也沒有任何付款欄位。
// 單獨當演員用,也可以當 env-tabs 的分頁(分頁寫 "view": "ads",步驟加 "env")。
//
// props:account 帳戶名稱(預設「小森烘焙」)、domain 廣告的網址(預設 komori-bakery.example)
//   url    有寫就在後台外面包一層瀏覽器視窗(沿用 browser 演員的外框),網址列顯示它
//   agent  true:後台由 AI 透過 API 寫入的演法。不顯示「請 AI…」、逐欄建立的按鈕
//          走到下一件要本人做的事時發 bw:cue(pay、enable、finish、review、enableC、end),互動模式的時間軸跟著走
//   rounds:討論要照順序的提示詞(全文)。.ad-app 的 data-round 是對話裡已經送出幾句,asks.when 用它只列當下那一句
//   chat  :(有 rounds 才用)要讀哪一位 ai-assistant 的對話,寫它在 cast 的代號;沒寫就讀舞台上第一位
//
// 動作(依序操作;欄位只能在它那一步操作,對不上狀態時載入就報錯):
//   { "adsNew": true }                     按「新廣告活動」
//   { "adsGoal": "leads|sales|traffic" }   步驟 1 目標
//   { "adsType": "search|display|video" }  步驟 2 活動類型
//   { "adsBudget": 500 } { "adsDays": 3 } { "adsBid": "conversions|clicks" } { "adsConv": "reserve|none" }   步驟 3
//   { "adsGeo": "台中市" } { "adsAge": "25–45" } { "adsInterest": "甜點" } { "adsKeyword": "台中可頌" }   步驟 4(興趣、關鍵字加 "off": true 是移除)
//   { "adsHeadline": "栗子季開賣", "ad": "A" } { "adsDesc": "…", "ad": "A" }   步驟 5(ad 是 A 或 B,預設 A)
//   { "adsPay": true }                     步驟 6:本人在平台上設定好付款(模擬,沒有欄位)
//   { "adsPublish": true }                 步驟 6:發布(進入審核)
//   { "adsNext": true } { "adsBack": true }  下一步、上一步(這一步沒填完不能下一步)
//   { "adsFinish": true }                  三天後,打開成效報表
//   { "adsPause": "A" } { "adsAddAd": "新標題" }   在報表停掉一則、加一則新的(第二輪)
//   { "adsMark": "budget|pay|check|A|B|cpa|none" }   框起來提醒看哪裡(下一個動作就消失)
//   { "adsAsk": "budget|audience|headline|report" }   按「請 AI 寫／分析」(只記下要問什麼,AI 介面由外面接)
//   { "adsApply": "<同上>", "value": {…} }           把 AI 的回覆套回欄位(value 不寫就用預設示例回覆;欄位見 model.ts 的 AskValue)
//   { "adsAskClose": true }                          不套用,結束這次詢問
//   { "adsCreate": { goal, type, budget, days, bid, conv, geo, age, interests, keywords, ads } }   一次建好整個活動,停在「暫停」
//   { "adsUpdate": { "pause": "A", "addAd": "新標題" } }   在報表一次調整;新加的廣告是暫停的
//   { "adsEnable": true }                  本人啟用(暫停的活動要先 adsPay;報表上啟用新加的廣告)
//
// 接 AI 介面的方式(唯一的介面):問的項目一改變,對外訊號 'base:ask'(signals():ActorInstance 的訊號,由狀態推導;舞台依 cast.<AI 演員>.listens: "<這位的代號>" 轉給 AI 演員的 hear),
//   值是 AskRequest(model.ts:id、seq、title、prompt、reply、applyLabel、apply)或 null(收起);變了同時發 DOM 事件 'actor:signal' 叫舞台現在來問。
//   根元素的 data-ask 同時是目前的項目代號。套用:在這位演員身上演 detail.apply;收起:演 { "adsAskClose": true }。
// 目標:window、nav、top、main、preview、summary、report,以及可以點的東西 ads:new、ads:goal:<id>、ads:type:<id>、ads:budget:<數>、ads:days:<數>、
//   ads:bid:<id>、ads:conv:<id>、ads:geo:<名>、ads:age:<段>、ads:interest:<名>、ads:kw:<詞>、ads:head:<A|B>:<標題>、ads:desc:<A|B>:<0|1>、
//   ads:next、ads:back、ads:pay、ads:publish、ads:finish、ads:pause:<A|B>、ads:addC、ads:ask:<budget|audience|headline|report>
import { kit } from '../../kit'
import { defineActor } from '../../types'
import { webSize } from '../../webSize'
import '../browser/actor.css'
import { openBrowserShell } from '../browser/actor'
import './actor.css'
import {
  AGES, BIDS, BUDGETS, CONVS, DAYS, DESCS, GEOS, GOALS, HEADLINES, HEADLINE_C, INTERESTS, KEYWORDS, KINDS, STEPS, TYPES,
  applyStep, askRequest, cueOf, initState, missing, pressSteps, report, targetOf, type AdId, type AdsState, type AskId, type Kind, type Option, type Step,
} from './model'

const WRITE_MS = 2600
const TYPED: readonly Kind[] = ['adsBudget', 'adsGeo', 'adsKeyword', 'adsHeadline', 'adsDesc', 'adsAddAd']
const nt = (n: number): string => `NT$${n.toLocaleString('en-US')}`
const num = (n: number): string => n.toLocaleString('en-US')
const e = (s: string): string => kit.esc(s)
const label = (list: Option[], id: string | null): string => list.find((o) => o.id === id)?.label ?? '未選'

type Ctx = { st: AdsState; pressable: boolean; domain: string; agent: boolean; reveal: number }

/** 可以點的東西:互動時是 button,影片裡是一般區塊 */
function hit(c: Ctx, name: string, cls: string, body: string, on = false, disabled = false): string {
  const attrs = `class="${cls}${on ? ' is-on' : ''}${disabled ? ' is-off' : ''}" data-t="${e(name)}"`
  return c.pressable
    ? `<button type="button" ${attrs} aria-pressed="${on}"${disabled ? ' disabled' : ''}>${body}</button>`
    : `<div ${attrs}>${body}</div>`
}
const chips = (c: Ctx, prefix: string, values: (string | number)[], on: (v: string | number) => boolean, text: (v: string | number) => string = String): string =>
  `<div class="ad-chips">${values.map((v) => hit(c, `ads:${prefix}:${v}`, 'ad-chip', e(text(v)), on(v))).join('')}</div>`
const askBtn = (c: Ctx, id: AskId, text: string): string => c.agent ? '' : hit(c, `ads:ask:${id}`, 'ad-ask', `<i aria-hidden="true">✦</i>${text}`, c.st.ask === id)
const cards = (c: Ctx, prefix: string, list: Option[], value: string | null): string =>
  `<div class="ad-cards">${list.map((o) => hit(c, `ads:${prefix}:${o.id}`, 'ad-card', `<b>${e(o.label)}</b><span>${e(o.sub ?? '')}</span>`, value === o.id)).join('')}</div>`
const field = (title: string, value: string, body: string, mark = false): string =>
  `<div class="ad-field${mark ? ' is-mark' : ''}"><div class="ad-flabel">${title}</div><div class="ad-input${value ? '' : ' is-empty'}">${value ? e(value) : '尚未填寫'}</div>${body}</div>`

function preview(c: Ctx): string {
  const { keywords, ads } = c.st.draft
  return `<aside class="ad-preview" data-t="preview"><h4>搜尋結果預覽</h4><div class="ad-query">${e(keywords[0] ?? '台中可頌')}</div>
    ${(['A', 'B'] as AdId[]).map((k) => `<div class="ad-result"><div class="ad-sponsor"><b>贊助</b> ${e(c.domain)} <i>版本 ${k}</i></div>
      <div class="ad-rtitle">${e(ads[k].headline || '(標題)')}</div><div class="ad-rdesc">${e(ads[k].desc || '(說明)')}</div></div>`).join('')}</aside>`
}

function stepBody(c: Ctx): string {
  const { st } = c
  const d = st.draft
  switch (st.step) {
    case 0: return `<h3>這次廣告想達成什麼？</h3>${cards(c, 'goal', GOALS, d.goal)}`
    case 1: return `<h3>選擇活動類型</h3>${cards(c, 'type', TYPES, d.type)}`
    case 2:
      return `<div class="ad-head"><h3>預算與出價</h3>${askBtn(c, 'budget', '請 AI 建議')}</div>
        ${field('每日預算', d.budget ? nt(d.budget) : '', chips(c, 'budget', BUDGETS, (v) => d.budget === v, (v) => nt(Number(v))), st.mark === 'budget')}
        ${field('投放天數', d.days ? `${d.days} 天` : '', chips(c, 'days', DAYS, (v) => d.days === v, (v) => `${v} 天`), st.mark === 'budget')}
        <p class="ad-estimate${st.mark === 'budget' ? ' is-mark' : ''}">${d.budget && d.days ? `預估最多花費 <b>${nt(d.budget * d.days)}</b>` : '填好每日預算和天數，這裡會算出最多花多少'}</p>
        <div class="ad-flabel">出價方式</div>${cards(c, 'bid', BIDS, d.bid)}
        <div class="ad-flabel">轉換目標</div>${cards(c, 'conv', CONVS, d.conv)}`
    case 3:
      return `<div class="ad-head"><h3>誰會看到這則廣告？</h3>${askBtn(c, 'audience', '請 AI 建議')}</div>
        ${field('地區', d.geo ?? '', chips(c, 'geo', GEOS, (v) => d.geo === v))}
        ${field('年齡', d.age ?? '', chips(c, 'age', AGES, (v) => d.age === v))}
        ${field('興趣(選填)', d.interests.join('、'), chips(c, 'interest', INTERESTS, (v) => d.interests.includes(String(v))))}
        ${field('關鍵字', d.keywords.join('、'), chips(c, 'kw', KEYWORDS, (v) => d.keywords.includes(String(v))))}`
    case 4:
      return `<div class="ad-head"><h3>寫兩個版本來比較</h3>${askBtn(c, 'headline', '請 AI 寫')}</div><div class="ad-split"><div>${(['A', 'B'] as AdId[]).map((k) => `<fieldset class="ad-version"><legend>廣告 ${k}</legend>
          ${field('標題', d.ads[k].headline, chips(c, `head:${k}`, HEADLINES[k], (v) => d.ads[k].headline === v))}
          ${field('說明', d.ads[k].desc, `<div class="ad-chips">${DESCS.map((t, i) => hit(c, `ads:desc:${k}:${i}`, 'ad-chip', `說明 ${i + 1}`, d.ads[k].desc === t)).join('')}</div>`)}
        </fieldset>`).join('')}</div>${preview(c)}</div>`
    default: {
      return `<h3>檢查後再發布</h3>
        ${summaryList(c)}
        <div class="ad-pay${st.mark === 'pay' ? ' is-mark' : ''}"><div><b>付款方式</b><span>付款資料只由你本人在廣告平台上輸入，不要交給別人，也不要貼給 AI。這個模擬畫面沒有付款欄位。</span></div>
          ${hit(c, 'ads:pay', 'ad-btn is-tonal', st.paid ? '已由本人設定' : '我本人設定好了', st.paid)}</div>`
    }
  }
}

/** 一次寫進後台的摘要:reveal(0–1)是寫到哪 */
function summaryRows(st: AdsState): [string, string][] {
  const d = st.draft
  return [
    ['目標', label(GOALS, d.goal)], ['活動類型', label(TYPES, d.type)],
    ['預算', d.budget && d.days ? `每天 ${nt(d.budget)}，${d.days} 天，最多 ${nt(d.budget * d.days)}` : '未填'],
    ['出價', label(BIDS, d.bid)], ['轉換目標', label(CONVS, d.conv)],
    ['地區與年齡', `${d.geo ?? '未填'} · ${d.age ?? '未填'}`], ['興趣', d.interests.join('、') || '不限'], ['關鍵字', d.keywords.join('、') || '未填'],
    ['廣告 A', d.ads.A.headline || '未填'], ['廣告 B', d.ads.B.headline || '未填'],
  ]
}
const summaryList = (c: Ctx): string => {
  const rows = summaryRows(c.st)
  const shown = Math.ceil(rows.length * c.reveal)
  return `<dl class="ad-summary${c.st.mark === 'check' ? ' is-mark' : ''}" data-t="summary">${rows.map(([k, v], i) => `<div><dt>${k}</dt><dd>${i < shown ? e(v) : '…'}</dd></div>`).join('')}</dl>`
}

function pausedView(c: Ctx): string {
  const { st } = c
  return `<div class="ad-head"><h3>栗子季測試廣告</h3><em class="ad-status">已暫停</em></div>
    <p class="ad-note">AI 透過 API 一次寫好的內容。還沒啟用，不會花錢。</p>${summaryList(c)}
    <div class="ad-pay${st.mark === 'pay' ? ' is-mark' : ''}"><div><b>只有你能做</b><span>帳戶驗證和付款資料，由你本人在廣告平台上完成，不要貼給 AI。這個模擬畫面沒有付款欄位。</span></div>
      ${hit(c, 'ads:pay', 'ad-btn is-tonal', st.paid ? '已由本人完成' : '我本人完成了', st.paid)}</div>
    <div class="ad-actions">${hit(c, 'ads:enable', 'ad-btn is-primary', '檢查好了，啟用', false, !st.paid)}</div>`
}

function wizard(c: Ctx): string {
  const { st } = c
  const lack = missing(st, st.step)
  const all = STEPS.flatMap((_, i) => missing(st, i))
  const last = st.step === STEPS.length - 1
  return `<div class="ad-wizard"><ol class="ad-steps">${STEPS.map((s, i) => `<li class="${i === st.step ? 'is-now' : i < st.step ? 'is-done' : ''}"><i>${i < st.step ? '✓' : i + 1}</i><span>${s}</span></li>`).join('')}</ol>
    <div class="ad-panel"><p class="ad-progress">步驟 ${st.step + 1}/${STEPS.length} · ${STEPS[st.step]}</p>${stepBody(c)}</div></div>
    <div class="ad-foot">${st.step ? hit(c, 'ads:back', 'ad-btn', '上一步') : ''}<span class="ad-lack">${lack.length ? `還缺：${lack.join('、')}` : ''}</span>
      ${last ? hit(c, 'ads:publish', 'ad-btn is-primary', '發布廣告活動', false, !!all.length) : hit(c, 'ads:next', 'ad-btn is-primary', '下一步', false, !!lack.length)}</div>`
}

function campaigns(c: Ctx): string {
  const { st } = c
  const d = st.draft
  if (st.view === 'home' && c.agent)
    return `<div class="ad-head"><h3>廣告活動</h3></div><div class="ad-empty"><b>還沒有廣告活動</b><span>和 AI 討論好、確認之後，由它一次建立。</span></div>`
  if (st.view === 'home')
    return `<div class="ad-head"><h3>廣告活動</h3>${hit(c, 'ads:new', 'ad-btn is-primary', '＋ 新廣告活動')}</div>
      <div class="ad-empty"><b>還沒有廣告活動</b><span>按「新廣告活動」開始建立第一個測試廣告。</span></div>`
  return `<div class="ad-head"><h3>廣告活動</h3></div>
    <div class="ad-campaign"><div><b>栗子季測試廣告</b><span>${e(label(TYPES, d.type))} · 每天 ${nt(d.budget ?? 0)} · ${d.days} 天</span></div><em class="ad-status">審核中</em></div>
    <p class="ad-note">廣告通過審核才會開始投放，預算花完或天數到了就停。</p>
    ${hit(c, 'ads:finish', 'ad-btn is-tonal', '快轉到 3 天後看成效')}`
}

function reportView(c: Ctx): string {
  const { st } = c
  const { rows, total } = report(st)
  const ctr = (clicks: number, imps: number): string => (imps ? `${((clicks / imps) * 100).toFixed(1)}%` : '—')
  const conv = (n: number | null): string => (n === null ? '—' : num(n))
  const cpa = (cost: number, n: number | null): string => (n ? nt(Math.round(cost / n)) : '—')
  const stat = (name: string, value: string, mark = false): string => `<div class="ad-stat${mark ? ' is-mark' : ''}"><span>${name}</span><b>${value}</b></div>`
  return `<div class="ad-head"><h3>成效報表 · 栗子季測試廣告</h3><span class="ad-range">3 天</span>${askBtn(c, 'report', '請 AI 分析')}</div>
    <div class="ad-stats" data-t="report">${stat('曝光', num(total.impressions))}${stat('點擊', num(total.clicks))}${stat('點閱率', ctr(total.clicks, total.impressions))}
      ${stat('花費', nt(total.cost))}${stat('轉換', conv(total.conversions))}${stat('每次轉換成本', cpa(total.cost, total.conversions), st.mark === 'cpa')}</div>
    <div class="ad-rows">${rows.map((r) => `<div class="ad-row${st.mark === r.id || st.mark === 'cpa' ? ' is-mark' : ''}${r.paused ? ' is-paused' : ''}" data-t="ads:row:${r.id}">
      <div class="ad-rname"><b>廣告 ${r.id}</b><span>${e(r.headline)}</span><em class="ad-status">${r.paused ? '已暫停' : '已結束'}</em></div>
      <dl><div><dt>曝光</dt><dd>${num(r.impressions)}</dd></div><div><dt>點擊</dt><dd>${num(r.clicks)}</dd></div><div><dt>點閱率</dt><dd>${ctr(r.clicks, r.impressions)}</dd></div>
        <div><dt>花費</dt><dd>${nt(r.cost)}</dd></div><div><dt>轉換</dt><dd>${conv(r.conversions)}</dd></div><div><dt>每次轉換成本</dt><dd>${cpa(r.cost, r.conversions)}</dd></div></dl>
      ${hit(c, `ads:pause:${r.id}`, 'ad-btn', r.paused ? '已暫停' : '暫停這一則', r.paused)}</div>`).join('')}
      ${st.adC ? `<div class="ad-row is-new"><div class="ad-rname"><b>廣告 C</b><span>${e(st.adC)}</span><em class="ad-status">${st.adCState === 'paused' ? '已暫停' : '審核中'}</em></div>${st.adCState === 'paused' ? hit(c, 'ads:enable', 'ad-btn is-primary', '檢查好了，啟用廣告 C') : ''}</div>` : ''}</div>
    ${c.agent ? '' : `<div class="ad-actions">${hit(c, 'ads:addC', 'ad-btn is-tonal', `＋ 新增廣告 C：${e(HEADLINE_C)}`, !!st.adC)}${hit(c, 'ads:new', 'ad-btn', '建立另一個廣告活動')}</div>`}
    <p class="ad-note">虛構的示例數字。轉換筆數很少時，多跑一輪再下結論。</p>`
}

/** 打字中的動作:畫面上只出現前面幾個字(數字欄位打完才出現) */
function typing(prev: AdsState, st: AdsState, kind: Kind, step: Step, p: number): AdsState {
  const v = step[kind]
  if (p >= 1 || typeof v !== 'string') return p >= 0.6 ? st : prev
  const part = v.slice(0, Math.ceil(v.length * p))
  const d = st.draft
  if (kind === 'adsHeadline' || kind === 'adsDesc') {
    const k = step.ad ?? 'A'
    return { ...st, draft: { ...d, ads: { ...d.ads, [k]: { ...d.ads[k], [kind === 'adsHeadline' ? 'headline' : 'desc']: part } } } }
  }
  if (kind === 'adsGeo') return { ...st, draft: { ...d, geo: part } }
  if (kind === 'adsKeyword' && !step.off) return { ...st, draft: { ...d, keywords: [...prev.draft.keywords, part] } }
  if (kind === 'adsAddAd') return { ...st, adC: part }
  return st
}

export default defineActor<Kind, Step, Record<string, unknown>, AdsState, string>({
  name: 'ads-console',
  page: true,
  selfPress: true,
  kinds: [...KINDS],
  duration: (kind, step) => {
    const v = step[kind]
    if (kind === 'adsMark') return 500
    if (kind === 'adsPublish' || kind === 'adsFinish' || kind === 'adsEnable') return 1100
    if (kind === 'adsCreate' || kind === 'adsUpdate') return WRITE_MS
    return TYPED.includes(kind) ? 450 + String(v).length * 45 : 550
  },
  autoFocus: () => false,
  cursor: (kind, step) => (kind === 'adsMark' || kind === 'adsCreate' || kind === 'adsUpdate' ? null : { moves: [{ at: 80, target: targetOf(kind, step) }], clickAt: 180 }),
  init: initState,
  apply: applyStep,

  mount(root, props) {
    root.classList.add('A-ads-console')
    const fit = props.look === 'card' ? webSize(root) : null
    const account = typeof props.account === 'string' ? props.account : '小森烘焙'
    const domain = typeof props.domain === 'string' ? props.domain : 'komori-bakery.example'
    const pressable = !!root.closest('[data-pressable]')
    const agent = props.agent === true
    const rounds = Array.isArray(props.rounds) ? (props.rounds as string[]) : []
    const nav = ['總覽', '廣告活動', '目標', '工具', '帳單']
    const url = typeof props.url === 'string' ? props.url : ''
    const page = `<div class="ad-app">
      <header class="ad-top" data-t="top"><span class="ad-mark" aria-hidden="true"><i></i><i></i><i></i></span><b>廣告後台</b><span class="ad-account">${e(account)}</span><span class="ad-sim">教學模擬</span></header>
      <div class="ad-body"><nav class="ad-nav" data-t="nav" aria-label="後台導覽">${nav.map((n) => `<span class="${n === '廣告活動' ? 'is-on' : ''}">${n}</span>`).join('')}</nav>
        <div class="ad-main" data-t="main"></div></div></div>`
    let shell: ReturnType<typeof openBrowserShell> | null = null
    if (url) {
      root.innerHTML = '<div class="ad-chrome"></div>'
      shell = openBrowserShell(root.querySelector<HTMLElement>('.ad-chrome')!, { url: e(url), body: page })
    } else root.innerHTML = page
    const q = <E extends Element = HTMLElement>(sel: string) => root.querySelector(sel) as unknown as E
    const main = q('.ad-main')
    const app = q('.ad-app')
    // 對話送出到第幾句:讀指定 AI 助手(props.chat 的演員代號;沒寫就用舞台上第一位 ai-assistant)聊天畫面的學員訊息,畫面本來就只由時間決定
    const stageEl = rounds.length ? root.closest('.live-stage') : null
    const chatCode = typeof props.chat === 'string' ? props.chat : ''
    const chatOf = (): Element | null => (chatCode ? stageEl?.querySelector(`.slot[data-cast="${CSS.escape(chatCode)}"]`) : stageEl?.querySelector('.A-ai-assistant')) ?? null
    const squash = (s: string): string => s.replace(/\s+/g, '')
    const count = (): void => {
      const said = [...(chatOf()?.querySelectorAll('.af-chat-host .cd-log .user') ?? [])].map((n) => squash(n.textContent ?? ''))
      const n = String(rounds.filter((p) => said.some((s) => s.includes(squash(p)))).length)
      if (app.dataset.round !== n) app.dataset.round = n
    }
    if (stageEl) new MutationObserver(count).observe(stageEl, { subtree: true, childList: true, characterData: true })
    const byName = (name: string): HTMLElement | null => [...root.querySelectorAll<HTMLElement>('[data-t]')].find((el) => el.dataset.t === name) ?? null
    let latest: AdsState | null = null
    let shownSeq = -1
    let shownPage = ''
    let shownAsk = ''
    let shownCue: string | null = null

    /** 現在要問的項目(對外的訊號 base:ask);和畫面一樣由狀態推導,動作還在演(滑鼠還沒點到)時維持上一個 */
    let asked: ReturnType<typeof askRequest> | null = null
    /** 要問的項目換了才發事件(重畫、拖時間軸回到同一次詢問不重發) */
    const announce = (st: AdsState): void => {
      const key = st.ask ? `${st.ask}:${st.askSeq}` : ''
      if (key === shownAsk) return
      shownAsk = key
      if (st.ask) root.dataset.ask = st.ask
      else delete root.dataset.ask
      asked = st.ask ? askRequest(st, st.ask) : null
      root.dispatchEvent(new CustomEvent('actor:signal', { bubbles: true, composed: true }))
    }

    /** 換頁回到頂端;做了新動作就捲到看得到操作的地方(只在動作換了的時候,學員自己捲的不蓋掉) */
    const follow = (st: AdsState): void => {
      const page = `${st.view}:${st.step}`
      if (page !== shownPage) {
        shownPage = page
        main.scrollTop = 0
      }
      const box = main.getBoundingClientRect()
      if (st.seq === shownSeq || !box.height) return
      shownSeq = st.seq
      const el = main.querySelector<HTMLElement>('.is-mark') ?? (st.at ? byName(st.at) : null)
      if (!el || el.closest('.ad-foot')) return
      const r = el.getBoundingClientRect()
      const scale = box.height / main.offsetHeight || 1
      const foot = (main.querySelector('.ad-foot')?.getBoundingClientRect().height ?? 0) + 8 * scale
      if (r.top < box.top || r.bottom > box.bottom - foot) main.scrollTop += (r.top - box.top) / scale - main.clientHeight * 0.3
    }

    return {
      render(frame) {
        fit?.()
        shell?.fit()
        const view = frame.view
        if (!view) return
        latest = view.state
        const ev = view.ev
        // 換頁的動作(下一步、發布)前半段停在原畫面,讓滑鼠點下去
        let st = view.state
        if (ev && ev.p < 1 && (KINDS as readonly string[]).includes(ev.kind)) st = typing(view.prev, view.state, ev.kind as Kind, ev.step as unknown as Step, ev.p)
        const writing = !!ev && ev.kind === 'adsCreate' && ev.p < 1
        if (writing) st = view.state
        const c: Ctx = { st, pressable, domain, agent, reveal: writing ? ev!.p : 1 }
        app.dataset.view = st.view
        count()
        const html = st.view === 'wizard' ? wizard(c) : st.view === 'paused' ? pausedView(c) : st.view === 'report' ? reportView(c) : campaigns(c)
        const focused = document.activeElement instanceof HTMLElement && main.contains(document.activeElement) ? document.activeElement.dataset.t : undefined
        if (kit.setIf(main, 'html', html) && focused) byName(focused)?.focus({ preventScroll: true })
        follow(st)
        // 按鈕的動作演完(滑鼠點到了)才通知
        if (!ev || ev.p >= 1) {
          announce(view.state)
          const cue = agent ? cueOf(view.state) : null
          if (cue !== shownCue) {
            shownCue = cue
            if (cue) setTimeout(() => root.dispatchEvent(new CustomEvent('bw:cue', { bubbles: true, detail: cue })))
          }
        }
      },
      press: (name) => (latest ? pressSteps(latest, name) : null),
      signals: () => ({ 'base:ask': asked }),
      target(name) {
        if (name === 'window') return root
        if (name === 'main') return main
        if (name === 'nav') return q('.ad-nav')
        if (name === 'top') return q('.ad-top')
        return byName(name)
      },
    }
  },
})
