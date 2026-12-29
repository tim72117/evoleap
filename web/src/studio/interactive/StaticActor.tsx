import { PRESENCE_KINDS } from '../../live/stageVerbs'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { createAttend } from './attend'
import { createCursor, operates } from './cursor'
import { createPortal } from 'react-dom'
import { ACTORS } from '../../live/actors'
import { isAiActor } from '../../live/aiActors'
import { snapMoved } from './playMode'
import { ADVANCE_EVENT, allowPress, overlayStillValid, pressActorOf, scriptHereMarks, type PressClass } from './pressClass'
import { usesFlatStage } from '../../live/flatStage'
import { placeOf } from '../../live/place'
import { createStage, type Stage, type StageScript } from '../../live/stage'
import type { ActorControl, ScriptStep } from '../../live/types'
import { dragPlan, type DragPlan } from '../../kids/drag'
import { DragLayer } from '../../kids/DragLayer'
import { clickInPage, collapsedParts, goneInPage, pressOwner, spotId, staticSelfPress, staticScript, untilReached, type Answer, type Answers, type InteractSpot, type Moment } from './scene'
import { keepsTaken, takesPress } from './pressHands'
import { useT } from '../../i18n/I18nProvider'
import { useCourseSandbox } from '../../gitPractice/courseSandbox'
import { GuideLayer } from '../../gitPractice/GuideLayer'
import { canPerform, isViewStep } from '../../gitPractice/courseGuide'
import { actionsOf, locate, placesOf, screenAfter, sceneScreen, screenOf, startOf, type DemoPlan, type DemoTail, type DemoView } from './demoEngine'
import type { Shell } from '../../live/shell'
import { TAKE, type TakeDetail } from '../../live/liveSurface'
import styles from './InteractiveScenePage.module.css'

// 互動時的靜態演員:影片停在互動點,換成另一個舞台(主舞台先藏起來,不是壓暗),只有這位演員,停在同一個狀態。
// 這個舞台不縮放:大小就是畫面上的大小(不是 1920×1080 再由外殼縮小),也沒有鏡頭,字維持演員原本的大小;
// 依舞台大小調整:單位跟著舞台寬度變小(CSS 的 --u),舞台太窄時收合不在互動區的區塊(互動點的 stage.zone),都是重新排版,不是整個縮小。
// 學員直接操作演員:選項疊在演員的目標上(真實按鈕,演員不處理點擊);沒有對應目標的選項放進指定的區域(例如輸入框)。
// 互動腳本(moment.interact,live/README.md 第 2A.7 節):觸發點疊在演員的目標上,點了就讓演員從目前的狀態演一段回應(舞台的 react),
// 不重新載入、沒有互動時間軸;interact.cast 的第二位演員放在旁邊的卡片,一樣可以有觸發點。
// 詢問框只用在沒有演員可以操作的互動點(見 scene.ts 的 answersOnActor)。

/** 自動示範:上一段演完到下一段開始之間停多久(毫秒) */
const AUTO_GAP_MS = 500

/** 當一般網頁排版的演員量不到影片寬度時的寬度(px) */
const PAGE_WIDTH = 640
/** 左側浮空按鈕佔的寬度;舞台比 RAIL_STACK_BELOW 窄時按鈕改排在上面(和 CSS 的 container query 一致) */
const RAIL_SPACE = 84
const RAIL_STACK_BELOW = 700

/** own:目標自己帶 data-t(演員自己處理點擊的,點它就會回報,不用疊透明按鈕) */
type Rect = { x: number; y: number; w: number; h: number; own?: boolean }
type Spot = InteractSpot & { key: string; pressed: boolean }

/** 一段回應:在每個舞台上演,依各自的長度從 0 播到結尾(requestAnimationFrame) */
function play(runs: { stage: Stage; id: number; duration: number }[], done: () => void): () => void {
  const t0 = performance.now()
  const end = Math.max(0, ...runs.map((r) => r.duration))
  let raf = 0
  const tick = (): void => {
    const t = performance.now() - t0
    for (const r of runs) r.stage.reactAt(r.id, Math.min(t, r.duration))
    if (t < end) raf = requestAnimationFrame(tick)
    else done()
  }
  tick()
  return () => cancelAnimationFrame(raf)
}

/**
 * 放在旁邊一起看的演員(interact.cast 的第二位,例如網頁旁邊的結構圖):一張浮在主要演員旁邊的卡片(不放進主要演員的框裡)。
 * 照卡片大小排版,字不縮放(--u 固定,見 .besideRoot);停在互動點那一刻的樣子,在主舞台上藏起來也照樣顯示。
 * 它身上的觸發點(spots)也疊成透明按鈕;回應由外面(StaticActor)交給這個舞台演
 */
