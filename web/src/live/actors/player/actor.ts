// 演員 player(原型 prototype):「播放器的殼」的仿製品,給介紹播放器操作的課在舞台內示範用。
// 全部是自己畫的 DOM/CSS(抄播放器外觀風格),不 import shell.ts、不掛 document 事件、不碰 localStorage / mediaSession;
// 它不是真的播放器,按它不會讓課程前進或暫停,只會依腳本演出動畫。畫面只由狀態與時間決定。
//
// props(登場設定):
//   look      "capsule"(目前唯一;預設):畫面區 + 下方浮空控制(播放鈕、進度條與章節記號、時間)+ 膠囊 + 右側直立小工具列
//   chapters  [{ at: 0~1, title }] 章節記號位置與名稱(預設 3 個)
//   progress  起始進度 0~1(預設 0)
//   total     全長(秒,只用來顯示時間;預設 180)
//   label     畫面區中央的示意文字(預設「課程畫面」)
//   tools     右側直立小工具列一開始顯不顯示(預設 true);之後用動作 { "tools": true|false } 在時間軸上顯示/隱藏
//   controls  下方控制列(進度條、時間、膠囊、手機底部列)一開始顯不顯示(預設 true);之後用動作 { "controls": true|false } 淡入/淡出;不顯示時畫面區(與基底)鋪滿整個畫面,和真舞台基底的課程畫面同大同位置
//   ai        示範用 AI 面板給展示員的設定(同 ai-assistant 的 props.ai:title、folder、dark、labels…);只畫示範,不接流程
//   base      假播放器的基底:{ actor, props }。畫面區(.pl-screen)是一個迷你舞台,基底排位(data-slot="base")鋪滿、在最底層,
//             被包覆的演員(例如課程畫面)放進去;控制列、假工具列、示範面板是疊在它上面的其他單元。沒寫就只有 label 文字
//
// 動作:
//   { "play": true } / { "pause": true }   播放鈕圖示切換
//   { "seek": { "to": 0.6 } }              進度條從目前位置滑到 0~1 的位置(0.9 秒)
//   { "jump": 2 }                          點第幾個章節記號(從 0 算),進度跳到那裡(0.9 秒)
//   { "tools": false } / { "tools": true }  右側假工具列淡出/淡入(0.4 秒,可用 ms 覆寫;進度拖回去會回到那個時間點的樣子)
//   { "controls": false }                  下方控制列(進度條、時間、膠囊、手機底部列)淡出/淡入(0.4 秒)
//   { "playMode": "interact" | "auto" }    點『互動模式』膠囊:自動播放 ⇄ 互動模式(膠囊的深色底跟著換邊、按鈕按下去)
//   { "hands": true | false | null }       互動模式下的『輪到你』:true = 停下來等學員(膠囊升起成『下一段/離開互動』、橘色呼吸圈圈住學員下一步該按的地方);
//                                          false = 課程正在說話(學員的操作先停著:假工具列的 AI 鈕、建議句、送出鈕變淡);null = 不標示
//   { "leave": true }                      按『離開互動』:回到自動播放,播放中、進度往前走一小段(0.9 秒)
//   { "breathe": "btn:mode" | null }       橘色呼吸圈圈住指定目標(同 attend 提示圈);null 收掉;優先於 hands 的預設圈法
//   { "scriptHere": true | false }         假工具列的 AI 鈕上出現綠色呼吸燈(腳本這邊開著、學員這邊沒開的提示,同 data-script-here)
//   { "inner": { …基底演員的動作… } }       轉給基底裡的演員(寫法與 device、phone-frame 的 inner 相同)
//   { "tap": "next" }                      按下按鈕(0.6 秒的按下動畫);next 會前進到下一個章節記號
//                                          按鈕:play(播放/暫停切換)、next(下一段)、leave(離開互動)、toggle、ai(只有按下動畫,不開面板)
//   示範用 AI 面板(畫在假播放器自己的畫面區內,只畫不接流程;名稱帶 demo,不和 ai-assistant 的動作混淆):
//   { "demoOpen": true } / { "demoClose": true }   面板打開/收起
//   { "demoSuggest": ["…"] | null }                輸入框上方的建議句;null 清掉
//   { "demoAi": { "user": "…" } }                  對話多一則(詞彙同 ai-assistant 的 ai:user、thinking、say、tool、edit、todos、ask、choose、mode)
//
// 目標:screen、base(基底排位)、bar(進度條)、knob、chapters、chapter:N、capsule、tools、btn:<按鈕>;基底演員自己的目標名稱原樣轉發(player 自己的名稱優先)。
import { kit } from '../../kit'
import '../../../studio/interactive/attend.css'
import { defineActor, type ActorInstance, type CommonStepFields, type CursorPlan } from '../../types'
import { presenterOf, type PresenterHandle } from '../ai-assistant/presenters'
import type { ActorView } from '../../types'
import type { ReplyStep } from '../ai-assistant/model'
import { checkWrapProps, mountEmbedded, wrapApply, wrapCursor, wrapDuration, wrapInit, wrapInterrupts, wrappedNamesOf, type WrapProps, type WrapState } from '../../wrapActor'
import { ensureActors } from '../lazy'
import { applyDemo, demoDuration, demoView, DEMO_KINDS, initDemoAi, isDemoKind, type DemoAiState } from './demoAi'
import './actor.css'
// 互動控制器(膠囊)用互動頁的真樣式:只取 CSS module 的 class 名稱(不改互動頁),外觀與互動頁共用同一份 CSS
import pageStyles from '../../../studio/interactive/InteractiveScenePage.module.css'

