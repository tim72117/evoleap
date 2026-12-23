import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { Link, useSearchParams } from 'react-router-dom'
import type { Aspect } from '../../live/types'
import { isAiActor } from '../../live/aiActors'
import { narrationClips } from '../../live/mixPlan'
import { voiceLevelAt } from '../../live/voiceLevel'
import { loadMix, loadScript, loadVoice, type ScriptMix, type ScriptVoice } from '../../live/scripts'
import { ScriptError } from '../../live/ScriptError'
import { mountShell, type ProgressStore, type Shell } from '../../live/shell'
import { homeShowcaseKey, useGuestView } from '../../courses/guestActivity'
import { ACTORS } from '../../live/actors'
import { checkFlatSpec, flatVars, isAllCard, usesFlatStage, watchSafeArea } from '../../live/flatStage'
import { createStage, type Stage, type StageScript } from '../../live/stage'
import '../../live/shell.css'
import { useLocale, useT } from '../../i18n/I18nProvider'
import { useBackTarget } from '../../courses/listReturn'
import { ActorPush } from './ActorPush'
import { PhaseBar, phaseAt } from './PhaseBar'
import { enterPhase, instances, jumpPhase, newPhaseKeep, phasesAt, recordPhase, type PhaseKeep } from './phaseKeep'
import { StaticActor, type Dock } from './StaticActor'
import { useFreePress } from './freePress'
import { ADVANCE_EVENT } from './pressClass'
import { activeArea, areasFromPlans, DEFAULT_TUNING, isTrigger } from './playMode'
import { usePlayMode } from './usePlayMode'
import { ResumeButton } from '../../courses/ResumeButton'
import { chaptersOfPlan, type DemoPlan, type DemoTail } from './demoEngine'
import type { ScriptStep } from '../../live/types'
import { checkDemoActions, demoSpeakerLines, demoSpeech, withDemoTimeline } from './demoTimeline'
import { captionAt, captionChars, splitTimedCaption } from './captionSplit'
import { answersOnActor, expandAnswers, momentsOf, withDemosDone, withoutAnswer, type Answer, type Answers, type Moment } from './scene'
import { useAutoAspect } from '../../site/useAutoAspect'
import { CaptionToggle, ControlPanel, RateMenu } from './ControlPanel'
import { parseAspect } from './portrait'
import { ClaudePractice } from '../../courses/ClaudePractice'
import { useFeature } from '../../site/features'
import { useMcpLink } from '../../courses/useMcpLink'
import { McpStatusButton } from './McpStatusButton'
import { TopicPill } from '../../courses/TopicPill'
import { DraftSlot } from '../../courses/draftSlot'
import { SceneBoard } from './SceneBoard'
import { ttsEnabled, uncoveredLines } from '../../live/ttsFallback'
import { createTtsNarrator, type TtsNarrator } from '../../live/ttsNarrator'
import styles from './InteractiveScenePage.module.css'

// 互動教學場景:整個視窗都是舞台,播放條是浮動的膠囊。
// 播到互動點會暫停,題目浮在播放器上或直接在演員身上操作;學員回答後,回應的步驟插進時間軸(見 scene.ts),演員當場演出來。

/** 嵌進其他頁面時,從第一個互動點前面多少毫秒開始:先看一小段前情,再輪到學員動手 */
const EMBED_LEAD_MS = 15000

/** 目前時間與互動點相差多少毫秒內,算是停在互動點上 */
const AT_MOMENT_MS = 50
/** 停在互動段尾端之前多少毫秒暫停(播放位置每 200ms 回報一次,要大於它) */
const HOLD_LEAD_MS = 350
/** 開場旁白快講完(剩這麼多)就開始自動示範;要比 HOLD_LEAD_MS 長,影片在段尾停住前一定放行 */
const TALK_END_LEAD_MS = 600
/** 第一個互動點在這之內,就是「一開場就互動」的腳本 */
const OPENING_MOMENT_MS = 1500
/** 舞台自己的動作(不是演員的) */
const STAGE_STEPS: readonly string[] = ['card', 'callout', 'show', 'hide', 'move', 'checkpoint', 'wait', 'parts']

type Timeline = { momentAt: Record<string, number>; /** 互動點那一步的尾端 */ momentEnd: Record<string, number>; /** 併進時間軸的示範(互動點 id → 清單的時間表);開始時間就是 momentAt */ demos?: Record<string, DemoPlan>; /** 示範的互動點:後面時間軸上同一位演員的動作(測驗的回應等) */ tails?: Record<string, DemoTail>; /** 互動點那一步開場旁白的結束時間(有語音的才有) */ talkEnd?: Record<string, number>; /** 腳本載好、時間軸排好了 */ loaded?: boolean }
type Controller = {
  shell: Shell
  /** 依回答重新載入舞台,回傳各互動點的時間 */
  sync(answers: Answers): Promise<Record<string, number>>
}

type Props = {
  /** 資料庫的腳本路徑 */
  script: string
  /** 頁面名稱(document.title 是「<名稱> · 課程提案」,要和 seo/pages.ts 一致) */
  pageTitle: string
  /** stage:把演員推到主畫面,學員直接操作演員;static:影片停止,演員畫在舞台外,學員直接操作這一份;不寫就在浮出的題目面板回答 */
  interaction?: 'stage' | 'static'
  /** 把載入的腳本加上互動點(用課程原本的腳本與語音時) */
  prepare?: (script: StageScript) => StageScript
  /** 正式課程頁用:標題、返回連結與播放進度;不寫就是研發基地的試做頁 */
  course?: {
    docTitle: string
    heading: string
    back: { to: string; label: string }
    progress?: ProgressStore
    /** false 時先不建立播放器(例如登入狀態還沒確認) */
    ready: boolean
    footer: ReactNode
  }
  /** 研發基地試做頁的返回連結;不寫就回研發基地 */
  back?: { to: string; label: string }
  /** 後端的 Git 練習場場景:腳本裡的 git 練習面板接上它,學員的 AI 工具也能操作(嵌入時不接) */
  sandbox?: string
  /** 嵌進其他頁面(首頁的展示):一開始停在第一個互動點前面一點,按播放後很快就輪到學員動手,題目放在播放器下方(選項在演員身上),開始播放才放大(在頁面內變寬,外層用 data-expanded 調整版面),學員可以縮小,再播放時又放大;不記進度、不改頁面標題,不提供全螢幕 */
  embed?: boolean
  /** 嵌進展示頁(home/ShowcasePage.tsx,以前在首頁)時寫 'home':訪客播放展示影片的時間記成「展示影片」(home:live:<腳本>),和打開課程頁的紀錄分開算 */
  track?: 'home'
  /** 嵌進其他頁面時,「縮小播放器」要放在哪裡(開始播放放大後才出現);不寫就在播放器下方 */
  shrinkSlot?: HTMLElement | null
  /** 打開就播(畫面與旁白同步),中央不放大播放鍵;瀏覽器擋下有聲自動播放時停在開頭,學員第一次點頁面就開始播 */
  autoStart?: boolean
  /** 直式舞台在比 9:16 寬的視窗(手機直拿、瀏覽器工具列佔掉一截高度)時,舞台往兩側加寬到鋪滿,演員的位置(百分比)跟著變寬,不留空白邊 */
  fillWidth?: boolean
}