function BesideActor({
  script,
  answers,
  momentId,
  actor,
  only,
  spots,
  drag,
  version,
  onStage,
  onSpot,
}: {
  script: StageScript
  answers: Answers
  momentId: string
  actor: string
  /** 蓋過演員的 props.only(stage.split 時旁邊的卡片只顯示樹) */
  only?: string
  spots: Spot[]
  /** 拖曳在這張卡片上(stage.split):可以拖什麼、放下去演哪一步 */
  drag?: { plan: DragPlan; drop: (step: ScriptStep) => void } | null
  /** 回應演完時加一:重新量觸發點的位置 */
  version: number
  onStage: (stage: Stage | null) => void
  onSpot: (spot: Spot) => void
}) {
  const L = useT().player.scene
  const boxRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<Stage | null>(null)
  const measureRef = useRef<() => void>(() => {})
  const [rects, setRects] = useState<Record<string, Rect>>({})
  const [error, setError] = useState<string | null>(null)
  // 要量位置的目標:觸發點與拖放的位置(拖完計畫會變,只重新量、不重建舞台)
  const plan = drag?.plan
  const dragRefs = plan ? [...plan.items.map((x) => x.target), ...new Set(plan.items.flatMap((x) => plan.slotsFor(x.id).map((d) => d.target)))] : []
  const targets = [...spots.map((s) => s.target), ...dragRefs].join('\n')
  const targetsRef = useRef(targets)
  targetsRef.current = targets
  useLayoutEffect(() => {
    const box = boxRef.current
    const root = rootRef.current
    if (!box || !root) return
    let cancelled = false
    const cast = script.cast[actor]
    const stage = createStage(root)
    stageRef.current = stage
    const measure = (): void => {
      const b = box.getBoundingClientRect()
      const found: Record<string, Rect> = {}
      for (const target of targetsRef.current.split('\n').filter(Boolean)) {
        const el = stage.element(target)
        if (!el) continue
        const r = el.getBoundingClientRect()
        found[target] = { x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height }
      }
      setRects(found)
    }
    measureRef.current = measure
    const base = staticScript(script, answers, momentId, actor, ACTORS[cast?.actor]?.kinds ?? [])
    // 在主舞台上可能藏著:旁邊這份不演 show/hide
    const steps = (base.steps as unknown as Record<string, unknown>[]).filter((st) => !PRESENCE_KINDS.some((k) => k in st))
    const castNow = only ? { ...base.cast, [actor]: { ...base.cast[actor], props: { ...base.cast[actor].props, only } } } : base.cast
    const ro = new ResizeObserver(measure)
    stage
      .load({ ...base, cast: castNow, steps } as unknown as StageScript, { cursor: false })
      .then(() => {
        if (cancelled) return
        stage.renderAt(stage.duration) // 停在互動點那一刻(載入後畫的是第 0 格)
        measure()
        ro.observe(box)
        onStage(stage)
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(String(e instanceof Error ? e.message : e))
      })
    return () => {
      cancelled = true
      ro.disconnect()
      stage.destroy()
      stageRef.current = null
      onStage(null)
      root.replaceChildren()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [script, answers, momentId, actor, only])
  useLayoutEffect(() => measureRef.current(), [version, targets])
  return (
    <div ref={boxRef} className={styles.staticBeside}>
      <div ref={rootRef} className={styles.besideRoot} aria-hidden="true" />
      {spots.map((s) => {
        const r = rects[s.target]
        return r ? (
          <button
            key={s.key}
            type="button"
            className={styles.toggleHit}
            style={{ left: r.x, top: r.y, width: r.w, height: r.h }}
            aria-label={s.label}
            aria-pressed={s.again ? s.pressed : undefined}
            onClick={() => onSpot(s)}
          />
        ) : null
      })}
      {drag && (
        <DragLayer
          classes={{ grab: styles.dragGrab, dropZone: styles.dropZone, dropDot: styles.dropDot, ghost: styles.dragGhost }}
          minZone={{ w: 120, h: 36 }}
          drag={drag}
          rects={rects}
          elementOf={(target) => stageRef.current?.element(target) ?? null}
          toStage={(cx, cy) => {
            const b = boxRef.current?.getBoundingClientRect()
            return { x: cx - (b?.left ?? 0), y: cy - (b?.top ?? 0) }
          }}
        />
      )}
      {error && <p className={styles.error}>{L.actorLoadError}{error}</p>}
    </div>
  )
}
type Measured = { rects: Record<string, Rect>; height: number }

/** stage.with 的演員(同一個靜態舞台多載入的頂層演員):代號與他們會的動作 */
const withOf = (script: StageScript, moment: { stage?: { with?: string[] } }): { id: string; kinds: readonly string[] }[] =>
  (moment.stage?.with ?? []).map((id) => ({ id, kinds: ACTORS[script.cast[id]?.actor]?.kinds ?? [] }))

/** 靜態舞台上這位演員的狀態(演員的 init/apply 是純函式;舞台沒有對外提供狀態),拖曳時算可以放的位置用 */
function actorStateOf(script: StageScript, actor: string): unknown {
  const cast = script.cast[actor]
  const def = ACTORS[cast?.actor]
  if (!def?.init || !def.apply) return null
  let st = def.init(cast.props ?? {})
  for (const raw of script.steps as unknown as Record<string, unknown>[]) {
    if (raw.on !== undefined && raw.on !== actor) continue
    const kind = def.kinds.find((k) => k in raw)
    if (kind) st = def.apply(st, kind, raw)
  }
  return st
}

/** 回應的一步是哪一位演員的:寫了 on 就是它,沒寫就找 cast 裡唯一會這個動作的 */
function ownerOf(step: ScriptStep, cast: string[], script: StageScript): string {
  const s = step as Record<string, unknown>
  if (typeof s.on === 'string') return s.on
  const able = cast.filter((id) => ACTORS[script.cast[id]?.actor]?.kinds.some((k) => k in s))
  if (able.length !== 1) throw new Error(`回應 ${JSON.stringify(step).slice(0, 60)}:${able.length ? `${able.join('、')} 都會這個動作,請用 "on" 指定演員` : '沒有演員會這個動作'}`)
  return able[0]
}

type Props = {
  /** 互動點加進去之前的腳本與目前的回答:這個舞台自己演到互動點 */
  script: StageScript
  answers: Answers
  moment: Moment
  /** false:只呈現演員,回答在詢問框 */
  interactive: boolean
  /** true:演員的位置與大小和影片播放時一致(不放大填滿) */
  matchVideo?: boolean
  /** true:自動示範先等著(開場旁白還在講) */
  /** 互動模式:學員照主幹一路做到底,影片只念到目前這一步(示範有寫 cue 的互動點) */
  handsFree?: boolean
  /** 浮動 AI 的課按「互動」(影片暫停)時:下一步的互動點也畫呼吸波紋(不走 cue 的 handsFree 流程) */
  attendPaused?: boolean
  /** 互動中(影片照播旁白與進度條):示範腳本不再重畫,畫面停在按下去的那一刻 */
  frozen?: boolean
  /** 互動中拉進度時,畫面要停在哪個時間(該互動點初始的狀態) */
  snap?: (ms: number) => number
  /** 互動中目前停在哪個區間的開頭(狀態機的 snapAt);換成另一個區間(相連的下一段)就要把舞台重畫成那個區間的開場 */
  snapKey?: number | null
  /** 目前互動區間裡觸發互動的按鈕選擇器:提示圈優先圈它(場景的 trigger) */
  attendOnly?: readonly string[]
  /** 目前互動區間的進場目標(場景的 entry.target):提示只圈它;id 換了(換場景、重新進場)重新計時 */
  attendEntry?: { id: string; targets: readonly string[]; legacy?: boolean }
  /** 進場目標逾時仍找不到:學員頁退回共用目標(舊行為);草稿/管理員頁不退回,交給 onEntryMissing 顯示橫幅 */
  entryFallback?: boolean
  onEntryMissing?: (info: { scene: string; targets: string[] }) => void
  holdAuto?: boolean
  /** 併進主時間軸的示範(moment.demo):at 是它在時間軸上的開始;畫面照播放器目前的位置算(demoEngine.ts) */
  demo?: { plan: DemoPlan; at: number; tail?: DemoTail; shell: () => Shell | undefined; /** 時間軸 ms 的語音音量(0..1,沒有回 null):說話者的呼吸燈跟著它 */ voiceAt?: (ms: number) => number | null } | null
  /** 後端的 Git 練習場場景:演員接上它(gitPractice/courseSandbox.tsx),AI 工具的操作也演在這裡 */
  sandbox?: string
  /** 播放器:學員接手可直接操作的畫面時暫停 */
  shell: () => Shell | undefined
  /** 學員自己按了演員身上的東西 */
  onPress?: () => void
  /** 學員動手操作了演員(畫面可能和播放進度不同步):播放頁據此顯示「恢復播放」 */
  onTouch?: () => void
  /** 播放模式(學員選了自動播放):只有觀看類操作可按,觸發腳本類一律不能 */
  autoMode?: boolean
  /** 套用觀看/觸發分類的課(有 AI 浮動面板的互動模式課);其他課維持「隨時可點」 */
  gated?: boolean
  /** 互動腳本只有一個「繼續」選項時,交給播放頁畫在下方膠囊(和「恢復播放」同一個位置);沒給就照舊放在上方提示裡 */
  onDock?: (dock: Dock | null) => void
  headRef: RefObject<HTMLHeadingElement | null>
  /** 題目與略過鈕放在演員旁邊(示範的互動點不放) */
  hint?: boolean
  /** 提示放在這裡(小播放器放不下,不要蓋住演員);不寫就在演員上方 */
  hintSlot?: HTMLElement | null
  onAnswer: (a: Answer) => void
  /** 有段落進度(phases)的課:切到別段時這一段不卸載,藏起來凍結,切回來是原本做到的樣子 */
  keepAlive?: boolean
  parked?: boolean
  /** 點了別段、畫面還沒重畫的那一下:這個實體已經不是現用的(parked 要等重畫才會變) */
  gone?: () => boolean
  /** 回頭看已經走過的段落:互動模式下只照位置顯示,不接手、不快進到下一步(那一步在下一段,會把畫面帶走) */
  review?: boolean
}

/** 互動點上可以直接按演員的操作(data-t 冒號前):換看的東西,以及虛擬檔案夾的存檔、選檔(不會讓後面的回應演不出來) */
const VIEW_ONLY = ['mode', 'tab', 'view', 'wire', 'save', 'confirm', 'close', 'file', 'pick']

export type Dock = { moment: string; option: number; label: string; locked: boolean }

export function StaticActor({ handsFree = false, attendPaused = false, frozen = false, snap, snapKey = null, attendOnly, attendEntry, entryFallback = true, onEntryMissing, script, answers, moment, interactive, matchVideo = false, holdAuto = false, sandbox, shell, onPress, onTouch, autoMode = false, gated = false, onDock, demo, headRef, hint: withHint = false, hintSlot, onAnswer, keepAlive = false, parked = false, gone, review = false }: Props) {
  const L = useT().player.scene
  /** 乾淨無縮放的舞台(腳本 "stage": "flat",live/flatStage.ts):這一層就是安全區(和影片舞台同一個矩形),大小、位置都由頁面決定,這裡不再依影片舞台換算 */
  const flat = usesFlatStage(script)
  const hostRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const [measured, setMeasured] = useState<Measured | null>(null)
  const measureRef = useRef<() => void>(() => {})
  // 學員自由點過的東西(stage.toggles,沒有互動腳本時):直接點靜態舞台上的網頁元素,網頁的 script.js 決定顯示或隱藏什麼。
  // 不重建舞台;舞台因為寬度改變重畫(網頁重新載入)時,再依序補點一次(clicksRef)
  const [clicks, setClicks] = useState<string[]>([])
  const clicksRef = useRef<string[]>([])
  const stageRef = useRef<Stage | null>(null)
  /** 載入完成的那個舞台(示範時間線等它) */
  const loadedStage = useRef<Stage | null>(null)
  const [shownStage, setShownStage] = useState<Stage | null>(null)
  /** 帶著做的互動點:演員上演過的步驟(學員的、腳本的、後端傳來的),算任務與小區塊用 */
  const [history, setHistory] = useState<ScriptStep[]>([])
  /** 同一格畫面裡可能連演好幾步:下一步要看得到上一步的結果,不能等 React 重畫 */
  const historyRef = useRef(history)
  // 帶著做(學員做過的結果保留,只往前演,GuideLayer):git、DevTools 這類練習面板。env-tabs(網頁版課)的畫面只看播放位置,
  // 往回拖、重播、跳章節才跟得上旁白,走下面的示範時間線;頁面上(播完留在演員上、分章節)仍照 moment.keep。ai-assistant(浮動 AI)、then-now(做法怎麼改變)、air-fryer-3d(氣炸鍋 3D,腳本用 view 帶著旁白操作畫面)同 env-tabs
  const TIMELINE_ACTORS = ['env-tabs', 'ai-assistant', 'then-now', 'air-fryer-3d']
  // 主角之外 stage.with 載入的演員(例如 AI 助手)也算:有它們的畫面一樣只看播放位置
  const timelineIds = [moment.interact?.cast[0] ?? moment.stage?.focus?.split(':')[0] ?? '', ...(moment.stage?.with ?? [])]
  const guided = !!moment.keep && !timelineIds.some((id) => TIMELINE_ACTORS.includes(script.cast[id]?.actor ?? ''))
  const record = (steps: ScriptStep[], reset = false): void => {
    if (!guided) return
    historyRef.current = reset ? steps : [...historyRef.current, ...steps]
    setHistory(historyRef.current)
  }
  const demoRef = useRef(demo)
  demoRef.current = demo
  const keepRef = useRef({ keepAlive, parked, gone })
  keepRef.current = { keepAlive, parked, gone }
  /** 保留中的段落:藏起來,或播放位置已經不在這一段(切段那一格 React 還沒更新):什麼都不做,畫面和學員的操作原樣留著 */
  const away = (): boolean => {
    const d = demoRef.current
    const s = d?.shell()
    if (!keepRef.current.keepAlive || !d || !s) return false
    return keepRef.current.parked || !!keepRef.current.gone?.() || s.time >= d.at + d.plan.total || (d.at > 5000 && s.time < d.at - 50)
  }
  const attendOnlyRef = useRef(attendOnly)
  attendOnlyRef.current = attendOnly
  const attendEntryRef = useRef(attendEntry)
  attendEntryRef.current = attendEntry
  const entryFallbackRef = useRef(entryFallback)
  entryFallbackRef.current = entryFallback
  const onEntryMissingRef = useRef(onEntryMissing)
  onEntryMissingRef.current = onEntryMissing
  const snapRef = useRef(snap)
  snapRef.current = snap
  const snapKeyRef = useRef(snapKey)
  snapKeyRef.current = snapKey
  /** 上一次畫舞台時停的區間(snapAt);null = 不是停在區間開頭(學員接手或沒在互動) */
  const drawnSnapKey = useRef<number | null>(null)
  const frozenRef = useRef(frozen)
  const gatedRef = useRef(gated)
  gatedRef.current = gated
  const autoModeRef = useRef(autoMode)
  autoModeRef.current = autoMode
  /** 學員在播放中做的觀看類操作(顯示/隱藏、分頁):每次畫面重畫都疊回去,腳本裡切換畫面的事件就蓋不掉學員的選擇 */
  const viewSteps = useRef<ScriptStep[]>([])
  /** 學員目前在用的觀看切換元素(綠點標在它上面)的目標名稱;null = 沒有觀看覆蓋 */
  const viewMark = useRef<string[]>([])
  const viewT = useRef(0)
  /** 學員做觀看覆蓋當時的腳本畫面 key:腳本走到新的一步(key 變了)覆蓋就失效,腳本的設定生效 */
  const viewKey = useRef<string | null>(null)
  /** 綠點:標在「腳本現在開著、學員沒開」的觀看切換元素上(data-script-here,樣式在 InteractiveScenePage.module.css 統一畫) */
  const syncViewMark = (): void => {
    const root = rootRef.current
    if (!root) return
    const marks = viewMark.current
    for (const el of root.querySelectorAll('[data-script-here]')) if (!marks.includes(el.getAttribute('data-t') ?? '')) el.removeAttribute('data-script-here')
    for (const m of marks) for (const el of root.querySelectorAll(`[data-t="${CSS.escape(m)}"]`)) if (!el.hasAttribute('data-script-here')) el.setAttribute('data-script-here', '')
  }
  /** 現在不能按的觸發類(advance)元素標 data-press-locked(播放模式一律;互動模式則腳本在跑時),樣式統一畫成停用 */
  const syncLocked = (playing: boolean): void => {
    const root = rootRef.current
    const st = stageRef.current
    if (!root || !st) return
    if (!gatedRef.current) {
      for (const el of root.querySelectorAll<HTMLElement>('[data-press-locked]')) el.removeAttribute('data-press-locked')
      return
    }
    for (const el of root.querySelectorAll<HTMLElement>('[data-t]')) {
      const name = el.dataset.t!
      const w = name.split(':')[0]
      const cls: PressClass = w === 'tab' || w === 'stage' ? 'view' : st.pressClass(pressActorOf(el, actor), name)
      const ok = allowPress(cls, { playing, frozen: frozenRef.current, mode: autoModeRef.current ? 'auto' : undefined })
      const locked = el.hasAttribute('data-press-locked')
      if (ok && locked) el.removeAttribute('data-press-locked')
      else if (!ok && !locked) el.setAttribute('data-press-locked', '')
    }
  }
  /** 宣告為 view 的切換元素現在是不是開著/選取(看 aria-expanded / aria-selected / aria-pressed) */
  const viewStates = (): Record<string, boolean> => {
    const out: Record<string, boolean> = {}
    for (const el of rootRef.current?.querySelectorAll<HTMLElement>('[data-t]') ?? []) {
      const name = el.dataset.t!
      const on = el.getAttribute('aria-expanded') ?? el.getAttribute('aria-selected') ?? el.getAttribute('aria-pressed')
      if (on === null || stageRef.current?.pressClass(actor, name) !== 'view') continue
      out[name] = on === 'true'
    }
    return out
  }
  const frozenTime = useRef(0)
  const wasFrozen = useRef(false)
  frozenRef.current = frozen
  const handsFreeRef = useRef(handsFree)
  handsFreeRef.current = handsFree && !review
  const attendPausedRef = useRef(attendPaused)
  attendPausedRef.current = attendPaused
  /** 互動模式中:目前在第幾項開始的那一段、影片時間走到哪(跳掉了代表學員拖了時間軸) */
  const freeRef = useRef<{ from: number; time: number } | null>(null)
  /** 互動模式的快進:示範照順序演、跳過沒有畫面變化的旁白和停頓;to 是要停下來交給學員的那一項(-1 = 演到示範結束) */
  const ffRef = useRef<{ vt: number; to: number; idle: number; time: number } | null>(null)
  const watchRef = useRef<{ from: number; to: number; pending: boolean } | null>(null)
  /** 學員正在看別的大段(影片停著);anchor 是停下時的影片時間,影片一動就回到主線 */
  const viewRef = useRef<(DemoView & { anchor: number }) | null>(null)
  /** 畫面上的大段|看別段時影片所在的大段 */
  const [shownDemo, setShownDemo] = useState('')
  const besideStageRef = useRef<Stage | null>(null)
  const toggles = moment.interact ? undefined : moment.stage?.toggles
  // 拖曳(stage.drag):學員拖演員身上的東西(例如樹狀圖的節點),放下去就在靜態舞台上多演一步(例如 put),舞台重載後播放這一步
  const [drops, setDrops] = useState<ScriptStep[]>([])
  const [plan, setPlan] = useState<DragPlan | null>(null)
  const playedDrops = useRef(0)
  const [error, setError] = useState<string | null>(null)
  const interact = moment.interact
  const actor = interact?.cast[0] ?? (moment.stage?.focus ?? '').split(':')[0]
  // stage.split:同一位演員分成兩張卡片,中間只顯示網頁、旁邊只顯示樹;拖曳在旁邊的卡片,放下去兩邊一起演(react)
  const split = !!moment.stage?.split
  const beside = interact?.cast[1] ?? (split ? actor : undefined)
  const [splitDrops, setSplitDrops] = useState<ScriptStep[]>([])
  const choicesRef = moment.stage?.choices
  // 互動腳本:每個觸發點(依 id)點了幾次;回應演完時加一 version,重新量位置
  const [counts, setCounts] = useState<Record<string, number>>({})
  const countsRef = useRef<Record<string, number>>({})
  const [version, setVersion] = useState(0)
  const doneRef = useRef(false)
  const stopRef = useRef<(() => void)[]>([])
  const spots: Spot[] = (interact?.spots ?? []).map((s, i) => ({ ...s, key: `${i}:${s.target}`, pressed: (counts[spotId(s)] ?? 0) % 2 === 1 }))
  const locked = !untilReached(interact?.until, counts)

  // 演員自己處理點擊(實例有 press,且腳本沒寫互動腳本):不疊透明按鈕,點擊直接交給演員
  const [self, setSelf] = useState(false)
  // 演員要放在左側的浮空按鈕
  const [controls, setControls] = useState<ActorControl[]>([])
  const readControls = (): void => setControls(stageRef.current?.controls(actor) ?? [])
  // 點到哪位演員的東西:focus 演員之外,只有 stage.operable 列的 with 演員接手後也能操作,其餘的 with 演員只是背景
  const pressActor = (e: { target: EventTarget }): void => {
    const el = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-t]') : null
    const name = el?.dataset.t
    if (!name) return
    const owner = pressOwner(el.closest<HTMLElement>('.slot[data-cast]')?.dataset.cast, actor, moment.stage?.operable)
    if (owner) press(name, owner)
  }
  const press = (name: string, owner: string = actor): void => {
    const stage = stageRef.current
    if (!self || !stage) return
    // 互動點上按到觸發點的目標(鍵盤、左側按鈕):和點觸發點一樣,算進 until
    const spot = interact && spots.find((s) => s.target === `${owner}:${name}`)
    if (spot) {
      pressSpot(spot)
      return
    }
    // 腳本的選項指到的目標是「回答」,交給播放頁;其他的由演員依目前狀態決定
    const option = moment.options.findIndex((o) => o.target === `${owner}:${name}`)
    if (option >= 0) {
      if (!locked) onAnswer({ option })
      return
    }
    // 互動點的進度由腳本的觸發點推動:其他操作只放行換分頁、視角,免得改掉狀態讓後面的回應演不出來
    if (interact && !VIEW_ONLY.includes(name.split(':')[0])) return
    // 操作分類(pressClass.ts):觸發腳本的操作在腳本跑的時候不能做;觀看類的操作播放中也能做,不暫停、不進互動
    const what0 = name.split(':')[0]
    const pcls: PressClass = what0 === 'tab' || what0 === 'stage' ? 'view' : stage.pressClass(owner, name)
    const live = demoRef.current?.shell()
    if (gatedRef.current && !allowPress(pcls, { playing: !!live?.playing, frozen: frozenRef.current, mode: autoModeRef.current ? 'auto' : undefined })) return
    if (pcls === 'view' && live && moment.demo && !guided && what0 !== 'tab' && what0 !== 'stage') {
      const own = stage.press(owner, name)
      if (!own) return
      if (!viewSteps.current.length) viewKey.current = null
      viewSteps.current.push(...(own as ScriptStep[]))
      selfStop.current()
      const run = { stage, ...stage.react(own as never, { fromFrame: true }) }
      selfStop.current = play([run], () => measureRef.current())
      return
    }
    if (pcls === 'advance') rootRef.current?.dispatchEvent(new CustomEvent(ADVANCE_EVENT, { bubbles: true }))
    touched.current = true
    onPress?.()
    onTouch?.()
    // 有示範時間線:切換鈕交給時間線;學員在演員身上的其他點擊不演、不記。
    // 例外是宣告 selfPress 的演員(或 stage.operable 裡有 press 的,pressHands.ts):隨時可以動手,影片先暫停讓學員自己玩,按播放(或拖時間軸)回到講解的畫面
    if (moment.demo && !guided) {
      const what = name.split(':')[0]
      const shell = demoRef.current?.shell()
      if (what === 'tab' || what === 'stage' || !shell || !takesPress(owner, ACTORS[script.cast[owner]?.actor]?.selfPress, moment.stage?.operable, (id) => stage.pressable(id))) {
        pressDemo(name)
        return
      }
      const own = stage.press(owner, name)
      if (!own) return
      // 單純點選觀看:不停影片(演員的 interrupts),結果疊在畫面上
      if (!stage.interrupts(owner, own)) {
        selfStop.current()
        const run = { stage, ...stage.react(own as never, { fromFrame: true }) }
        selfStop.current = play([run], () => measureRef.current())
        return
      }
      if (!freeRef.current && !frozenRef.current) shell.pause()
      handsOn.current = shell.time
      runSelf(own)
      return
    }
    const steps = stage.press(owner, name)
    // 接著後端時:送出去,等後端的狀態回來才演
    if (!steps) return
    // 接著後端時:分頁、對話這類畫面的事在這裡演,其餘送後端(後端不認得畫面的步驟)
    const kind = script.cast[owner]?.actor
    const view = steps.filter((x) => isViewStep(x as Record<string, unknown>, kind))
    const rest = steps.filter((x) => !isViewStep(x as Record<string, unknown>, kind))
    if (rest.length && link.press(rest)) {
      if (view.length) {
        record(view)
        runSelf(view)
      }
      return
    }
    light(name)
    record(steps)
    runSelf(steps)
  }
  // 示範的切換鈕:別的大段只換檢視位置(影片暫停);正在播的大段與它的階段是時間軸上的位置
  const pressDemo = (name: string): void => {
    const d = demoRef.current
    const shell = d?.shell()
    if (!d || !shell) return
    const { plan, at } = d
    const [what, arg] = name.split(':')
    const main = locate(plan, shell.time - at).index
    const view = viewRef.current
    const lookAt = (segment: string, section?: number): void => {
      shell.pause()
      viewRef.current = { segment, section, offsetMs: 0, anchor: shell.time }
    }
    if (what === 'tab') {
      if (startOf(plan, arg) < 0 || arg === view?.segment) return
      if (arg !== plan.segment[main]) lookAt(arg)
      else if (view) {
        viewRef.current = null
        shell.play()
      }
    } else if (what === 'stage') {
      const section = Number(arg)
      const index = startOf(plan, view?.segment ?? plan.segment[main], section)
      if (index < 0) return
      if (view) lookAt(view.segment, section)
      else if (!plan.sections[main].includes(section)) shell.seek(at + plan.starts[index])
    }
  }
  // 切換鈕按下就先亮起來,不等動作演完
  const light = (name: string): void =>
    setControls((list) => {
      const group = list.find((c) => c.name === name)?.group
      return group ? list.map((c) => (c.group === group ? { ...c, on: c.name === name } : c)) : list
    })
  // 演員自己的回應與自動示範:同時只演一段;演完停一下,問演員下一步要示範什麼
  const selfStop = useRef<() => void>(() => {})
  /** 學員在示範中自己動手時停下的影片時間;null = 畫面照示範 */
  const handsOn = useRef<number | null>(null)
  const autoTimer = useRef<number>(0)
  const runSelf = (steps: unknown): void => {
    const stage = stageRef.current
    if (!stage) return
    window.clearTimeout(autoTimer.current)
    selfStop.current()
    try {
      const run = { stage, ...stage.react(steps as never) }
      selfStop.current = play([run], () => {
        measureRef.current()
        readControls()
        nextAuto()
      })
    } catch (err) {
      setError(String(err instanceof Error ? err.message : err))
    }
  }
  // 後端練習場的狀態演到舞台上:接在目前的畫面後面;reset 先回到腳本的起始狀態。不重新載入,大小位置不變
  const showSynced = (all: ScriptStep[], { reset, animate }: { reset: boolean; animate: boolean }): void => {
    const stage = stageRef.current
    if (!stage) return
    // 瀏覽器課:學員自己已經做過的(例如開著開發者工具)不必再演,跳過演不出來的步驟
    let steps = all
    if (script.cast[actor]?.actor === 'devtools') {
      steps = []
      const props = script.cast[actor]?.props ?? {}
      for (const s of all) if (canPerform(props, [...(reset ? [] : historyRef.current), ...steps] as Record<string, unknown>[], s as Record<string, unknown>, 'devtools')) steps.push(s)
    }
    selfStop.current()
    if (reset) {
      stage.unreact()
      stage.renderAt(stage.duration)
    }
    record(steps, reset)
    if (!steps.length) return measureRef.current()
    const run = { stage, ...stage.react(steps as never) }
    if (!animate) {
      stage.reactAt(run.id, run.duration)
      measureRef.current()
    } else selfStop.current = play([run], () => measureRef.current())
  }
  const link = useCourseSandbox({
    scene: sandbox,
    stage: self ? shownStage : null,
    props: script.cast[actor]?.props ?? {},
    show: showSynced,
    say: (text, bad) => {
      const el = rootRef.current?.querySelector<HTMLElement>('.gt-say')
      if (!el) return
      el.textContent = text
      el.classList.toggle('is-bad', bad)
    },
    // 連上就算動手過:開場旁白講完時不重新掛一次演員
    onLive: () => onPress?.(),
  })
  // 帶著做的互動點:腳本示範一步。接著後端就送出去;沒有就接在目前的畫面上,做不到(學員已經做過)就跳過
  const act = (step: ScriptStep): void => {
    const stage = stageRef.current
    // 學員已經做過、現在做不了的步驟先擋掉(不送後端)
    if (!stage || !canPerform(script.cast[actor]?.props ?? {}, historyRef.current, step, script.cast[actor]?.actor)) return
    // 分頁、終端機、對話是畫面的事,接著後端也在這裡演;其他步驟送後端,等回來才演
    if (!isViewStep(step as Record<string, unknown>, script.cast[actor]?.actor) && link.run(step)) return
    try {
      selfStop.current()
      const run = { stage, ...stage.react([step] as never) }
      record([step])
      selfStop.current = play([run], () => measureRef.current())
    } catch {
      // 狀態對不上:這一步不用做
    }
  }
  const elementOf = useCallback((target: string) => (stageRef.current?.element(`${actor}:${target}`) as HTMLElement | null) ?? null, [actor])
  // 示範:每一格照播放器的位置(或正在看的另一段)畫演員;聲音與字幕是播放器的
  useEffect(() => {
    if (!moment.demo || guided) return
    let raf = 0
    let prev = performance.now()
    let drawn: { stage: Stage; key: string; vn: number; id: number; duration: number; t: number; vl?: number | null } | null = null
    let broken = ''
    // ── 互動模式:學員點到、做到哪一步,時間軸跟到哪(live/README.md)──
    /** 網頁步驟圖(shadow root 裡帶 data-step、有 data-go 按鈕的元素) */
    let guide: Element | null = null
    let step: string | undefined
    let stepFree: typeof freeRef.current = null
    /** 接手時重播示範也會換步驟,這段時間不算學員的 */
    let quietUntil = 0
    /** 互動模式中拖過時間軸:畫面已經跟著拖的位置重畫,放開後要重新接手 */
    let scrubbed = false
    const findGuide = (node: ParentNode): Element | null => {
      for (const el of node.querySelectorAll('*')) {
        if (el.hasAttribute('data-step') && el.querySelector('[data-go]')) return el
        const inner = el.shadowRoot && findGuide(el.shadowRoot)
        if (inner) return inner
      }
      return null
    }
    const shadowRoots = (node: ParentNode): ShadowRoot[] => [...node.querySelectorAll('*')].flatMap((el) => (el.shadowRoot ? [el.shadowRoot, ...shadowRoots(el.shadowRoot)] : []))
    const moveTo = (place: { index: number; ms: number }): void => {
      const d = demoRef.current
      const shell = d?.shell()
      if (!d || !shell) return
      freeRef.current = { from: place.index, time: d.at + place.ms }
      shell.pause()
      shell.seek(d.at + place.ms)
    }
    const followStep = (plan: DemoPlan, at: number): void => {
      if (!guide?.isConnected) guide = rootRef.current && findGuide(rootRef.current)
      const now = guide?.getAttribute('data-step') ?? undefined
      const before = step
      step = now
      const free = freeRef.current
      // 上次看過之後是主幹代號把時間軸移走的
      const moved = free !== stepFree
      stepFree = free
      if (!free || now === undefined || before === undefined || now === before || performance.now() < quietUntil) return
      // 走到這一步的第一個操作;第 1 步是開頭
      // 步驟圖和頁面按鈕可能在不同的 shadow root,每一個都找
      const roots = shadowRoots(rootRef.current!)
      const place = placesOf(plan).find((p) => roots.some((root) => root.querySelector(p.sel)?.getAttribute('data-go') === now)) ?? (now === '1' ? { index: 0, ms: 0 } : null)
      if (!place) return
      // 往前走但時間軸已經在更後面(主幹代號先到了):不倒退
      if (moved && Number(now) > Number(before) && at + place.ms <= free.time) return
      moveTo(place)
      stepFree = freeRef.current
    }
    // 步驟沒變的小操作(開選單、勾選):點到示範也點的元素,往前跟到那裡
    const onClick = (e: Event): void => {
      const free = freeRef.current
      const d = demoRef.current
      if (!e.isTrusted || !handsFreeRef.current || !free || ffRef.current || !d) return
      const path = e.composedPath().filter((x): x is Element => x instanceof Element)
      window.setTimeout(() => {
        // 同一下已經讓主幹或步驟換過位置就不管
        if (freeRef.current !== free) return
        const place = placesOf(d.plan).find((p) => p.index > free.from && path.some((el) => el.matches(p.sel) && !el.hasAttribute('data-go')))
        if (place) moveTo(place)
      }, 100)
    }
    // 互動點的提示:停下來等學員時,目標上疊呼吸擴散波紋(attend.ts)
    const attend = rootRef.current ? createAttend(rootRef.current, () => [rootRef.current!, ...shadowRoots(rootRef.current!)]) : null
    let attendAt = 0
    // 自動撥放時的示範游標(cursor.ts)
    const pointer = rootRef.current ? createCursor(rootRef.current, () => [rootRef.current!, ...shadowRoots(rootRef.current!)]) : null
    let pointerAt = 0
    const frame = (now: number): void => {
      raf = requestAnimationFrame(frame)
      if (now - attendAt > 120) {
        attendAt = now
        const en = attendEntryRef.current
        attend?.update(
          !!rootRef.current?.hasAttribute('data-hands') || attendPausedRef.current,
          attendOnlyRef.current,
          en
            ? {
                id: en.id,
                targets: en.targets,
                legacy: en.legacy,
                fallback: entryFallbackRef.current,
                elementOf: (ref) => stageRef.current?.element(ref) ?? null,
                onMissing: (missing) => {
                  console.error(`場景「${en.id}」進場目標找不到:${missing.join('、')}`)
                  window.dispatchEvent(new CustomEvent('entry-target-missing', { detail: { scene: en.id, targets: missing } }))
                  onEntryMissingRef.current?.({ scene: en.id, targets: missing })
                },
              }
            : undefined,
        )
      }
      const dt = Math.min(250, now - prev)
      prev = now
      const stage = stageRef.current
      const d = demoRef.current
      const shell = d?.shell()
      if (!stage || !d || !shell || loadedStage.current !== stage) return
      if (away()) {
        // 這一段不動了:游標和互動點的波紋不要停在畫面上
        pointer?.clear()
        rootRef.current?.removeAttribute('data-hands')
        return
      }
      const { plan } = d
      const time = shell.time
      if (now - pointerAt > 60) {
        pointerAt = now
        pointer?.update(shell.playing && !freeRef.current && !ffRef.current && !frozenRef.current ? plan : null, time - d.at)
      }
      // ── 互動模式 ──(live/README.md「兩種模式」)
      const cues = plan.items.flatMap((x, i) => (x.cue ? [{ i, cue: x.cue }] : []))
      const release = (): void => {
        selfStop.current()
        handsOn.current = null
        viewRef.current = null
        for (const el of rootRef.current?.querySelectorAll<HTMLElement>('[data-held], .et-frame') ?? []) delete el.dataset.held
        drawn = null
      }
      /** 示範在第 at 毫秒的樣子(沒給就是第 from 項之前)交給學員,停下來等他 */
      const handOver = (from: number, at = plan.starts[from] - 1): void => {
        ffRef.current = null
        release()
        const screen = screenOf(plan, at)
        stage.unreact()
        const run = stage.react(screen.steps as never)
        stage.reactAt(run.id, run.duration)
        const time = d.at + Math.max(plan.starts[from], at)
        quietUntil = performance.now() + 900
        step = undefined
        freeRef.current = { from, time }
        shell.pause()
        shell.seek(time)
        // 等畫面畫好(網頁分頁載入、重播點擊)再請主幹接手
        window.setTimeout(() => rootRef.current?.querySelector('.et-frame')?.dispatchEvent(new CustomEvent('live:hands', { bubbles: true })), 600)
      }
      const fastForward = (from: number, to: number): void => {
        release()
        freeRef.current = { from: to < 0 ? cues[cues.length - 1].i : to, time: d.at + from }
        shell.pause()
        ffRef.current = { vt: from, to, idle: 0, time: shell.time }
      }
      // ── watch:互動模式裡照腳本播的一段 ──
      let watching = watchRef.current
      if (watching && (!handsFreeRef.current || shell.scrubbing)) watching = watchRef.current = null
      if (watching?.pending) {
        release()
        freeRef.current = ffRef.current = null
        const from = watching.from
        const next = cues.find((c) => c.i > from && !plan.items[c.i].watch)
        watching = watchRef.current = { from, to: next?.i ?? -1, pending: false }
        shell.seek(d.at + plan.starts[from])
        shell.play()
        return
      }
      if (watching && watching.to >= 0 && time >= d.at + plan.starts[watching.to] - 80) {
        watchRef.current = null
        return handOver(watching.to)
      }
      let free = freeRef.current
      // 呼吸燈(演員的 .af-attend)只在互動模式停下來等學員時亮:自動播放、快進中都不亮
      rootRef.current?.toggleAttribute('data-hands', !!(handsFreeRef.current && free && !ffRef.current && !shell.playing))
      if (!handsFreeRef.current && (free || ffRef.current)) {
        // 切回自動播放:從做到的地方接著播
        const vt = ffRef.current?.vt ?? free!.time - d.at
        freeRef.current = ffRef.current = null
        release()
        shell.seek(d.at + vt)
        shell.play()
        return
      }
      // 快進中拖了時間軸或按了播放:放掉快進,從拖到的那一步重新接手
      if (ffRef.current && (shell.scrubbing || shell.playing || Math.abs(time - ffRef.current.time) > 300)) {
        freeRef.current = ffRef.current = free = null
      }
      let ff = ffRef.current
      if (ff && ff.vt >= (ff.to < 0 ? plan.total : plan.starts[ff.to])) {
        if (ff.to >= 0) return handOver(ff.to)
        // 最後一段演完:接著往下走
        ffRef.current = ff = null
        shell.seek(d.at + plan.total)
        shell.play()
        return
      }
      if (!ff && handsFreeRef.current && cues.length && shell.scrubbing) {
        // 拖曳中不接手(接手會把時間軸拉回這一步的開頭):畫面照一般時間線跟著拖的位置畫,放開才接手
        if (!scrubbed) release()
        scrubbed = true
      } else if (!ff && !watching && handsFreeRef.current && cues.length && time < d.at + plan.total) {
        const dragged = scrubbed
        scrubbed = false
        // 還沒開始播就切互動:當成示範開頭
        const at = Math.max(0, time - d.at)
        const stageCues = cues.filter((c) => !c.cue.includes(':'))
        const here = [...stageCues].reverse().find((c) => plan.starts[c.i] <= at + 50) ?? stageCues[0]
        if (!free) {
          // 剛切到互動:一律播到下一個互動點。這一步的示範已經動手了就快進做完;還沒動手,眼前就是互動點,原地接手
          const next = stageCues.find((c) => c.i > here.i)
          const acts = plan.items.slice(here.i, next?.i).flatMap((x, i) => actionsOf(x).filter((a) => operates(a.step)).map((a) => plan.starts[here.i + i] + a.at))
          const started = acts.length > 0 && at > Math.min(...acts) + 50
          const target = started ? (next ?? here) : here
          if (target.cue === 'end' || (started && !next)) return fastForward(at, -1)
          if (plan.starts[target.i] > at + 50) return fastForward(at, target.i)
          // 還在這一步裡:就在目前的畫面接手,不倒回這一步的開頭
          return handOver(target.i, at)
        }
        followStep(plan, d.at)
        if (freeRef.current !== free) return
        const next = cues.find((c) => c.i > free.from)
        const start = d.at + plan.starts[free.from]
        const end = next ? d.at + plan.starts[next.i] : d.at + plan.total
        // 拖了時間軸:從拖到的那一步重新接手
        if (dragged || time < start - 300 || time > end + 300 || (!shell.playing && Math.abs(time - free.time) > 300)) return handOver(here.i)
        free.time = time
        if (shell.playing && time >= end - 80) shell.pause()
        return
      }
      if (ff) {
        // 時間軸跟著快進走
        if (Math.abs(shell.time - (d.at + ff.vt)) > 200) shell.seek(d.at + ff.vt)
        ff.time = shell.time
      }
      if (handsOn.current !== null && !frozenRef.current && (shell.playing || time !== handsOn.current)) {
        handsOn.current = null
        selfStop.current()
        drawn = null
      }
      // 觀看覆蓋(學員在播放中切的 view)只在腳本跑的時候有效:暫停、拖進度、進入互動就清掉,綠點跟著消失
      if (viewSteps.current.length && ((frozenRef.current && !wasFrozen.current) || Math.abs(time - viewT.current) > 1500)) {
        viewSteps.current = []
        viewMark.current = []
      }
      viewT.current = time
      syncViewMark()
      syncLocked(shell.playing)
      // 學員自己動手中:畫面是他的,示範不蓋掉
      if (handsOn.current !== null) return
      // 互動中示範腳本不跑;只有拉了進度(時間跳了)才畫一次那個位置
      // 剛進入互動(凍結的第一格)也畫一次:停在互動區間開頭的狀態,第一個互動按鈕的提示馬上就有
      // 相連的互動場景(按「下一段」直接接到下一個區間):凍結沒有中斷,但停的區間換了,舞台要重畫成新區間的開場
      const snapNow = frozenRef.current ? snapKeyRef.current : null
      const moved = snapMoved(frozenRef.current, wasFrozen.current, snapNow, drawnSnapKey.current)
      drawnSnapKey.current = snapNow
      const jumpedT = Math.abs(time - frozenTime.current) > 500 || (frozenRef.current && !wasFrozen.current) || moved
      wasFrozen.current = frozenRef.current
      frozenTime.current = time
      if (frozenRef.current && !jumpedT) return
      let view = viewRef.current
      if (view && !frozenRef.current && (shell.playing || time !== view.anchor)) viewRef.current = view = null
      if (view) view.offsetMs += dt * shell.rate
      const clock = ff ? ff.vt : (frozenRef.current && snapRef.current ? snapRef.current(time) : time) - d.at
      const main = plan.segment[locate(plan, clock).index]
      setShownDemo(`${view?.segment ?? main}|${view ? main : ''}`)
      let screen = view ? screenOf(plan, clock, view) : sceneScreen(plan, clock, frozenRef.current && !!snapRef.current)
      const after = view ? null : screenAfter(plan, clock, d.tail)
      try {
        // 示範走完後時間軸上這位演員還有動作(測驗的回應等):接著演;接不上就停在示範做完的樣子
        if (after && after.key !== broken) {
          if (drawn?.stage !== stage || drawn.key !== after.key) {
            try {
              stage.unreact()
              stage.react(after.steps as never)
              screen = after
            } catch {
              broken = after.key
              drawn = null
            }
          } else screen = after
        }
        if (viewSteps.current.length) {
          if (viewKey.current === null) viewKey.current = screen.key
          else if (!overlayStillValid(viewKey.current, screen.key)) {
            viewSteps.current = []
            viewMark.current = []
            viewKey.current = null
          }
        }
        const viewN = viewSteps.current.length
        const fresh = drawn?.stage !== stage || drawn.key !== screen.key || drawn.vn !== viewN
        if (fresh) {
          stage.unreact()
          drawn = { stage, key: screen.key, vn: viewN, ...stage.react(screen.steps as never), t: -1 }
          // 學員的觀看選擇疊回去:腳本裡切換畫面的事件在它前面,蓋不掉
          if (viewN) {
            stage.reactAt(drawn.id, drawn.duration)
            const scriptState = viewStates()
            const v = stage.react(viewSteps.current as never, { fromFrame: true })
            stage.reactAt(v.id, v.duration)
            viewMark.current = scriptHereMarks(scriptState, viewStates())
          } else viewMark.current = []
        }
        const shown = drawn!
        const t = Math.min(screen.from, shown.duration)
        if (ff) {
          // 有動畫就照速度演;沒有畫面變化(旁白、停頓)停一下就跳到下一個動作
          if (screen.from < shown.duration) {
            ff.vt += dt * 1.5
            ff.idle = 0
          } else if ((ff.idle += dt) > 900) {
            ff.idle = 0
            const until = ff.to < 0 ? plan.total : plan.starts[ff.to]
            const actions = plan.items.flatMap((x, i) => actionsOf(x).map((a) => plan.starts[i] + a.at))
            ff.vt = Math.min(until, ...actions.filter((x) => x > ff.vt))
          }
        }
        // 語音音量:這個舞台只照回應重畫,時間軸的語音(示範的旁白與台詞)由外面算好,音量變了也要重畫一次
        const vl = d.voiceAt ? d.voiceAt(time) : null
        stage.setVoiceLevel(d.voiceAt ? () => vl : null)
        if (t === shown.t && vl === shown.vl) return
        shown.t = t
        shown.vl = vl
        stage.reactAt(shown.id, t)
        if (fresh || t === shown.duration) {
          measureRef.current()
          readControls()
        }
      } catch (err) {
        cancelAnimationFrame(raf)
        setError(String(err instanceof Error ? err.message : err))
      }
    }
    raf = requestAnimationFrame(frame)
    const root = rootRef.current
    // 主幹走到下一個代號:時間軸跟著跳過去(畫面是學員這邊自己演);最後一段沒有要做的事,快進演完
    let later = 0
    const onCue = (e: Event): void => {
      const free = freeRef.current
      const d = demoRef.current
      const shell = d?.shell()
      if (!free || ffRef.current || !d || !shell || away()) return
      const cue = (e as CustomEvent<string>).detail
      const j = d.plan.items.findIndex((x, i) => i > free.from && x.cue === cue)
      if (j < 0) return
      if (d.plan.items[j].watch) {
        freeRef.current = null
        watchRef.current = { from: j, to: -1, pending: true }
        return
      }
      freeRef.current = { from: j, time: d.at + d.plan.starts[j] }
      shell.pause()
      shell.seek(d.at + d.plan.starts[j])
      if (cue !== 'end') return
      // 先讓學員這邊的結果演完
      later = window.setTimeout(() => {
        for (const el of rootRef.current?.querySelectorAll<HTMLElement>('[data-held], .et-frame') ?? []) delete el.dataset.held
        handsOn.current = null
        drawn = null
        ffRef.current = { vt: d.plan.starts[j], to: -1, idle: 0, time: shell.time }
      }, 2500)
    }
    root?.addEventListener('bw:cue', onCue)
    root?.addEventListener('click', onClick, true)
    return () => {
      root?.removeEventListener('click', onClick, true)
      cancelAnimationFrame(raf)
      window.clearTimeout(later)
      root?.removeEventListener('bw:cue', onCue)
      attend?.clear()
      pointer?.clear()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moment])
  // 自由操作(live/liveSurface.ts):演員身上可直接操作的畫面(例如 AI 分頁的任務選單)請求接手時,暫停影片交給學員;
  // 按播放或換位置就收回。影片舞台上的由 freePress.ts 接,這個舞台在播放器外面,要自己接
  const takeRef = useRef({ shell, onPress, onTouch })
  takeRef.current = { shell, onPress, onTouch }
  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const held = new Set<HTMLElement>()
    let heldAt = 0
    let raf = 0
    const watch = (): void => {
      const s = takeRef.current.shell()
      if (!s || keepsTaken({ playing: s.playing, time: s.time, heldAt, free: !!freeRef.current, away: away(), interacting: frozenRef.current })) {
        raf = requestAnimationFrame(watch)
        return
      }
      for (const el of held) delete el.dataset.held
      held.clear()
      handsOn.current = null
      stageRef.current?.renderAt(stageRef.current.duration)
    }
    const onTake = (e: Event): void => {
      const el = (e.target as Element).closest?.<HTMLElement>('[data-live]')
      const s = takeRef.current.shell()
      if (!el || !s) return
      // 觀看類(只換觀看的項目):不暫停、不接手,播放照常
      const d = (e as CustomEvent<TakeDetail>).detail
      if (d?.view) {
        d.ok = true
        return
      }
      // 先標 data-held 再暫停,暫停時的重畫才不會蓋掉學員的畫面
      el.dataset.held = ''
      if (s.playing && !freeRef.current && !frozenRef.current) s.pause()
      cancelAnimationFrame(raf)
      held.add(el)
      heldAt = s.time
      handsOn.current = s.time
      takeRef.current.onPress?.()
      takeRef.current.onTouch?.()
      raf = requestAnimationFrame(watch)
    }
    host.addEventListener(TAKE, onTake)
    return () => {
      host.removeEventListener(TAKE, onTake)
      cancelAnimationFrame(raf)
      for (const el of held) delete el.dataset.held
    }
  }, [])
  // 開場旁白還在講時先不自動示範;學員自己按了就不用再等
  const holdRef = useRef(holdAuto)
  holdRef.current = holdAuto
  const touched = useRef(false)
  const nextAuto = (): void => {
    window.clearTimeout(autoTimer.current)
    // 有示範時間線時畫面全由時間線決定
    if (moment.demo || (holdRef.current && !touched.current)) return
    autoTimer.current = window.setTimeout(() => {
      const steps = stageRef.current?.auto(actor)
      if (steps) runSelf(steps)
    }, AUTO_GAP_MS)
  }
  useLayoutEffect(() => {
    if (self) {
      readControls()
      nextAuto()
    }
    return () => {
      window.clearTimeout(autoTimer.current)
      selfStop.current()
    }
    // 只在舞台準備好(self)時開始
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [self])
  // 按鈕反白的是畫面上的大段;學員在看別段時,影片所在的那一段標「播放中」
  const [shownTab, mainTab] = shownDemo.split('|')
  const playingTab = mainTab ? `tab:${mainTab}` : undefined
  useEffect(() => {
    if (self && !holdAuto && !touched.current) nextAuto()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holdAuto])
  /** 觸發一段回應:步驟依演員分給主要舞台或旁邊的舞台,各自從目前的狀態演起;舞台還沒載好時不演,回傳 false */
  const trigger = (steps: ScriptStep[]): boolean => {
    if (!interact) return false
    const byStage = new Map<Stage, ScriptStep[]>()
    try {
      for (const st of steps) {
        const owner = ownerOf(st, interact.cast, script)
        const stage = owner === actor ? stageRef.current : besideStageRef.current
        if (!stage) return false
        byStage.set(stage, [...(byStage.get(stage) ?? []), st])
      }
      const runs = [...byStage].map(([stage, list]) => ({ stage, ...stage.react(list as never) }))
      stopRef.current.push(
        play(runs, () => {
          measureRef.current()
          setVersion((v) => v + 1)
        }),
      )
      // 回應一開始就重量一次:第一格就消失的目標(例如送出前的選項),它的透明按鈕不要留在原地
      measureRef.current()
      return true
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e))
      return false
    }
  }
  const pressSpot = (spot: Spot): void => {
    const id = spotId(spot)
    const n = countsRef.current[id] ?? 0
    // 演得出來才記這一次(舞台還在載入時點的不算,之後的 again 才不會顛倒)
    if (!trigger(spot.again && n % 2 === 1 ? spot.again : spot.steps)) return
    onPress?.()
    onTouch?.()
    countsRef.current = { ...countsRef.current, [id]: n + 1 }
    setCounts(countsRef.current)
    // 達成 until:接著演 done(只演一次)
    if (interact?.until && !doneRef.current && untilReached(interact.until, countsRef.current)) {
      doneRef.current = true
      if (interact.done?.length) trigger(interact.done)
    }
  }
  useLayoutEffect(() => () => stopRef.current.forEach((stop) => stop()), [])

  useLayoutEffect(() => {
    const host = hostRef.current
    const root = rootRef.current
    if (!host || !root) return
    let cancelled = false
    let ro: ResizeObserver | null = null
    // 大小上限是演員在主舞台上的大小
    const place = placeOf(script.cast[actor]?.place)
    // 浮動 AI(ai-assistant)當焦點:撐滿畫面寬度,不限寬,也不跟影片舞台的寬度(那要等版面排好才量得準,內容會先窄後寬跳一下)
    // flat:大小就是安全區,不另外限制寬高
    const fills = flat || isAiActor(script.cast[actor]?.actor)
    host.style.maxWidth = fills ? 'none' : `${place.w}px`
    if (place.h != null && !flat) host.style.maxHeight = `${place.h}px`
    // 自己處理點擊的演員當一般網頁排版:限制在好讀的寬度,高度用滿,放不下在演員裡捲動
    const asPage = interactive && !interact && !!ACTORS[script.cast[actor]?.actor]?.page
    if (asPage) {
      host.style.maxHeight = ''
    }
    host.classList.toggle(styles.staticPage, asPage)
    /** 演員自己處理點擊:一般網頁排版的演員,或固定尺寸但宣告 selfPress 的演員(focus 或 stage.operable 任一位;寫了 interact 的互動點也是:
     *  觸發點的透明按鈕蓋在上面照常觸發,其他地方例如面板分頁由演員自己處理) */
    const selfHandled = asPage || (interactive && staticSelfPress(actor, moment.stage?.operable, (id) => !!ACTORS[script.cast[id]?.actor]?.selfPress))
    /** 當一般網頁時,寬度跟影片舞台上這位演員一樣,開場和後面才不會一寬一窄;找不到影片舞台(量不到)用 PAGE_WIDTH */
    const matchVideoWidth = (): void => {
      if (!asPage || fills) return
      const layer = host.parentElement
      const video = [...(layer?.parentElement?.querySelectorAll<HTMLElement>('.live-stage') ?? [])].find((el) => !layer?.contains(el))
      const scale = video?.offsetWidth ? video.getBoundingClientRect().width / video.offsetWidth : 0
      const wide = scale ? Math.round(place.w * scale) : PAGE_WIDTH
      const room = (layer?.clientWidth ?? 0) > RAIL_STACK_BELOW ? layer!.clientWidth - RAIL_SPACE * 2 : Infinity
      host.style.maxWidth = `${Math.min(wide, room)}px`
    }
    matchVideoWidth()
    // 尺寸固定的演員(fixedSize):放進一般大小的舞台(1920×1080,演員佔滿),再整個等比例縮放到這一格裡
    const def = ACTORS[script.cast[actor]?.actor]
    const fixed = !flat && !split && !!def?.fixedSize
    // matchVideo 的頁面(onagent、launch 0.3),其他可以直接操作的演員:和播放時一樣 —— 照腳本的位置換算到影片畫面上(版面大小與倍率都和影片相同),互動時不會變大或跳動。
    // 影片舞台上的這位演員互動時已經拿掉(stage.detach),所以不量它,量影片舞台本身
    // 固定尺寸的演員(3D 列印的繪圖軟體)也一樣:版面照腳本的位置(place)大小,不放大成 1920×1080
    const zoomed = !flat && matchVideo && !beside && !asPage && !!def?.selfPress
    const videoStage = (): HTMLElement | undefined => {
      const layer = host.parentElement
      return [...(layer?.parentElement?.querySelectorAll<HTMLElement>('.live-stage') ?? [])].find((el) => !layer?.contains(el))
    }
    const videoScale = (): number => {
      const video = videoStage()
      return video?.offsetWidth ? video.getBoundingClientRect().width / video.offsetWidth : 0
    }
    let canvas = root
    if (fixed || zoomed) {
      canvas = document.createElement('div')
      root.style.position = 'relative'
      if (zoomed) Object.assign(canvas.style, { position: 'absolute', left: '0', top: '0', width: '100%', height: '100%' })
      root.appendChild(canvas)
    }
    const scaleToFit = (): void => {
      if (zoomed) {
        const video = videoStage()
        const shown = videoScale()
        if (!video || !shown) return
        const at = placeOf(script.cast[actor]?.place, video.offsetHeight > video.offsetWidth ? 'portrait' : 'landscape')
        if (at.h == null) {
          canvas.style.zoom = String(Math.min(1, shown))
          return
        }
        const seen = video.getBoundingClientRect()
        const base = root.getBoundingClientRect()
        const area = host.parentElement!.getBoundingClientRect()
        // 下緣到控制列為止;放不下才比播放時小
        const bar = host.parentElement!.parentElement?.querySelector('.vp-bottom')?.getBoundingClientRect()
        const bottom = bar?.height ? bar.top - 4 : area.bottom
        const k = Math.min(shown, area.width / at.w, (bottom - base.top) / at.h)
        const clamp = (v: number, min: number, max: number): number => Math.max(min, Math.min(v, max))
        const left = clamp(seen.left + at.x * shown + (at.w * (shown - k)) / 2, area.left, area.right - at.w * k)
        const top = clamp(seen.top + at.y * shown, base.top, bottom - at.h * k)
        Object.assign(canvas.style, {
          left: `${(left - base.left).toFixed(1)}px`, top: `${(top - base.top).toFixed(1)}px`,
          width: `${at.w}px`, height: `${at.h}px`, transformOrigin: '0 0', transform: `scale(${k.toFixed(4)})`,
        })
      }
      if (!fixed || zoomed) return
      Object.assign(canvas.style, { position: 'absolute', left: '0', top: '0', transformOrigin: '0 0' })
      const w = canvas.offsetWidth || 1
      const h = canvas.offsetHeight || 1
      const k = Math.min(root.clientWidth / w, root.clientHeight / h, videoScale() || Infinity)
      canvas.style.transform = `translate(${((root.clientWidth - w * k) / 2).toFixed(1)}px, ${((root.clientHeight - h * k) / 2).toFixed(1)}px) scale(${k.toFixed(4)})`
    }
    // 要在載入前標好:演員掛上去時依它決定畫不畫成按鈕
    if (selfHandled) canvas.dataset.pressable = '1'
    // 固定尺寸、宣告 selfPress 的演員自己就是一整塊:外面不再畫卡片(寫了 interact 的互動點也一樣)
    // 網頁大小呈現(look: card)的演員也一樣:自己就有卡片,和播放時看到的一致
    host.classList.toggle(styles.staticBare, !!ACTORS[script.cast[actor]?.actor]?.bare || script.cast[actor]?.props?.look === 'card' || (!asPage && !!ACTORS[script.cast[actor]?.actor]?.selfPress))
    const stage = createStage(canvas)
    stageRef.current = stage
    // 沒有互動腳本時,自由點過的東西在網頁重新載入後補點一次(互動腳本的回應記在舞台上,重畫時照樣帶著)
    const replay = (): void => {
      for (const sel of clicksRef.current) clickInPage(stage, actor, sel)
    }
    const cast = script.cast[actor]
    const base0 = staticScript(script, answers, moment.id, actor, ACTORS[cast.actor]?.kinds ?? [], withOf(script, moment), moment.stage?.place)
    const base = split ? ({ ...base0, cast: { [actor]: { ...base0.cast[actor], props: { ...base0.cast[actor].props, only: 'page' } } } } as StageScript) : base0
    const played = drops.length ? ({ ...base, steps: [...base.steps, ...drops] } as StageScript) : base
    const dragging = moment.stage?.drag && !split ? dragPlan(cast.actor, actor, actorStateOf(played, actor)) : null
    const dragRefs = dragging ? [...dragging.items.map((x) => x.target), ...new Set(dragging.items.flatMap((x) => dragging.slotsFor(x.id).map((d) => d.target)))] : []
    const spotRefs = (interact?.spots ?? []).map((s) => s.target).filter((t) => t.split(':')[0] === actor)
    const refs = [choicesRef, ...moment.options.map((o) => o.target), ...(toggles ?? []).map((t) => `${actor}:sel:${t.sel}`), ...spotRefs, ...dragRefs].filter((x): x is string => !!x)
    let raf = 0
    let collapsed = ''
    let lastSize = ''
    /** 依舞台大小重畫:大小變了就重畫這一格(演員依新的大小排版,例如瀏覽器的網頁跟著視窗變寬);寬度跨過門檻時再收合區塊 */
    const fit = (width: number): void => {
      const parts = collapsedParts(ACTORS[cast.actor]?.collapsible, moment.stage?.zone, width)
      const key = JSON.stringify(parts)
      if (key === collapsed) {
        const size = `${root.clientWidth}x${root.clientHeight}`
        if (size !== lastSize) {
          lastSize = size
          stage.renderAt(stage.duration) // 狀態沒變,只是依新大小重排;網頁不會重新載入,點開的框照樣留著
        }
        return
      }
      collapsed = key
      lastSize = `${root.clientWidth}x${root.clientHeight}`
      stage.setParts(actor, { ...cast.parts, ...parts })
      // 區塊是畫完才套用,演員的捲動位置是依舊版面算的:先換到別的時間讓區塊生效,再畫一次才會依新版面重算
      stage.renderAt(0)
      stage.renderAt(stage.duration)
      replay()
    }
    const measure = (): void => {
      matchVideoWidth()
      scaleToFit()
      const box = host.getBoundingClientRect()
      fit(box.width)
      const rects: Record<string, Rect> = {}
      for (const ref of refs) {
        const el = stage.element(ref)
        if (!el) continue
        // 網頁裡藏起來的元素(或它外面的容器藏起來了)不能點
        const sel = ref.startsWith(`${actor}:sel:`) ? ref.slice(`${actor}:sel:`.length) : null
        if (sel && goneInPage(stage, actor, sel)) continue
        const r = el.getBoundingClientRect()
        rects[ref] = { x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height, own: !!el.closest('[data-t]') }
      }
      setMeasured({ rects, height: box.height })
    }
    measureRef.current = measure
    // 初始排版(stage.place)的演員改大小時有過渡:過渡完再量一次觸發點的位置
    if (moment.stage?.place) root.addEventListener('transitionend', measure)
    stage
      .load(played, { cursor: false })
      .then(() => {
        if (cancelled) return
        loadedStage.current = stage
        setShownStage(stage)
        setSelf(selfHandled && staticSelfPress(actor, moment.stage?.operable, (id) => stage.pressable(id)))
        measure() // 第一次一定會畫:collapsed 還是空字串
        setPlan(dragging)
        ro = new ResizeObserver(measure)
        ro.observe(host)
        ro.observe(root) // 提示換行時,舞台變矮但外框不變
        // 外框與舞台的寬度被 matchVideoWidth 的上限卡住,視窗拉寬時它們不會變:要看外層,不然窄過一次就回不去
        if (host.parentElement) ro.observe(host.parentElement)
        // 剛放下的那一步:從那一步開始的時間播到結尾(移動的動畫),播完再量一次位置
        const fresh = drops.length > playedDrops.current
        playedDrops.current = drops.length
        const last = stage.steps.at(-1)
        if (fresh && last) {
          const from = last.start
          const t0 = performance.now()
          const tick = (): void => {
            const ms = Math.min(stage.duration, from + (performance.now() - t0))
            stage.renderAt(ms)
            if (ms < stage.duration) raf = requestAnimationFrame(tick)
            else measure()
          }
          stage.renderAt(from)
          raf = requestAnimationFrame(tick)
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(String(e instanceof Error ? e.message : e))
      })
    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      ro?.disconnect()
      root.removeEventListener('transitionend', measure)
      stage.destroy()
      stageRef.current = null
      // 舊舞台已經拆掉:接著練習場的連線不能再對它送狀態,等新的載好再設
      setShownStage(null)
      root.replaceChildren()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [script, answers, moment, actor, choicesRef, toggles, drops, split, flat])

  // stage.split 的拖曳:計畫照「互動點的狀態 + 放下過的步驟」算(在旁邊卡片的樹上拖)
  const splitPlan = useMemo(() => {
    if (!split || !moment.stage?.drag) return null
    const cast = script.cast[actor]
    const base = staticScript(script, answers, moment.id, actor, ACTORS[cast.actor]?.kinds ?? [])
    return dragPlan(cast.actor, actor, actorStateOf({ ...base, steps: [...base.steps, ...splitDrops] } as StageScript, actor))
  }, [split, moment, script, answers, actor, splitDrops])
  const dropSplit = (step: ScriptStep): void => {
    const runs: { stage: Stage; id: number; duration: number }[] = []
    try {
      for (const stage of [stageRef.current, besideStageRef.current]) if (stage) runs.push({ stage, ...stage.react([step] as never) })
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e))
      return
    }
    setSplitDrops((d) => [...d, step])
    stopRef.current.push(
      play(runs, () => {
        measureRef.current()
        setVersion((v) => v + 1)
      }),
    )
  }

  const rects = measured?.rects ?? {}
  const height = measured?.height ?? 0
  // 量到位置之前還不知道哪些選項要放進提示,先不放(否則全部選項會閃一下);載入失敗時全部放進提示,學員才答得了
  const loose = !moment.keep && (measured || error) ? moment.options.map((o, option) => ({ ...o, option })).filter((o) => !o.target || !rects[o.target]) : []
  const chips = loose.map((o) => (
    <button key={o.label} type="button" disabled={locked} onClick={() => onAnswer({ option: o.option })}>
      {o.label}
    </button>
  ))
  const choicesRect = choicesRef ? rects[choicesRef] : undefined
  const docked = onDock && interactive && interact && !choicesRect && loose.length === 1 ? loose[0] : undefined
  useEffect(() => {
    onDock?.(docked ? { moment: moment.id, option: docked.option, label: docked.label, locked } : null)
    // onDock 是播放頁的 setState:只在內容變了才回報
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moment.id, docked?.option, docked?.label, locked, !!onDock])
  const hint = interactive && withHint && (
    <div className={moment.demo ? styles.staticHint : `${styles.staticHint} ${styles.staticQuiz}`}>
      <h2 ref={headRef} tabIndex={-1} className={moment.hideTitle ? styles.srOnly : undefined}>
        {moment.title}
      </h2>
      {!choicesRect && !docked && chips.length > 0 && <div className={styles.pushChips}>{chips}</div>}
      {link.bar}
      {!moment.noSkip && (
        <button type="button" className={styles.skip} onClick={() => onAnswer({ skipped: true })}>
          {moment.skip?.label ?? L.skip}
        </button>
      )}
    </div>
  )

  return (
    <div className={[styles.staticLayer, controls.length ? styles.withRail : '', flat ? `${styles.flatLayer} fs-safe` : ''].filter(Boolean).join(' ')} data-static-layer={parked ? undefined : ''} data-fs-safe={flat ? '' : undefined} data-testid={parked ? 'static-actor-parked' : 'static-actor'} style={parked ? { opacity: 0, zIndex: -1 } : undefined} inert={parked}>
      {controls.length > 0 && (
        <div className={styles.staticRail} role="group">
          {controls.map((c) => (
            <button key={c.name} type="button" className={c.primary ? styles.railPrimary : undefined} aria-pressed={c.group ? (shownTab && c.name.startsWith('tab:') ? c.name === `tab:${shownTab}` : !!c.on) : undefined} data-playing={c.name === playingTab || undefined} aria-label={c.name === playingTab ? L.playingHere(c.label) : undefined} onClick={() => press(c.name)}>
              <b>{c.label}</b>
              {c.sub && <span>{c.name === playingTab ? L.playingMark : c.sub}</span>}
            </button>
          ))}
        </div>
      )}
      <div ref={hostRef} className={styles.staticHost}>
        {!hintSlot && hint}
        <div ref={rootRef} className={styles.staticRoot} data-self={self || undefined} onClick={self ? pressActor : undefined} />
        {error && (
          <p className={styles.error} role="alert">
            {L.actorLoadError}
            {error}
          </p>
        )}
        {interactive && (
          <>
            {/* 自由點的東西(stage.toggles):容器先放、裡面的元素後放,點到裡面的元素時不會被外面的容器擋住 */}
            {(toggles ?? []).map((t) => {
              const r = rects[`${actor}:sel:${t.sel}`]
              const on = clicks.filter((c) => c === t.sel).length % 2 === 1
              return r ? (
                <button
                  key={t.sel}
                  type="button"
                  className={styles.toggleHit}
                  style={{ left: r.x, top: r.y, width: r.w, height: r.h }}
                  aria-label={t.label}
                  aria-pressed={on}
                  onClick={() => {
                    clicksRef.current = [...clicksRef.current, t.sel]
                    setClicks(clicksRef.current)
                    if (stageRef.current) clickInPage(stageRef.current, actor, t.sel)
                  }}
                />
              ) : null
            })}
            {/* 互動腳本的觸發點(主要演員身上的);寫在前面的在下層,容器寫在裡面的元素前面 */}
            {spots
              .filter((s) => s.target.split(':')[0] === actor)
              .map((s) => {
                const r = rects[s.target]
                // 目標沒顯示(例如換到別的分頁)就不放按鈕,免得鍵盤按到看不見的觸發點
                return r && r.w && r.h ? (
                  <button
                    key={s.key}
                    type="button"
                    className={styles.toggleHit}
                    style={{ left: r.x, top: r.y, width: r.w, height: r.h }}
                    aria-label={s.label}
                    aria-pressed={s.again ? s.pressed : undefined}
                    onClick={() => pressSpot(s)}
                  />
                ) : null
              })}
            {plan && (
              <DragLayer
                classes={{ grab: styles.dragGrab, dropZone: styles.dropZone, dropDot: styles.dropDot, ghost: styles.dragGhost }}
                minZone={{ w: 120, h: 36 }}
                drag={{ plan, drop: (step) => { onTouch?.(); setDrops((d) => [...d, step]) } }}
                rects={rects}
                elementOf={(target) => stageRef.current?.element(target) ?? null}
                toStage={(cx, cy) => {
                  const box = hostRef.current?.getBoundingClientRect()
                  return { x: cx - (box?.left ?? 0), y: cy - (box?.top ?? 0) }
                }}
              />
            )}
            {moment.options.map((o, option) => {
              const r = o.target ? rects[o.target] : undefined
              // 自己處理點擊的演員,目標沒有 data-t(例如網頁分頁裡的區塊)它回報不了,一樣要疊按鈕
              return r && (!self || interact || !r.own) ? <button key={o.label} type="button" disabled={locked} className={styles.pushHit} style={{ left: r.x, top: r.y, width: r.w, height: r.h }} aria-label={o.label} onClick={() => onAnswer({ option })} /> : null
            })}
            {choicesRect && chips.length > 0 && (
              // 從輸入框的底部往上長:選項多的時候蓋住上面的對話,不會超出演員
              <div className={`${styles.pushChips} ${styles.staticChips}`} style={{ left: choicesRect.x, width: choicesRect.w, bottom: height - choicesRect.y - choicesRect.h }}>
                {chips}
              </div>
            )}
          </>
        )}
      </div>
      {/* 旁邊一起看的演員(interact.cast 的第二位):浮在主要演員旁邊的卡片,不放進主要演員的框裡 */}
      {beside && (
        <BesideActor
          script={script}
          answers={answers}
          momentId={moment.id}
          actor={beside}
          only={split ? 'tree' : undefined}
          spots={interactive ? spots.filter((s) => s.target.split(':')[0] === beside) : []}
          drag={interactive && splitPlan ? { plan: splitPlan, drop: dropSplit } : null}
          version={version}
          onStage={(s) => (besideStageRef.current = s)}
          onSpot={pressSpot}
        />
      )}
      {guided && demo && (
        <GuideLayer plan={demo.plan} at={demo.at} shell={demo.shell} actor={script.cast[actor]?.actor ?? ''} props={script.cast[actor]?.props ?? {}} history={history} ready={!!self && !!shownStage} act={act} elementOf={elementOf} />
      )}
      {hintSlot && hint && createPortal(hint, hintSlot)}
    </div>
  )
}