export type PlayerLook = 'capsule'
export interface PlayerChapter { at: number; title: string }
export interface PlayerProps {
  look?: PlayerLook
  chapters?: PlayerChapter[]
  progress?: number
  total?: number
  label?: string
  tools?: boolean
  controls?: boolean
  ai?: Record<string, unknown>
  /** 假播放器的基底:放進基底排位的演員 */
  base?: WrapProps
}
export interface PlayerState { pos: number; playing: boolean; chapters: PlayerChapter[]; total: number; ai: DemoAiState; base: WrapState | null; tools: boolean; controls: boolean; mode: PlayMode; hands: boolean | null; breathe: string | null; hint: boolean }
export type PlayMode = 'auto' | 'interact'
export type PlayerStep = CommonStepFields & {
  play?: boolean
  pause?: boolean
  seek?: { to: number }
  jump?: number
  tap?: string
  demoOpen?: boolean
  demoClose?: boolean
  demoSuggest?: string[] | null
  demoAi?: ReplyStep
  inner?: Record<string, unknown>
  tools?: boolean
  controls?: boolean
  playMode?: PlayMode
  hands?: boolean | null
  leave?: boolean
  breathe?: string | null
  scriptHere?: boolean
}
type Kind = 'play' | 'pause' | 'seek' | 'jump' | 'tap' | 'inner' | 'tools' | 'controls' | 'playMode' | 'hands' | 'leave' | 'breathe' | 'scriptHere' | (typeof DEMO_KINDS)[number]
type Target = 'screen' | 'base' | 'bar' | 'knob' | 'chapters' | 'capsule' | 'tools' | (string & {})

export const BUTTONS = ['play', 'next', 'leave', 'toggle', 'ai'] as const
const DEFAULT_CHAPTERS: PlayerChapter[] = [
  { at: 0, title: '開場' },
  { at: 0.38, title: '怎麼操作' },
  { at: 0.72, title: '動手試試' },
]
const MOVE_MS = 900
const TAP_MS = 600
const TOOLS_MS = 400
const LEAVE_MS = 900
/** 離開互動後進度往前走的距離(0~1) */
const LEAVE_ADV = 0.05

const fail = (msg: string): never => {
  throw new Error(`player:${msg}`)
}
const unit = (v: unknown, what: string): number => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 1) fail(`${what} 要是 0 到 1 的數字`)
  return v as number
}
const ease = (p: number): number => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2)

/** 純函式:某個狀態下,tap 某個按鈕後的新狀態(next = 前進到下一個章節記號,沒有下一個就到尾端) */
export function tapState(st: PlayerState, name: string): PlayerState {
  if (!(BUTTONS as readonly string[]).includes(name)) fail(`tap 沒有按鈕「${name}」(只有 ${BUTTONS.join('、')})`)
  if (name === 'play') return { ...st, playing: !st.playing }
  if (name === 'next') {
    const next = st.chapters.find((c) => c.at > st.pos + 1e-6)
    return { ...st, pos: next ? next.at : 1 }
  }
  return st
}