/** 視窗符不符合這個媒體查詢(轉向、改變大小時跟著變) */
function useMedia(query: string): boolean {
  const [on, setOn] = useState(() => matchMedia(query).matches)
  useEffect(() => {
    const mq = matchMedia(query)
    const sync = () => setOn(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [query])
  return on
}

/** 讀過、還沒被播放器接手的腳本(路徑 → 讀取中的請求):判斷完 flat 後,建立播放器時接著用同一份,不重複下載 */
const PEEKED = new Map<string, Promise<StageScript>>()
const takePeek = (path: string): Promise<StageScript> => {
  const p = PEEKED.get(path)
  PEEKED.delete(path)
  return p ?? loadScript(path)
}
/**
 * 這份腳本要不要用乾淨無縮放的舞台(腳本 "stage": "flat",live/flatStage.ts)。播放器建立時就要知道(舞台方向、外殼縮放都在建立時決定),
 * 所以只有靜態互動的課頁先讀一次腳本;還不知道時回傳 null(先不建立播放器)。不是 flat 的課其他行為都不變。
 */
function useFlatPeek(path: string, on: boolean): boolean | null {
  const [seen, setSeen] = useState<{ path: string; flat: boolean } | null>(null)
  useEffect(() => {
    if (!on) return
    let cancelled = false
    const p = loadScript(path)
    PEEKED.set(path, p)
    p.then(
      (s) => !cancelled && setSeen({ path, flat: usesFlatStage(s) }),
      // 讀不到:當成一般腳本,播放器建立時會再讀一次、顯示錯誤
      () => !cancelled && setSeen({ path, flat: false }),
    )
    return () => {
      cancelled = true
    }
  }, [path, on])
  return !on ? false : seen?.path === path ? seen.flat : null
}

/** 播放器殼(真的 .vp)的元素:演員(例如教學課的假播放器 player)的 DOM 也在播放區裡,有一樣的 .vp-track/.vp-play,所以要略過 .A-player 裡面的 */
function realQuery<T extends Element = Element>(root: ParentNode | null | undefined, selector: string): T | null {
  if (!root) return null
  for (const el of root.querySelectorAll<T>(selector)) if (!el.closest('.A-player')) return el
  return null
}

export function InteractiveScenePage({ script: scriptPath, pageTitle, interaction, prepare, course, back, embed, track, shrinkSlot, autoStart, sandbox, fillWidth }: Props) {
  const [params] = useSearchParams()
  // 管理模式(?draft=1 或 ?scenes=1)沒有語音的旁白改用瀏覽器內建朗讀;學員頁永遠不啟用
  const ttsOn = ttsEnabled({ embed: !!embed, search: params, supported: typeof window !== 'undefined' && 'speechSynthesis' in window })
  const [ttsSpeaking, setTtsSpeaking] = useState(false)
  const t = useT()
  // 只有正式課程頁(有 course)才套「返回首頁原位置」,研發基地的試做頁照自己的返回
  const ownBack = course?.back ?? back ?? { to: '/studio', label: '← 研發基地' }
  const listBack = useBackTarget(ownBack)
  const backTarget = course ? listBack : ownBack
  const L = t.player.scene
  // 換語言時重建播放器(控制列的文字在建立時決定),從原本的時間接著播
  const { locale } = useLocale()
  // 手機直拿自動用直式;網址的 ?aspect= 優先(首頁的嵌入播放器不看網址,只看裝置)
  const auto = useAutoAspect()
  /** 手機直拿時按全螢幕:改用橫式舞台全螢幕(縮小回來就回到直式) */
  const [fsLandscape, setFsLandscape] = useState(false)
  const fsLandscapeRef = useRef(false)
  fsLandscapeRef.current = fsLandscape
  // 乾淨無縮放的舞台(flat):沒有 1920×1080 畫布,舞台方向一律橫式(沒有直式畫布);手機直拿只影響外框的版面(工具列等),不換舞台
  const flat = useFlatPeek(scriptPath, !embed && interaction === 'static' && (course?.ready ?? true))
  const aspect: Aspect = embed ? auto : flat ? 'landscape' : fsLandscape ? 'landscape' : parseAspect(params.get('aspect'), auto)
  // 手機直拿(舞台是直式,flat 時看裝置:舞台雖然是橫式,外框版面仍照手機直拿排)
  const phoneShape = flat ? auto === 'portrait' : aspect === 'portrait'
  // 窄視窗(手機直立)的直式、手機橫放(矮視窗):版面緊湊,題目一律浮在控制列上方,不畫在舞台上
  const narrow = useMedia('(max-width: 820px)')
  // 手機橫放:矮、橫,而且是觸控裝置(桌機把視窗拉矮不算;CSS 的手機樣式用同一組條件)
  const phoneLandscape = useMedia('(max-height: 500px) and (orientation: landscape) and (pointer: coarse)')
  const compact = !embed && ((phoneShape && narrow) || phoneLandscape)
  /** 手機直拿:播放器鋪滿整個畫面,最底下是固定的工具列 */
  const phonePortrait = compact && phoneShape
  const phonePortraitRef = useRef(false)
  phonePortraitRef.current = phonePortrait
  // 手機橫放本身就是「放大」:全螢幕鈕顯示成「縮小」,按了請手機轉回直的
  const phoneLandscapeRef = useRef(false)
  phoneLandscapeRef.current = !embed && phoneLandscape && !fsLandscape
  const [rotateHint, setRotateHint] = useState(false)
  useEffect(() => {
    if (!rotateHint) return
    const t = window.setTimeout(() => setRotateHint(false), 2600)
    return () => window.clearTimeout(t)
  }, [rotateHint])
  // 手機橫放與否變了(舞台方向沒變時播放器不會重建):重新告訴播放器全螢幕鈕該顯示「放大」還是「縮小」
  useEffect(() => {
    const doc = document as Document & { webkitFullscreenElement?: Element | null }
    const full = !!pageRef.current && (doc.fullscreenElement || doc.webkitFullscreenElement) === pageRef.current
    ctrl.current?.shell.setExternalFullscreen(full || fsLandscape || (!embed && phoneLandscape && !fsLandscape))
  }, [phoneLandscape, fsLandscape, embed])
  // 搭配手機本身的轉向:橫式全螢幕時把手機轉成橫的、再轉回直的,就像影片 App 一樣自動縮小回直式
  useEffect(() => {
    if (!fsLandscape) return
    const mq = matchMedia('(orientation: portrait)')
    let wasLandscape = !mq.matches
    const on = (): void => {
      if (!mq.matches) wasLandscape = true
      else if (wasLandscape) {
        setFsLandscape(false)
        const doc = document as Document & { webkitExitFullscreen?: () => void; webkitFullscreenElement?: Element | null }
        if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
        else if (doc.webkitFullscreenElement) doc.webkitExitFullscreen?.()
      }
    }
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [fsLandscape])

  /** 重建播放器(切換橫/直)時帶著目前的播放時間 */
  const carry = useRef(0)
  const answersRef = useRef<Answers>({})
  /** 往回跳到回答過的互動點之前時要做的事(每次 render 換成最新的) */
  const rewindRef = useRef<(from: number, to: number) => void>(() => {})
  /** 頁面自己的跳轉(回答後接著播)不算學員往回跳 */
  const ownSeek = useRef(false)
  const rewindSync = useRef<Promise<unknown>>(Promise.resolve())
  const [handsFree, setHandsFree] = useState(false)
  const [muted, setMuted] = useState(false)
  const docTitle = course?.docTitle ?? `${pageTitle} · 課程提案`
  const progress = course?.progress
  const ready = course?.ready ?? true
  const pageRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const momentHeadRef = useRef<HTMLHeadingElement>(null)
  const embedMomentRef = useRef<HTMLDivElement>(null)
  /** 每個互動點那一步的尾端(載入時就要用,不等 state) */
  const endRef = useRef<Record<string, number>>({})
  const ctrl = useRef<Controller | null>(null)
  /** 最高層規則:互動中(phase interacting)所有互動(演員、點擊、自由操作…)都不能暫停旁白。
   演員/自由操作/AI 面板拿到的播放器一律走這一層:互動中 pause() 無效;狀態機自己的暫停(段尾、播放鍵、離開互動)用原本的 ctrl,不經過這裡 */
  const phaseRef = useRef<string>('auto')
  const guarded = useRef<{ base: object; proxy: Controller['shell'] } | null>(null)
  const actorShell = useCallback((): Controller['shell'] | undefined => {
    const base = ctrl.current?.shell
    if (!base) return undefined
    if (guarded.current?.base !== base) {
      guarded.current = {
        base,
        proxy: new Proxy(base, {
          get: (target, prop, recv) => (prop === 'pause' ? () => { if (phaseRef.current !== 'interacting') target.pause() } : Reflect.get(target, prop, recv)),
        }),
      }
    }
    return guarded.current.proxy
  }, [])
  /** 互動中:旁白與進度條照跑,但舞台不依時間軸重畫(腳本不執行) */
  const frozenRef = useRef(false)
  const durationRef = useRef(0)
  const voiceAtRef = useRef<((ms: number) => number | null) | undefined>(undefined)
  const stageRenderRef = useRef<((ms: number) => void) | null>(null)
  /** autoStart:已經試著自動播放、還不確定有沒有被瀏覽器擋下(這段期間的第一次點擊用來開始播) */
  const awaitingGesture = useRef(false)
  // 正式課程頁:訪客打開這一課與播放的時間要記下來(研發頁的試做、首頁的展示不記)
  const guest = useGuestView(embed ? (track === 'home' ? homeShowcaseKey(`live:${scriptPath}`) : null) : course ? `live:${scriptPath}` : null, () => ctrl.current?.shell.playing ?? false)
  const [moments, setMoments] = useState<Moment[]>([])
  const [title, setTitle] = useState('')
  const [timeline, setTimeline] = useState<Timeline>({
    momentAt: {},
    momentEnd: {},
  })
  const [answers, setAnswers] = useState<Answers>({})
  const [now, setNow] = useState<{ t: number; playing: boolean; ended?: boolean }>({ t: 0, playing: false })
  const [voiceData, setVoiceData] = useState<ScriptVoice | null>(null)
  const [toolbar, setToolbar] = useState<HTMLElement | null>(null)
  // MCP 圖示只在接了 MCP 的課(有練習場 sandbox)才放在播放器上
  const mcpLink = useMcpLink()
  const mcp = sandbox ? mcpLink : 'off'
  // AI 圖示:畫面上有共通的 AI 對話框(live/aiDock.ts)才顯示;按下通知對話框(從播放器下方彈出)
  const [gitAi, setGitAi] = useState<{ on: boolean; open: boolean }>({ on: false, open: false })
  useEffect(() => {
    const look = (): void => {
      const el = document.querySelector('.ai-dock')
      const on = !!el
      const open = !!el && (el as HTMLElement).dataset.open === 'true'
      setGitAi((g) => (g.on === on && g.open === open ? g : { on, open }))
    }
    look()
    const timer = window.setInterval(look, 400)
    const state = (e: Event): void => {
      const open = !!(e as CustomEvent<boolean>).detail
      setGitAi((g) => ({ ...g, open }))
      // 開啟 AI 時先暫停播放,免得邊看邊被腳本推進(關閉不自動繼續,由學員按播放)
      if (open && ctrl.current?.shell.playing) actorShell()?.pause()
    }
    window.addEventListener('course-ai-state', state)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('course-ai-state', state)
    }
  }, [])
  const toggleGitAi = (): void => {
    window.dispatchEvent(new Event('course-ai-toggle'))
  }
  const [error, setError] = useState<string | null>(null)
  // 載入失敗也回報(訪客紀錄用來找出打開了卻沒有播放的原因)
  useEffect(() => {
    if (error) guest.fail(error)
  }, [error, guest])
  const [pushHost, setPushHost] = useState<{
    stage: Stage
    root: HTMLElement
    layer: HTMLElement
  } | null>(null)
  const [loaded, setLoaded] = useState<StageScript | null>(null)
  // 腳本有 practice 時,右上角有「動手試試」:打開靜態的 Claude Code 練習(courses/ClaudePractice.tsx)
  const [practiceOpen, setPracticeOpen] = useState(false)
  // 功能旗標 practice 沒開時不顯示(見 site/features.ts)
  const practiceOn = useFeature('practice')
  const [hintSlot, setHintSlot] = useState<HTMLElement | null>(null)

  useEffect(() => {
    if (!embed) document.title = docTitle
  }, [docTitle, embed])

  useEffect(() => {
    const box = boxRef.current
    const page = pageRef.current
    // flat 還不知道(正在先讀腳本判斷)時先不建立播放器
    if (!box || !page || !ready || flat === null) return
    let cancelled = false
    let script: StageScript | null = null
    let voice: ScriptVoice | null = null
    let mix: ScriptMix | null = null
    let list: Moment[] = []
    const stageEl = document.createElement('div')
    const stage = createStage(stageEl, { aspect })
    const tools = document.createElement('span')
    tools.className = 'vp-tools'
    let tts: TtsNarrator | null = null
    const el = page as HTMLElement & { webkitRequestFullscreen?: () => void }
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null
      webkitExitFullscreen?: () => void
    }
    const canFullscreen = !!(el.requestFullscreen || el.webkitRequestFullscreen)
    const shell = mountShell(box, {
      stage: stageEl,
      title: pageTitle,
      progress,
      layout: 'capsule',
      // 互動課程(live):點畫面不播放也不暫停,不會誤觸;用控制列或空白鍵
      tapToggle: false,
      // flat:畫布就是安全區的大小,外殼不縮放
      flat,
      ...(embed ? { globalKeys: false } : { toolbar: tools }),
      aspect,
      autoLandscape: false,
      onRewind: (from, to) => rewindRef.current(from, to),
      // 互動點的暫停由這一頁接手,不顯示外殼的「停一下」畫面
      onStop: (stop) => list.some((m) => m.title === stop.title),
      // 全螢幕要包含浮在播放器上的標題列與題目,所以是整頁進入全螢幕;瀏覽器不支援元素全螢幕(iPhone)時交回外殼的滿版備援
      // 不支援整頁全螢幕又不是手機直拿(或它換成的橫式全螢幕)時不接手,交給外殼的滿版備援
      onFullscreenRequest: embed
        ? () => {}
        : !canFullscreen && !phonePortraitRef.current && !fsLandscapeRef.current && !phoneLandscapeRef.current
        ? undefined
        : (on) => {
            // 手機直拿放大:換成橫式舞台(播放器重建,整頁仍是全螢幕),能鎖定方向的瀏覽器順便轉成橫向;縮小:回到直式
            const toLandscape = on && phonePortraitRef.current
            const leaving = !on && fsLandscapeRef.current
            const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }
            // 手機橫放按「縮小」:離開全螢幕,能鎖定方向的轉回直的,不行的提示把手機轉直
            if (!on && phoneLandscapeRef.current && !leaving) {
              const exit = () => {
                if (doc.fullscreenElement || doc.webkitFullscreenElement) {
                  if (doc.exitFullscreen) void doc.exitFullscreen().catch(() => {})
                  else doc.webkitExitFullscreen?.()
                }
              }
              // 全螢幕中能鎖定方向(Android):留在全螢幕、鎖成直向,畫面直接轉直(離開全螢幕會解除鎖定,又轉回橫的)
              if (orientation?.lock && (doc.fullscreenElement || doc.webkitFullscreenElement)) {
                void orientation.lock('portrait').catch(() => {
                  exit()
                  setRotateHint(true)
                })
              } else {
                exit()
                setRotateHint(true)
              }
              return
            }
            if (!canFullscreen && !toLandscape && !leaving) return
            if (on && canFullscreen) {
              if (el.requestFullscreen) void el.requestFullscreen().catch(() => {})
              else el.webkitRequestFullscreen?.()
            } else if (!on && (doc.fullscreenElement || doc.webkitFullscreenElement)) {
              if (doc.exitFullscreen) void doc.exitFullscreen().catch(() => {})
              else doc.webkitExitFullscreen?.()
            }
            if (toLandscape) {
              setFsLandscape(true)
              void orientation?.lock?.('landscape').catch(() => {})
            } else if (leaving) {
              setFsLandscape(false)
              orientation?.unlock?.()
            }
            shell.setExternalFullscreen(toLandscape || (on && isFull()) || phoneLandscapeRef.current)
          },
    })
    // 橫式全螢幕(手機直拿放大)時按鈕一律是「縮小」:瀏覽器不讓整頁全螢幕也能按回直式
    const isFull = (): boolean => (doc.fullscreenElement || doc.webkitFullscreenElement) === page
    const onFullscreen = () => {
      const full = isFull()
      shell.setExternalFullscreen(full || fsLandscapeRef.current || phoneLandscapeRef.current)
      // 用手勢或 Esc 離開全螢幕:橫式全螢幕也回到直式
      if (!full && fsLandscapeRef.current) setFsLandscape(false)
    }
    // 換成橫式全螢幕後播放器重建:只更新按鈕(這時全螢幕可能還沒生效,不能當成離開)
    shell.setExternalFullscreen(isFull() || fsLandscapeRef.current || phoneLandscapeRef.current)
    document.addEventListener('fullscreenchange', onFullscreen)
    document.addEventListener('webkitfullscreenchange', onFullscreen)
    setToolbar(tools)
    const layer = document.createElement('div')
    layer.className = styles.pushLayer
    stageEl.appendChild(layer)
    setPushHost({ stage, root: stageEl, layer })
    // flat:影片舞台區就是安全區(flatStage.css 的 .fs-safe),大小改變時重畫舞台(演員依新的大小排版,例如架構圖放進安全區)
    let staged = false
    let stopWatch = (): void => {}
    if (flat) {
      const safe = realQuery<HTMLElement>(box, '.vp-stage')
      if (safe) {
        safe.classList.add('fs-safe')
        safe.dataset.fsSafe = ''
        stopWatch = watchSafeArea(page, safe, () => {
          if (staged) stage.renderAt(shell.time)
        })
      }
    }

    const sync: Controller['sync'] = async (next) => {
      if (!script) return {}
      // 示範清單併進時間軸(嵌入的小播放器只播影片,不併)
      const demos = embed ? [] : list.filter((m) => m.demo)
      const timed = withDemoTimeline(expandAnswers(script, next), demos, voice?.durations)
      // 隨時可以動手的演員(selfPress):載入前標好,演員才會畫成按鈕
      if (interaction === 'static' && Object.values(script.cast).some((c) => ACTORS[c.actor]?.selfPress)) stageEl.dataset.pressable = '1'
      await stage.load(timed.script, {
        voice: voice?.durations,
        levels: voice?.levels,
        aspect,
      })
      // 演員在舞台載入時才下載:載好後才能照示範清單套一遍,動作或順序寫錯在這裡就報出來
      for (const m of list) if (m.demo && interaction !== 'static') throw new Error(`互動點「${m.id}」:demo 只能用在 static 模式的課頁(演員要是當一般網頁操作的演員)`)
      for (const m of list) if (m.demo) checkDemoActions(m.demo, script, (m.stage?.focus ?? '').split(':')[0], `互動點「${m.id}」`, m.keep, m.scenes, m.stage?.with)
      const momentAt: Record<string, number> = {}
      for (const m of list) {
        const stop = stage.stops.find((s) => s.title === m.title)
        if (stop) momentAt[m.id] = stop.at
      }
      const speech = Object.entries(timed.plans).map(([id, plan]) => demoSpeech(plan, momentAt[id], voice?.durations))
      const spoken = [...stage.narrations, ...speech.flatMap((s) => s.narrations)].sort((a, b) => a.at - b.at)
      const demoCaptions = speech.flatMap((s) => s.captions)
      stageRenderRef.current = stage.renderAt
      durationRef.current = stage.duration
      // 呼吸燈只跟角色台詞的音量(旁白不算):主舞台自己的台詞 + 示範裡的台詞
      const demoLines = Object.entries(timed.plans).flatMap(([id, plan]) => demoSpeakerLines(plan, momentAt[id]))
      stage.setExtraVoice(demoLines)
      const allLines = [...stage.speakerLines, ...demoLines].sort((a, b) => a.at - b.at)
      voiceAtRef.current = voice?.levels ? (ms: number) => voiceLevelAt(allLines, voice!.durations, voice!.levels, ms) : undefined
      const clips = narrationClips(spoken, voice, mix)
      shell.update({
        duration: stage.duration,
        renderAt: (ms: number) => {
          // 互動中(frozen)舞台不跟時間軸走;進入互動時由狀態機的 snapStage 畫一次
          if (!frozenRef.current) stage.renderAt(ms)
        },
        // 帶著做的互動點:清單的每個大段也是一個章節
        chapters: [
          ...stage.chapters,
          ...list.filter((m) => m.keep && timed.plans[m.id]).flatMap((m) => chaptersOfPlan(timed.plans[m.id], momentAt[m.id])),
        ],
        // 回答過或略過的互動點不再停下來
        stops: stage.stops.filter((s) => !list.some((m) => m.title === s.title && next[m.id])).map((s) => ({ ...s, live: list.find((m) => m.title === s.title)?.live })),
        captions: (ms) => {
          // 示範的一句是整句,依畫面寬度切短、跟著語音換行
          const said = demoCaptions.find((x) => ms >= x.from && ms < x.to)
          if (said) return captionAt(splitTimedCaption(said.text, said.to - said.from, captionChars(), voice?.levels?.[said.text]), ms - said.from)
          const c = stage.captions.find((x) => ms >= x.from && ms < x.to)
          // 手機直拿再切短:一次一行
          if (!c || captionChars() > 16 || c.text.length <= captionChars()) return c?.text || ''
          return captionAt(splitTimedCaption(c.text, c.to - c.from, captionChars()), ms - c.from)
        },
        // 有語音的旁白才播(合成過章節音軌的用章節音軌);學員選其他選項時新寫的旁白還沒有語音,只顯示字幕,回到主線的旁白接著用原本的語音
        clips,
      })
      tts?.setLines(uncoveredLines(spoken, clips, stage.duration))
      // 互動段的尾端 = 下一個有旁白(或下一個互動點)的步驟開始:互動點的旁白會一直講到那裡,中間沒旁白的步驟(收起演員等)不算新的一段
      const momentEnd: Record<string, number> = {}
      for (const id of Object.keys(momentAt)) {
        const i = stage.steps.findIndex((x) => (x.step as { id?: string }).id === id)
        const after = i >= 0 ? stage.steps.slice(i + 1).find((x) => 'narration' in x.step || x.kind === 'checkpoint') : undefined
        momentEnd[id] = timed.plans[id] ? momentAt[id] + timed.plans[id].total : (after?.start ?? stage.duration)
      }
      endRef.current = momentEnd
      const tails: Record<string, DemoTail> = {}
      for (const m of list) {
        const i = stage.steps.findIndex((x) => (x.step as { id?: string }).id === m.id)
        const owner = (m.stage?.focus ?? '').split(':')[0]
        if (m.keep && i >= 0) tails[m.id] = stage.steps.slice(i + 1).flatMap((x) => (x.actor === owner && !STAGE_STEPS.includes(x.kind) ? [{ at: x.start - momentAt[m.id], step: x.step as unknown as ScriptStep }] : []))
      }
      const talkEnd: Record<string, number> = {}
      for (const id of Object.keys(momentAt)) {
        const step = stage.steps.find((x) => (x.step as { id?: string }).id === id)
        const said = step && stage.narrations.find((n) => n.at >= step.start - 100 && n.at < step.start + 1000)
        const ms = said && voice?.durations[said.text]
        // 腳本的 demoStartMs:旁白講到這裡(毫秒)就開始示範,讓畫面對上那句話;沒寫就等整段講完
        const cue = (step?.step as { demoStartMs?: number } | undefined)?.demoStartMs
        if (said && ms) talkEnd[id] = said.at + (cue != null ? cue + TALK_END_LEAD_MS : ms)
      }
      if (!cancelled) setTimeline({ momentAt, momentEnd, talkEnd, tails, demos: timed.plans, loaded: true })
      return momentAt
    }
    ctrl.current = { shell, sync }
    if (ttsOn) tts = createTtsNarrator(() => shell, setTtsSpeaking)

    // 語音是選用的:讀不到就只顯示字幕
    Promise.all([flat ? takePeek(scriptPath) : loadScript(scriptPath), loadVoice(scriptPath).catch(() => null), loadMix(scriptPath).catch(() => null)])
      .then(async ([raw, loaded, loadedMix]) => {
        await document.fonts.ready
        if (cancelled) return
        checkFlatSpec(raw)
        const data = prepare ? prepare(raw) : raw
        script = data
        voice = loaded
        setVoiceData(loaded)
        mix = loadedMix
        list = momentsOf(data)
        setMoments(list)
        setTitle(data.title)
        setLoaded(data)
        const at = await sync(answersRef.current)
        staged = true
        if (!cancelled) guest.ready()
        if (embed && list[0]) carry.current = Math.max(0, (at[list[0].id] ?? 0) - EMBED_LEAD_MS)
        // 當一般網頁操作的互動(page 演員)小播放器裝不下:嵌入時只播影片,從它後面開始
        const first = list[0]
        if (embed && first && ACTORS[data.cast[first.stage?.focus?.split(':')[0] ?? '']?.actor]?.page) carry.current = endRef.current[first.id] ?? 0
        if (carry.current > 0) {
          shell.seek(carry.current)
          setNow({ t: carry.current, playing: false })
        } else if (!embed && (autoStart || (list[0]?.live && (at[list[0].id] ?? Infinity) <= OPENING_MOMENT_MS))) {
          // live 的互動點要在播放中才出現;開頭就是互動點時直接開始播,學員打開就能操作
          awaitingGesture.current = !!autoStart
          shell.play()
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(String(e instanceof Error ? e.message : e))
      })

    /** 連續播了多久:被擋下的播放很快就會暫停,持續在播代表自動播放成功,之後的點擊照常 */
    let playingSince: number | null = null
    const timer = window.setInterval(() => {
      playingSince = shell.playing ? (playingSince ?? performance.now()) : null
      if (playingSince != null && performance.now() - playingSince > 1500) awaitingGesture.current = false
      setNow({ t: shell.time, playing: shell.playing, ended: shell.ended })
      setMuted(shell.muted)
    }, 200)
    return () => {
      cancelled = true
      tts?.destroy()
      setTtsSpeaking(false)
      stopWatch()
      carry.current = shell.time
      window.clearInterval(timer)
      document.removeEventListener('fullscreenchange', onFullscreen)
      document.removeEventListener('webkitfullscreenchange', onFullscreen)
      ctrl.current = null
      shell.destroy()
      setToolbar(null)
      setPushHost(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scriptPath, interaction, prepare, pageTitle, progress, ready, aspect, guest, locale, flat, ttsOn])

  // fillWidth:直式舞台的寬度跟著播放區的長寬比(1920 高固定,寬最多加到 1500),兩側不留空白
  useEffect(() => {
    const page = pageRef.current
    if (!fillWidth || !page) return
    const apply = (): void => {
      const vp = realQuery<HTMLElement>(page, '.vp')
      const area = realQuery<HTMLElement>(vp, '.vp-stage')
      if (!vp || !area?.clientHeight || !vp.classList.contains('vp-portrait')) return
      const w = Math.min(1500, Math.max(1080, Math.round((1920 * area.clientWidth) / area.clientHeight)))
      if (vp.style.getPropertyValue('--vp-w') !== `${w}px`) vp.style.setProperty('--vp-w', `${w}px`)
      // 舞台元素本身的寬度是舞台程式寫在內嵌樣式的,也要一起改
      let changed = false
      for (const el of vp.querySelectorAll<HTMLElement>('.live-stage')) if (el.style.width !== `${w}px`) { el.style.width = `${w}px`; changed = true }
      if (changed) ctrl.current?.shell.refit()
    }
    const timer = window.setInterval(apply, 300)
    window.addEventListener('resize', apply)
    apply()
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('resize', apply)
    }
  }, [fillWidth])

  // 整頁固定:手機上不讓畫面被拉動(由下往上拉會露出 Safari 的工具列蓋住播放器)。
  // 清單、終端機這類自己會捲動的區塊照常捲,捲到底不連動整頁
  useEffect(() => {
    if (embed || !phonePortrait) return
    const html = document.documentElement
    const body = document.body
    const saved = [html.style.overscrollBehavior, body.style.overscrollBehavior, html.style.overflow, body.style.overflow]
    html.style.overscrollBehavior = 'none'
    body.style.overscrollBehavior = 'none'
    html.style.overflow = 'hidden'
    body.style.overflow = 'hidden'
    const onMove = (e: TouchEvent): void => {
      if (e.touches.length > 1) return
      // 拉條(range)要靠 touchmove 的預設動作才拖得動(iOS Safari):手指在拉條上就不攔
      if (e.composedPath().some((el) => el instanceof HTMLInputElement && el.type === 'range')) return
      // 用 composedPath:示範網頁在 Shadow DOM 裡,e.target 只看得到外框,裡面會捲的容器要沿完整路徑找
      for (const el of e.composedPath()) {
        if (el === body) break
        if (!(el instanceof Element)) continue
        const y = getComputedStyle(el).overflowY
        if ((y === 'auto' || y === 'scroll') && el.scrollHeight > el.clientHeight) return
      }
      e.preventDefault()
    }
    document.addEventListener('touchmove', onMove, { passive: false })
    return () => {
      document.removeEventListener('touchmove', onMove)
      ;[html.style.overscrollBehavior, body.style.overscrollBehavior, html.style.overflow, body.style.overflow] = saved
    }
  }, [embed, phonePortrait])

  // autoStart 被瀏覽器擋下時:第一次點頁面的其他地方(有使用者操作了)就開始播,旁白和畫面從停住的地方一起走;點顯示區不會開始播
  useEffect(() => {
    const page = pageRef.current
    if (!autoStart || !page) return
    const onClick = (e: MouseEvent) => {
      const shell = ctrl.current?.shell
      const el = e.target as Element
      // 連結是要離開這一頁
      if (!awaitingGesture.current || !shell || el.closest('a')) return
      // live:點顯示區(舞台、互動的演員)不播放也不攔截,直接操作;要播放用播放鈕。靜態互動的演員是舞台旁邊的另一層,要一起算
      if ((boxRef.current?.contains(el) && !el.closest('.vp-ui')) || el.closest('[data-testid="static-actor"]')) return
      awaitingGesture.current = false
      // 播放鈕自己會播
      if (shell.playing || el.closest(`.vp-play, .vp-big, .${styles.barePlay}`)) return
      shell.play()
    }
    page.addEventListener('click', onClick, true)
    return () => page.removeEventListener('click', onClick, true)
  }, [autoStart])

  // 停在還沒回答的互動點上:由播放器目前的狀態決定,拖走或按播放就自然離開
  useEffect(() => {
    answersRef.current = answers
  }, [answers])
  // 邊播邊互動(live)的互動點要播到才出現;出現之後暫停(按暫停、切到別的分頁)也留著,不退回影片被中央播放鍵擋住
  const liveShown = useRef<string | undefined>(undefined)
  /** 演員當一般網頁操作(page)的 live 互動點、打開就播的頁面(autoStart)開場的 live 互動點:只在它自己那一段顯示,走到段尾停下來等學員;之後回傳段尾,其他回傳 undefined */
  const holdAt = (m: Moment): number | undefined => {
    const actor = m.stage?.focus?.split(':')[0]
    const opening = !!autoStart && (timeline.momentAt[m.id] ?? Infinity) <= OPENING_MOMENT_MS
    return m.live && !m.demo && actor && loaded && (opening || ACTORS[loaded.cast[actor]?.actor]?.page) ? timeline.momentEnd[m.id] : undefined
  }
  const activeMoment = moments.find((m) => {
    if (embed && holdAt(m) != null) return false
    // 示範是時間軸上的一段:位置在裡面就出現,走過去就接著播後面的影片
    const plan = timeline.demos?.[m.id]
    if (plan) {
      const from = timeline.momentAt[m.id]
      // 帶著做的不在這裡挑:後面的測驗要能蓋過它(見下面)
      if (m.keep) return false
      return (from <= OPENING_MOMENT_MS || now.t >= from) && now.t < from + plan.total
    }
    const at = timeline.momentAt[m.id]
    const end = holdAt(m)
    // 開場就是互動:一打開就顯示,不等播放開始(瀏覽器擋自動播放、在背景分頁打開時也一樣)
    if (at != null && !answers[m.id] && end != null && at <= OPENING_MOMENT_MS && now.t < end) return true
    return at != null && !answers[m.id] && (m.live ? now.t >= at && (end == null || now.t < end) && (now.playing || liveShown.current === m.id) : !now.playing && Math.abs(now.t - at) <= AT_MOMENT_MS)
  })
  // 帶著做的:示範開始之後一直留在演員上,不換回影片舞台(停頓卡、總結、播完都一樣);只有後面的互動點(測驗)出現時換成它
  const kept = [...moments].reverse().find((m) => {
    const from = timeline.momentAt[m.id]
    return m.keep && !!timeline.demos?.[m.id] && (from <= OPENING_MOMENT_MS || now.t >= from)
  })
  const current = activeMoment ?? kept
  liveShown.current = current?.live ? current.id : undefined

  // 走到這一段的尾端就停住(每次走到只停一次;學員再按播放就往下看影片)
  const heldRef = useRef<string | undefined>(undefined)
  const holdEnd = current ? holdAt(current) : undefined
  useEffect(() => {
    if (!current || holdEnd == null) {
      heldRef.current = undefined
      return
    }
    if (now.playing && now.t >= holdEnd - HOLD_LEAD_MS && heldRef.current !== current.id) {
      heldRef.current = current.id
      ctrl.current?.shell.pause()
    }
  }, [current, holdEnd, now.t, now.playing])

  // 焦點移到問題標題(不是選項):習慣按空白鍵暫停的人才不會誤選答案
  const pushed = interaction === 'stage' && current?.stage ? current : undefined
  /** 靜態演員:學員直接操作演員,不開詢問框(詢問框只用在沒有演員可以操作的互動點) */
  const onActor = interaction === 'static' && !!current && answersOnActor(current)
  /** 播完:播放鈕換成重播 */
  const replay = !!now.ended && !now.playing
  const demoPlan = current && timeline.demos?.[current.id]
  const demo = demoPlan ? { plan: demoPlan, at: timeline.momentAt[current.id], tail: timeline.tails?.[current.id], shell: actorShell, voiceAt: voiceAtRef.current } : null
  // 示範之後的測驗:靜態演員要從示範做完的樣子開始
  const actorScript = useMemo(() => (loaded && current && !current.demo ? withDemosDone(loaded, moments, timeline.demos, current.id) : loaded), [loaded, current, moments, timeline.demos])
  // 自動示範要等開場旁白:倒回開頭(又變成要等)或放行時重新掛一次演員,示範從頭演;學員自己操作過就不再重掛
  const holdAuto = !current?.demo && !!current?.live && now.t < (timeline.talkEnd?.[current.id] ?? 0) - TALK_END_LEAD_MS
  const pressed = useRef<string | undefined>(undefined)
  // 兩種模式(live/README.md):示範寫了 cue 的互動點可以切「互動」,照主幹一路做完,影片跟著學員走
  const canHandsFree = !!current?.demo?.some((x) => x.cue) && !embed
  // 互動模式不出旁白聲音和字幕,時間軸照走
  const silent = handsFree && canHandsFree
  // 有 AI 助手(ai-assistant)的課:學員隨時可開 AI 自己操作,也給「自動播放／互動」切換(互動 = 暫停影片自己操作)
  const hasAi = !!loaded && Object.values(loaded.cast).some((c) => isAiActor(c.actor)) && !embed
  const showMode = canHandsFree || hasAi
  // 播放膠囊(播放鍵所在的容器)在載入失敗時也要有:跟正常狀態同一個元件、同一個位置,只是沒有模式切換
  const showCapsule = showMode || (!!error && !embed)
  const [modeHost, setModeHost] = useState<HTMLElement | null>(null)
  useEffect(() => {
    const box = boxRef.current
    if (!showCapsule || phonePortrait || !box) {
      setModeHost(null)
      return
    }
    let host: HTMLElement | null = null
    let playEl: Element | null = null
    let playHome: HTMLElement | null = null
    const attach = () => {
      const play = realQuery(box, '.vp-row .vp-play')
      // 返回時整頁先移出文件、清理還沒跑:host.isConnected 永遠是 false,不擋下來會一直重包、觸發自己成無窮迴圈
      if (!box.isConnected || !play || host?.isConnected) return
      // 播放鍵搬進膠囊:膠囊 = 播放/暫停 + 自動播放/互動(shell 的事件綁在按鈕本身,搬動不影響)
      host = document.createElement('span')
      host.className = styles.modeHost
      play.before(host)
      host.append(play)
      setModeHost(host)
      playEl = play
      playHome = host.parentElement
    }
    attach()
    const mo = new MutationObserver(attach)
    mo.observe(box, { childList: true, subtree: true })
    return () => {
      mo.disconnect()
      if (host && playEl && playHome?.isConnected) playHome.insertBefore(playEl, host)
      host?.remove()
      setModeHost(null)
    }
  }, [showCapsule, phonePortrait, styles.modeHost])
  // 互動模式/播放:全部由純函式狀態機(playMode.ts)決定,這裡只送事件、讀狀態
  const areas = useMemo(() => areasFromPlans(timeline.demos, timeline.momentAt), [timeline.demos, timeline.momentAt])
  const areasRef = useRef(areas)
  areasRef.current = areas
  const { state: pm, send: sendPlay, stateRef: pmRef } = usePlayMode({
    enabled: !!showMode && !canHandsFree,
    loaded: !!timeline.loaded,
    areas,
    now: { t: now.t, playing: now.playing, ended: !!now.ended },
    shell: () => ctrl.current?.shell,
    snapStage: (ms) => stageRenderRef.current?.(ms),
  })
  const interactOn = pm.phase === 'interacting'
  /** 這一段已播到尾巴(停在區間結尾):沒有東西可播,互動控制器的播放鍵隱藏 */
  const atAreaEnd = interactOn && pm.stopAt !== null && pm.t >= pm.stopAt - DEFAULT_TUNING.stop
  /** 段尾:播放鍵換成「重播場景」(回到這個場景開頭重播);影片真的播完(不在場景裡)時是一般重播 */
  const showReplay = atAreaEnd || (!!now.ended && !now.playing)
  const inHands = canHandsFree ? handsFree : interactOn
  const toHands = () => (canHandsFree ? setHandsFree(true) : sendPlay({ type: 'pressInteractMode' }))
  const stopInteract = () => sendPlay({ type: 'pressContinue' })
  // 凍結 = 互動中:舞台不跑腳本;離開時舞台接回目前時間
  useEffect(() => {
    const frozen = interactOn && !canHandsFree
    const was = frozenRef.current
    frozenRef.current = frozen
    if (was && !frozen) stageRenderRef.current?.(ctrl.current?.shell.time ?? 0)
  }, [interactOn, canHandsFree])
  // 進入互動(停在互動點)後,學員點了舞台上的互動按鈕(不是播放器控制):旁白與進度條接著播
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const s = pmRef.current
      if (s.phase !== 'interacting' || s.playing || !(e.target instanceof Element)) return
      const el = e.target
      if (el.closest('[class*="modeHost"], .vp-bottom, [class*="controlPanel"], .vp-hit') || !el.closest('.vp-stage, .vp-ui, [class*="staticOn"], [class*="stand"]')) return
      // 場景寫了 trigger:只有點到它指定的按鈕才讓旁白接著播,其他互動按鈕照常做自己的事、不影響音訊
      if (!isTrigger(e.composedPath() as Element[], activeArea(areasRef.current, s)?.trigger)) return
      window.setTimeout(() => sendPlay({ type: 'operate' }), 80)
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [pmRef, sendPlay])
  const modeSwitch = (
    <span className={styles.modes} role="group" aria-label="播放方式">
      <button type="button" aria-pressed={canHandsFree ? handsFree : pm.mode === 'interact'} onClick={toHands}>
        互動模式
      </button>
    </span>
  )
  // 播放器重建(切換直橫、換語言)後是新的一支,pushHost 跟著換:要再設一次,不然字幕和聲音會回來
  useEffect(() => ctrl.current?.shell.setSilent(silent), [silent, pushHost])
  /** 互動點的「繼續」選項:和「恢復播放」共用下方膠囊 */
  const [dock, setDock] = useState<Dock | null>(null)
  /** 腳本宣告的段落(phases):從它指的互動點(或互動點的某個示範項目)開始;時間軸排好之後才知道位置 */
  const phases = useMemo(() => (embed ? [] : phasesAt(loaded?.phases, timeline.momentAt, timeline.demos)), [embed, loaded, timeline.momentAt, timeline.demos])
  /** 學員在哪個互動點動過手;開始播放就清掉(畫面回到播放進度) */
  const [touchedAt, setTouchedAt] = useState<string | undefined>(undefined)
  useEffect(() => {
    if (now.playing) setTouchedAt(undefined)
  }, [now.playing])
  const actorGen = useRef('run')
  if (current?.demo) actorGen.current = 'demo'
  else if (current && pressed.current !== current.id) actorGen.current = holdAuto ? 'hold' : 'run'
  const focused = loaded?.cast[current?.stage?.focus?.split(':')[0] ?? '']
  /** 這個互動點是 git 練習面板:接上後端的練習場 */
  const linked = !embed && (focused?.actor === 'fc2-git' || focused?.actor === 'devtools') && focused.props?.play ? sandbox : undefined
  // 進場目標:目前互動區間的 entry.target(有 entry 的場景提示只圈它);草稿/管理員頁找不到時顯示橫幅、不退回共用目標
  const adminView = !embed && (params.get('scenes') === '1' || params.get('draft') === '1')
  const [entryMissing, setEntryMissing] = useState<{ scene: string; targets: string[] } | null>(null)
  const activeSceneArea = activeArea(areas, pm)
  const attendEntry = useMemo(() => (activeSceneArea?.entry ? { id: `${current?.id ?? ''}/${activeSceneArea.id ?? activeSceneArea.to}`, targets: activeSceneArea.entry.target, legacy: activeSceneArea.entry.legacy } : undefined), [activeSceneArea, current?.id])
  useEffect(() => {
    if (!attendEntry) setEntryMissing(null)
  }, [attendEntry])
  const staticActor = interaction === 'static' && current?.stage && loaded && <StaticActor sandbox={linked} key={`${current.id}:${actorGen.current}`} shell={actorShell} onPress={() => (pressed.current = current.id)} onTouch={() => setTouchedAt(current.id)} autoMode={hasAi && !canHandsFree && pm.mode === 'auto'} gated={hasAi && !canHandsFree} onDock={embed ? undefined : setDock} script={actorScript!} answers={answers} moment={current} interactive={onActor} matchVideo={autoStart} holdAuto={holdAuto} demo={demo} handsFree={handsFree} attendPaused={hasAi && !canHandsFree && inHands} frozen={hasAi && !canHandsFree && interactOn} snap={(ms) => pmRef.current.snapAt ?? ms} snapKey={pm.snapAt} attendOnly={activeArea(areas, pm)?.trigger} attendEntry={attendEntry} entryFallback={!adminView} onEntryMissing={setEntryMissing} headRef={momentHeadRef} hint={embed || !current.demo || current.keep} hintSlot={embed ? hintSlot : undefined} onAnswer={(a) => answer(current, a)} />

  // 段落進度(phases)的課:各段的畫面、學員做過的操作和播放位置分開保留(phaseKeep.ts),切段不重置
  const keptRef = useRef<{ of: unknown; keep: PhaseKeep<Moment> }>({ of: null, keep: newPhaseKeep<Moment>() })
  if (keptRef.current.of !== loaded) keptRef.current = { of: loaded, keep: newPhaseKeep<Moment>() }
  const keeps = !embed && interaction === 'static' && !!loaded?.phases?.length && phases.length > 0
  // 段落交界:下一個互動點還沒換上來前,仍算目前這個互動點的段落
  const inPhase = keeps && current?.demo ? phaseAt(phases.filter((p) => p.moment === current.id || p.at <= timeline.momentAt[current.id]), now.t) : -1
  const restore = inPhase >= 0 ? enterPhase(keptRef.current.keep, inPhase, current!, now, phases[inPhase].at) : undefined
  useLayoutEffect(() => {
    if (restore === undefined) return
    keptRef.current.keep.pending = undefined
    seekTo(restore)
  }, [restore])
  useLayoutEffect(() => {
    if (inPhase >= 0 && restore === undefined) recordPhase(keptRef.current.keep, inPhase, ctrl.current?.shell.time ?? now.t, touchedAt === current!.id)
  })
  const keptStage = keeps && loaded && instances(keptRef.current.keep).map(({ key, moment: m, review }) => {
    const parked = m.id !== current?.id || key !== keptRef.current.keep.active || restore !== undefined
    // 回報給播放頁的(繼續選項、動手、沙盒、提示)只有畫面上那一個給
    return <StaticActor key={key} review={review} keepAlive parked={parked} gone={() => keptRef.current.keep.active !== key} sandbox={parked ? undefined : linked} shell={actorShell} onPress={() => (pressed.current = m.id)} onTouch={() => setTouchedAt(m.id)} onDock={parked ? undefined : setDock} script={loaded} answers={answers} moment={m} interactive={answersOnActor(m)} matchVideo={autoStart} holdAuto={holdAuto} demo={{ plan: timeline.demos![m.id], at: timeline.momentAt[m.id], tail: timeline.tails?.[m.id], shell: () => ctrl.current?.shell, voiceAt: voiceAtRef.current }} handsFree={handsFree} headRef={momentHeadRef} hint={!parked && !!m.keep} hintSlot={undefined} onAnswer={(a) => answer(m, a)} />
  })
  // 標題列(含主題圖示)的下緣:桌機與平板的舞台上緣讓到它下面(--head-bottom,flatStage.css 與 .staticLayer 讀),
  // 不管圖示或標題列多高都不會蓋住舞台頂端的操作。手機直拿(≤600px)標題列自己一排,維持原本的位置
  useLayoutEffect(() => {
    const root = pageRef.current
    if (!root) return
    const header = root.querySelector<HTMLElement>('header[data-page-top]')
    if (!header) return
    const phone = window.matchMedia('(max-width: 600px)')
    const place = (): void => {
      const gap = header.getBoundingClientRect().bottom - root.getBoundingClientRect().top
      root.style.setProperty('--head-bottom', phone.matches || gap <= 0 ? '0px' : `${Math.ceil(gap) + 8}px`)
    }
    const observer = new ResizeObserver(place)
    observer.observe(root)
    observer.observe(header)
    phone.addEventListener('change', place)
    place()
    return () => {
      observer.disconnect()
      phone.removeEventListener('change', place)
      root.style.removeProperty('--head-bottom')
    }
  }, [loaded])
  /** 點段落 */
  const pickPhase = (at: number) => {
    const c = ctrl.current
    if (!c) return
    pressed.current = undefined
    const i = phases.findIndex((p) => p.at === at)
    if (!keeps) {
      setTouchedAt(undefined)
      return seekTo(at + 1)
    }
    if (inPhase >= 0) recordPhase(keptRef.current.keep, inPhase, c.shell.time, touchedAt === current!.id)
    if (i === inPhase) return
    const to = jumpPhase(keptRef.current.keep, i, at)
    // 停在學員手上、或看已經做完的段落:停著,不然馬上又播走了
    // 那一段已經走到尾端:停在尾端裡面(不越過下一段的開頭),也不接著播,不然立刻又跳到下一段
    const end = phases[i + 1]?.at
    if (to.pause || (end !== undefined && to.t >= end - 1500)) c.shell.pause()
    seekTo(end === undefined ? to.t : Math.min(to.t, end - 300))
    setTouchedAt(to.touched ? keptRef.current.keep.slots.get(i)?.moment.id : undefined)
  }

  const shellOf = actorShell
  const draftSwitch = useContext(DraftSlot)
  const freeHeld = useFreePress(pushHost, shellOf, interaction === 'static' && !current && !!timeline.loaded)
  const docked = dock && current && staticActor && dock.moment === current.id ? dock : undefined
  const canResume = !now.playing && !now.ended && (freeHeld || (!!current && touchedAt === current.id))
  // 下方「停止互動」:選擇題略過(skip)或單純接著播(play);桌機有播放膠囊時,膠囊往上移當作這顆鈕
  // 整個播放器只有這一個狀態來源:freePress、靜態演員、提示都讀 data-phase,不從播放/時間猜
  phaseRef.current = canHandsFree ? 'auto' : pm.phase
  useEffect(() => {
    const vp = realQuery(pageRef.current, '.vp')
    vp?.setAttribute('data-phase', canHandsFree ? 'auto' : pm.phase)
    if (hasAi && !canHandsFree) vp?.setAttribute('data-mode', pm.mode)
    else vp?.removeAttribute('data-mode')
    return () => {
      vp?.removeAttribute('data-phase')
      vp?.removeAttribute('data-mode')
    }
  }, [pm.phase, pm.mode, hasAi, canHandsFree, timeline.loaded])
  // 互動模式:進度條上標出腳本寫的互動區間
  const modeOn = showMode && !canHandsFree && pm.mode === 'interact'
  useEffect(() => {
    const track = realQuery<HTMLElement>(pageRef.current, '.vp-track')
    if (!track) return
    track.querySelectorAll('[data-area]').forEach((n) => n.remove())
    const dur = durationRef.current
    if (!modeOn || !dur || !timeline.loaded) return
    for (const a of areas) {
      const el = document.createElement('i')
        el.dataset.area = ''
        el.style.cssText = `position:absolute;top:-2px;bottom:-2px;left:${(a.from / dur) * 100}%;width:${((a.to - a.from) / dur) * 100}%;background:rgb(217 119 87 / 70%);border-radius:3px;box-shadow:inset 3px 0 0 rgb(255 255 255 / 95%),inset -3px 0 0 rgb(255 255 255 / 95%);pointer-events:none;z-index:1`
      track.appendChild(el)
    }
    return () => track.querySelectorAll('[data-area]').forEach((n) => n.remove())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modeOn, timeline.loaded, areas])
  // 開 AI 面板/動手操作使影片停下(接手)也算進入互動
  // 進入互動由明確事件觸發:學員做了觸發類(advance)操作(view 類永遠不送);是否進入由狀態機決定(只有互動模式、且在互動區間裡)
  useEffect(() => {
    const page = pageRef.current
    if (!page || canHandsFree) return
    const on = (): void => sendPlay({ type: 'takeover' })
    page.addEventListener(ADVANCE_EVENT, on)
    return () => page.removeEventListener(ADVANCE_EVENT, on)
  }, [canHandsFree, sendPlay, timeline.loaded])
  const resumeKind: 'skip' | 'play' | null = interactOn && !canHandsFree && !now.ended ? 'play' : docked && (!docked.locked || !canResume) ? null : (!loaded || isAllCard(loaded)) && current && !onActor && !current.noSkip && !now.playing && timeline.loaded ? 'skip' : null
  // 互動控制器有位置放:桌機是升起的播放膠囊(modeHost),手機直拿是底下工具列;兩邊判斷相同
  const mergedStop = showMode && (phonePortrait || !!modeHost) && resumeKind !== null
  useEffect(() => {
    if (!modeHost) return
    modeHost.toggleAttribute('data-raised', mergedStop)
    modeHost.toggleAttribute('data-auto', canHandsFree ? !handsFree : pm.mode === 'auto')
  }, [modeHost, mergedStop, canHandsFree, handsFree, pm.mode])
  /** 互動控制器(播放/暫停、下一段、離開互動):桌機升起成膠囊(portal 進 modeHost),手機直拿放進底下工具列同一排——內容與邏輯只此一份 */
  const interactControls = (
    <span className={styles.stopBtn} role="group">
      {resumeKind === 'play' && (
        <button type="button" className={styles.stopPlay} data-playing={now.playing || showReplay || undefined} tabIndex={mergedStop ? 0 : -1} aria-label={showReplay ? t.player.replay : now.playing ? t.player.pause : t.player.play} title={showReplay ? t.player.replay : now.playing ? t.player.pause : t.player.play} onClick={() => (atAreaEnd ? sendPlay({ type: 'replayArea' }) : showReplay ? ctrl.current?.shell.play() : sendPlay({ type: 'pressPlayPause' }))}>
          {showReplay ? (
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor"><path d="M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z" /></svg>
          ) : now.playing ? (
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
          ) : (
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor"><path d="M7 5.4v13.2a.8.8 0 0 0 1.2.7l10.4-6.6a.8.8 0 0 0 0-1.4L8.2 4.7A.8.8 0 0 0 7 5.4Z" /></svg>
          )}
        </button>
      )}
      <button type="button" className={styles.stopMain} tabIndex={mergedStop ? 0 : -1} aria-label={resumeKind === 'play' ? L.next : L.resume} title={resumeKind === 'play' ? L.next : L.resume} data-icon={resumeKind === 'play' || undefined} onClick={() => (resumeKind === 'skip' ? current && answer(current, { skipped: true }) : stopInteract())}>
        {resumeKind === 'play' ? L.next : L.resume}
      </button>
      {/* 互動控制器上的播放模式鍵:切回自動播放(離開互動、模式記成 auto) */}
      {resumeKind === 'play' && pm.mode === 'interact' && (
        <button type="button" className={styles.stopModeBtn} tabIndex={mergedStop ? 0 : -1} onClick={() => sendPlay({ type: 'pressInteractMode' })}>
          {L.resume}
        </button>
      )}
    </span>
  )
  // 靜態演員上場時,影片舞台的同一位演員從 DOM 拿掉:畫面上只有一份(播放器重建或重載舞台後照樣有效)
  const standIns = staticActor && current ? (current.interact?.cast ?? [(current.stage?.focus ?? '').split(':')[0]]).join(' ') : ''
  useLayoutEffect(() => {
    pushHost?.stage.detach(standIns ? standIns.split(' ') : [])
  }, [pushHost, standIns])

  // 嵌在頁面裡時,一開始不放大,開始播放才放大(在頁面內變寬,版面由外層用 data-expanded 決定,不是全螢幕);之後靜態互動也是這個大小,學員按縮小才變小,再開始播放又放大
  const [expanded, setExpanded] = useState(false)
  const wasPlaying = useRef(false)
  useEffect(() => {
    if (embed && now.playing && !wasPlaying.current) setExpanded(true)
    wasPlaying.current = now.playing
  }, [embed, now.playing])
  const shrink = () => {
    ctrl.current?.shell.pause()
    setExpanded(false)
  }
  // 變寬之後播放器可能超出視窗,等版面的過渡結束(HomePage.module.css 的 0.35 秒)才量得到放大後的大小,再捲到看得到的位置
  useEffect(() => {
    if (!expanded || !interacted.current) return
    const timer = window.setTimeout(() => pageRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 400)
    return () => window.clearTimeout(timer)
  }, [expanded])
  const currentId = embed || !pushed ? current?.id : undefined
  // 嵌在頁面裡時,學員動手之前不要搶焦點、捲動頁面
  const interacted = useRef(false)
  if (now.playing || Object.keys(answers).length > 0) interacted.current = true
  useEffect(() => {
    if (!currentId || (embed && !interacted.current)) return
    momentHeadRef.current?.focus({ preventScroll: true })
    // 問題在播放器下方,可能在視窗外
    embedMomentRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [currentId, embed])

  const answer = (moment: Moment, value: Answer) => {
    const c = ctrl.current
    if (!c) return
    // 示範的互動點:按鈕是「跳過示範」,跳到示範結尾接著播。選項沒有要加的步驟就不記回答(往回拖照樣看得到示範)
    const plan = timeline.demos?.[moment.id]
    const skipDemo = () => {
      seekTo(timeline.momentAt[moment.id] + plan!.total)
      c.shell.play()
    }
    if (plan && 'option' in value && !moment.options[value.option]?.steps.length) return skipDemo()
    const next = { ...answers, [moment.id]: value }
    setAnswers(next)
    c.sync(next)
      .then((at) => {
        ownSeek.current = true
        c.shell.seek(at[moment.id] + (plan?.total ?? 0))
        ownSeek.current = false
        c.shell.play()
      })
      .catch((e: unknown) => setError(String(e instanceof Error ? e.message : e)))
  }

  // 往回跳到回答過的互動點之前:收回它(和接在它後面的)回答,播到時再問一次
  rewindRef.current = (from, to) => {
    const c = ctrl.current
    if (!c || ownSeek.current) return
    let next = answersRef.current
    for (const m of moments) {
      const at = timeline.momentAt[m.id]
      if (at != null && next[m.id] && to < at - AT_MOMENT_MS && from >= at - AT_MOMENT_MS) next = withoutAnswer(moments, next, m.id)
    }
    if (next === answersRef.current) return
    // 拖曳時會連續呼叫:先記下結果,舞台照順序重新載入
    answersRef.current = next
    pressed.current = undefined
    setAnswers(next)
    rewindSync.current = rewindSync.current.then(() => c.sync(answersRef.current)).catch((e: unknown) => setError(String(e instanceof Error ? e.message : e)))
  }

  const seekTo = (ms: number) => {
    const c = ctrl.current
    if (!c) return
    c.shell.seek(ms)
    setNow({ t: ms, playing: c.shell.playing })
  }

  // 管理用場景控制條:草稿預覽(?draft=1)預設顯示,或 ?scenes=1 手動開;學員的正式頁不出現
  const boardOn = !embed && (params.get('scenes') === '1' || params.get('draft') === '1')
  const [boardH, setBoardH] = useState(0)
  const boardOwners = useMemo(() => Object.fromEntries(moments.map((m) => [m.id, m.stage?.focus?.split(':')[0]])), [moments])
  const boardKinds = useMemo(() => Object.fromEntries(Object.entries(loaded?.cast ?? {}).map(([k, c]) => [k, c.actor])), [loaded])
  const trackEl = useCallback(() => realQuery<HTMLElement>(pageRef.current, '.vp-track') ?? null, [])

  if (embed) {
    return (
      <div ref={pageRef} data-expanded={expanded || undefined} className={[styles.embed, interaction === 'stage' && styles.pushable, current && styles.atMoment, staticActor && styles.staticOn, aspect === 'portrait' && styles.embedPortrait].filter(Boolean).join(' ')} lang="zh-Hant">
        <div className={styles.embedFrame}>
          <div ref={boxRef} className={styles.embedBox} />
          {staticActor}
        </div>
        <div ref={setHintSlot} className={styles.embedHint} />
        {adminView && entryMissing && <p className={styles.error} role="alert">場景「{entryMissing.scene}」進場目標找不到:{entryMissing.targets.join('、')}</p>}
        {error && <ScriptError className={styles.error} prefix={L.loadError} error={error} />}
        {pushed && pushHost && <ActorPush key={pushed.id} {...pushHost} aspect={aspect} outside moment={pushed} onAnswer={(a) => answer(pushed, a)} />}
        {current && !onActor && (
          <div ref={embedMomentRef} className={styles.embedMoment}>
            <MomentForm key={current.id} moment={current} headRef={momentHeadRef} onAnswer={(a) => answer(current, a)} />
          </div>
        )}
        {expanded &&
          (shrinkSlot
            ? createPortal(
                <button type="button" className={styles.embedShrink} onClick={shrink}>
                  {L.shrink}
                </button>,
                shrinkSlot,
              )
            : (
                <button type="button" className={styles.embedShrink} onClick={shrink}>
                  {L.shrink}
                </button>
              ))}
      </div>
    )
  }

  // 整課都是 live(每位演員都是網頁大小呈現 look: card):中央不放大播放鍵,暫停與否用控制列。
  // 腳本還沒載好、還不知道是哪一種時也先不放,live 的課開頭才不會閃一下
  const liveLesson = !loaded || isAllCard(loaded)

  const classes = [
    styles.page,
    liveLesson && styles.liveLesson,
    aspect === 'portrait' && styles.portrait,
    phonePortrait && styles.phoneBare,
    current && styles.atMoment,
    current?.keep && styles.guided,
    autoStart && styles.autoStart,
    // 換上靜態演員的舞台時,主舞台先藏起來(不是壓暗)
    staticActor && styles.staticOn,
    interaction === 'stage' && styles.pushable,
    phases.length > 0 && styles.phased,
    // 互動模式:上下方列平時收起,滑鼠移過去才顯示
    showMode && inHands && styles.freeMode,
    // 載入失敗時播放膠囊一直顯示(桌機的控制器平時收起,見 module.css)
    error && styles.hasError,
    // 乾淨無縮放的舞台:安全區與版面變數見 live/flatStage.css
    flat && styles.flat,
    flat && 'fs-root',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div ref={pageRef} className={classes} data-static={staticActor && inHands ? '' : undefined} lang="zh-Hant" style={{ ...(flat && loaded?.safeArea ? (flatVars(loaded.safeArea) as CSSProperties) : {}), ...(boardOn && boardH ? ({ '--vp-inset-bottom': `${boardH}px` } as CSSProperties) : {}) }}>
      <div ref={boxRef} className={styles.box} />
      {/* 腳本與時間軸還沒載好:手機沒有中央大播放鍵(載入中的狀態在上面),這裡放三顆呼吸的小圓點 */}
      {!timeline.loaded && (
        <div className={styles.loadDots} role="status" aria-busy="true" aria-label={t.common.loading}>
          <i />
          <i />
          <i />
        </div>
      )}

      {practiceOn && loaded?.practice && practiceOpen && <ClaudePractice props={loaded.practice.props} onClose={() => setPracticeOpen(false)} />}

      {/* 在標題列之前:標題列才會在靜態舞台的上面 */}
      {/* 分段課程裡沒有示範的互動點(選擇題)不保留,照一般方式掛上 */}
      {keeps && keptStage ? [...keptStage, current && !current.demo ? staticActor : null] : staticActor}

      {/* 控制面板:標題列、右上角按鈕和播放器的控制列一起淡出淡入(ControlPanel.tsx) */}
      <ControlPanel box={boxRef} shell={() => ctrl.current?.shell}>
        <header className={styles.head} data-page-top>
          <Link to={backTarget.to} className={styles.back} data-page-back>
            {backTarget.label}
          </Link>
          {/* 主題圖示:各種寬度都放在返回與課名中間 */}
          {course && !embed && <TopicPill className={styles.headTopic} />}
          <h1>{course?.heading ?? (title || pageTitle)}</h1>
          {!course && <span className={styles.draft}>試做</span>}
          {ttsSpeaking && (
            <span className={styles.ttsTag} data-tts title="這句沒有錄好的語音,管理模式用瀏覽器內建朗讀">
              內建朗讀
            </span>
          )}
        </header>

        {/* 右上角:草稿切換、動手試試、播放速度與字幕鈕 */}
        <div className={styles.topRight} data-page-top>
          {!embed && draftSwitch}
          {practiceOn && loaded?.practice && (
            <button
              type="button"
              className={styles.practiceTop}
              onClick={() => {
                ctrl.current?.shell.pause()
                setPracticeOpen(true)
              }}
            >
              {t.courses.live.practice.open}
            </button>
          )}
          <div className={styles.topTools}>
            <RateMenu box={boxRef} shell={() => ctrl.current?.shell} className={styles.rateTop} menuClassName={styles.rateMenu} />
            <CaptionToggle box={boxRef} className={styles.ccTop} />
          </div>
        </div>
      </ControlPanel>

      {phases.length > 0 && (
        <PhaseBar
          page={pageRef}
          phases={phases}
          now={now.t}
          onPick={pickPhase}
        />
      )}

      {/* 播完時:登入提示浮在播放條上方 */}
      {(!current || (current.keep && now.ended)) && !now.playing && timeline.loaded && course?.footer && <div className={styles.bareFooter}>{course.footer}</div>}
      {/* 要在面板裡回答的互動點直接浮出題目與選項;推到主畫面的互動,緊湊版面的題目也在這裡 */}
      {current && !onActor && (compact || !pushed) && (
        <div className={styles.momentPop}>
          <MomentForm key={current.id} moment={current} headRef={momentHeadRef} hideSkip={liveLesson} onAnswer={(a) => answer(current, a)} />
        </div>
      )}
      {/* 自動播放/互動:和播放鍵併成同一個膠囊。手機直拿放在底部列播放鍵旁,其餘塞進播放器控制列的播放鍵後面 */}
      {showMode && !phonePortrait && modeHost && createPortal(modeSwitch, modeHost)}
      {/* 下方浮動工具列(舞台層級):下面的「繼續」「恢復播放」膠囊放在這裡,演員也能放按鈕進來(live/flatStage.ts 的 dockHost);沒有按鈕時隱藏 */}
      <div className={styles.dock} data-fs-dock />
      {/* 下方膠囊只有一顆:互動點做到了是它的「繼續」;還沒做到、動過手是「停止互動」;沒動手時「繼續」先不能按。
          桌機有播放膠囊(showMode)時,「停止互動」就是播放膠囊本身往上移到這個位置(見 modeHost 的 data-raised) */}
      {docked && (!docked.locked || !canResume) ? (
        <ResumeButton className={styles.resumeAt} label={docked.label} disabled={docked.locked} onClick={() => current && answer(current, { option: docked.option })} />
      ) : resumeKind === 'skip' && !mergedStop ? (
        // 選擇題:不想答就按「停止互動」,接著演答案
        <ResumeButton className={styles.resumeAt} onClick={() => current && answer(current, { skipped: true })} />
      ) : resumeKind === 'play' && !mergedStop ? (
        <ResumeButton className={styles.resumeAt} onClick={stopInteract} />
      ) : (
        // 沒有中央大播放鍵:還沒開始播(例如瀏覽器擋自動播放)時,下方膠囊就是開始鈕
        liveLesson && !now.playing && !now.ended && now.t < 500 && !!timeline.loaded && <ResumeButton start className={styles.resumeAt} onClick={() => ctrl.current?.shell.play()} />
      )}
      {showMode && !phonePortrait && modeHost && createPortal(interactControls, modeHost)}
      {phonePortrait && (
        <div className={styles.bareBar} data-interact={mergedStop || undefined}>
          {mergedStop && interactControls}
          {!mergedStop && (
          <button
            type="button"
            className={styles.barePlay}
            aria-label={replay ? t.player.replay : now.playing ? t.player.pause : t.player.play}
            onClick={() => {
              const shell = ctrl.current?.shell
              if (!shell) return
              if (shell.playing) shell.pause()
              else shell.play()
              setNow({ t: shell.time, playing: shell.playing })
            }}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d={replay ? 'M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z' : now.playing ? 'M7 5h3.5v14H7zM13.500 5H17v14h-3.500z' : 'M8 5v14l11-7z'} />
            </svg>
          </button>
          )}
          {showMode && !mergedStop && modeSwitch}
          <span className={styles.barSpace} />
          <RateMenu box={boxRef} shell={() => ctrl.current?.shell} className={styles.barRate} menuClassName={styles.barRateMenu} />
          <CaptionToggle box={boxRef} className={styles.barCc} />
          {voiceData && (
            <button
              type="button"
              className={styles.barIcon}
              aria-label={muted ? t.player.unmute : t.player.mute}
              title={muted ? t.player.unmute : t.player.mute}
              onClick={() => {
                const shell = ctrl.current?.shell
                if (!shell) return
                shell.toggleMute()
                setMuted(shell.muted)
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d={muted ? 'M4 9h4l5-4v14l-5-4H4zm12.6.2 1.4-1.4 2 2 2-2 1.4 1.4-2 2 2 2-1.4 1.4-2-2-2 2-1.4-1.4 2-2z' : 'M4 9h4l5-4v14l-5-4H4zm12.5 3a4 4 0 0 0-2-3.5v7a4 4 0 0 0 2-3.5zM14.5 4v2a6 6 0 0 1 0 12v2a8 8 0 0 0 0-16z'} />
              </svg>
            </button>
          )}
          {gitAi.on && (
            <button type="button" data-ai-button className={`${styles.barIcon} ${gitAi.open ? styles.aiOn : ''}`} aria-label="請 AI 幫忙" title="請 AI 幫忙" aria-expanded={gitAi.open} onClick={toggleGitAi}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l1.900 5.600L19.500 10.500l-5.600 1.900L12 18l-1.900-5.600L4.500 10.500l5.600-1.900zM19 3v4M17 5h4" /></svg>
            </button>
          )}
          <McpStatusButton state={mcp} className={styles.barIcon} />
        </div>
      )}

      {rotateHint && (
        <p className={styles.rotateHint} role="status">
          {L.rotateBack}
        </p>
      )}

      {adminView && entryMissing && <p className={styles.error} role="alert">場景「{entryMissing.scene}」進場目標找不到:{entryMissing.targets.join('、')}</p>}
      {error && <ScriptError className={styles.error} prefix={L.loadError} error={error} />}

      {pushed && pushHost && <ActorPush key={pushed.id} {...pushHost} aspect={aspect} outside={compact} moment={pushed} onAnswer={(a) => answer(pushed, a)} />}

      {!phonePortrait &&
        toolbar &&
        gitAi.on &&
        createPortal(
          <button type="button" data-ai-button className={`vp-btn ${gitAi.open ? styles.aiOn : ''}`} aria-label="請 AI 幫忙" title="請 AI 幫忙" aria-expanded={gitAi.open} onClick={toggleGitAi}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l1.900 5.600L19.500 10.500l-5.600 1.900L12 18l-1.900-5.600L4.500 10.500l5.600-1.900zM19 3v4M17 5h4" /></svg>
          </button>,
          toolbar,
        )}
      {!phonePortrait && toolbar && createPortal(<McpStatusButton state={mcp} className="vp-btn" />, toolbar)}
      {boardOn && !phonePortrait && <SceneBoard plans={timeline.demos} momentAt={timeline.momentAt} durations={voiceData?.durations} owners={boardOwners} kinds={boardKinds} duration={durationRef.current} time={now.t} onSeek={seekTo} track={trackEl} onHeight={setBoardH} />}
    </div>
  )
}

/** 互動點的題目、選項、自由輸入與略過 */
function MomentForm({ moment, headRef, onAnswer, hideSkip }: { moment: Moment; headRef: RefObject<HTMLHeadingElement | null>; onAnswer: (a: Answer) => void; /** 略過改用下方的「恢復播放」膠囊(整課 live) */ hideSkip?: boolean }) {
  const [text, setText] = useState('')
  const L = useT().player.scene
  const typed = text.trim()
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (typed) onAnswer({ text: typed })
  }
  const freeForm = moment.free && (
    <form className={styles.free} onSubmit={submit}>
      <input
        value={text}
        maxLength={60}
        placeholder={moment.free.placeholder}
        aria-label={moment.free.placeholder}
        onChange={(e) => setText(e.target.value)}
        // 輸入法選字時的 Enter 不是送出
        onKeyDown={(e) => {
          if (e.key === 'Enter' && e.nativeEvent.isComposing) e.preventDefault()
        }}
      />
      <button type="submit" disabled={!typed}>
        {L.submit}
      </button>
    </form>
  )
  return (
    <div className={styles.moment}>
      <p className={styles.eyebrow}>{L.yourTurn}</p>
      <h2 ref={headRef} tabIndex={-1}>
        {moment.title}
      </h2>
      {moment.body && <p className={styles.note}>{moment.body}</p>}
      {moment.options.length > 0 && (
        <div className={styles.options}>
          {moment.options.map((o, option) => (
            <button key={o.label} type="button" onClick={() => onAnswer({ option })}>
              {o.label}
            </button>
          ))}
        </div>
      )}
      {freeForm}
      {!moment.noSkip && !hideSkip && (
        <button type="button" className={styles.skip} onClick={() => onAnswer({ skipped: true })}>
          {moment.skip?.label ?? L.skip}
        </button>
      )}
    </div>
  )
}
