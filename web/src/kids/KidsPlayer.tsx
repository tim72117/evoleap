import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { ACTORS } from '../live/actors'
import { loadScript, loadVoice, type ScriptVoice } from '../live/scripts'
import { stageSize } from '../live/place'
import { createStage, type Stage, type StageScript } from '../live/stage'
import { useAutoAspect } from '../site/useAutoAspect'
import type { AnyActor, Hotspot, ScriptStep } from '../live/types'
import { expandAnswers, momentsOf, type Answers, type Moment } from '../studio/interactive/scene'
import s from './KidsPlayer.module.css'
import { dragPlan, type DragPlan } from './drag'
import { DragLayer } from './DragLayer'
import { Say as SayChips } from './say'
import { hush, playClip, speak, speaking } from './speech'
import { homeShowcaseKey, useGuestView } from '../courses/guestActivity'
import { memberProgress } from '../courses/progress'
import { useAuth } from '../auth/AuthContext'
import { useLocale, useT } from '../i18n/I18nProvider'
import { resumeChapter, toPlain, type Chapter } from './resume'
import { coverShouldShow, parseCover, type LessonCover as Cover } from '../live/cover'
import { LessonCover } from '../live/cover/LessonCover'
import { runProgressGate } from '../live/cover/progressGate'

// 兒童版播放器殼層(試做):給 9 歲孩子用,不用 live/shell.ts 的外殼,舞台與腳本引擎照舊。
// - 只有大按鈕:播放／暫停、上一段、下一段、重來、旁白、全螢幕;沒有時間軸、倍速與快捷鍵選單。
// - 字幕是整句旁白、字放大,句子裡的 <h1> 這類標籤畫成彩色小積木。
// - 互動點一定要回答(不能略過):選項是疊在演員目標上的透明大按鈕,孩子直接點網頁或積木。
// - 選項寫了 "retry": true(答錯)時,演完回應後回到同一題再答一次;再答會換掉前一次的回答。
// 回答照 interactive/scene.ts 的做法插進時間軸、重新載入舞台,畫面仍是時間的純函式。
//
// 子腳本:主腳本的 checkpoint 寫 "sub": "<腳本路徑>"(不寫 id)時,播到這裡就換上子腳本自己的舞台,
// 子腳本演完自己的步驟後進入自由互動,滿足條件(或孩子按「下一段」)就回到主腳本,從 checkpoint 接著播。
// 子腳本的 interact 欄位:
//   on      要互動的演員代號(until 看的是它的狀態;步驟沒寫 on 就交給它)
//   prompt  上方指引的題目;body 是第二行說明
//   spots   [{ "target": "kid:part:h1", "id": "h1", "label": "…", "steps": [...], "again": [...] }]:
//           能點什麼、點了演哪些步驟都由子腳本決定,可以一直點;id 相同算同一個,點過的再點演 again。
//           沒寫 spots 才問演員的 hotspots(演員依目前狀態決定,點一下接一步)
//   until   { "count": "<狀態欄位>", "atLeast": N }:演員狀態的這個欄位(陣列看長度)到 N 就結束
//   done    { "steps": [...] }:結束前演的步驟(例如稱讚)
// 子腳本的起始狀態寫在自己的 cast props 裡,不會自動帶入主腳本的狀態;子腳本裡的變化也不會帶回主腳本。


type Rect = { x: number; y: number; w: number; h: number }
/** 殼層畫的說明框:步驟上的 "guide": { "target": "kid:page", "text": "…" },從這一步開始顯示到下一步開始(舞台不看這個欄位) */
type GuideSpec = { target: string; text: string }
/** 量好的說明框:rect 是頁面上的實際像素(相對於播放畫面),不受舞台縮放影響 */
type Guide = { text: string; rect: Rect }
type AskOption = { label: string; target?: string }
/** 停下來等孩子點:題目、可以點的地方,點了做什麼 */
type Ask = {
  title: string
  body: string
  again: boolean
  /** true:這次停下來不再念題目(腳本寫 promptOnce 時,同一題只念第一次) */
  quiet?: boolean
  focus?: string
  quiz: boolean
  options: AskOption[]
  pick: (i: number) => void
  /** 子腳本的拖曳(interact.drag):可以拖的東西、可以放的位置,放下去演哪一步 */
  drag?: { plan: DragPlan; drop: (step: ScriptStep) => void }
}
type Retry = { id: string; at: number; from: number }
/** 子腳本列出的可點區:點 target 演 steps;點過的再點,有 again 就演 again。id 相同的可點區算同一個(例如網頁上的標題和 <h1> 積木) */
type Spot = { target: string; id?: string; label?: string; steps: ScriptStep[]; again?: ScriptStep[] }
/** 子腳本的拖曳:say 是完成某個任務時念的話(任務 id → 旁白),else 是移動了但沒有完成新任務時念的話 */
type DragSpec = { say?: Record<string, string>; else?: string }
type Interact = { on: string; prompt: string; body?: string; spots?: Spot[]; drag?: DragSpec; until?: { count: string; atLeast: number }; done?: { steps: ScriptStep[] } }
/** promptOnce:互動時題目只念第一次,每次點完回到同一題不重念(主腳本、子腳本各自寫) */
type SubScript = StageScript & { interact?: Interact; promptOnce?: boolean }
type Sub = {
  title: string
  script: SubScript
  interact: Interact
  def: AnyActor
  props: object
  extra: ScriptStep[]
  /** 題目念過了(promptOnce 用) */
  asked?: boolean
  /** 點過的可點區(target) */
  picked: Set<string>
  returnAt: number
  finished: boolean
  /** 子腳本的語音(子腳本旁的 .voice.json) */
  voice: ScriptVoice | null
}

/** 把句子裡的「<h1>」畫成彩色小積木(配色在 ./tags.ts) */
const Say = ({ text }: { text: string }) => <SayChips text={text} chip={s.chip} />

/**
 * 舞台載入後才會變的資料,載入時算一次,每一格畫面直接拿來用(stage.steps 每讀一次都會重建整個陣列):
 * starts 是每一步開始的時間(和腳本的步驟一一對應),guides 是帶 guide 的步驟與它顯示的時間範圍。
 */
type Plan = { starts: number[]; guides: { start: number; end: number; guide: GuideSpec }[] }
const PLANS = new WeakMap<Stage, Plan>()
const planOf = (st: Stage): Plan => {
  const steps = st.steps
  return {
    starts: steps.map((x) => x.start),
    guides: steps.flatMap((x, i) => {
      const g = (x.step as { guide?: GuideSpec }).guide
      return g ? [{ start: x.start, end: i + 1 < steps.length ? steps[i + 1].start : st.duration, guide: g }] : []
    }),
  }
}
/** 每個舞台目前用的語音(腳本旁的 .voice.json;還沒產生時是 null,改用瀏覽器的語音念) */
const VOICES = new WeakMap<Stage, ScriptVoice | null>()
/**
 * 載入舞台,並算好這次載入的 Plan;舞台的 load 都要經過這裡。
 * 有語音時用每段語音的實際長度排時間(舞台的 voice 參數),旁白念完才接下一段
 */
async function loadStage(st: Stage, script: StageScript, voice: ScriptVoice | null) {
  await st.load(script, { voice: voice?.durations })
  PLANS.set(st, planOf(st))
  VOICES.set(st, voice)
}

/** 念一句:這個舞台的語音有這句就播音檔,沒有才用瀏覽器的語音 */
function sayOn(st: Stage | null, text: string) {
  const url = st && VOICES.get(st)?.urls[text]
  if (url) playClip(url)
  else speak(text)
}