// 圖示與標記逐字取自真播放器(shell.ts 的 ICON、互動頁的互動控制器、舞台工具列的樣子);shell.ts 的 ICON 沒有 export,這裡複製一份
const ICON = {
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>',
  fs: '<svg viewBox="0 0 24 24"><path d="M5 9V5h4V3H3v6zm10-6v2h4v4h2V3zM5 15H3v6h6v-2H5zm14 0v4h-4v2h6v-6z"/></svg>',
  cc: '<svg viewBox="0 0 24 24"><path d="M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm6.5 5.2A2.6 2.6 0 0 0 8.4 9.3c-1.5 0-2.4 1.1-2.4 2.7s.9 2.7 2.4 2.7c1 0 1.7-.4 2.1-1l-1-.6c-.2.3-.6.5-1 .5-.8 0-1.2-.6-1.2-1.6s.4-1.6 1.2-1.6c.4 0 .8.2 1 .5zm6.5 0a2.6 2.6 0 0 0-2.1-.9c-1.5 0-2.4 1.1-2.4 2.7s.9 2.7 2.4 2.7c1 0 1.7-.4 2.1-1l-1-.6c-.2.3-.6.5-1 .5-.8 0-1.2-.6-1.2-1.6s.4-1.6 1.2-1.6c.4 0 .8.2 1 .5z"/></svg>',
  ctlPlay: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor"><path d="M7 5.4v13.2a.8.8 0 0 0 1.2.7l10.4-6.6a.8.8 0 0 0 0-1.4L8.2 4.7A.8.8 0 0 0 7 5.4Z"/></svg>',
  ctlPause: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
  barePause: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.500 5H17v14h-3.500z"/></svg>',
  barePlay: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.500v13l11-6.500z"/></svg>',
  toggle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"></path></svg>',
}
const clock = (sec: number): string => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`

const WHO = 'player'
/** 腳本裡所有 player 的基底要放的演員 */
export const baseNames = (script: unknown): string[] => wrappedNamesOf(script, WHO, 'base')
/** 這支 player 的基底(沒寫基底就丟錯:inner 動作沒有地方可以演) */
const baseOf = (props: PlayerProps | undefined): WrapProps => props?.base ?? fail('inner 要有基底(props.base:{ actor, props }),這個 player 沒有寫')

const actor = defineActor<Kind, PlayerStep, PlayerProps, PlayerState, Target>({
  name: WHO,
  kinds: ['play', 'pause', 'seek', 'jump', 'tap', 'inner', 'tools', 'controls', 'playMode', 'hands', 'leave', 'breathe', 'scriptHere', ...DEMO_KINDS],
  load: (script) => ensureActors(baseNames(script), script),
  // 轉給基底演員的動作照基底演員自己的規則;player 自己的動作不打斷
  interrupts: (step) => ('inner' in step ? wrapInterrupts(step) : false),
  init(props) {
    if (props.look !== undefined && props.look !== 'capsule') fail('look 目前只有 "capsule"')
    const chapters = props.chapters ?? DEFAULT_CHAPTERS
    if (!Array.isArray(chapters) || !chapters.length) fail('chapters 要是至少一個 { at, title } 的清單')
    for (const c of chapters) {
      unit(c?.at, 'chapters[].at')
      if (typeof c.title !== 'string') fail('chapters[].title 要是文字')
    }
    const total = props.total ?? 180
    if (typeof total !== 'number' || total <= 0) fail('total 要是大於 0 的秒數')
    if (props.base !== undefined) checkWrapProps(WHO, props.base)
    for (const k of ['tools', 'controls'] as const) if (props[k] !== undefined && typeof props[k] !== 'boolean') fail(`${k} 要是 true 或 false`)
    return { pos: unit(props.progress ?? 0, 'progress'), playing: false, chapters, total, ai: initDemoAi(), base: props.base ? wrapInit(WHO, props.base) : null, tools: props.tools !== false, controls: props.controls !== false, mode: 'auto', hands: null, breathe: null, hint: false }
  },
  apply(st, kind, step) {
    if (kind === 'controls') return typeof step.controls === 'boolean' ? { ...st, controls: step.controls } : fail('controls 要寫 true(顯示控制列)或 false(隱藏)')
    if (kind === 'playMode') return step.playMode === 'interact' || step.playMode === 'auto' ? { ...st, mode: step.playMode, hands: null } : fail('playMode 要寫 "interact" 或 "auto"')
    if (kind === 'hands') return step.hands === null || typeof step.hands === 'boolean' ? { ...st, hands: step.hands } : fail('hands 要寫 true(輪到你)、false(課程在說話)或 null(不標示)')
    if (kind === 'leave') return step.leave === true ? { ...st, mode: 'auto', hands: null, playing: true, pos: Math.min(1, st.pos + LEAVE_ADV) } : fail('leave 要寫 true')
    if (kind === 'breathe') return step.breathe === null || (typeof step.breathe === 'string' && step.breathe) ? { ...st, breathe: step.breathe } : fail('breathe 要寫目標名稱(例如 "btn:mode")或 null 收掉')
    if (kind === 'scriptHere') return typeof step.scriptHere === 'boolean' ? { ...st, hint: step.scriptHere } : fail('scriptHere 要寫 true 或 false')
    if (kind === 'tools') return typeof step.tools === 'boolean' ? { ...st, tools: step.tools } : fail('tools 要寫 true(顯示假工具列)或 false(隱藏)')
    if (kind === 'inner') return { ...st, base: wrapApply(WHO, st.base ?? fail('inner 要有基底(props.base)'), step) }
    if (isDemoKind(kind)) return { ...st, ai: applyDemo(st.ai, kind, step as Record<string, unknown>) }
    if (kind === 'play') return { ...st, playing: true }
    if (kind === 'pause') return { ...st, playing: false }
    if (kind === 'seek') return { ...st, pos: unit(step.seek?.to, 'seek.to') }
    if (kind === 'jump') {
      const c = st.chapters[step.jump as number]
      if (!c) fail(`jump 沒有第 ${String(step.jump)} 個章節(共 ${st.chapters.length} 個,從 0 算)`)
      return { ...st, pos: c.at }
    }
    return tapState(st, String(step.tap))
  },
  duration: (kind, step, props, prev) => (kind === 'inner' ? wrapDuration(WHO, step, baseOf(props), prev?.base ?? undefined) : kind === 'tools' || kind === 'controls' ? TOOLS_MS : kind === 'leave' ? LEAVE_MS : kind === 'playMode' ? TAP_MS : kind === 'hands' || kind === 'breathe' || kind === 'scriptHere' ? 1 : isDemoKind(kind) ? demoDuration(kind, step as Record<string, unknown>) : kind === 'seek' || kind === 'jump' ? MOVE_MS : TAP_MS),
  autoFocus: () => undefined,
  cursor(kind, step, prev): CursorPlan | null {
    if (kind === 'play' || kind === 'pause' || kind === 'tools' || kind === 'controls' || kind === 'hands' || kind === 'breathe' || kind === 'scriptHere' || kind === 'demoSuggest') return null
    if (kind === 'playMode') return { moves: [{ at: 0, target: 'btn:mode', shape: 'pointer' }], clickAt: 150 }
    if (kind === 'leave') return { moves: [{ at: 0, target: 'btn:leave', shape: 'pointer' }], clickAt: 150 }
    if (kind === 'inner') return wrapCursor(WHO, step, prev?.base ?? undefined)
    if (kind === 'demoOpen') return { moves: [{ at: 0, target: 'btn:ai', shape: 'pointer' }], clickAt: 300 }
    if (kind === 'demoClose') return { moves: [{ at: 0, target: 'btn:aiClose', shape: 'pointer' }], clickAt: 300 }
    if (kind === 'demoAi') {
      if (!('user' in (step.demoAi ?? {}))) return null
      // 使用者送出:有建議句就先點它,輸入框打完再按送出鈕
      const dur = demoDuration(kind, step as Record<string, unknown>)
      const click = Math.max(500, dur - 350)
      const first = prev?.ai.suggest ? { at: 0, target: 'aiChip', shape: 'pointer' as const } : { at: 0, target: 'aiInput', shape: 'text' as const }
      return { moves: [first, { at: Math.max(250, click - 300), target: 'aiSend', shape: 'pointer' }], clickAt: click }
    }
    const target = kind === 'seek' ? 'bar' : kind === 'jump' ? `chapter:${String(step.jump)}` : `btn:${String(step.tap)}`
    return { moves: [{ at: 0, target, shape: 'pointer' }], clickAt: kind === 'tap' ? 150 : 250 }
  },
  mount(root, props) {
    root.classList.add('A-player')
    root.dataset.prototype = ''
    root.dataset.controls = props.controls === false ? 'off' : 'on'
    const chapters = props.chapters ?? DEFAULT_CHAPTERS
    const total = props.total ?? 180
    // 進度條:和真播放器同一份標記(shell.ts 的 .vp-bar/.vp-track/.vp-ticks/.vp-knob 與 .vp-row),樣式直接吃 shell.css
    const ticks = chapters.map((c, i) => `<i data-i="${i}" title="${c.title}" style="left:${(c.at * 100).toFixed(2)}%"></i>`).join('')
    root.innerHTML =
      `<div class="pl-screen"><div class="pl-base" data-slot="base"></div><span class="pl-label"></span>` +
      // 右側浮動工具列:假工具列(收合鈕 + 交給 AI):player 自己的標記與樣式(.pl-tools/.pl-tool),不沿用舞台工具列的標記與 class,免得被舞台規則套到。外包 .A-ai-assistant 只為了讓示範面板(.af-panel)吃 ai-assistant 的樣式
      `<div class="A-ai-assistant pl-afhost"><div class="pl-tools" role="toolbar" aria-orientation="vertical" data-expanded="false">` +
      `<button type="button" class="pl-tool pl-tool-toggle" data-btn="toggle" tabindex="-1" aria-label="展開工具列">${ICON.toggle}<span>收合</span></button>` +
      `<button type="button" class="pl-tool pl-tool-ai" data-btn="ai" tabindex="-1" aria-label="交給 AI"><svg class="ai-ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"></path></svg><span>交給 AI</span></button>` +
      `</div>` +
      // 示範用 AI 面板:和 ai-assistant 的 .af-panel 同一組 class(CSS 吃 ai-assistant 的),對話由展示員畫
      `<section class="af-panel pl-aipanel" aria-hidden="true"><div class="af-chat-host"></div><button type="button" class="af-close" data-btn="aiClose" tabindex="-1" aria-label="收合">✕</button></section></div>` +
      `<div class="vp vp-float show-ui paused pl-vp"><div class="vp-ui"><div class="vp-bottom">` +
      `<div class="vp-bar"><div class="vp-track"><div class="vp-fill"></div><div class="vp-ticks">${ticks}</div><div class="vp-knob"></div></div></div>` +
      `<div class="vp-row"><button class="vp-btn vp-play" type="button" data-btn="play" tabindex="-1" aria-label="播放">${ICON.play}</button>` +
      `<span class="vp-time"><span class="vp-cur">0:00</span> / <span class="vp-dur">${clock(total)}</span></span><span class="vp-grow"></span>` +
      `<button class="vp-btn vp-cc" type="button" tabindex="-1" aria-label="字幕" aria-pressed="true">${ICON.cc}</button>` +
      `<div class="vp-ratebox"><button class="vp-btn vp-rate" type="button" tabindex="-1" aria-label="播放速度">1×</button></div>` +
      `<button class="vp-btn vp-fs" type="button" tabindex="-1" aria-label="全螢幕">${ICON.fs}</button></div>` +
      `</div></div></div>` +
      // 播放膠囊(桌機):互動頁 modeHost 的同一組標記——播放鍵 + 「互動模式」切換 + 升起後的「下一段/離開互動」(stopBtn);
      // data-raised = 停下來等學員(只顯示 stopBtn)、data-auto = 自動播放(播放鍵反黑)
      `<div class="pl-capwrap"><span class="${pageStyles.modeHost}" data-auto>` +
      `<button type="button" class="vp-btn vp-play" data-btn="play" tabindex="-1" aria-label="播放"></button>` +
      `<span class="${pageStyles.modes}" role="group" aria-label="播放方式"><button type="button" data-btn="mode" tabindex="-1" aria-pressed="false">互動模式</button></span>` +
      `<span class="${pageStyles.stopBtn}" role="group">` +
      `<button type="button" class="${pageStyles.stopPlay}" data-btn="play" tabindex="-1" aria-label="播放"></button>` +
      `<button type="button" class="${pageStyles.stopMain}" data-btn="next" data-icon tabindex="-1" aria-label="下一段">下一段</button>` +
      `<button type="button" class="${pageStyles.stopModeBtn}" data-btn="leave" tabindex="-1">離開互動</button>` +
      `</span></span></div>` +
      // 手機直拿(演員寬度窄)時互動頁把控制器放進底下工具列(bareBar):播放鍵、播放方式、倍速;停下來等學員時換成同一組 stopBtn(data-interact)
      `<div class="${pageStyles.bareBar} pl-bare"><button type="button" class="${pageStyles.barePlay}" data-btn="play" tabindex="-1" aria-label="播放"></button>` +
      `<span class="${pageStyles.modes}" role="group" aria-label="播放方式"><button type="button" data-btn="mode" tabindex="-1" aria-pressed="false">互動模式</button></span>` +
      `<span class="${pageStyles.stopBtn}" role="group">` +
      `<button type="button" class="${pageStyles.stopPlay}" data-btn="play" tabindex="-1" aria-label="播放"></button>` +
      `<button type="button" class="${pageStyles.stopMain}" data-btn="next" data-icon tabindex="-1" aria-label="下一段">下一段</button>` +
      `<button type="button" class="${pageStyles.stopModeBtn}" data-btn="leave" tabindex="-1">離開互動</button>` +
      `</span>` +
      `<span class="${pageStyles.barSpace}"></span><div class="${pageStyles.barRate}"><button type="button" tabindex="-1" aria-label="播放速度">1×</button></div></div>` +
      `</div>`
    const q = <T extends HTMLElement>(sel: string): T => root.querySelector<T>(sel)!
    q('.pl-label').textContent = props.label ?? '課程畫面'
    // 基底:放進基底排位的演員(課程畫面等);有基底就不畫示意文字
    const baseEl = q('.pl-base')
    const base = props.base ? mountEmbedded<PlayerState>(WHO, baseEl, props.base, (st) => st.base) : null
    if (base) {
      q('.pl-label').hidden = true
      root.dataset.hasBase = ''
    }
    const fill = q('.vp-fill')
    const knob = q('.vp-knob')
    const cur = q('.vp-cur')
    const vpPlay = q('.pl-vp .vp-play')
    const capPlay = q('.pl-capwrap .vp-play')
    const capHost = q(`.${pageStyles.modeHost}`)
    const capWrap = q('.pl-capwrap')
    const bare = q('.pl-bare')
    const stopPlays = [...root.querySelectorAll<HTMLElement>(`.${pageStyles.stopPlay}`)]
    const modeBtns = [...root.querySelectorAll<HTMLElement>('[data-btn="mode"]')]
    const barePlay = q(`.${pageStyles.barePlay}`)
    const toolAi = q('.pl-tool-ai')
    const buttons = [...root.querySelectorAll<HTMLElement>('[data-btn]')]
    const chapterEls = [...root.querySelectorAll<HTMLElement>('.vp-ticks i')]
    const aiPanel = q('.pl-aipanel')
    const toolsEl = q('.pl-tools')
    const aiProps = props.ai ?? {}
    const ui: PresenterHandle = presenterOf('claude').mount(q('.pl-aipanel .af-chat-host'), aiProps)
    // 面板字級跟著畫面區寬度縮(真面板約 480px 寬、16px);presenter 預設寫死 16px,這裡換成相對寬度
    q('.pl-aipanel .af-chat-host').style.fontSize = ''
    const foot = document.createElement('div')
    foot.className = 'af-foot'
    ui.composer.dock.prepend(foot)
    let footHtml = ''
    // 真播放器在窄畫面用 compact(隱藏時間);演員寬度 < 520px 時照做
    const vp = q('.pl-vp')
    const fit = (): void => {
      const narrow = root.clientWidth < 520
      vp.classList.toggle('compact', narrow)
      root.classList.toggle('pl-narrow', narrow)
    }
    fit()
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(fit).observe(root)
    // 橘色呼吸圈:和互動頁 attend.ts 同一種圈(.attend-ring,樣式在 attend.css),疊在 player 上,圈住指定元素
    const rings: HTMLElement[] = []
    const drawRings = (els: (HTMLElement | null)[]): void => {
      const base0 = root.getBoundingClientRect()
      const scale = base0.width ? root.offsetWidth / base0.width : 1
      const list = els.filter((el): el is HTMLElement => !!el && el.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) !== false)
      while (rings.length < list.length) {
        const ring = document.createElement('div')
        ring.className = 'attend-ring'
        ring.setAttribute('aria-hidden', 'true')
        root.append(ring)
        rings.push(ring)
      }
      rings.forEach((ring, i) => {
        const el = list[i]
        const r = el?.getBoundingClientRect()
        if (!el || !r || r.width < 4 || r.height < 4) return void (ring.hidden = true)
        ring.hidden = false
        const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 8
        Object.assign(ring.style, {
          left: `${(r.left - base0.left) * scale}px`,
          top: `${(r.top - base0.top) * scale}px`,
          width: `${r.width * scale}px`,
          height: `${r.height * scale}px`,
          borderRadius: `${Math.min(radius, (r.height * scale) / 2)}px`,
        })
      })
    }
    /** 『輪到你』時學員下一步該按的地方:面板沒開 = AI 鈕;開了有建議句 = 建議句;其餘 = 輸入框 */
    const autoTargets = (st: PlayerState): (HTMLElement | null)[] => {
      if (!st.ai.open) return [toolAi]
      const chips = [...foot.querySelectorAll<HTMLElement>('.af-chip')]
      return chips.length ? chips : [ui.composer.input]
    }
    const btnOf = (n: string): HTMLElement | null => {
      const scope = root.classList.contains('pl-narrow') ? '.pl-bare' : '.pl-capwrap'
      const pick = (list: HTMLElement[]): HTMLElement | null => list.find((el) => el.checkVisibility?.() !== false) ?? list[0] ?? null
      const sel = `[data-btn="${CSS.escape(n)}"]`
      return pick([...root.querySelectorAll<HTMLElement>(`${scope} ${sel}`)]) ?? pick([...root.querySelectorAll<HTMLElement>(sel)])
    }
    function targetOf(name: string, view: ActorView<PlayerState> | null): HTMLElement | null {
      if (name === 'screen') return root.querySelector('.pl-screen')
      if (name === 'base') return baseEl
      if (name === 'bar') return root.querySelector('.vp-bar')
      if (name === 'knob') return knob
      if (name === 'chapters') return root.querySelector('.vp-track')
      if (name === 'capsule') return root.querySelector(root.classList.contains('pl-narrow') ? '.pl-bare' : `.${pageStyles.modeHost}`)
      if (name === 'tools') return root.querySelector('.pl-tools')
      if (name === 'aiPanel') return aiPanel
      if (name === 'aiInput') return ui.composer.input
      if (name === 'aiSend') return ui.composer.send
      if (name === 'aiChip') return foot.querySelector<HTMLElement>('.af-chip') ?? ui.composer.input
      if (name.startsWith('chapter:')) return chapterEls[Number(name.slice(8))] ?? null
      if (name.startsWith('btn:')) return btnOf(name.slice(4))
      return base?.target(name, view) ?? null
    }
    return {
      render(frame, ms) {
        base?.render(frame, ms)
        const v = frame.view
        if (!v?.state) return
        const { state, prev, ev } = v
        let pos = state.pos
        let pressed = ''
        if (ev && (ev.kind === 'seek' || ev.kind === 'jump' || ev.kind === 'leave' || (ev.kind === 'tap' && String(ev.step.tap) === 'next'))) pos = prev.pos + (state.pos - prev.pos) * ease(ev.p)
        if (ev?.kind === 'tap') pressed = String(ev.step.tap)
        const pct = `${(pos * 100).toFixed(2)}%`
        fill.style.width = pct
        knob.style.left = pct
        cur.textContent = clock(pos * state.total)
        vpPlay.innerHTML = state.playing ? ICON.pause : ICON.play
        // 互動控制器的播放鍵:播放中白底,暫停黑底(互動頁 stopPlay[data-playing]);圖示與真的一樣
        for (const b of stopPlays) {
          b.innerHTML = state.playing ? ICON.ctlPause : ICON.ctlPlay
          b.toggleAttribute('data-playing', state.playing)
        }
        capPlay.innerHTML = state.playing ? ICON.ctlPause : ICON.ctlPlay
        barePlay.innerHTML = state.playing ? ICON.barePause : ICON.barePlay
        // 播放膠囊:停下來等學員(互動模式 + 輪到你)就升起成「下一段/離開互動」;自動播放時播放鍵反黑(互動頁 modeHost 的 data-raised、data-auto)
        const raised = state.mode === 'interact' && state.hands === true
        capHost.toggleAttribute('data-raised', raised)
        capHost.toggleAttribute('data-auto', state.mode === 'auto')
        capWrap.dataset.idle = String(!raised)
        bare.toggleAttribute('data-interact', raised)
        for (const b of modeBtns) b.setAttribute('aria-pressed', String(state.mode === 'interact'))
        // 控制列(進度條、膠囊、手機底部列)淡入淡出
        const ck = ev?.kind === 'controls' ? ev.p : 1
        const cOpacity = (prev.controls ? 1 : 0) + ((state.controls ? 1 : 0) - (prev.controls ? 1 : 0)) * ck
        for (const el of [vp, capWrap, bare]) {
          el.style.opacity = cOpacity.toFixed(3)
          el.style.visibility = cOpacity > 0 ? 'visible' : 'hidden'
        }
        root.dataset.controls = cOpacity > 0.5 ? 'on' : 'off'
        // 按下的動畫:按的瞬間縮一下再彈回(只由 ev.p 決定)。用 scale 以外的方式不行:rectOf 不看獨立 scale,但按鈕不是聚光目標的外框,影響很小
        for (const b of buttons) {
          const on = b.dataset.btn === pressed
          b.dataset.pressed = String(on)
          b.style.scale = on ? String(1 - 0.16 * Math.sin(Math.PI * Math.min(1, (ev?.p ?? 0) * 1.6))) : ''
        }
        chapterEls.forEach((el, i) => (el.dataset.on = String(state.chapters[i].at <= pos + 1e-6)))
        // 假工具列:時間軸上顯示/隱藏(tools 動作 0.4 秒淡入淡出;其餘時間照狀態)
        const tk = ev?.kind === 'tools' ? ev.p : 1
        const tOpacity = (prev.tools ? 1 : 0) + ((state.tools ? 1 : 0) - (prev.tools ? 1 : 0)) * tk
        toolsEl.style.opacity = tOpacity.toFixed(3)
        toolsEl.style.visibility = tOpacity > 0 ? 'visible' : 'hidden'
        // 示範用 AI 面板:姿態、對話、建議句都由 demoView 從狀態與時間算出
        const dv = demoView(state.ai, prev.ai, ev ? { kind: ev.kind, p: ev.p, local: ev.local } : null)
        aiPanel.style.visibility = dv.shown > 0 ? 'visible' : 'hidden'
        aiPanel.style.opacity = dv.shown.toFixed(3)
        aiPanel.style.transform = dv.lift > 0 ? `translateY(${dv.lift.toFixed(3)}em)` : ''
        if (dv.shown > 0) {
          ui.setDark((aiProps as { dark?: boolean }).dark ?? (typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches))
          ui.draw(dv.chat, dv.p, ms)
          const html = (dv.suggest ?? []).map((t) => `<button type="button" class="af-chip" tabindex="-1">${kit.esc(t)}</button>`).join('')
          if (html !== footHtml) foot.innerHTML = footHtml = html
        }
        // 課程在說話、學員的操作先停著:會讓課程往下走的東西(AI 鈕、建議句、送出鈕)變淡(互動頁的 data-press-locked,樣式在互動頁 CSS module)
        const locked = state.hands === false
        for (const el of [toolAi, ui.composer.send, ...foot.querySelectorAll<HTMLElement>('.af-chip')]) el.toggleAttribute('data-press-locked', locked)
        // 綠色提示:腳本這邊開著、學員這邊沒開(互動頁的 data-script-here)
        toolAi.toggleAttribute('data-script-here', state.hint)
        drawRings(state.breathe ? [targetOf(state.breathe, v as ActorView<PlayerState>)] : state.hands === true ? autoTargets(state) : [])
      },
      target: targetOf,
    } as ActorInstance<PlayerState>
  },
})

export default actor

// 開發時引擎的程式一改就整頁重新載入(同其他演員)。
if (import.meta.hot) import.meta.hot.accept(() => location.reload())