/** 等上一句旁白念完最多等多久 */
const SPEECH_WAIT_MAX_MS = 20000
/** 控制列的圖示(按鈕只放圖示,名稱在 aria-label、title):填色、圓角的一套;solid 是填滿的形狀,line 是線條 */
const CONTROL_ICONS = {
  play: { solid: 'M8.5 5.5v13l10.5-6.5Z' },
  pause: { solid: 'M7 5.5h2.4v13H7zM14.6 5.5H17v13h-2.4z' },
  prev: { solid: 'M18 6.5v11L9.5 12ZM5.6 6h1v12h-1z' },
  next: { solid: 'M6 6.5v11L14.5 12ZM17.4 6h1v12h-1z' },
  replay: { solid: 'M10.2 9.2v5.6l4.8-2.8Z', line: 'M4.5 12a7.5 7.5 0 1 0 2.4-5.5M4.5 3.8v3.9h3.9' },
  restart: { line: 'M4.5 12a7.5 7.5 0 1 0 2.4-5.5M4.5 3.8v3.9h3.9' },
  voiceOn: { solid: 'M4.5 9.5h3L12 6v12l-4.500-3.500h-3Z', line: 'M15.5 9.2a4 4 0 0 1 0 5.6M18 6.8a7.4 7.4 0 0 1 0 10.4' },
  voiceOff: { solid: 'M4.5 9.5h3L12 6v12l-4.500-3.500h-3Z', line: 'm15.500 9.500 5 5m0-5-5 5' },
  chapters: { solid: 'M4 5.500h3v3H4zM4 10.500h3v3H4zM4 15.500h3v3H4z', line: 'M11 7h9M11 12h9M11 17h6' },
  fullscreen: { line: 'M4.5 9V6.5a2 2 0 0 1 2-2H9M15 4.5h2.5a2 2 0 0 1 2 2V9M19.5 15v2.5a2 2 0 0 1-2 2H15M9 19.5H6.5a2 2 0 0 1-2-2V15' },
  exitFullscreen: { line: 'M9 4.5V7a2 2 0 0 1-2 2H4.5M19.500 9H17a2 2 0 0 1-2-2V4.500M15 19.500V17a2 2 0 0 1 2-2h2.500M4.500 15H7a2 2 0 0 1 2 2v2.500' },
} as const
function ControlIcon({ name }: { name: keyof typeof CONTROL_ICONS }) {
  const icon: { solid?: string; line?: string } = CONTROL_ICONS[name]
  return (
    <svg viewBox="0 0 24 24" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {icon.solid && <path d={icon.solid} fill="currentColor" strokeWidth="2" />}
      {icon.line && <path d={icon.line} fill="none" strokeWidth="2.2" />}
    </svg>
  )
}
const named = (label: string) => ({ 'aria-label': label, title: label })

/** 字幕一次最多出現幾個字(兒童版:字放大,一次不要太多字) */
const CAPTION_MAX = 14
/** 字幕的字數單位:<h1> 這類標籤算一個(畫成一塊小積木,不能從中間切開) */
const units = (text: string): string[] => text.match(/<[a-z0-9]+>|./gsu) ?? []
/** 把一段旁白照標點切成幾小句;一小句太長再從中間切開,太短就和下一句併在一起 */
function captionParts(text: string): string[] {
  const pieces = text.split(/(?<=[，。！？；：、])/).filter(Boolean)
  const out: string[] = []
  for (const p of pieces) {
    const last = out[out.length - 1]
    if (last && units(last).length + units(p).length <= CAPTION_MAX) out[out.length - 1] = last + p
    else out.push(p)
  }
  return out.flatMap((p) => {
    const us = units(p)
    if (us.length <= CAPTION_MAX) return [p]
    const n = Math.ceil(us.length / CAPTION_MAX)
    const size = Math.ceil(us.length / n)
    return Array.from({ length: n }, (_, i) => us.slice(i * size, (i + 1) * size).join(''))
  })
}

/** 說明框外框比目標四周各大幾 px */
const RING = 10

const sameGuides = (a: Guide[], b: Guide[]) =>
  a.length === b.length && a.every((x, i) => x.text === b[i].text && x.rect.x === b[i].rect.x && x.rect.y === b[i].rect.y && x.rect.w === b[i].rect.w && x.rect.h === b[i].rect.h)
const NO_GUIDES: Guide[] = []
/** 段落選單上的段落(不含插進去的「你的回答」) */
const chaptersOf = (st: Stage): Chapter[] => st.chapters.filter((c) => c.label !== '你的回答')

type Side = 'above' | 'below' | 'right' | 'left' | 'inside'
const GAP = 16
const EDGE = 8

/**
 * 自動決定說明框放哪裡:依序試目標的上、下、右、左,第一個整個放得進播放畫面的就用它;都放不下就放在目標裡面靠上。
 * 上下時左右移到畫面裡,左右時上下移到畫面裡;回傳說明框左上角、放在哪一邊,以及小三角要對準的位置(相對於說明框)。
 */
function placeGuide(t: Rect, size: { w: number; h: number }, box: { w: number; h: number }): { x: number; y: number; side: Side; arrow: number } {
  const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi))
  const cx = t.x + t.w / 2
  const cy = t.y + t.h / 2
  const fits = (x: number, y: number) => x >= EDGE && y >= EDGE && x + size.w <= box.w - EDGE && y + size.h <= box.h - EDGE
  const hx = clamp(cx - size.w / 2, EDGE, box.w - size.w - EDGE)
  const vy = clamp(cy - size.h / 2, EDGE, box.h - size.h - EDGE)
  const tries: { side: Side; x: number; y: number }[] = [
    { side: 'above', x: hx, y: t.y - GAP - size.h },
    { side: 'below', x: hx, y: t.y + t.h + GAP },
    { side: 'right', x: t.x + t.w + GAP, y: vy },
    { side: 'left', x: t.x - GAP - size.w, y: vy },
  ]
  const hit = tries.find((c) => fits(c.x, c.y)) ?? { side: 'inside' as const, x: hx, y: clamp(t.y + GAP, EDGE, box.h - size.h - EDGE) }
  const arrow = hit.side === 'left' || hit.side === 'right' ? clamp(cy - hit.y, 16, size.h - 16) : clamp(cx - hit.x, 20, size.w - 20)
  return { ...hit, arrow }
}

/** 一個說明框:先畫出來量大小,再決定放哪裡。文字換了、播放畫面大小變了(字級跟著視窗寬度與全螢幕變)時重量 */
function GuideBubble({ guide, box }: { guide: Guide; box: { w: number; h: number } }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (el) setSize({ w: el.offsetWidth, h: el.offsetHeight })
  }, [guide.text, box.w, box.h])
  const p = size ? placeGuide(guide.rect, size, box) : null
  return (
    <span
      ref={ref}
      className={s.guide}
      data-side={p?.side ?? 'above'}
      style={{ left: p?.x ?? 0, top: p?.y ?? 0, visibility: p ? 'visible' : 'hidden', ['--arrow' as string]: `${p?.arrow ?? 0}px` }}
    >
      <Say text={guide.text} />
    </span>
  )
}

/** 圓角的胖星星:找到了是黃色、有笑臉和腮紅;還沒找到是淡淡的空心 */
const STAR_PATH =
  'M32 6.5c1.6 0 3 .9 3.7 2.3l5.6 11.4 12.6 1.8c3.4.5 4.7 4.6 2.3 7l-9.1 8.9 2.2 12.5c.6 3.4-3 5.9-6 4.3L32 48.8l-11.3 5.9c-3 1.6-6.6-.9-6-4.3l2.2-12.5-9.1-8.9c-2.4-2.4-1.1-6.5 2.3-7l12.6-1.8 5.6-11.4c.7-1.4 2.1-2.3 3.7-2.3z'
function Star({ on }: { on: boolean }) {
  return (
    <svg className={s.star} data-on={on} viewBox="0 0 64 64" aria-hidden="true">
      <path d={STAR_PATH} />
      {on && (
        <g className={s.face}>
          <circle cx="25.5" cy="32" r="2.6" />
          <circle cx="38.5" cy="32" r="2.6" />
          <path d="M27.5 38.5q4.5 4 9 0" />
          <ellipse className={s.blush} cx="20.5" cy="38" rx="3.2" ry="2" />
          <ellipse className={s.blush} cx="43.5" cy="38" rx="3.2" ry="2" />
        </g>
      )}
    </svg>
  )
}

/** 選項裡兒童版殼層才看的欄位 */
const retries = (moment: Moment, option: number): boolean => !!(moment.options[option] as { retry?: boolean }).retry

/** 子腳本目前的步驟:原本的步驟 + 孩子點出來的步驟 */
const subSteps = (sub: Sub): StageScript => ({ ...sub.script, steps: [...sub.script.steps, ...sub.extra] })

/**
 * 在殼層重算演員的狀態(演員的 init/apply 是純函式;舞台沒有對外提供演員狀態)。
 * 有 starts 與 ms 時只算到 ms 已經開始的步驟(Plan 的 starts 與腳本的步驟一一對應)。
 */
function actorState(sub: Sub, at?: { starts: number[]; ms: number }): unknown {
  const { def, props, interact } = sub
  if (!def.init || !def.apply) throw new Error(`演員 ${def.name} 沒有狀態,不能自由互動`)
  let st = def.init(props)
  subSteps(sub).steps.forEach((raw, i) => {
    if (at && !(at.starts[i] !== undefined && at.starts[i] <= at.ms)) return
    const step = raw as Record<string, unknown>
    if (step.on && step.on !== interact.on) return
    const kind = def.kinds.find((k) => k in step)
    if (kind) st = def.apply!(st, kind, step)
  })
  return st
}

/** 集星星的進度:until 的欄位目前有幾個(陣列看長度) */
function countOf(state: unknown, until: NonNullable<Interact['until']>): number {
  const v = (state as Record<string, unknown>)[until.count]
  return Array.isArray(v) ? v.length : Number(v) || 0
}

function reached(state: unknown, until: Interact['until']): boolean {
  return !!until && countOf(state, until) >= until.atLeast
}


type Props = {
  /** 資料庫的腳本路徑 */
  script: string
  /** 段落選單要放在播放器外面的哪裡;放在外面時一段一列,可以附上說明(chapterInfo) */
  chaptersSlot?: HTMLElement | null
  /** 段落名稱 → 說明與是否可互動(給段落選單用) */
  chapterInfo?: Record<string, { note?: string; interactive?: boolean }>
  /** compact:給大人看的預覽(例如首頁),按鈕和播放鍵改成一般大小;不寫是給孩子用的大按鈕 */
  size?: 'kids' | 'compact'
  /** 不鎖段落:隨時都能跳到任何一段(給大人看的預覽用);不寫時不能跳過還沒回答的題目 */
  freeJump?: boolean
  /** page:全頁版,播放器撐滿外層的高度,舞台在剩下的空間裡等比例放到最大(正式課程頁);不寫是跟著寬度排在頁面裡 */
  layout?: 'inline' | 'page'
  /** 研發用:畫面下方多一條可以拉的時間軸,拉到哪裡就看哪裡(題目、子腳本都不擋) */
  scrub?: boolean
  /** 浮動版(搭配 layout="page"):舞台撐滿整個播放器,上方指引、字幕、按鈕都浮在舞台上(參考一般版的互動課程頁) */
  floating?: boolean
  /** 訪客(未登入)打開與播放的時間要記下來(guestActivity.ts):true 是正式課程頁(kids:<腳本>),'home' 是展示頁的預覽(記成「展示影片」home:kids:<腳本>);不寫(研發頁)不記。
   *  true 時會員另外存播放進度(kids:<腳本>,resume.ts),下次從那一段接著看 */
  track?: boolean | 'home'
}

export function KidsPlayer({ script: path, chaptersSlot, chapterInfo, size = 'kids', freeJump = false, layout = 'inline', scrub = false, floating = false, track = false }: Props) {
  const t = useT()
  const boxRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const subRef = useRef<HTMLDivElement>(null)
  const fsRef = useRef<HTMLDivElement>(null)
  const stage = useRef<Stage | null>(null)
  const subStage = useRef<Stage | null>(null)
  const base = useRef<StageScript | null>(null)
  /** 開始等旁白念完的時間(0:沒有在等) */
  const waited = useRef(0)
  /** 主腳本的語音 */
  const mainVoice = useRef<ScriptVoice | null>(null)
  const moments = useRef<Moment[]>([])
  /** 主腳本裡進入子腳本的 checkpoint:標題 → 子腳本路徑 */
  const subEntries = useRef<Record<string, string>>({})
  const subsDone = useRef<Set<string>>(new Set())
  const sub = useRef<Sub | null>(null)
  const answers = useRef<Answers>({})
  /** 每個互動點還沒回答時的總長度:用來算回答插進去的步驟演到哪裡結束 */
  const plainDur = useRef<Record<string, number>>({})
  const retry = useRef<Retry | null>(null)
  const time = useRef(0)
  const voiceOn = useRef(true)

  // 手機直拿時用直式舞台(1080×1920),其他時候橫式(1920×1080);轉向時重建舞台,從原本的時間接著
  const aspect = useAutoAspect()
  const { w: W, h: H } = stageSize(aspect)
  const [scale, setScale] = useState(0.5)
  /** 全頁版時舞台在播放畫面裡置中的位移(px) */
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  // 課前封面(腳本頂層 cover,見 live/cover.ts):只在全頁浮動版出現;沒有 cover 的腳本這些狀態都不起作用
  const [cover, setCover] = useState<Cover | null>(null)
  const [coverDismissed, setCoverDismissed] = useState(false)
  /** 會員的上次進度讀過、套用過了(沒有進度存取的訪客一開始就算) */
  const [progressChecked, setProgressChecked] = useState(false)
  const [playing, setPlaying] = useState(false)
  /** 目前是不是在播(轉向重建舞台時,載入完要不要接著播) */
  const playingRef = useRef(false)
  playingRef.current = playing
  const guest = useGuestView(track === 'home' ? homeShowcaseKey(`kids:${path}`) : track ? `kids:${path}` : null, () => playingRef.current)
  // 載入失敗也回報(訪客紀錄用來找出打開了卻沒有播放的原因)
  useEffect(() => {
    if (error) guest.fail(error)
  }, [error, guest])
  // 會員的播放進度:只有正式課程頁(track 為 true)才存;首頁預覽與研發頁不存
  const { user } = useAuth()
  const memberId = track === true ? (user?.id ?? null) : null
  const { locale } = useLocale()
  const store = useMemo(() => (memberId ? memberProgress(`kids:${path}`, locale) : null), [memberId, path, locale])
  /** 沒有回答時的段落與總長度(存進度用的時間軸,見 resume.ts) */
  const plain = useRef<{ chapters: Chapter[]; duration: number } | null>(null)
  /** 接著看時跳過的題目(段落名稱):當成走過了,跳段不會被擋;往回跳再播到時照樣會問 */
  const passed = useRef<Set<string>>(new Set())
  const [now, setNow] = useState(0)
  /** 在子腳本裡時,主腳本停在哪裡(段落與指引用) */
  const [inSub, setInSub] = useState<number | null>(null)
  const [ask, setAsk] = useState<Ask | null>(null)
  const [rects, setRects] = useState<Record<string, Rect>>({})
  const [voice, setVoice] = useState(true)
  const [done, setDone] = useState(false)
  /** 停在互動點太久沒點,出現提示手指 */
  const [hint, setHint] = useState(false)
  /** 這段拖曳裡孩子開始拖過了沒(開始拖就收起提示,之後也不再出現;進到別的題目才重算) */
  const grabbed = useRef(false)

  // 全螢幕時段落選單要搬回播放器裡面(放在外面的話全螢幕看不到)
  const [nativeFull, setNativeFull] = useState(false)
  useEffect(() => {
    const on = () => setNativeFull(!!fsRef.current && document.fullscreenElement === fsRef.current)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])
  // iPhone 的 Safari 不能把頁面裡的元素放到全螢幕(只有影片可以):改成蓋滿整個視窗的「頁內全螢幕」,頁面不能捲動
  const [pageFull, setPageFull] = useState(false)
  /** 手機版:段落清單收起來,按「段落」按鈕才打開(寬螢幕一直顯示,這個狀態沒有作用) */
  const [chaptersOpen, setChaptersOpen] = useState(false)
  const chaptersId = useId()
  useEffect(() => {
    if (!pageFull) return
    const prev = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    return () => {
      document.documentElement.style.overflow = prev
    }
  }, [pageFull])
  const isFullscreen = nativeFull || pageFull
  /** 全螢幕時一律用全頁版的排法(舞台在剩下的空間裡等比例放到最大) */
  const fit = isFullscreen ? 'page' : layout

  const active = useCallback((): Stage | null => (sub.current ? subStage.current : stage.current), [])

  // 舞台縮放到容器寬度
  useLayoutEffect(() => {
    const box = boxRef.current
    if (!box) return
    const ro = new ResizeObserver(() => {
      // 一般版跟著寬度縮放;全頁版在寬、高兩邊都放得下的最大倍率,置中
      const k = fit === 'page' ? Math.min(box.clientWidth / W, box.clientHeight / H) : box.clientWidth / W
      setScale(k)
      setOffset(fit === 'page' ? { x: (box.clientWidth - W * k) / 2, y: (box.clientHeight - H * k) / 2 } : { x: 0, y: 0 })
    })
    ro.observe(box)
    return () => ro.disconnect()
  }, [fit, W, H])

  const [guides, setGuides] = useState<Guide[]>(NO_GUIDES)

  const draw = useCallback(
    (ms: number) => {
      time.current = ms
      const st = active()
      st?.renderAt(ms)
      setNow(ms)
      // 說明框:找出這個時間點正在演、帶 guide 的步驟,量出目標在播放畫面上的實際位置。
      // 帶 guide 的步驟在載入時就列好了(Plan);這個時間點沒有說明框時不量版面
      const box = boxRef.current
      const plan = st && PLANS.get(st)
      const live = plan ? plan.guides.filter((x) => ms >= x.start && ms < x.end) : []
      if (!st || !box || !live.length) return setGuides((prev) => (prev.length ? NO_GUIDES : prev))
      const b = box.getBoundingClientRect()
      const found: Guide[] = []
      for (const { guide: g } of live) {
        const el = st.element(g.target)
        if (!el) continue
        const r = el.getBoundingClientRect()
        found.push({ text: g.text, rect: { x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height } })
      }
      setGuides((prev) => (sameGuides(prev, found) ? prev : found))
    },
    [active],
  )

  // 播放畫面大小改變時重畫一次,說明框(頁面像素)才會跟著目標的新位置
  useEffect(() => {
    if (ready) draw(time.current)
  }, [scale, ready, draw])

  const reload = useCallback(async () => {
    const st = stage.current
    if (!st || !base.current) return
    await loadStage(st, expandAnswers(base.current, answers.current), mainVoice.current)
  }, [])

  // 載入腳本
  useEffect(() => {
    let alive = true
    // 轉向重建時:子腳本與題目收起來,主腳本從原本的時間接著(第一次載入是 0);
    // 在子腳本裡時回到進入子腳本的那一點(checkpoint),再按播放會重新進去
    const from = sub.current ? sub.current.returnAt : time.current
    // 原本在播主腳本的,載入完接著播;在子腳本裡(孩子正在動手)或停著的,維持停住
    const keepPlaying = playingRef.current && !sub.current
    sub.current = null
    setInSub(null)
    setAsk(null)
    // 停下時鐘:新舞台還在載入(長度是 0),時鐘繼續跑會被當成「看完了」
    setPlaying(false)
    setDone(false)
    stage.current = createStage(stageRef.current!, { aspect })
    subStage.current = createStage(subRef.current!, { aspect })
    loadScript(path)
      .then(async (sc) => {
        base.current = sc
        setCover(parseCover(sc.cover))
        mainVoice.current = await loadVoice(path)
        moments.current = momentsOf(sc)
        subEntries.current = Object.fromEntries(
          sc.steps.flatMap((raw) => {
            const x = raw as { checkpoint?: string; sub?: string }
            return x.checkpoint && x.sub ? [[x.checkpoint, x.sub]] : []
          }),
        )
        await document.fonts?.ready
        await reload()
        if (!alive) return
        // 還沒有任何回答時,記下沒有回答的時間軸(存進度用)
        if (stage.current && !Object.keys(answers.current).length) plain.current = { chapters: chaptersOf(stage.current), duration: stage.current.duration }
        draw(Math.min(from, stage.current?.duration ?? 0))
        setReady(true)
        guest.ready()
        if (keepPlaying && from < (stage.current?.duration ?? 0)) setPlaying(true)
      })
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : String(e)))
    return () => {
      alive = false
      hush()
    }
  }, [path, reload, draw, aspect, guest])

  // 停下來等孩子點時,量出各選項目標(與要聚焦的地方)在舞台上的位置
  useLayoutEffect(() => {
    const st = active()
    const root = sub.current ? subRef.current : stageRef.current
    if (!ask || !st || !root) return setRects({})
    const box = root.getBoundingClientRect()
    const k = box.width / W
    const found: Record<string, Rect> = {}
    // 拖曳時也要量可以拖的東西與每一個放置位置
    const dragRefs = ask.drag ? [...ask.drag.plan.items.map((x) => x.target), ...new Set(ask.drag.plan.items.flatMap((x) => ask.drag!.plan.slotsFor(x.id).map((d) => d.target)))] : []
    for (const ref of [ask.focus, ...ask.options.map((o) => o.target), ...dragRefs]) {
      const el = ref ? st.element(ref) : null
      if (!el || !ref) continue
      const r = el.getBoundingClientRect()
      found[ref] = { x: (r.left - box.left) / k, y: (r.top - box.top) / k, w: r.width / k, h: r.height / k }
    }
    setRects(found)
  }, [ask, scale, active])

  // 停下來等孩子點:念出題目;4 秒沒點就出現提示手指
  useEffect(() => {
    setHint(false)
    if (!ask) return
    // 題目有錄好的語音就念題目(畫面上的「再試一次」與說明不另外念);沒有就用瀏覽器的語音念整句
    if (voiceOn.current && !ask.quiet) {
      const url = VOICES.get(active()!)?.urls[ask.title]
      if (url) playClip(url)
      // 「再試一次」是介面文字,跟著介面語言念;題目與說明是課程內容,用中文念
      else speak([...(ask.again ? [{ text: t.kids.sayAgain, lang: t.kids.speechLang }] : []), { text: `${ask.title}${ask.body ? `。${ask.body}` : ''}`, lang: 'zh-TW' }])
    }
    // 孩子在這段拖曳裡已經開始動手(拖過一次)就不再出現提示;不是拖曳的題目照常
    if (!ask.drag) grabbed.current = false
    const timer = window.setTimeout(() => !grabbed.current && setHint(true), 4000)
    return () => window.clearTimeout(timer)
    // t(字典)換語言時不用重念題目
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ask])

  // 繼續播放:除了 playing,也遞增 run,讓時鐘的 effect 一定重新開始。
  // 時鐘在 tick 裡停下(例如子腳本演完)後又馬上要繼續時,playing 的 false→true 會被 React 合併成「沒變」,
  // effect 不會重跑,舊的 rAF 迴圈已經結束,時鐘就停住了。
  const [run, setRun] = useState(0)
  const resume = useCallback(() => {
    setPlaying(true)
    setRun((n) => n + 1)
  }, [])

  const pauseAt = useCallback(
    (ms: number, next: Ask | null) => {
      draw(ms)
      setPlaying(false)
      setAsk(next)
    },
    [draw],
  )

  // 非同步的操作(回答、點子腳本的可點區、進入子腳本)都要等舞台載入完。等待期間孩子可能又點了一次,
  // 或按了跳段、從頭開始:
  // - busy:同一時間只處理一個回答,連點的第二下不理
  // - gen:每次跳段、從頭開始、離開子腳本就加一;等待結束時 gen 變了,表示畫面已經換了,這次的結果丟掉不用
  const busy = useRef(false)
  const gen = useRef(0)
  /** 正在下載、載入子腳本:這段時間播放鍵沒有作用,時鐘也不會再進同一個子腳本 */
  const entering = useRef(false)
  const bump = () => {
    busy.current = false
    entering.current = false
    return ++gen.current
  }
  /** 等待中先處理一個回答;回傳 false 表示有別的回答還在處理(連點) */
  const take = (): boolean => {
    if (busy.current) return false
    busy.current = true
    return true
  }

  /** 換回主舞台的顯示(進入子腳本時直接改了 DOM 的 hidden,React 的 hidden 屬性沒變時不會改回來) */
  const showMain = () => {
    if (stageRef.current) stageRef.current.hidden = false
    if (subRef.current) subRef.current.hidden = true
  }

  // ── 主腳本的互動點 ──

  const answer = useCallback(
    async (moment: Moment, at: number, option: number) => {
      if (!take()) return
      const g = gen.current
      try {
        answers.current = { ...answers.current, [moment.id]: { option } }
        await reload()
      } finally {
        busy.current = false
      }
      if (g !== gen.current) return
      const st = stage.current!
      // 插進去的步驟演完的時間 = 互動點 + 多出來的長度
      retry.current = retries(moment, option) ? { id: moment.id, at: at + st.duration - plainDur.current[moment.id], from: at } : null
      setAsk(null)
      draw(at)
      resume()
    },
    [reload, draw, resume],
  )

  const askMoment = useCallback(
    (moment: Moment, at: number, again: boolean): Ask => ({
      title: moment.title,
      body: moment.body,
      again,
      quiet: again && !!(base.current as SubScript | null)?.promptOnce,
      focus: moment.stage?.focus,
      quiz: moment.options.some((o) => (o as { retry?: boolean }).retry),
      options: moment.options,
      pick: (i) => void answer(moment, at, i),
    }),
    [answer],
  )

  // ── 子腳本 ──

  const exitSub = useCallback(() => {
    const cur = sub.current
    if (!cur) return
    bump()
    hush()
    subsDone.current.add(cur.title)
    sub.current = null
    showMain()
    setInSub(null)
    setAsk(null)
    draw(cur.returnAt)
    resume()
  }, [draw, resume])

  /** 子腳本演完目前的步驟:條件達成就演結尾、回主腳本;還沒就停下來讓孩子點 */
  const subEnded = useCallback(async () => {
    const cur = sub.current
    if (!cur) return
    const st = subStage.current!
    let state: unknown
    try {
      state = actorState(cur)
    } catch (e) {
      return setError(e instanceof Error ? e.message : String(e))
    }
    if (reached(state, cur.interact.until)) {
      if (!cur.finished && cur.interact.done?.steps.length) {
        cur.finished = true
        const g = gen.current
        const from = st.duration
        cur.extra = [...cur.extra, ...cur.interact.done.steps]
        await loadStage(st, subSteps(cur), cur.voice)
        if (g !== gen.current) return
        draw(from)
        resume()
        return
      }
      return exitSub()
    }
    // 能點什麼、點了演什麼:子腳本有寫 spots 就照子腳本,沒寫才問演員的 hotspots
    const options: { label: string; target: string; id: string; steps: ScriptStep[] }[] = cur.interact.spots
      ? cur.interact.spots.map((p) => ({
          label: p.label ?? p.target,
          target: p.target,
          id: p.id ?? p.target,
          steps: cur.picked.has(p.id ?? p.target) && p.again ? p.again : p.steps,
        }))
      : ((cur.def.hotspots?.(state, cur.props) ?? []) as Hotspot[])
          .filter((h) => h.step)
          .map((h) => ({ label: h.label, target: `${cur.interact.on}:${h.target}`, id: h.target, steps: [h.step as ScriptStep] }))
    /** 把孩子做的操作接到子腳本後面,從原本的結尾接著播 */
    const perform = (steps: ScriptStep[], before?: () => void) =>
      void (async () => {
        if (!take()) return
        const g = gen.current
        const from = st.duration
        try {
          before?.()
          // 沒寫 on 的步驟交給互動的演員(子腳本有多個演員時才需要自己寫 on)
          cur.extra = [...cur.extra, ...steps.map((x) => ({ on: cur.interact.on, ...x }) as ScriptStep)]
          await loadStage(st, subSteps(cur), cur.voice)
        } catch (e) {
          return setError(e instanceof Error ? e.message : String(e))
        } finally {
          busy.current = false
        }
        if (g !== gen.current) return
        setAsk(null)
        draw(from)
        resume()
      })()
    // 拖曳(interact.drag):放下去演那一步操作;完成新的任務就念 say 裡那個任務的話,沒有就念 else
    const spec = cur.interact.drag
    const plan = spec ? dragPlan(cur.def.name, cur.interact.on, state) : null
    const drop = (step: ScriptStep) => {
      const kind = cur.def.kinds.find((k) => k in step)
      let said = spec?.else
      try {
        const after = kind ? (cur.def.apply!(state, kind, step) as { achieved?: string[] }) : null
        const before = (state as { achieved?: string[] }).achieved ?? []
        const fresh = after?.achieved?.find((id) => !before.includes(id))
        if (fresh && spec?.say?.[fresh]) said = spec.say[fresh]
      } catch {
        // 演員不接受這個操作:照樣交給舞台,載入時會顯示錯誤
      }
      perform([step, ...(said ? [{ wait: 300, narration: said } as ScriptStep] : [])])
    }
    pauseAt(st.duration, {
      title: cur.interact.prompt,
      body: cur.interact.body ?? '',
      again: false,
      quiet: !!cur.script.promptOnce && !!cur.asked,
      quiz: false,
      options: plan ? [] : options,
      pick: (i) => perform(options[i].steps, () => cur.picked.add(options[i].id)),
      drag: plan ? { plan, drop } : undefined,
    })
    cur.asked = true
  }, [draw, exitSub, pauseAt, resume])

  const enterSub = useCallback(
    async (title: string, file: string, at: number) => {
      pauseAt(at, null)
      const g = gen.current
      entering.current = true
      let script: SubScript
      let voice: ScriptVoice | null
      try {
        const [loaded, v] = await Promise.all([loadScript(file), loadVoice(file)])
        script = loaded as SubScript
        voice = v
      } finally {
        if (g === gen.current) entering.current = false
      }
      if (g !== gen.current) return
      const interact = script.interact
      if (!interact) throw new Error(`子腳本 ${file} 沒有 interact`)
      const cast = script.cast[interact.on]
      const def = cast && ACTORS[cast.actor]
      if (!def) throw new Error(`子腳本 ${file}:interact.on「${interact.on}」不在演員表裡`)
      sub.current = { title, script, interact, def, props: cast.props ?? {}, extra: [], picked: new Set(), returnAt: at, finished: false, voice }
      // 每次進到子腳本都重新算「拖過了沒」:跳回同一段或下一段拖曳時,停太久還是會出現提示
      grabbed.current = false
      // 先讓子舞台顯示出來再載入(載入時要量得到版面);React 下一次畫面也會是這樣
      stageRef.current!.hidden = true
      subRef.current!.hidden = false
      entering.current = true
      try {
        await loadStage(subStage.current!, subSteps(sub.current), sub.current.voice)
      } finally {
        if (g === gen.current) entering.current = false
      }
      // 載入期間跳段或從頭開始了:那邊已經把 sub 清掉、換回主舞台,這裡不再進去
      if (g !== gen.current) return
      setInSub(at)
      draw(0)
      resume()
    },
    [draw, pauseAt, resume],
  )

  // 時鐘:往前推進時間;經過還沒回答的互動點(或答錯要再試的地方)就停下來,經過子腳本入口就進去
  useEffect(() => {
    if (!playing) return
    let raf = 0
    let last = performance.now()
    const tick = (t: number) => {
      const st = active()!
      // 舞台還在載入(轉向重建時):長度是 0,不能往前推,否則會被當成「看完了」
      if (!PLANS.has(st)) return
      const from = time.current
      const to = from + (t - last)
      last = t
      // 上一句還沒念完,下一句旁白、題目(含答錯後再問一次)、子腳本或這一段的結尾就要到了:時間停在原地等它念完,免得被切掉。
      // 最多等 20 秒(有些瀏覽器的語音狀態會卡住)
      if (voiceOn.current && speaking() && (to >= st.duration || [...st.narrations, ...(sub.current ? [] : [...st.stops, ...(retry.current ? [retry.current] : [])])].some((x) => x.at > from && x.at <= to))) {
        waited.current ||= t
        if (t - waited.current < SPEECH_WAIT_MAX_MS) {
          raf = requestAnimationFrame(tick)
          return
        }
      }
      waited.current = 0
      if (!sub.current) {
        const r = retry.current
        if (r && r.at > from && r.at <= to) {
          const m = moments.current.find((x) => x.id === r.id)!
          retry.current = null
          return pauseAt(r.at, askMoment(m, r.from, true))
        }
        // 含剛好停在互動點上(>=):用「下一段」跳到的段落開頭就是互動點時,也要進去。
        // 已經回答過、子腳本走完的互動點下面會略過,所以回到這個時間點不會再停一次
        const stop = st.stops.find((x) => x.at >= from && x.at <= to)
        const file = stop && subEntries.current[stop.title]
        if (stop && file && !subsDone.current.has(stop.title) && !entering.current) {
          return void enterSub(stop.title, file, stop.at).catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
        }
        const m = stop && moments.current.find((x) => x.title === stop.title)
        if (stop && m && !answers.current[m.id]) {
          plainDur.current[m.id] = st.duration
          return pauseAt(stop.at, askMoment(m, stop.at, false))
        }
      }
      // 旁白:播放經過一段旁白的開頭就念出來(拖曳、跳段不念)
      if (voiceOn.current) {
        const n = st.narrations.find((x) => x.at > from && x.at <= to)
        if (n) sayOn(st, n.text)
      }
      if (to >= st.duration) {
        draw(st.duration)
        setPlaying(false)
        if (sub.current) void subEnded()
        else setDone(true)
        return
      }
      draw(to)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, run, active, draw, pauseAt, askMoment, enterSub, subEnded])

  const play = () => {
    if (ask || entering.current) return
    if (!sub.current && (done || time.current >= (stage.current?.duration ?? 0))) return restart()
    setPlaying((p) => !p)
    if (playing) hush()
  }

  const restart = async () => {
    const g = bump()
    setPlaying(false)
    hush()
    answers.current = {}
    passed.current = new Set()
    retry.current = null
    plainDur.current = {}
    sub.current = null
    showMain()
    subsDone.current = new Set()
    setInSub(null)
    await reload()
    if (g !== gen.current) return
    setDone(false)
    setAsk(null)
    draw(0)
    resume()
  }

  // 上一段、下一段:跳到章節開頭;不能跳過還沒回答的互動點。在子腳本裡時,下一段 = 離開子腳本
  const mainNow = inSub ?? now
  const chapters = (stage.current?.chapters ?? []).filter((c) => c.label !== '你的回答')
  const curChapter = chapters.reduce((k, c, i) => (c.at <= mainNow + 1 ? i : k), 0)
  const firstOpen = (): number => {
    const st = stage.current
    if (!st) return 0
    // 子腳本可以跳過(不改主腳本的演員狀態);還沒回答的題目不能跳過
    const stop = st.stops.find((x) => {
      const m = moments.current.find((y) => y.title === x.title)
      return m && !answers.current[m.id] && !passed.current.has(x.title)
    })
    return stop ? stop.at : st.duration
  }
  // 不鎖段落(freeJump):隨時都能跳到任何一段,在子腳本裡、停在題目上也可以。
  // 跳到的段落之後的回答都收回(重新載入主腳本),跳回題目時會重新問。
  // 研發用的時間軸:拉到主腳本的任何時間點。原本在播放就從那裡繼續播,原本暫停就停在那裡。
  // 在子腳本裡就先離開;那個時間點之後的回答都收回,經過的子腳本入口算走過,剛好停在入口上會在按播放時進去
  const seekTo = async (ms: number) => {
    // 停在子腳本裡等孩子操作時 playing 是 false,算暫停
    const wasPlaying = playing
    const g = bump()
    setPlaying(false)
    hush()
    retry.current = null
    setDone(false)
    setAsk(null)
    if (sub.current) {
      sub.current = null
      showMain()
      setInSub(null)
    }
    const st = stage.current!
    const later = new Set(st.stops.filter((x) => x.at >= ms).map((x) => x.title))
    const kept = Object.fromEntries(Object.entries(answers.current).filter(([id]) => !later.has(moments.current.find((m) => m.id === id)?.title ?? '')))
    if (Object.keys(kept).length !== Object.keys(answers.current).length) {
      answers.current = kept
      await reload()
      if (g !== gen.current) return
    }
    for (const x of st.stops) {
      if (!subEntries.current[x.title]) continue
      if (x.at < ms) subsDone.current.add(x.title)
      else subsDone.current.delete(x.title)
    }
    draw(Math.max(0, Math.min(ms, st.duration)))
    if (wasPlaying) resume()
  }

  const jumpFree = async (i: number) => {
    const target = chapters[i]
    if (!target) return
    const g = bump()
    setPlaying(false)
    hush()
    retry.current = null
    setDone(false)
    setAsk(null)
    if (sub.current) {
      sub.current = null
      showMain()
      setInSub(null)
    }
    const st = stage.current!
    const later = new Set(st.stops.filter((x) => x.at >= target.at).map((x) => x.title))
    answers.current = Object.fromEntries(Object.entries(answers.current).filter(([id]) => !later.has(moments.current.find((m) => m.id === id)?.title ?? '')))
    await reload()
    if (g !== gen.current) return
    // 收回回答後時間軸變了,用段落名稱重新找時間
    const to = st.chapters.find((c) => c.label === target.label)?.at ?? target.at
    for (const x of st.stops) {
      if (!subEntries.current[x.title]) continue
      if (x.at < to) subsDone.current.add(x.title)
      else subsDone.current.delete(x.title)
    }
    draw(to)
    resume()
  }

  const jump = async (i: number) => {
    if (freeJump) return jumpFree(i)
    if (sub.current) return i > curChapter ? exitSub() : undefined
    if (ask || i < 0 || i >= chapters.length) return
    const g = bump()
    hush()
    setDone(false)
    // 答錯、還沒重問就跳走:收回那個錯的回答,這題之後照樣會問(不然會被當成答過,永遠跳過)
    const pending = retry.current
    retry.current = null
    if (pending) {
      setPlaying(false)
      const { [pending.id]: _wrong, ...rest } = answers.current
      answers.current = rest
      await reload()
      if (g !== gen.current) return
    }
    const to = Math.min(chapters[i].at, firstOpen())
    // 跳過去的路上經過的子腳本入口算走過了,播放時不會再進去;剛好跳到入口(to)就照常進去
    // (之前走過的子腳本,點它的段落再跳回來時重新進去)
    for (const x of stage.current?.stops ?? []) {
      if (!subEntries.current[x.title]) continue
      if (x.at < to) subsDone.current.add(x.title)
      else if (x.at === to) subsDone.current.delete(x.title)
    }
    draw(to)
    // 跳過去就開始播:段落開頭是子腳本入口時馬上切換過去,是題目時馬上停下來問
    resume()
  }

  // ── 會員的播放進度 ──

  const doneRef = useRef(false)
  doneRef.current = done
  /** 套用過上次的進度了沒(之前不存,免得把上次的進度洗掉) */
  const resumed = useRef(false)
  const lastSaved = useRef(-1)
  const saveNow = useCallback(() => {
    const p = plain.current
    const st = stage.current
    if (!store || !resumed.current || !p || !st) return
    // 在子腳本裡時算主腳本停在進入子腳本的那一點;看完了存全長
    const main = sub.current ? sub.current.returnAt : time.current
    const pos = Math.round(doneRef.current ? p.duration : toPlain(main, chaptersOf(st), p.chapters, p.duration))
    // 還在開頭不存(重新打開看完的課時,不會把「看完」的紀錄洗掉);位置沒變不重送
    if (pos < 1000 || (pos === lastSaved.current && !(store.pendingWatched?.() ?? 0))) return
    lastSaved.current = pos
    store.save(pos, Math.round(p.duration))
  }, [store])

  // 打開時套用上次的進度:孩子還沒開始播才套用,停在那一段的開頭(不自動播)
  useEffect(() => {
    resumed.current = false
    lastSaved.current = -1
  }, [store])
  useEffect(() => {
    if (!store || !ready || resumed.current) return
    const cancel = runProgressGate(() => store.load(), {
      onSettled: () => setProgressChecked(true),
      onLoaded: (saved) => {
        resumed.current = true
        const p = plain.current
        const st = stage.current
        if (!p || !st || playingRef.current || sub.current || time.current >= 1000 || Object.keys(answers.current).length) return
        const c = resumeChapter(saved, p.chapters, p.duration)
        const to = c && st.chapters.find((x) => x.label === c.label)?.at
        if (to == null) return
        // 那一段之前的題目當成走過了、子腳本算走完了
        for (const x of st.stops) {
          if (x.at >= to) continue
          if (subEntries.current[x.title]) subsDone.current.add(x.title)
          else passed.current.add(x.title)
        }
        lastSaved.current = Math.round(saved ?? -1)
        draw(to)
      },
    })
    return cancel
  }, [store, ready, draw])

  // 課前封面:腳本與(會員的)進度都處理好之前蓋著、不能按;處理好後,已有進度(接著看)或已經在播就不蓋,按下才開始播
  const coverReady = ready && (!store || progressChecked)
  const showCover = floating && layout === 'page' && !!cover && !error && !coverDismissed && (!coverReady || coverShouldShow(cover, { timeMs: now, playing, dismissed: false }))
  useEffect(() => {
    // 帶著進度回來、或沒按封面就開始播(例如轉向重建後接著播):之後暫停回開頭也不再蓋
    if (cover && coverReady && !coverDismissed && !showCover) setCoverDismissed(true)
  }, [cover, coverReady, coverDismissed, showCover])

  // 播放時每 10 秒存一次;暫停、停在題目、看完、切到背景、離開頁面時補存
  useEffect(() => {
    if (!store) return
    const t = window.setInterval(() => playingRef.current && saveNow(), 10_000)
    const onHide = () => document.visibilityState === 'hidden' && saveNow()
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', saveNow)
    return () => {
      window.clearInterval(t)
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', saveNow)
      saveNow()
    }
  }, [store, saveNow])
  useEffect(() => {
    if (!playing) saveNow()
  }, [playing, done, saveNow])

  const toggleVoice = () => {
    voiceOn.current = !voice
    setVoice(!voice)
    if (voice) hush()
  }

  const fullscreen = () => {
    const el = fsRef.current
    if (!el) return
    if (pageFull) return setPageFull(false)
    if (document.fullscreenElement) return void document.exitFullscreen()
    // 支援元素全螢幕就用瀏覽器的全螢幕;不支援(iPhone)或被拒絕時改用頁內全螢幕
    if (el.requestFullscreen && document.fullscreenEnabled) void el.requestFullscreen().catch(() => setPageFull(true))
    else setPageFull(true)
  }

  // 提示手指指哪裡:有正確答案的題目只指要點的區域,不洩漏答案;自由探索指第一個選項
  // 題目(有正確答案)不用手指指某一塊,免得看起來像在暗示答案:改成在作答區上緣放提示、所有選項一起閃
  const hintAt = (() => {
    if (!ask) return null
    const ref = ask.quiz ? ask.focus : ask.drag ? ask.drag.plan.items.find((x) => rects[x.target])?.target : ask.options.find((o) => o.target && rects[o.target])?.target
    const r = ref ? rects[ref] : undefined
    if (!r) return null
    return ask.quiz ? { x: r.x + r.w / 2, y: r.y + 8, quiz: true } : { x: r.x + r.w / 2, y: r.y + r.h / 2, quiz: false }
  })()

  // 集星星:在子腳本裡、有 until 時,依目前時間的演員狀態顯示在上方指引的右邊。
  // 演員狀態只在「已經開始的步驟」變了才會變:開始了幾步(started)沒變就沿用上次算的,不用每一格畫面從 init 重演一遍
  const cur = sub.current
  const subPlan = cur && subStage.current ? PLANS.get(subStage.current) : undefined
  const started = subPlan ? subPlan.starts.reduce((n, x) => (x <= now ? n + 1 : n), 0) : 0
  const stars = useMemo(() => {
    const until = cur?.interact.until
    if (!cur || !until || !subPlan) return null
    // 演員狀態算不出來(演員沒有 init/apply、步驟不合法)時不顯示星星,不讓整個頁面因為畫面更新丟錯而當掉
    try {
      return { got: Math.min(countOf(actorState(cur, { starts: subPlan.starts, ms: now }), until), until.atLeast), of: until.atLeast }
    } catch {
      return null
    }
    // now 只透過 started 影響結果:開始的步驟一樣時,演員狀態一樣
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur, subPlan, started])

  // 目前的字幕:一段旁白切成幾小句(照標點切,每句最多約 CAPTION_MAX 個字),照字數分配這段旁白的時間,一次只出現一小句
  const st = sub.current ? subStage.current : stage.current
  const narration = (() => {
    if (!st || ask) return ''
    const list = st.narrations
    const idx = list.reduce((k, n, i) => (n.at <= now ? i : k), -1)
    if (idx < 0) return ''
    const n = list[idx]
    const end = Math.max(...st.captions.filter((c) => c.from >= n.at - 1 && (idx + 1 >= list.length || c.from < list[idx + 1].at)).map((c) => c.to), n.at)
    if (now > end) return ''
    const parts = captionParts(n.text)
    const total = parts.reduce((s, p) => s + units(p).length, 0) || 1
    let at = n.at
    for (const p of parts) {
      at += ((end - n.at) * units(p).length) / total
      if (now < at) return p
    }
    return parts[parts.length - 1]
  })()

  const menuOutside = !!chaptersSlot && !isFullscreen
  // 段落按鈕鎖住:停在題目上、在子腳本裡時不能跳(freeJump 時都不鎖)
  const locked = !freeJump && (!!ask || inSub !== null)
  const fmt = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`
  const total = stage.current?.duration ?? 0
  const controls = (
    <div className={s.controlsBox} data-size={size}>
      <div className={s.controls}>
        <button type="button" className={s.icon} {...named(t.kids.controls.prev)} onClick={() => void jump(curChapter - 1)} disabled={!ready || locked || curChapter === 0}>
          <ControlIcon name="prev" />
        </button>
        <button type="button" className={`${s.icon} ${s.primary}`} {...named(playing ? t.kids.controls.pause : done ? t.kids.controls.replay : t.kids.controls.play)} onClick={play} disabled={!ready || !!ask}>
          <ControlIcon name={playing ? 'pause' : done ? 'replay' : 'play'} />
        </button>
        <button type="button" className={s.icon} {...named(t.kids.controls.next)} onClick={() => void jump(curChapter + 1)} disabled={!ready || (freeJump ? curChapter >= chapters.length - 1 : (!!ask && inSub === null) || (inSub === null && curChapter >= chapters.length - 1))}>
          <ControlIcon name="next" />
        </button>
        <button type="button" className={`${s.icon} ${s.group}`} {...named(t.kids.controls.restart)} onClick={() => void restart()} disabled={!ready}>
          <ControlIcon name="restart" />
        </button>
        <button type="button" className={`${s.icon} ${s.group}`} aria-pressed={voice} aria-label={voice ? t.kids.controls.voiceOn : t.kids.controls.voiceOff} title={voice ? t.kids.controls.voiceOn : t.kids.controls.voiceOff} onClick={toggleVoice}>
          <ControlIcon name={voice ? 'voiceOn' : 'voiceOff'} />
        </button>
        {!menuOutside && chapters.length > 0 && (
          <button type="button" className={`${s.icon} ${s.chapterToggle}`} {...named(t.kids.controls.chapters(curChapter + 1, chapters.length))} aria-expanded={chaptersOpen} aria-controls={chaptersId} onClick={() => setChaptersOpen((o) => !o)}>
            <ControlIcon name="chapters" />
            <small aria-hidden="true">
              {curChapter + 1}/{chapters.length}
            </small>
          </button>
        )}
        <button
          type="button"
          className={s.icon}
          aria-pressed={isFullscreen}
          aria-label={isFullscreen ? t.kids.controls.exitFullscreen : t.kids.controls.fullscreen}
          title={isFullscreen ? t.kids.controls.exitFullscreen : t.kids.controls.fullscreen}
          onClick={fullscreen}
        >
          <ControlIcon name={isFullscreen ? 'exitFullscreen' : 'fullscreen'} />
        </button>
      </div>

      {scrub && ready && (
        <label className={s.scrub}>
          <span>{fmt(mainNow)}</span>
          <input type="range" min={0} max={Math.round(total)} step={100} value={Math.round(mainNow)} aria-label={t.kids.controls.seek} style={{ '--p': `${total ? Math.min(100, (mainNow / total) * 100) : 0}%` } as CSSProperties} onChange={(e) => void seekTo(Number(e.target.value))} />
          <span>{fmt(total)}</span>
        </label>
      )}
      {!menuOutside && (
        <ol className={s.chapters} id={chaptersId} data-open={chaptersOpen ? 'true' : 'false'} aria-label={t.kids.chaptersLabel}>
          {chapters.map((c, i) => (
            <li key={c.at} aria-current={i === curChapter ? 'step' : undefined}>
              <button
                type="button"
                onClick={() => {
                  setChaptersOpen(false)
                  void jump(i)
                }}
                disabled={!ready || locked}
              >
                <span>{i + 1}</span>
                {c.label}
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  )

  // 段落選單放在播放器外面(chaptersSlot)時:一段一列,附上說明與「可互動」標籤,樣式融入外面的版面
  const menu = (
    <ol className={s.menu} aria-label={t.kids.chaptersLabel}>
      {chapters.map((c, i) => {
        const info = chapterInfo?.[c.label]
        return (
          <li key={c.at} aria-current={i === curChapter ? 'step' : undefined}>
            <button type="button" onClick={() => void jump(i)} disabled={!ready || locked}>
              <span className={s.menuNo}>{i + 1}</span>
              <span className={s.menuText}>
                <strong>
                  {c.label}
                  {info?.interactive && <em className={s.menuTag}>{t.kids.interactiveTag}</em>}
                </strong>
                {info?.note && <small>{info.note}</small>}
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )

  return (
    <div className={s.player} ref={fsRef} data-size={size} data-layout={fit} data-float={floating && fit === 'page' ? 'true' : undefined} data-full={pageFull ? 'page' : nativeFull ? 'native' : undefined} data-ready={ready ? 'true' : 'false'}>
      {/* 上方的指引只有停下來等孩子點的時候才出現(題目;有集星星時加上星星);其他時候(播放中、暫停、看完)是空的,不顯示任何狀態文字。
          空的時候只是看不見(保留高度),題目出現時舞台不會跳動 */}
      <p className={s.ask} data-asking={ask ? 'true' : 'false'} data-stars={stars ? 'true' : 'false'} data-idle={!ask && !stars ? 'true' : 'false'} role="status">
        {stars && (
          <span className={s.stars} aria-label={t.kids.stars(stars.got, stars.of)}>
            {Array.from({ length: stars.of }, (_, i) => (
              <Star key={i} on={i < stars.got} />
            ))}
          </span>
        )}
        {ask && (
          <>
            👉 {ask.again ? t.kids.tryAgain : ''}
            {ask.title}
            <small>{ask.body || ' '}</small>
          </>
        )}
      </p>
      <div className={s.box} ref={boxRef} inert={showCover || undefined} style={fit === 'page' ? undefined : { height: H * scale }} data-sub={inSub !== null ? 'true' : 'false'}>
        <div className={s.scaler} style={{ width: W, height: H, transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})` }} data-aspect={aspect}>
          <div ref={stageRef} className={s.stage} hidden={inSub !== null} />
          <div ref={subRef} className={s.stage} hidden={inSub === null} />
          {ask && (
            <div className={s.hits} data-nudge={hint && ask.quiz ? 'true' : 'false'}>
              {ask.options.map((o, i) => {
                const r = o.target ? rects[o.target] : undefined
                if (!r) return null
                return (
                  <button
                    key={i}
                    type="button"
                    className={s.hit}
                    aria-label={o.label}
                    title={o.label}
                    style={{ left: r.x - 14, top: r.y - 14, width: r.w + 28, height: r.h + 28 }}
                    onClick={() => ask.pick(i)}
                  />
                )
              })}
              {ask.drag && (
                <DragLayer
                  classes={{ grab: `${s.hit} ${s.grab}`, dropZone: s.dropZone, dropDot: s.dropDot, ghost: s.ghost }}
                  onGrab={() => {
                    grabbed.current = true
                    setHint(false)
                  }}
                  drag={ask.drag}
                  rects={rects}
                  elementOf={(target) => active()?.element(target) ?? null}
                  toStage={(cx, cy) => {
                    const r = (sub.current ? subRef.current : stageRef.current)!.getBoundingClientRect()
                    const k = r.width / W
                    return { x: (cx - r.left) / k, y: (cy - r.top) / k }
                  }}
                />
              )}
              {/* 沒有對應演員目標的選項(例如是非題):在舞台下方排成一列大按鈕 */}
              {ask.options.some((o) => !o.target) && (
                <div className={s.choices} data-nudge={hint ? 'true' : 'false'}>
                  {ask.options.map((o, i) =>
                    o.target ? null : (
                      <button key={i} type="button" className={s.choice} onClick={() => ask.pick(i)}>
                        <Say text={o.label} />
                      </button>
                    ),
                  )}
                </div>
              )}
              {hint && hintAt && !hintAt.quiz && (
                <span className={s.hand} style={{ left: hintAt.x, top: hintAt.y }} aria-hidden="true">
                  👆<em>{ask.drag ? t.kids.hintDrag : t.kids.hintTap}</em>
                </span>
              )}
              {hint && hintAt?.quiz && (
                <span className={s.quizHint} style={{ left: hintAt.x, top: hintAt.y }} aria-hidden="true">
                  {t.kids.quizHint}
                </span>
              )}
            </div>
          )}
          {!playing && !ask && ready && !showCover && (
            <button type="button" className={s.bigPlay} aria-label={done ? t.kids.bigReplay : t.kids.bigPlay} onClick={play}>
              {done ? '↺' : '▶'}
            </button>
          )}
        </div>
        {/* 說明框畫在縮放層外面(頁面的實際像素):字的大小固定,位置跟著量到的目標走 */}
        {!ask && guides.length > 0 && (
          <div className={s.guides} aria-live="polite">
            {guides.map((g, i) => (
              <div key={`${i}:${g.text}`}>
                {/* 外框比目標四周各大 RING px,位置與大小都直接算好(不靠 margin/padding,盒模型不同時才不會偏) */}
                <span className={s.ring} style={{ left: g.rect.x - RING, top: g.rect.y - RING, width: g.rect.w + RING * 2, height: g.rect.h + RING * 2 }} />
                <GuideBubble guide={g} box={{ w: boxRef.current?.clientWidth ?? 0, h: boxRef.current?.clientHeight ?? 0 }} />
              </div>
            ))}
          </div>
        )}
      </div>

      {error ? (
        <p className={s.error}>{t.kids.scriptError(error)}</p>
      ) : (
        <p className={s.say} aria-live="polite">
          <Say text={narration} />
        </p>
      )}

      {controls}
      {cover && showCover && (
        <LessonCover
          cover={cover}
          title={base.current?.title ?? ''}
          ready={coverReady}
          playLabel={t.kids.bigPlay}
          loadingLabel={t.common.loading}
          onStart={() => {
            setCoverDismissed(true)
            // 在按下的當下開始播(手機瀏覽器只讓使用者的點擊啟動聲音)
            play()
          }}
        />
      )}
      {chaptersSlot && menuOutside ? createPortal(menu, chaptersSlot) : null}
    </div>
  )
}
