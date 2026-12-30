// stage.ts — 舞台(導演)。規格見 README.md「舞台與演員」。
//
// 舞台負責「怎麼演」:時間表、旁白長度、字幕、章節、練習點、演員的位置與出場退場,
// 以及所有教學效果(章節卡、圈選與說明、鏡頭推近與平移、虛擬滑鼠)。
// 演員(actors/<名稱>/actor.ts)只負責「長什麼樣、每個動作畫成什麼樣子」,並告訴舞台目標在哪裡。
// 所以同一個效果可以用在任何演員身上,同一個演員也可以被安排到任何場景。鏡頭的計算在 camera.ts。
//
//   const stage = createStage(div)  在 div 裡建立 1920×1080 的舞台(由外殼 shell.ts 縮放);
//                                    createStage(div, { aspect: 'portrait' }) 是 1080×1920 的直式舞台(預設 landscape)
//   await stage.load(script)   載入腳本與演員,回傳總長度(毫秒);stage.load(script, { aspect }) 也能在載入時指定方向
//   stage.renderAt(ms)         畫出 ms 時的畫面(純函式:同一個時間點一定畫出同一個畫面)
//   stage.duration / captions / chapters / stops / narrations / steps
//
// 腳本:
//   {
//     "title": "…", "camera": "auto",
//     "cast": {                                     演員表:代號 → 演員與登場設定
//       "claude": { "actor": "claude-desktop", "props": { … }, "place": "window" },
//       "finder": { "actor": "finder", "props": { … }, "place": "right", "hidden": true }
//     },
//     "steps": [ … ]
//   }
//   place:"window"(預設,置中留邊)、"full"、"left"、"right"、"center",或 { x, y, w, h }(畫布的 px,或 "50%" 這種百分比;h 可省略)。
//         語意名稱在直式會換算成直式的位置(left = 上半部、right = 下半部,見 place.ts 的 PLACES);
//         也可以寫成 { "landscape": <上面任一種>, "portrait": <上面任一種> },兩種方向各寫一種。方向不寫在腳本裡,是播放時的參數。
//
// 步驟:
//   演員的動作:{ "user": "…" } — 交給演員表中會這個動作的演員;有多個演員會時必須加 "on": "代號",否則報錯
//   舞台的動作:
//     { "card": "標題", "eyebrow": "小標", "sub": "副標" }         全畫面的章節卡/片尾卡
//       加 "fx": "rise":標題逐字由模糊浮現,[[強調]] 的字落定後畫上螢光筆(宣傳片用)
//     { "callout": "claude:ask", "text": "說明" }                 圈選:在目標元素本身標上閃動的半透明底色(mark.ts)並顯示說明(演員有 callout 時由演員自己標,例如標在 3D 部件上;乾淨舞台 flat 不畫圈選與說明框,改用霧化穿透:目標周圍蓋淡灰霧、目標處穿透,旁白照常)
//     { "show": "finder", …其他欄位轉給演員 }                     演員出場(淡入);其他欄位會當成給演員的動作
//     { "hide": "finder" }                                        演員退場
//     { "move": "finder", "to": "center" }                        演員移到新位置
//     { "move": { "web": "left", "tree": "right" } }              好幾位演員在同一段時間一起移動(例如疊在一起再往兩旁分開)
//     { "checkpoint": "換你試試", "body": "…" }                   播放器播到這裡會暫停,請學員動手(畫面不變)
//     { "wait": 800 }
//   任何一步都可以加:
//     "narration"(旁白/字幕;時間不夠會自動拉長)、"chapter"(章節名稱)、"lessonStep"(對應課程的第幾步)、
//     "ms"(覆寫長度)、"pause"(之後的停頓,預設 250)、
//     "selectable":true/false 從這一步開始,學員能不能用滑鼠選取舞台上的文字(預設不能;暫停時才選得到,播放中由外殼的手勢層接收點擊)、
//     "focus":"claude:composer" 或 { "target": "claude:ask", "zoom": 1.8 } 鏡頭推近;false 拉回全景。
//   頂層 "camera": "auto" 時,沒寫 focus 的步驟由演員自己建議(例如打字看輸入框),圈選看它的目標,其他看全景。
//   目標寫成「演員代號:目標名稱」(目標名稱見各演員 actor.ts 開頭),只寫代號表示整個演員。
//   頂層 "blocking": { "cast": [...], "shot": "depth" } 時,幾位演員共用一塊位置、輪流到前景(調度,見 blocking.ts);
//   步驟可加 "foreground"、"shot"、"transition"。調度只改演員外框的 transform 與濾鏡,鏡頭、圈選、滑鼠量位置時會換算進去。
//
// 有狀態的演員(SPEC 2A.5):定義了 init(props)/apply(state, kind, step) 的演員,舞台在 load 時依序推算每一步前後的狀態,
// render 收到 { events, view: { state, prev, ev } };操作對不上狀態時 apply 丟錯,load 會指出是腳本第幾步。演員退場時清空 state.temp。
import { RESPONSE_KINDS, STAGE_KINDS, isResponseKind, stageVerb } from './stageVerbs'
import { messages } from '../i18n/current'
import { registerStage } from './stageRegistry'
import { webFontPx } from './webSize'
import { blockingAt, blockingFor, blockPreroll, checkBlocking, planBlocking, scheduleBlocking, type BlockingSpec, type BlockCue, type Mark } from './blocking'
import { cameraPoseAt, planCameraKeys, prerollOf, scheduleCameraKeys, type CameraCue } from './camera'
import { kit, type Rect, type Styles } from './kit'
import { clearMark, setMark } from './mark'
import { ACTORS } from './actors'
import { REMOVED_ACTORS } from './aiActors'
import { castActorNames, ensureActors } from './actors/lazy'
import { movesOf, placeOf, stageSize } from './place'
import { checkLayout, checkSpotlight, DEFAULT_LAYOUT, effectivePlace, INSET_SIDES, layoutAt, mergeLayout, mergeSpec, resolvePlacement, spotlightAt, stackFloats, type LayoutEvent, type LayoutSpec, type LayoutState, type SpotlightEvent } from './stageLayout'
import type { SceneryLayer } from './stageScenery'
import type { SceneryChange, SceneryCue, SceneryFrame, StageScenery } from './sceneryModel'
import { isAiActor } from './aiActors'
import { duetGroups, duetLayout, fitBase, fitPanel, holdSlide, mapInto, onBase, onRight, slideDx, type DuetActor, type SlideHold } from './duet'
import { FADE_MS, fadesAt, type LayoutChange } from './fade'
import { avoidObstacles, baseButtonRects, FLAT, fullWidthOf, isCompactWidth, slotsOf } from './flatStage'
import { awayWhileYield, effectiveYield, YIELD_OFF, yieldEvents, yieldLook, yieldProgress, yieldShiftPx, yieldStep, yieldTier, type YieldEvent, type YieldPose, type YieldValue, type YieldState, type YieldTier } from './stageYield'
import { startAt, checkListens, dispatchStep, forwardPlan, MAX_DISPATCH, routesOf, type Dispatch, type DispatchOut } from './stageBridge'
import { awayOf, exclusivePanels, isPanelAttention, learnerAt, touchOf, workShare, fadeShare, isPanelSoft, type CatEvent, type PanelCand } from './stagePanels'
import { DOCK_MS, PANEL_EXT_GAP, dockFontPct, leftWithin, panelLeftExtend, panelRightExtend, type OffsetNode } from './stageUnits'
import { markHandled, markLive } from './liveSurface'
import { checkToolSpec, closeHtml, toolbarHidden, dockedIn, atBase, toolShown, resolveTools, toggledTool, toggleSteps, toolbarHtml, toolbarModel, toolButtonLook, toolIdOf, paneOf, paneOfStep, type ToolItem } from './stageToolbar'
import type {
  ActorControl,
  ActorEvent,
  Aspect,
  ActorInstance,
  ActorView,
  AnyActor,
  CameraKey,
  CastEntry,
  CommonStepFields,
  CursorPlan,
  CursorShape,
  FocusSpec,
  Place,
  StageCaption,
  StageChapter,
  StageKind,
  StageNarration,
  StageScript,
  StageStepOf,
  StageStop,
} from './types'
import { mergeVoiceLines, voiceLevelAt } from './voiceLevel'
import './stage.css'

export type { StageCaption, StageChapter, StageNarration, StageScript, StageStop } from './types'

/** 舞台對外的介面 */
export interface Stage {
  /** 載入腳本與演員,回傳總長度(毫秒);腳本有錯會丟出含「第幾步」的錯誤。opts.voice:{ 旁白文字: 語音長度(毫秒) },有語音時用實際長度排時間;opts.aspect 指定舞台方向(沒給就沿用 createStage 的) */
  load(script: StageScript, opts?: { voice?: Record<string, number>; /** 旁白文字 → 每 50ms 的音量(.voice.json 的 levels),演員的 frame.voiceLevel 用 */ levels?: Record<string, string>; aspect?: Aspect; cursor?: boolean; /** 場景組要不到就丟錯(錄影、寫腳本);沒給就不畫佈景照演 */ strictScenery?: boolean }): Promise<number>
  /** 舞台目前的方向 */
  readonly aspect: Aspect
  /** 銷毀舞台:取消未完成的載入、拆掉轉發與觀察、通知每位演員清計時器;之後不要再用這個舞台 */
  destroy(): void
  /** 畫出 ms 時的畫面(同一個時間點一定畫出同一個畫面) */
  renderAt(ms: number): void
  /**
   * 暫時用指定的佈景畫(影片編輯器拖滑桿用,不改腳本也不重新載入);null = 暫時不畫佈景,undefined = 取消。
   * 只有載入的腳本本來就用到佈景時有效;下一次 load 自動取消。佈景要先通過 resolveScenery。
   */
  previewScenery(spec: StageScenery | null | undefined): void
  /** 換掉演員登場時的區塊設定(演員展示頁用),下一次 renderAt 生效 */
  setParts(id: string, parts: Record<string, boolean>): void
  /** 「演員代號:目標」目前對應的元素(畫面上疊加互動控制項時用);找不到回傳 null */
  element(ref: string): HTMLElement | null
  /** 把這些演員從舞台的 DOM 拿掉(別處正在顯示同一位演員時,不留第二份);傳空清單放回來。重新載入後照樣有效 */
  detach(ids: string[]): void
  /** 這位演員是不是自己處理點擊(實例有 press) */
  pressable(id: string): boolean
  /** 學員點了這位演員的目標:依目前狀態要演的步驟;不能點回傳 null */
  press(id: string, name: string): Step[] | null
  /** 學員做的這些步驟要不要停下影片(演員的 interrupts;沒寫、或任何一步要停就是 true) */
  interrupts(id: string, steps: Step[]): boolean
  /** 學員按的目標是觀看類(view)還是觸發腳本類(advance);演員沒宣告就是 advance */
  pressClass(id: string, name: string): 'view' | 'advance'
  /** 這位演員要放在舞台左側的浮空按鈕;沒有回傳 null */
  controls(id: string): ActorControl[] | null
  /** 這位演員自動示範的下一步;沒有回傳 null */
  auto(id: string): Step[] | null
  /**
   * 互動腳本的觸發式回應(README 第 2A.7 節):把一段步驟接在演員「目前的狀態」上(照 apply 推算,推不過就丟錯、畫面不變),
   * 回傳這段的代號與長度。不同演員同時演、同一位演員依序演;使用者自己點的動作沒有虛擬滑鼠,從點下去那一刻開始。
   * 同一位演員上一段還沒演完又被觸發時,上一段直接跳到結果。之後 renderAt 也會帶著這些回應的結果(重排版時不會還原)。
   */
  react(steps: Step[], opts?: { fromFrame?: boolean }): { id: number; duration: number }
  /**
   * 結果派送(stageBridge.ts):把 d.action 當成目標演員(d.to)的動作演出(補上 on: d.to),接在目標演員目前的狀態上;等同 react([{ ...d.action, on: d.to }]),
   * 之後 renderAt 也帶著這個回應的結果(seek 安全)。from 是來源演員代號(要在演員表裡)。演員自己的動作要送結果,寫 Actor.dispatch,載入與 react 時舞台自動展開,不用呼叫這個
   */
  dispatch(d: Dispatch): { id: number; duration: number }
  /** 畫出回應 id 的第 ms 毫秒(從觸發那一刻算起),舞台本身停在上一次 renderAt 的時間 */
  reactAt(id: number, ms: number): void
  /** 清掉演過的回應與自己切的頁籤:下一段回應從時間軸結尾的狀態演起(畫面在下次 reactAt 或 renderAt 時更新) */
  unreact(): void
  /** 切換頁籤(演員表的 tab):改看這一位並重畫;null 回到腳本的畫面 */
  peek(id: string | null): void
  readonly duration: number
  readonly captions: StageCaption[]
  readonly chapters: StageChapter[]
  readonly stops: StageStop[]
  /** 每段旁白開始的時間(毫秒)與文字 */
  readonly narrations: StageNarration[]
  /** 角色台詞的配音(含時間,不含旁白);frame.voiceLevel 只由它們驅動 */
  readonly speakerLines: StageNarration[]
  /** 舞台自己排不到的角色台詞(互動示範 demo[].do 裡的 say,時間由 demoSpeakerLines 排好)也算進 frame.voiceLevel;只放台詞,不放旁白;load 時清空 */
  setExtraVoice(lines: StageNarration[]): void
  /** 舞台的時間不是播放時間軸(例如互動示範的舞台只照回應重畫)時,自己提供目前的語音音量;null 恢復由時間軸算 */
  setVoiceLevel(fn: (() => number | null) | null): void
  /** 鏡頭關鍵點(過濾後),除錯與測試用 */
  readonly cameraKeys: CameraKey[]
  readonly steps: { kind: string; actor: string | null; start: number; dur: number; step: Step }[]
}

/** 腳本的一步:舞台只讀共通欄位,其餘欄位依動作種類而定 */
type Step = CommonStepFields & Record<string, unknown>

const STAGE_HTML = `
  <div class="st-cam">
    <div class="st-cast"></div>
    <!-- 跟著鏡頭縮放的效果:圈選、說明、滑鼠 -->
    <div class="st-fx">
      <div class="st-bubble" hidden></div>
      <div class="st-ripple" hidden></div>
      <div class="st-cursor" hidden data-shape="arrow"><svg class="cs-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 2.5v17.2l4.6-4.3 3 6.6 3-1.4-3-6.4h6.3z"/></svg><svg class="cs-text" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3.5h8M8 20.5h8M12 3.5v17" fill="none" stroke-linecap="round"/></svg><svg class="cs-pointer" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 2.8c.9 0 1.5.6 1.5 1.5v6.2l.5-.1c.8-.1 1.4.3 1.6 1l.4-.1c.8-.1 1.5.3 1.7 1l.3-.1c.8-.1 1.6.5 1.6 1.4V17c0 2.8-2.2 5-5 5h-1.6c-1.7 0-3-.7-4-1.9L4.3 15c-.5-.8 0-1.7.9-1.8.5 0 .9.1 1.2.5L8 15.5V4.3c0-.9.6-1.5 1.5-1.5z"/></svg><svg class="cs-grab" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11.5V8.2c0-.8.6-1.4 1.4-1.4s1.4.6 1.4 1.4V7c0-.8.6-1.4 1.4-1.4s1.4.6 1.4 1.4v.3c0-.8.6-1.4 1.4-1.4S14.4 6.5 14.4 7.3V8c0-.8.6-1.4 1.4-1.4s1.4.6 1.4 1.4v5.6c0 3.9-2.3 6.4-5.6 6.4-2.4 0-3.8-1.1-5-3.2l-1.6-2.9c-.4-.8 0-1.6.8-1.8.6-.1 1.1.1 1.5.6z"/></svg></div>
    </div>
  </div>
  <!-- 不跟鏡頭縮放的疊加畫面:章節卡 -->
  <div class="st-over">
    <div class="st-card" hidden></div>
  </div>`

let stageSeq = 0

const NARRATION_DELAY = 150 // 字幕與旁白語音在這一步開始後多久出現
const LINE_DELAY = 300 // 角色台詞的配音在這一步開始後多久出現(對話泡泡冒出來之後)
// 還沒有語音時估算旁白長度:中文約每秒 4.2 字(與 record.mjs 相同);沒有中文的旁白(英文語音試做)約每秒 2.6 個字(word),
// 都再留一點換氣
const speakMs = (text: string): number => {
  const t = String(text)
  if (!/[\u3400-\u9fff]/.test(t)) return ((t.match(/[A-Za-z0-9'’]+/g)?.length ?? 0) / 2.6) * 1000 + 700
  return (t.replace(/\s/g, '').length / 4.2) * 1000 + 700
}

/** 演員表裡的一位演員:定義、掛在畫面上的實例與位置 */
interface Member {
  def: AnyActor
  inst: ActorInstance<unknown>
  slot: HTMLElement
  place: Place
  props: Record<string, unknown>
  hidden: boolean
  /** cast.<代號>.stack:"free" = 浮動工具不自動堆在基底之上 */
  stack?: 'free'
  /** 登場時的區塊設定(沒寫的區塊照常顯示) */
  parts: Record<string, boolean>
}
/** load 時排出來的一步(尚未決定開始時間) */
interface PlannedStep {
  s: Step
  kind: string
  actor: string | null
  /** 腳本裡的第幾步(從 1 開始,錯誤訊息用) */
  n: number
  prev?: unknown
  state?: unknown
  dur: number
  pause: number
}
/** 鏡頭提示點只需要知道這一步是什麼、誰演(還沒排時間) */
type StepRef = { kind: string; s: Step; actor: string | null }
/** 時間表上的一步 */
interface TimelineEvent {
  /** scenery 寫了 mid:實際換景的時間(下一步的中點) */
  cutAt?: number
  kind: string
  s: Step
  actor: string | null
  start: number
  dur: number
  prev: unknown
  state: unknown
}
type Moving = { from: Place; to: Place; e: ActorEvent }
/** 觸發式回應的一個動作:at 是在這段回應裡的開始時間;lead 是略過的虛擬滑鼠時間(使用者自己點,動作從點下去開始) */
type ReactEvent = { rid: number; actor: string; kind: string; s: Step; prev: unknown; state: unknown; at: number; dur: number; lead: number; tool?: { id: string; open: boolean } }
type CursorNow = { plan: CursorPlan; local: number; actor: string; prev: { actor: string; target: string } | null; joined: boolean }
type Visibility = { shown: boolean; ev: ActorEvent | null; place: Place; move: Moving | null }

export function createStage(root: HTMLElement, opts: { aspect?: Aspect } = {}): Stage {
  root.classList.add('live-stage')
  root.innerHTML = STAGE_HTML
  const stageId = String(++stageSeq)
  root.dataset.stageId = stageId
  let aspect: Aspect = 'landscape'
  let W = 1920
  let H = 1080
  // 直式:畫布換成 1080×1920(橫式不加任何內嵌樣式與 class,和一直以來完全相同)
  function setAspect(a: Aspect): void {
    aspect = a
    ;({ w: W, h: H } = stageSize(a))
    root.classList.toggle('portrait', a === 'portrait')
    root.style.width = a === 'portrait' ? `${W}px` : ''
    root.style.height = a === 'portrait' ? `${H}px` : ''
  }
  setAspect(opts.aspect ?? 'landscape')
  const applyPlace = (slot: HTMLElement, r: Place): void => {
    slot.style.left = `${(r.x / W) * 100}%`
    slot.style.top = `${(r.y / H) * 100}%`
    slot.style.width = `${(r.w / W) * 100}%`
    slot.style.height = r.h == null ? 'auto' : `${(r.h / H) * 100}%`
  }
  // 只在自己建的那幾個元素裡找(不從 root 往下找):同一個 root 被另一個舞台重建(React 重跑 effect)後,舊舞台晚到的載入
  // 會把工具列、演員插進新舞台的元素裡,畫面上就多出一條不歸新舞台管的工具列
  const owned = [...root.children] as HTMLElement[]
  const $ = <T extends HTMLElement = HTMLElement>(s: string): T => {
    for (const c of owned) {
      if (c.matches(s)) return c as T
      const f = c.querySelector<T>(s)
      if (f) return f
    }
    return null as unknown as T
  }

  let cast: Record<string, Member> = {}
  let castOrder: string[] = []
  let timeline: TimelineEvent[] = []
  let total = 0
  let captions: StageCaption[] = []
  let chapters: StageChapter[] = []
  /** 腳本的 selectable:從 at 開始能不能選取文字,依時間排序 */
  let selects: { at: number; on: boolean }[] = []
  let stops: StageStop[] = []
  let camKeys: CameraKey[] = []
  let narrations: StageNarration[] = []
  let speakerLines: StageNarration[] = [] // 腳本裡角色台詞的配音(不含旁白):只有這些才驅動 frame.voiceLevel
  let voiceLines: StageNarration[] = [] // speakerLines + extraVoice 合併排序後的快取(載入腳本與 setExtraVoice 時重建,每格直接用)
  let voiceFn: (() => number | null) | null = null
  let voiceDur: Record<string, number> = {}
  let voiceLevels: Record<string, string> | undefined
  let auto = false
  let showCursor = true // 使用者自己點的時候不畫虛擬滑鼠
  let cast0: Record<string, unknown> = {} // 有狀態的演員:代號 → init(props) 的起始狀態
  let views: Record<string, ActorView<unknown>> = {} // 有狀態的演員:代號 → 目前畫面的 { state, prev, ev }(render 與 target 用)
  let blocking: BlockingSpec | null = null
  let blockCues: BlockCue[] = []
  /** 佈景圖層(舞台最底層);腳本沒用到佈景是 null。模組和場景組用到才下載 */
  let scenery: SceneryLayer | null = null
  let sceneryMod: typeof import('./stageScenery') | null = null
  let sceneryBase: StageScript['scenery'] | null = null
  /** renderAt 算好的這一刻佈景,renderCamera 畫 */
  let sceneryNow: SceneryFrame = { from: null, to: null, p: 1 }
  /** previewScenery 給的暫時佈景;undefined = 沒在預覽 */
  let sceneryPreview: StageScenery | null | undefined
  let slotXform: Record<string, { tx: number; ty: number; s: number }> = {} // 調度:代號 → 外框目前的位移(px)與縮放,量位置時換算
  // 觸發式回應(react):依觸發順序記下每個動作,各段回應有自己的時鐘;load 時清空
  let reactLog: ReactEvent[] = []
  let reactClock: Record<number, number> = {}
  let reactSeq = 0
  let lastMs = 0
  // 切換頁籤(演員表的 tab):學員點頁籤時改看哪一位(null 照腳本)
  let tabIds: string[] = []
  let peeked: string | null = null
  // 右側浮動工具列(舞台擁有,不屬於任何演員;stageToolbar.ts):按鈕清單、工具列元素、學員在互動期間自己開關的面板(代號 → 開著沒)
  let tools: ToolItem[] = []
  let toolBar: HTMLElement | null = null
  let learnerTools: Record<string, boolean> = {}
  /** 學員互動期間「最近一次打開/動作」的序號(代號 → 序號,越大越新):面板互斥比新舊用,和時間軸毫秒放在同一條軸上(stagePanels.learnerAt) */
  let learnerTouch: Record<string, number> = {}
  let touchSeq = 0
  /** 上一格被互斥擠掉的按鈕(key → true):按下去不是開關,而是把擠掉它的面板收起 */
  let toolLoser: Record<string, boolean> = {}
  /** 上一格贏的面板(演員代號;null 沒有) */
  let panelWinner: string | null = null
  /** 訊息轉發:路線(from → to)與每條路線上一次轉出去的訊號(signalKey),每次 load 重建 */
  let routes: { from: string; to: string }[] = []
  let heard: Record<string, string> = {}
  /** 上一格畫出來的各工具「面板開著沒」(學員按按鈕時據此決定開或關) */
  let toolOpen: Record<string, boolean> = {}
  /** 上一格畫出來的各工具「停靠中」(停靠中的按鈕不可點,放開只由腳本的排位步驟) */
  let toolDocked: Record<string, boolean> = {}
  /** 窄畫面工具列避開基底按鈕:基底自己的按鈕變了(學員點了網頁、切分頁)時重算;每次 load 重建 */
  let castWatch: MutationObserver | null = null

  // ---------- 演員(actors/index.ts 登記的演員) ----------
  function loadActor(name: string): AnyActor {
    const def = ACTORS[name]
    if (!def) throw new Error(REMOVED_ACTORS[name] ?? `找不到演員:${name}(要在 actors/index.ts 登記)`)
    return def
  }

  // 區塊顯示:用一段 CSS 藏起來,演員重畫內容也不會失效;名稱打錯時載入就報錯
  function checkParts(id: string, parts: Record<string, boolean> | undefined): Record<string, boolean> {
    const known = cast[id]?.def.parts ?? {}
    for (const name of Object.keys(parts ?? {})) {
      if (!(name in known)) throw new Error(`演員「${id}」沒有區塊「${name}」(可用:${Object.keys(known).join('、') || '無'})`)
    }
    return parts ?? {}
  }
  let partsCss = ''
  function applyParts(now: Record<string, Record<string, boolean>>): void {
    const css = castOrder
      .flatMap((id) =>
        Object.entries(now[id] ?? {})
          .filter(([, on]) => !on)
          .map(([name]) => `[data-stage-id="${stageId}"] .slot[data-cast="${id}"] :is(${cast[id].def.parts?.[name]}) { display: none !important; }`),
      )
      .join('\n')
    if (css === partsCss) return
    partsCss = css
    $('.st-parts').textContent = css
  }

  /** 兩位以上寫了 tab 的演員:在他們上方畫一組切換頁籤(位置與字級由 webSize 在演員 render 時設定) */
  function mountTabs(castEl: HTMLElement, entries: StageScript['cast']): void {
    peeked = null
    tabIds = castOrder.filter((id) => entries[id].tab)
    if (tabIds.length < 2) {
      tabIds = []
      return
    }
    const bar = document.createElement('div')
    bar.className = 'st-tabs'
    bar.setAttribute('role', 'tablist')
    const first = cast[tabIds[0]].place
    bar.style.left = `${(first.x / W) * 100}%`
    bar.style.right = `${((W - first.x - first.w) / W) * 100}%`
    for (const id of tabIds) {
      cast[id].slot.dataset.tabbed = ''
      const button = document.createElement('span')
      button.className = 'st-tab'
      button.setAttribute('role', 'tab')
      button.dataset.stageTab = id
      button.textContent = entries[id].tab!
      bar.appendChild(button)
    }
    castEl.appendChild(bar)
  }

  /** 腳本的 cast 有 tool(或演員有預設按鈕)才畫工具列:右側 rail 版位,按鈕順序 = cast 順序;展開/收合是學員自己的檢視狀態(不由時間軸算) */
  function mountToolbar(entries: StageScript['cast']): void {
    toolBar?.remove()
    toolBar = null
    learnerTools = {}
    const checked: Record<string, { tool?: ReturnType<typeof checkToolSpec> }> = {}
    for (const id of castOrder) checked[id] = entries[id].tool === undefined ? {} : { tool: checkToolSpec(id, entries[id].tool) }
    for (const el of owned.flatMap((o) => [...o.querySelectorAll('.st-close-wrap')])) el.remove()
    tools = resolveTools(castOrder, checked, Object.fromEntries(castOrder.map((id) => [id, cast[id].def.toolbar?.(cast[id].props)])))
    if (!tools.length) return
    // 浮動工具面板的 ✕(寬畫面):舞台畫在面板外框(演員外框)上,跟著面板走;只有舞台處理的按鈕(沒有演員自己的 press)才有
    for (const id of new Set(tools.filter((t) => !t.press && t.bar).map((t) => t.id))) {
      const wrap = document.createElement('template')
      wrap.innerHTML = closeHtml(id)
      const el = wrap.content.firstElementChild as HTMLElement
      markLive(el)
      cast[id].slot.appendChild(el)
    }
    const bar = document.createElement('div')
    bar.className = 'st-bar'
    bar.dataset.slot = 'rail'
    bar.dataset.expanded = 'false'
    bar.setAttribute('role', 'toolbar')
    bar.setAttribute('aria-label', messages().player.floatTools)
    bar.setAttribute('aria-orientation', 'vertical')
    // 先藏著,由 renderToolbar 決定顯示(任何路徑讓第一次 render 沒跑到,工具列也不會露出來)
    bar.hidden = true
    bar.dataset.slotHidden = 'true'
    bar.innerHTML = toolbarHtml(tools)
    markLive(bar)
    const toggle = bar.querySelector<HTMLElement>('.af-bar-toggle')!
    toggle.addEventListener('click', (e) => {
      markHandled(e)
      const open = bar.dataset.expanded !== 'true'
      bar.dataset.expanded = String(open)
      toggle.setAttribute('aria-expanded', String(open))
      toggle.setAttribute('aria-label', open ? messages().player.toolbarCollapse : messages().player.toolbarExpand)
    })
    $('.st-cam').insertBefore(bar, $('.st-fx'))
    toolBar = bar
    castWatch?.disconnect()
    if (typeof MutationObserver === 'function') {
      let queued = false
      castWatch = new MutationObserver(() => {
        if (queued) return
        queued = true
        queueMicrotask(() => {
          queued = false
          avoidToolbar()
          const present = castOrder.filter((id) => cast[id].slot.parentNode)
          if (JSON.stringify(decideDuet(present)) !== JSON.stringify(duetIds)) renderAt(lastMs)
          else applySlide(present, lastMs)
        })
      })
      castWatch.observe($('.st-cast'), { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'disabled', 'class', 'data-open'] })
    }
  }

  /**
   * 窄畫面工具列浮在基底上:垂直置中蓋到基底上的按鈕就往上或往下挪(flatStage.avoidObstacles)。
   * 寬畫面工具列有自己的保留欄不用挪;有面板開著(窄畫面面板就是整個基底)就不動,免得開面板的瞬間跳位置
   */
  function avoidToolbar(): void {
    const bar = toolBar
    if (!bar) return
    const fs = bar.closest<HTMLElement>('.fs-root')
    const safe = bar.closest<HTMLElement>('[data-fs-safe]')
    if (!fs || !safe) return
    if (!isCompactWidth(fullWidthOf(fs, safe))) {
      if (bar.style.marginTop) bar.style.marginTop = ''
      return
    }
    if (bar.dataset.slotHidden === 'true' || Object.values(toolOpen).some(Boolean)) return
    avoidObstacles(bar, safe, baseButtonRects($('.st-cast')))
  }

  // ---------- 演員之間的訊息(stageBridge.ts) ----------
  /** 腳本的 cast.<代號>.listens:建好路線並檢查(聽的演員要有 hear、來源演員要有 signals);來源演員發 DOM 事件 'actor:signal' 時立刻轉發 */
  function mountRoutes(entries: StageScript['cast']): void {
    // 先把舊的路線與監聽拆掉:下面的檢查丟錯時,不留下上一份腳本的路線
    ;(signalHost as HTMLElement | null)?.removeEventListener('actor:signal', onSignal)
    signalHost = null
    heard = {}
    routes = []
    for (const id of castOrder) {
      if (entries[id].listens === undefined) continue
      checkListens(id, entries[id].listens, castOrder)
      if (!cast[id].inst.hear) throw new Error(`cast「${id}」的 listens:演員「${entries[id].actor}」不接收訊號(沒有 hear)`)
    }
    routes = routesOf(castOrder, entries)
    for (const r of routes) if (!cast[r.from].inst.signals) throw new Error(`cast「${r.to}」的 listens 指到「${r.from}」,但演員「${cast[r.from].def.name}」不發訊號(沒有 signals)`)
    signalHost = $('.st-cast')
    signalHost.addEventListener('actor:signal', onSignal)
  }
  /** 舞台銷毀:停掉還在等下載的 load、拆轉發監聽與工具列觀察、通知每位演員清自己的計時器(React 重跑 effect 時舊舞台不留殘值) */
  let destroyed = false
  function destroy(): void {
    if (destroyed) return
    destroyed = true
    loadGen++
    ;(signalHost as HTMLElement | null)?.removeEventListener('actor:signal', onSignal)
    signalHost = null
    routes = []
    heard = {}
    castWatch?.disconnect()
    castWatch = null
    for (const id of Object.keys(cast)) cast[id].inst.destroy?.()
    scenery?.remove()
    scenery = null
  }
  let signalHost: HTMLElement | null = null
  const onSignal = (e: Event): void => forward((e.target as HTMLElement | null)?.closest<HTMLElement>('.slot[data-cast]')?.dataset.cast)
  /** 問來源演員現在的訊號,有變就轉給聽的演員(src 沒給 = 全部路線)。訊號是演員由狀態推導的「準位」,不是一次性事件:拖進度條回溯,聽的演員收到的是那一格的訊號 */
  function forward(src?: string): void {
    const plan = forwardPlan(routes, src, heard, (id) => cast[id]?.inst.signals?.(), (id) => !!cast[id])
    heard = plan.heard
    for (const d of plan.deliveries) cast[d.to]?.inst.hear?.(d.from, d.signals)
  }

  /** prefers-reduced-motion 的查詢只建一次(MediaQueryList 會跟著系統設定更新) */
  let reduceMq: MediaQueryList | null = null
  const reducedMotion = (): boolean => (reduceMq ??= matchMedia('(prefers-reduced-motion: reduce)')).matches
  /** 浮動工具退避(layout.yield)這一格的進度與樣子(renderAt 先算好;renderToolbar 的 awayOf、applyYield 寫樣式用);沒寫 yield 恆為 p = 0 */
  let yieldNow: { p: number; f: number; tier: YieldTier; look: YieldPose } = { p: 0, f: 0, tier: 'desktop', look: yieldLook('desktop', 0, 0) }
  /** 這一格的「誰最近動過」資料(renderAt 邊走時間軸邊記,renderToolbar 用):touch 演員最近一個動作的開始、openAt 演員最近一次被 layout.place 排成 show:true、cats 已經開始的演員動作(窄畫面面板滑開用) */
  let frameNow: { touch: Record<string, number>; openAt: Record<string, number>; cats: CatEvent[] } = { touch: {}, openAt: {}, cats: [] }

  /** 工具列這一格的樣子:按鈕開著沒、輪到用、有訊息由演員回報(沒有 toolState 的內容演員看排位),整條顯示與否由 layout.toolbar 與按鈕的演員決定;
   *  再套舞台的面板規則(stagePanels.ts):同時只開一個浮動面板(互斥)、窄畫面 AI 面板滑開/還原、panelShow、工具面板的 ✕ */
  function renderToolbar(layout: LayoutState, vis: Record<string, Visibility>, isStatic: boolean): void {
    if (!toolBar) return
    const castEl = $('.st-cast')
    const seenCache = new Map<string, boolean>()
    const visibleEl = (e: Element): boolean => !e.matches(':disabled, .is-off') && (e.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) ?? true)
    // 基底畫面看得到這個選擇器(同一格同一個選擇器只查一次);不帶 pane 的按鈕,演員自己就是面板,不算它自己裡面的
    const seen = (selector: string, t: ToolItem): boolean => {
      const own = t.pane ? '' : t.id
      const k = `${own}|${selector}`
      let v = seenCache.get(k)
      if (v === undefined) {
        v = [...castEl.querySelectorAll(selector)].some((e) => visibleEl(e) && (!own || !cast[own].slot.contains(e)))
        seenCache.set(k, v)
      }
      return v
    }
    const model = toolbarModel(tools, {
      // 顯示只由舞台狀態決定:layout.toolbar 與演員的排位/退場。互動頁靜態層的 layout 只有示範(do[])的 layout 步驟,學員接手(unreact)後清掉就回預設(顯示)
      mode: layout.toolbar,
      // 自己回報狀態的演員(例如 ai-assistant):退場或被排位成 show:false,他的按鈕跟著不出現;內容演員平常藏著,按鈕就是用來打開它的,一直都在
      shown: (t) => toolShown(!!cast[t.id].inst.toolState, layout.place[t.id]?.show, vis[t.id].shown),
      state: (t) => cast[t.id].inst.toolState?.(t.pane) ?? null,
      placed: (t) => (isStatic ? !!learnerTools[t.id] : layout.place[t.id]?.show === true),
      // 互動期間排位一律回預設(學員自己開的面板在 panel),不會停靠;影片時間軸上排在 dock 版位才算停靠
      docked: (t) => !t.pane && (atBase(layout.place, t.id, vis[t.id].shown) || (!learnerTools[t.id] && dockedIn(layout.place, t.id, vis[t.id].shown))),
      // ✕ 只畫在浮動(panel 版位)的面板上;互動期間學員開的都排在 panel
      panel: (t) => !t.press && (isStatic || layout.place[t.id]?.slot === 'panel'),
      seen,
    })
    const itemOf = new Map(tools.map((t) => [t.key, t]))
    // 面板互斥:同時開著的浮動面板只留最近打開/動作的那一個(停靠中的不算);時間軸用開始時間、學員互動用接在後面的序號,拖進度條回溯一致
    // 同一位演員的多顆 pane 按鈕各自記時間(touchOf),剛打開的那顆贏
    const siblings = (t: ToolItem): string[] => tools.filter((x) => x.id === t.id && x.key !== t.key).map((x) => x.key)
    const atOf = (t: ToolItem): number => {
      const learner = touchOf(learnerTouch, t.key, t.id, siblings(t))
      if (learner !== undefined) return learnerAt(learner)
      return (t.press ? touchOf(frameNow.touch, t.key, t.id, siblings(t)) : frameNow.openAt[t.id]) ?? 0
    }
    const cands: PanelCand[] = model.buttons.filter((b) => !b.hidden).map((b) => ({ id: b.id, open: b.open, docked: b.docked, at: atOf(itemOf.get(b.id) as ToolItem) }))
    // 寬畫面 AI 和工具面板(Finder、終端機…)可以並排(duet.ts 讓位),AI 不參加互斥;窄畫面放不下,照舊只開最新的一個,收掉後另一個自己回來
    const fsWide = root.closest<HTMLElement>('.fs-root')
    const safeWide = fsWide?.querySelector<HTMLElement>('[data-fs-safe]')
    const wide = !!fsWide && !!safeWide && !isCompactWidth(fullWidthOf(fsWide, safeWide))
    const placeNow = effectivePlace(layout.place, learnerTools, isStatic)
    const beside = (id: string): boolean => {
      const c = cast[itemOf.get(id)!.id]
      return wide && layout.beside && isAiActor(c.def.name) && onBase(placeNow[itemOf.get(id)!.id]) && c.slot.querySelector('[data-slot="panel"]')?.getAttribute('data-place') !== 'center'
    }
    const { winner, losers } = exclusivePanels(cands.filter((c) => !beside(c.id)))
    panelWinner = winner
    toolLoser = Object.fromEntries([...losers].map((k) => [k, true]))
    for (const b of model.buttons) {
      if (losers.has(b.id)) {
        b.open = false
        b.closable = false
        b.attend = false
      }
    }
    toolOpen = Object.fromEntries(model.buttons.map((b) => [b.id, b.open]))
    toolDocked = Object.fromEntries(model.buttons.map((b) => [b.id, b.docked]))
    // 窄畫面(安全區完整寬 ≤ 640):AI 面板開著時,基底或工具在演就往右滑開、AI 自己的聊天動作再滑回來
    const fs0 = root.closest<HTMLElement>('.fs-root')
    const safe0 = fs0?.querySelector<HTMLElement>('[data-fs-safe]')
    const narrow = !!fs0 && !!safe0 && isCompactWidth(fullWidthOf(fs0, safe0))
    for (const b of model.buttons) {
      const t = itemOf.get(b.id) as ToolItem
      const el = toolBar.querySelector<HTMLElement>(`[data-tool="${CSS.escape(b.id)}"]`)
      if (!el) continue
      el.hidden = b.hidden
      el.setAttribute('aria-expanded', String(b.open))
      // 停靠中:標色、不可點、不可聚焦(放開只由腳本的排位步驟)
      el.dataset.docked = String(b.docked)
      if (b.docked) el.setAttribute('aria-disabled', 'true')
      else el.removeAttribute('aria-disabled')
      el.tabIndex = b.docked ? -1 : 0
      const look = toolButtonLook(t.label, b, atBase(layout.place, t.id, vis[t.id].shown))
      if (el.title !== look.title) el.title = look.title
      if (el.getAttribute('aria-label') !== look.ariaLabel) el.setAttribute('aria-label', look.ariaLabel)
      el.classList.toggle('af-attend', b.attend)
      const dot = el.querySelector<HTMLElement>('.af-dot')
      if (dot) dot.hidden = !b.dot
      // 面板:被擠掉、或 panelShow 的畫面看不到 → 藏起來(data-panel-off,樣式在 flatStage.css);pane 按鈕的面板是演員裡標了 data-layer 的那一層
      const panelEl = t.pane ? layerOf(`${t.id}:${t.pane}`) : cast[t.id].slot
      if (panelEl) {
        const off = losers.has(b.id) || b.panelHidden
        if (panelEl.hasAttribute('data-panel-off') !== off) panelEl.toggleAttribute('data-panel-off', off)
      }
      // 面板外框的 ✕(寬畫面;舞台處理的按鈕才有)
      const close = !t.press ? cast[t.id].slot.querySelector<HTMLElement>(':scope > .st-close-wrap > .st-close') : null
      if (close && close.hidden === b.closable) close.hidden = !b.closable
      // 窄畫面 AI 面板的滑開(面板演員自己回報狀態的按鈕)
      if (t.press && !t.pane && cast[t.id].inst.toolState) {
        const panel = cast[t.id].slot.querySelector<HTMLElement>('[data-slot="panel"]')
        if (panel) {
          // 浮動工具退避(layout.yield)開著時面板改成「剩一半、更透明」(flatStage.css),不再整個滑走:滑開乘 (1 − 進度);沒寫 yield(進度 0)原值不變
          const away = awayWhileYield(awayOf(narrow, b.open, frameNow.cats), yieldNow.p)
          const v = away.toFixed(3)
          if (panel.style.getPropertyValue('--st-away') !== v) panel.style.setProperty('--st-away', v)
          const mode = away > 0.99 ? 'full' : away > 0 ? 'part' : null
          if (panel.getAttribute('data-st-away') !== mode) {
            if (mode) panel.setAttribute('data-st-away', mode)
            else panel.removeAttribute('data-st-away')
          }
        }
      }
    }
    // 互動頁:頁面上有靜態演員層(data-static-layer)時一律由靜態層負責工具列,影片舞台不畫(不管靜態層此刻顯示或隱藏)
    const fsRoot = root.closest<HTMLElement>('.fs-root')
    const gone = toolbarHidden(model.hidden, !!root.closest('[data-static-layer]'), !!fsRoot?.querySelector('[data-static-layer]'))
    // hidden 屬性一併設(display:none):不依賴 visibility,任何樣式都蓋不回來
    if (toolBar.hidden !== gone) toolBar.hidden = gone
    const hidden = String(gone)
    if (toolBar.dataset.slotHidden !== hidden) toolBar.dataset.slotHidden = hidden
    avoidToolbar()
  }

  const stageKindOf = (s: Step): StageKind | undefined => STAGE_KINDS.find((k) => k in s)

  /** 舞台動詞的值在載入時的檢查(寫錯就丟錯);沒列的不檢查 */
  const stageChecks: Partial<Record<StageKind, (s: Step, actor: string | null) => void>> = {
    move: (s) => {
      for (const [id] of movesOf(s as StageStepOf<'move'>)) if (!cast[id]) throw new Error(`演員表裡沒有「${id}」`)
    },
    parts: (s, actor) => void checkParts(actor as string, (s as StageStepOf<'parts'>).set),
    spotlight: (s) => void checkSpotlight((s as StageStepOf<'spotlight'>).spotlight),
    layout: (s) => void checkPlaceRefs(checkLayout((s as StageStepOf<'layout'>).layout)),
    scenery: (s) => {
      const step = s as StageStepOf<'scenery'>
      sceneryMod!.checkSceneryChange(step.scenery)
      if (step.mid !== undefined && typeof step.mid !== 'boolean') throw new Error('scenery 的 mid 只能是 true 或 false')
    },
  }
  function checkStageStep(kind: StageKind, s: Step, actor: string | null, at: string): void {
    try {
      stageChecks[kind]?.(s, actor)
    } catch (e) {
      throw new Error(`${at}:${e instanceof Error ? e.message : e}`)
    }
  }

  /** 演員的 dispatch 回傳的結果派送 → 要演的步驟(補 from、檢查目標與動作,見 stageBridge.ts) */
  function dispatchSteps(from: string, outs: readonly DispatchOut[]): Step[] {
    return outs.map((o) =>
      dispatchStep({ from, to: o.to, action: o.action }, (id) => cast[id]?.def.kinds, (a) => !!stageKindOf(a as Step)) as Step,
    )
  }

  // ---------- 載入腳本 ----------
  let loadGen = 0
  let detached = new Set<string>()
  /** 照 detached 拿掉或放回演員;放回時照演員表的順序,不搬動本來就在的(搬動會讓裡面的 iframe 重新載入)。有放回的回傳 true */
  function applyDetached(): boolean {
    let back = false
    castOrder.forEach((id, i) => {
      const slot = cast[id]?.slot
      if (!slot) return
      if (detached.has(id)) slot.remove()
      else if (!slot.parentNode) {
        const next = castOrder.slice(i + 1).map((x) => cast[x].slot).find((x) => x.parentNode)
        $('.st-cast').insertBefore(slot, next ?? null)
        back = true
      }
    })
    return back
  }
  /** 場景組要不到時頂替佈景模組:換景步驟照排時間,只是什麼都不畫 */
  const NO_SCENERY = {
    checkSceneryChange: () => {},
    resolveScenery: () => undefined,
    sceneryFrame: (): SceneryFrame => ({ from: null, to: null, p: 1 }),
    tintOf: () => null,
    mountScenery: () => null,
  } as unknown as typeof import('./stageScenery')

  async function load(script: StageScript, opts: { voice?: Record<string, number>; levels?: Record<string, string>; aspect?: Aspect; cursor?: boolean; strictScenery?: boolean } = {}): Promise<number> {
    // 腳本用到的演員都是用到時才下載(actors/lazy.ts),先載好再排時間。
    // 等下載的時候可能又有新的 load(換腳本、改答案):只有最後一次 load 會繼續,舊的直接回傳,不蓋掉新的
    const gen = ++loadGen
    await ensureActors(castActorNames(script), script)
    if (gen !== loadGen) return total
    // 頂層寫了 scenery,或任何地方(步驟、示範、回應)寫了換景
    if (script.scenery !== undefined || script.usesScenery || JSON.stringify(script).includes('"scenery"')) {
      sceneryMod = await import('./stageScenery')
      if (gen !== loadGen) return total
      // 場景組向後端要:載好才往下,之後解析、演出、錄影都是同步的。
      // 要不到:錄影與寫腳本的地方(strictScenery)丟錯;其他照演,只是不畫佈景,整課不能因此載不出來
      try {
        await sceneryMod.ensureSets(sceneryMod.collectSetRefs(script))
      } catch (e) {
        if (opts.strictScenery) throw e
        console.warn(`佈景載不到,這次不畫佈景:${e instanceof Error ? e.message : e}`)
        sceneryMod = NO_SCENERY
      }
      if (gen !== loadGen) return total
      if (script.scenery !== undefined) sceneryMod.resolveScenery(script.scenery) // 寫錯在這裡丟錯
    } else sceneryMod = null
    sceneryBase = script.scenery ?? null
    sceneryNow = { from: sceneryBase, to: sceneryBase, p: 1 }
    sceneryPreview = undefined
    scenery?.remove()
    scenery = sceneryMod?.mountScenery(root) ?? null
    const voice = opts.voice || {}
    voiceDur = voice
    voiceLevels = opts.levels
    voiceLines = speakerLines
    showCursor = opts.cursor !== false
    if (opts.aspect && opts.aspect !== aspect) setAspect(opts.aspect)
    auto = script.camera === 'auto'
    const castEl = $('.st-cast')
    castEl.innerHTML = '<style class="st-parts"></style>'
    // 換腳本:上一份量到的寬、保持中的位移、並排判斷都不沿用
    spanCache.clear()
    slideHold = null
    slideMs = -1
    duetIds = null
    duetPlace = {}
    duetOn = false
    partsCss = ''
    cast = {}
    castOrder = Object.keys(script.cast || {})
    if (!castOrder.length) throw new Error('腳本需要 cast(演員表)')
    for (const id of castOrder) {
      const c: CastEntry = script.cast[id]
      const def = loadActor(c.actor)
      const slot = document.createElement('div')
      slot.className = 'slot'
      slot.dataset.cast = id
      castEl.appendChild(slot)
      const place = placeOf(c.place, aspect)
      applyPlace(slot, place)
      const inst = def.mount(slot, c.props || {})
      // 自由操作(README「自由操作」):每次載入重建的 slot 都在這裡標好
      if (inst.press && (c.free || c.props?.look === 'card' || def.selfPress)) slot.dataset.free = ''
      cast[id] = { def, inst, slot, place, props: c.props || {}, hidden: !!c.hidden, stack: c.stack === 'free' ? 'free' : undefined, parts: {} }
      cast[id].parts = checkParts(id, c.parts)
    }
    mountTabs(castEl, script.cast)
    mountToolbar(script.cast)
    mountRoutes(script.cast)
    // 整課都是網頁大小呈現(look: card):整個舞台就是可以操作的畫面,有自由操作的播放器不蓋手勢層(studio/interactive/freePress.ts)
    if (castOrder.every((id) => script.cast[id].props?.look === 'card')) root.dataset.allLive = ''
    else delete root.dataset.allLive

    // 每一步交給誰:舞台的動作,或演員表中會這個動作的演員
    const steps: PlannedStep[] = []
    const where = (n: number, s: Step): string => `第 ${n} 步 ${JSON.stringify(s).slice(0, 80)}`
    ;(script.steps || []).forEach((raw, i) => {
      const s = raw as Step
      const stageKind = stageKindOf(s)
      if (stageKind) {
        // 一次移動好幾位演員的 move 不屬於某一位演員(actor 是 null)
        const named = stageVerb(stageKind)?.actor ? s[stageKind] : null
        const actor = typeof named === 'string' ? named : null
        if (actor && !cast[actor]) throw new Error(`${where(i + 1, s)}:演員表裡沒有「${actor}」`)
        checkStageStep(stageKind, s, actor, where(i + 1, s))
        steps.push({ s, kind: stageKind, actor, n: i + 1, dur: 0, pause: 0 })
        return
      }
      if (s.on && !cast[s.on]) throw new Error(`${where(i + 1, s)}:演員表裡沒有「${s.on}」`)
      const ids = s.on ? [s.on] : castOrder
      const able = ids.filter((x) => cast[x].def.kinds.some((k) => k in s))
      if (!able.length) throw new Error(`${where(i + 1, s)}:沒有演員會這個動作`)
      if (able.length > 1) throw new Error(`${where(i + 1, s)}:${able.join('、')} 都會這個動作,請用 "on" 指定演員`)
      const id = able[0]
      steps.push({ s, kind: cast[id].def.kinds.find((k) => k in s) as string, actor: id, n: i + 1, dur: 0, pause: 0 })
    })

    // 有狀態的演員(SPEC 2A.5):從 init(props) 開始依序 apply 每個動作,存下每一步前後的狀態。
    // 操作對不上狀態時 apply 丟錯,這裡補上是第幾步。
    cast0 = {}
    for (const id of castOrder) {
      const def = cast[id].def
      if (!def.init) continue
      try {
        cast0[id] = def.init(cast[id].props)
      } catch (e) {
        throw new Error(`演員表「${id}」的 props:${e instanceof Error ? e.message : e}`)
      }
    }
    const states: Record<string, unknown> = { ...cast0 }
    let dispatched = 0
    for (let xi = 0; xi < steps.length; xi++) {
      const x = steps[xi]
      const acting = stageVerb(x.kind)?.actor
      if (!x.actor || !(x.actor in states) || acting === 'skip') continue
      const def = cast[x.actor].def
      x.prev = states[x.actor]
      let next = x.prev
      try {
        if (acting === 'presence') {
          // show/hide 也可以順便帶一個動作(例如 { "show": "finder", "open": "practice" })
          const ks = def.kinds.filter((kk) => kk in x.s)
          if (ks.length > 1) throw new Error(`${x.kind} 一次只能帶一個動作(這裡有 ${ks.join('、')}),請拆成兩步`)
          if (ks.length) next = def.apply?.(next, ks[0], x.s)
          if (x.kind === 'hide') next = { ...(next as object), temp: {} }
        } else if (acting !== 'keep') next = def.apply?.(next, x.kind, x.s)
      } catch (e) {
        throw new Error(`${where(x.n, x.s)}:${e instanceof Error ? e.message : e}`)
      }
      x.state = states[x.actor] = next
      // 結果派送(Actor.dispatch):這一步要把結果送給別的演員演 → 展開成緊接在後面的步驟(時間軸上的一步,拖進度條自然正確)
      const dispatch = acting ? undefined : cast[x.actor].def.dispatch
      if (dispatch) {
        let extra: Step[]
        try {
          extra = dispatchSteps(x.actor, dispatch.call(cast[x.actor].def, x.kind as never, x.s as never, cast[x.actor].props as never, next as never))
          if ((dispatched += extra.length) > MAX_DISPATCH) throw new Error(`結果派送超過 ${MAX_DISPATCH} 筆(演員之間是不是互相派來派去?)`)
        } catch (e) {
          throw new Error(`${where(x.n, x.s)}:${e instanceof Error ? e.message : e}`)
        }
        steps.splice(
          xi + 1,
          0,
          ...extra.map((s2): PlannedStep => ({ s: s2, kind: cast[s2.on as string].def.kinds.find((k) => k in s2) as string, actor: s2.on as string, n: x.n, dur: 0, pause: 0 })),
        )
      }
    }
    // 每一步換景後的結果也要是合法的佈景
    let cues: SceneryCue[] = []
    for (const x of steps) {
      if (x.kind !== 'scenery') continue
      cues = [...cues, { value: (x.s as StageStepOf<'scenery'>).scenery, age: 0, dur: 1 }]
      try {
        checkScenery(cues)
      } catch (e) {
        throw new Error(`${where(x.n, x.s)}:${e instanceof Error ? e.message : e}`)
      }
    }
    for (const x of steps) {
      x.dur = x.s.ms ?? stageDuration(x)
      x.pause = x.s.pause ?? stageVerb(x.kind)?.pause ?? 250
      // mid:換景時間跟著下一步走,自己不佔時間
      if (x.kind === 'scenery' && (x.s as StageStepOf<'scenery'>).mid) {
        x.dur = 1
        x.pause = x.s.pause ?? 0
      }
    }
    const isMid = (x: { kind: string; s: unknown }): boolean => x.kind === 'scenery' && (x.s as StageStepOf<'scenery'>).mid === true
    steps.forEach((x, i) => {
      if (isMid(x) && !steps.slice(i + 1).some((y) => !isMid(y))) throw new Error(`${where(x.n, x.s)}:scenery 的 mid 要接著下一步,不能是最後一步`)
    })
    // 角色的台詞(演員的 say)有自己的配音時(.voice.json 裡有這句,由 voice.mjs 依腳本的 voice.speakers 產生):
    // 台詞從這一步開始後 LINE_DELAY 毫秒念,這一步至少要念得完;它也算一段旁白的邊界,旁白和台詞不會疊在一起
    // 只有腳本 voice.speakers 列出的演員的台詞才算(和旁白同一句話時,不會把旁白的音檔當成台詞再播一次)
    const speakers = (script as { voice?: { speakers?: Record<string, unknown> } }).voice?.speakers ?? {}
    const lineOf = (x: (typeof steps)[number]): string | null =>
      x.kind === 'say' && x.actor && speakers[x.actor] && typeof x.s.say === 'string' && voice[x.s.say] != null ? (x.s.say as string) : null
    for (const x of steps) {
      const line = lineOf(x)
      if (line && x.s.narration) throw new Error(`${where(x.n, x.s)}:角色台詞有配音時,同一步不能再寫 narration(兩段聲音會疊在一起)`)
      if (line && x.s.ms == null) x.dur = Math.max(x.dur, LINE_DELAY + voice[line] + 300)
    }

    // 旁白要講得完:從這一步到下一段旁白(或練習點)之前的長度不夠,就補在最後一步的停頓(最後是退場時補在退場前);
    // 帶旁白的這一步本身是章節卡、圈選、出場這類畫面時,直接延長它(例如 show 之後接 hide,Finder 會留到講完才退場)
    const bound = (i: number): number => {
      for (let k = i + 1; k < steps.length; k++) if (steps[k].s.narration || steps[k].kind === 'checkpoint' || lineOf(steps[k])) return k
      return steps.length
    }
    const narr = steps.map((x, i) => (x.s.narration ? i : -1)).filter((i) => i >= 0)
    // 每段旁白後面至少留這麼久才接下一段(毫秒);要連著念完的腳本(宣傳片)寫 voice.gap 改小
    const gap = (script as { voice?: { gap?: number } }).voice?.gap ?? 500
    for (const i of narr) {
      const j = bound(i)
      const span = steps.slice(i, j).reduce((m, x) => m + x.dur + x.pause, 0)
      const text = steps[i].s.narration as string
      const need = voice[text] != null ? voice[text] + gap : speakMs(text)
      if (span >= need) continue
      if (stageVerb(steps[i].kind)?.stretch && steps[i].s.ms == null) steps[i].dur += need - span
      else {
        // 補在最後一步的停頓;最後是退場(hide)時補在退場前面,演員留到講完才退場(下一段旁白的時間不變)
        let k = j - 1
        while (k > i && steps[k].kind === 'hide') k--
        steps[k].pause += need - span
      }
    }

    // 鏡頭:先規劃哪幾步要換鏡頭;演員動作前面留出鏡頭轉過去的時間,鏡頭到位後才開始演
    // (舞台自己的動作,例如章節卡、出場,不等鏡頭)
    const planned = planCameraKeys(steps.map(cuesOf))
    const preroll = prerollOf(planned.filter((k) => !stageKindOf(steps[k.step].s)))

    // 調度:哪幾步換前景或構圖;演員動作同樣等輪替到位(和鏡頭的預留時間取大的,兩者同時進行)
    blocking = blockingFor(script.blocking, aspect)
    let blocks: ReturnType<typeof planBlocking> = []
    const hiddenAtStart = castOrder.filter((id) => cast[id].hidden)
    if (blocking) {
      checkBlocking(blocking, castOrder)
      try {
        blocks = planBlocking(
          blocking,
          steps.map((x) => ({
            actor: x.actor,
            acts: !!x.actor && (!stageKindOf(x.s) || x.kind === 'show'),
            foreground: x.s.foreground,
            shot: x.s.shot,
            transition: x.s.transition,
            show: x.kind === 'show' ? (x.actor ?? undefined) : undefined,
            hide: x.kind === 'hide' ? (x.actor ?? undefined) : undefined,
          })),
          hiddenAtStart,
        )
      } catch (e) {
        const i = (e as { step?: number }).step
        throw new Error(i != null ? `${where(steps[i].n, steps[i].s)}:${(e as Error).message}` : String(e))
      }
      for (const [i, ms] of blockPreroll(blocks.filter((b) => !stageKindOf(steps[b.step].s)))) preroll.set(i, Math.max(preroll.get(i) ?? 0, ms))
    }

    timeline = []
    let t = 400
    steps.forEach((x, i) => {
      const start = t + (preroll.get(i) ?? 0)
      timeline.push({ kind: x.kind, s: x.s, actor: x.actor, start, dur: x.dur, prev: x.prev, state: x.state })
      t = start + x.dur + x.pause
    })
    timeline.forEach((x, i) => {
      if (!isMid(x)) return
      // 下一步的中點(接連幾個 mid 都算到同一步);翻頁的演員(bobo 的 go)照步驟長度等比例演,換頁正好在中點
      const next = timeline.slice(i + 1).find((y) => !isMid(y))!
      x.cutAt = next.start + next.dur / 2
    })
    total = t + 600

    // 字幕與旁白語音:同一刻開始(這一步開始後 NARRATION_DELAY 毫秒)。
    // 字幕切成不會太長的單行(kit.splitCaption)、按字數分配時間;有語音時分配在語音的長度內,讓字幕跟著念的速度走,沒有語音時分配到下一段旁白之前
    captions = []
    narrations = []
    speakerLines = []
    for (const i of narr) {
      const j = bound(i)
      const text = timeline[i].s.narration as string
      const from = timeline[i].start + NARRATION_DELAY
      const end = (j < timeline.length ? timeline[j].start : total) - NARRATION_DELAY
      const to = voice[text] != null ? Math.min(end, from + voice[text]) : end
      narrations.push({ at: from, text })
      const parts = kit.splitCaption(text)
      const sum = parts.reduce((m, x) => m + x.length, 0)
      let c = from
      for (const part of parts) {
        const l = ((to - from) * part.length) / sum
        captions.push({ from: c, to: c + l, text: part })
        c += l
      }
    }
    // 角色台詞的配音(不另外出字幕,畫面上有對話泡泡)
    steps.forEach((x, i) => {
      const line = lineOf(x)
      if (line) {
        narrations.push({ at: timeline[i].start + LINE_DELAY, text: line })
        speakerLines.push({ at: timeline[i].start + LINE_DELAY, text: line })
      }
    })
    narrations.sort((a, b) => a.at - b.at)
    speakerLines.sort((a, b) => a.at - b.at)
    voiceLines = speakerLines
    chapters = timeline
      .filter((ev) => ev.s.chapter || ev.kind === 'card')
      .map((ev) => ({ at: ev.start, label: (ev.s.chapter || (ev.s as StageStepOf<'card'>).card) as string, ...(ev.s.lessonStep ? { step: ev.s.lessonStep } : {}) }))
    if (chapters[0] && chapters[0].at <= 400) chapters[0].at = 0
    selects = timeline.filter((ev) => typeof ev.s.selectable === 'boolean').map((ev) => ({ at: ev.start, on: ev.s.selectable as boolean }))
    stops = timeline
      .filter((ev) => ev.kind === 'checkpoint')
      .map((ev) => {
        const s = ev.s as StageStepOf<'checkpoint'>
        return { at: ev.start, title: s.checkpoint, body: s.body || '' }
      })

    camKeys = scheduleCameraKeys(planned, (i) => timeline[i].start, preroll)
    blockCues = blocking ? scheduleBlocking(blocking, blocks, (i) => timeline[i].start, preroll, hiddenAtStart) : []
    slotXform = {}
    reactLog = []
    reactClock = {}
    learnerTouch = {}
    toolLoser = {}
    panelWinner = null
    heard = {}
    for (const id of castOrder) kit.css(cast[id].slot, { transformOrigin: '', filter: '', zIndex: '' })
    renderAt(0)
    applyDetached()
    return total
  }

  /** 基底疊上 cues 之後的佈景寫得不對就丟錯 */
  function checkScenery(cues: readonly SceneryCue[]): void {
    const { to } = sceneryMod!.sceneryFrame(sceneryBase ?? null, cues)
    if (to) sceneryMod!.resolveScenery(to)
  }

  function stageDuration(x: PlannedStep): number {
    const verb = stageVerb(x.kind)
    if (verb) return verb.ms === 'value' ? (x.s[x.kind] as number) : verb.ms
    const member = cast[x.actor as string]
    return member.def.duration(x.kind, x.s, member.props, x.prev)
  }

  // 一個步驟的鏡頭提示點:[{ at(相對於步驟開始的毫秒), focus, auto }]。
  // 腳本寫了 focus 就是單一提示點(auto: false);沒寫且 camera 為 auto 時,優先用演員的 cues(kind, step)
  // (多個時間點,at 為毫秒),沒有 cues 就退回 autoFocus 的單一提示點(at: 0)。
  function cuesOf(ev: StepRef): CameraCue[] {
    if ('focus' in ev.s) return [{ at: 0, focus: ev.s.focus, auto: false }]
    if (!auto) return []
    const def = ev.actor ? cast[ev.actor]?.def : undefined
    const list = def?.cues?.(ev.kind, ev.s)
    if (list) return list.map((c) => ({ at: c.at || 0, focus: c.target ? `${ev.actor}:${c.target}` : c.target, auto: true }))
    return [{ at: 0, focus: autoFocus(ev), auto: true }]
  }

  function autoFocus(ev: StepRef): FocusSpec | undefined {
    const verb = stageVerb(ev.kind)
    if (verb) return verb.camera === 'target' ? (ev.s[ev.kind] as FocusSpec) : verb.camera === 'overview' ? false : undefined
    const f = cast[ev.actor as string].def.autoFocus?.(ev.kind, ev.s)
    return f ? `${ev.actor}:${f}` : f
  }

  // 「演員代號:目標」→ 元素;只寫代號表示整個演員
  /** 舞台層級聚光(spotlight 步驟):持續到下一個 spotlight 步驟為止;目標用演員的 target(),可標任何演員。獨立的一層,不和 callout 的霧共用 */
  let spotFog: ReturnType<typeof kit.spotlightLayer> | null = null
  let spotAt: string | null = null
  let lastRailMs = -1
  let lastPlaceMs = -1
  /** 排位寫過樣式的層(要還原時逐個清掉) */
  let placedEls = new Set<HTMLElement>()
  let wroteRail = false
  let wroteInset = false
  let lastInsetMs = -1
  /** 排位的單位:「演員代號」= 演員本身的容器(.slot);「演員代號:層」= 演員容器裡標 data-layer 的元素 */
  function layerOf(ref: string): HTMLElement | null {
    const [id, layer] = ref.split(':')
    if (layer === undefined) return cast[id]?.slot ?? null
    return cast[id]?.slot.querySelector<HTMLElement>(`[data-layer="${CSS.escape(layer)}"]`) ?? null
  }
  /** layout.place 指到的演員與層要存在(載入時就擋下,不要播到一半才發現打錯字) */
  function checkPlaceRefs(spec: LayoutSpec): void {
    for (const ref of Object.keys(spec.place ?? {})) {
      const [id, layer] = ref.split(':')
      if (!cast[id]) throw new Error(`layout.place「${ref}」:演員表裡沒有「${id}」`)
      if (layer !== undefined && !layerOf(ref)) {
        const have = [...cast[id].slot.querySelectorAll<HTMLElement>('[data-layer]')].map((e) => e.dataset.layer).join('、')
        throw new Error(`layout.place「${ref}」:演員「${id}」沒有可排位的層「${layer}」(有:${have || '沒有'})`)
      }
    }
  }
  const PLACE_STYLES = ['position', 'left', 'top', 'width', 'height', 'zIndex', 'opacity', 'visibility', 'pointerEvents', 'transition', 'fontSize'] as const
  /** 演員外框上由舞台每格自己寫的樣式(取消排位時不清) */
  const STAGE_OWNED: readonly string[] = ['left', 'top', 'width', 'height', 'opacity', 'visibility', 'pointerEvents']
  /** 每個排位單位上一格排在哪個版位(排進或離開 dock 的過渡預設用 DOCK_MS) */
  const lastSlot = new Map<string, string | undefined>()
  /**
   * 排位(layout.place):把每一層放到指定的版位或矩形、前後順序、顯示與否。位置由舞台算(slotsOf),寫成層自己的 left/top/width/height(相對它的定位容器);
   * 連續播放才有過渡(layout.ms),拖進度條直接到位;互動(學員操作,頁面 data-static)期間與沒有排位時清回演員自己的預設
   */
  function renderPlacements(fsRoot: HTMLElement, place: LayoutState['place'], ms: number, transMs: number, of: 'layer' | 'actor', msSet = false): void {
    const cont = ms >= lastPlaceMs && lastPlaceMs >= 0 && ms - lastPlaceMs < 400
    if (of === 'actor') lastPlaceMs = ms
    const next = new Set<HTMLElement>()
    const isActorRef = (ref: string): boolean => !ref.includes(':')
    const effective = effectivePlace(place, learnerTools, fsRoot.hasAttribute('data-static'))
    const entries = Object.entries(effective).filter(([ref]) => isActorRef(ref) === (of === 'actor'))
    for (const [ref, p] of entries) {
      const el = layerOf(ref)
      const castId = ref.split(':')[0]
      const slots = el ? slotsOf(cast[castId].slot) : null
      const safe = cast[castId].slot.closest<HTMLElement>('[data-fs-safe]')
      const parent = el?.offsetParent as HTMLElement | null
      if (!el || !slots || !safe || !parent) continue
      const r = resolvePlacement(p, slots, { w: slots.rects.base.w, h: slots.rects.base.h })
      const pr = parent.getBoundingClientRect()
      const sr = safe.getBoundingClientRect()
      const st = el.style
      st.position = 'absolute'
      st.left = `${(r.rect.x + sr.left - pr.left).toFixed(2)}px`
      st.top = `${(r.rect.y + sr.top - pr.top).toFixed(2)}px`
      st.width = `${r.rect.w.toFixed(2)}px`
      st.height = `${r.rect.h.toFixed(2)}px`
      st.zIndex = String(r.z)
      // 停靠(dock 版位):面板長成展示區的大小時,字級跟著放大(dockFontPct);離開 dock 還原。位置、大小、字級一起過渡
      const wasDock = lastSlot.get(ref) === 'dock'
      if (p.slot === 'dock') st.fontSize = dockFontPct(slots.rects.panel, slots.rects.dock)
      else if (wasDock) st.fontSize = ''
      const dockMove = p.slot === 'dock' || wasDock
      lastSlot.set(ref, p.slot)
      const moveMs = dockMove && !msSet ? DOCK_MS : transMs
      // 演員本身:沒寫 show 就照出場/退場(舞台每格自己算的 opacity 不蓋掉);其他情況與層一樣
      // (演員外框的 opacity/visibility 是舞台每格用 kit.css 寫並快取的,這裡不能直接蓋,不然取消排位時快取與畫面對不上:改用 data-place-show,樣式在 flatStage.css)
      const show = isActorRef(ref) ? p.show : r.show
      if (isActorRef(ref)) {
        if (show === undefined) delete el.dataset.placeShow
        else el.dataset.placeShow = show ? 'on' : 'off'
      } else {
        st.opacity = r.show ? '1' : '0'
        st.visibility = r.show ? 'visible' : 'hidden'
        st.pointerEvents = r.show ? '' : 'none'
      }
      st.transition = cont && moveMs > 0 && !reducedMotion() ? `left ${moveMs}ms ease, top ${moveMs}ms ease, width ${moveMs}ms ease, height ${moveMs}ms ease, font-size ${moveMs}ms ease${of === 'actor' && !(castId in learnerTools) ? '' : `, opacity ${moveMs}ms ease, visibility ${moveMs}ms`}` : 'none'
      el.dataset.placed = ''
      // 演員自己用的(ai-assistant 停靠模式):這位排在哪個版位(rect = 矩形)
      if (isActorRef(ref)) el.dataset.placeSlot = p.slot ?? 'rect'
      next.add(el)
    }
    for (const el of placedEls) {
      if (next.has(el) || (el.classList.contains('slot') === (of === 'layer'))) continue
      // 演員外框的 opacity/visibility 是舞台用 kit.css 寫的(有快取)、位置大小是這一格剛用 applyPlace 寫回預設的,排位都不清
      for (const k of PLACE_STYLES) if (!(of === 'actor' && STAGE_OWNED.includes(k))) el.style[k] = ''
      delete el.dataset.placed
      delete el.dataset.placeShow
      delete el.dataset.placeSlot
    }
    // 浮動工具(Actor.floating)的層級由舞台決定:在所有基底之上(影片與互動一致;沒有排位的也算),腳本的 z 只排浮動工具之間的順序
    if (of === 'actor') {
      const floats = castOrder.filter((id) => cast[id].def.floating)
      const zs = stackFloats(effective, place, floats, new Set(floats.filter((id) => cast[id].stack === 'free')))
      for (const [id, z] of Object.entries(zs)) cast[id].slot.style.zIndex = String(z)
    }
    // 層與演員分兩次畫(演員的位置、透明度每格先由舞台寫,排位在它之後蓋上去):這一次只更新自己那一類
    placedEls = new Set([...placedEls].filter((el) => el.classList.contains('slot') !== (of === 'actor')).concat([...next]))
  }

  function renderSpotlight(target: string | null): void {
    const el = target ? resolve(target) : null
    if (!el) {
      spotFog?.show(null)
      return
    }
    // 舞台層級聚光要一眼看得出來:霧比 callout 的淡灰濃(0.62),穿透區多留 12px、羽化 22px(callout 與 then-now 維持 kit 預設)
    spotFog ??= kit.spotlightLayer($('.st-cam'), { z: 41, dim: 0.62, pad: 16, feather: 56 })
    const r = rectOf(el)
    spotFog.show({ x: r.x, y: r.y, w: r.w, h: r.h })
  }

  function resolve(ref: string | null | undefined): HTMLElement | null {
    if (!ref) return null
    const [id, name] = ref.includes(':') ? ref.split(/:(.*)/s) : [ref, null]
    const c = cast[id]
    if (!c) return null
    // 工具列是舞台的:「演員代號:fab」是這位演員在工具列上的按鈕,「:bar」是整條工具列(演員不再自己畫)
    if ((name === 'fab' || name === 'bar') && tools.some((t) => t.id === id)) {
      return name === 'bar' ? toolBar : (toolBar?.querySelector<HTMLElement>(`[data-tool="${CSS.escape(id)}"]`) ?? null)
    }
    return name ? c.inst.target(name, views[id] ?? null) : c.slot
  }
  // 目標自己有縮放(例如瀏覽器演員的網頁畫面:照 1280 寬排版、再用 transform 縮到視窗裡)時,offsetWidth 量到的是縮放前的大小,
  // 依它自己的 transform 與 transform-origin 換算成畫面上的位置與大小(只看目標自己,外框的縮放由下面的調度換算)
  // 演員外框(.slot)的位移縮放由調度換算(slotXform),這裡不算;只看演員自己用內嵌樣式設定的 transform(不用每一格都查算好的樣式)
  const ownScaled = (el: HTMLElement, r: Rect): Rect => {
    if (!el.style.transform || el.classList.contains('slot')) return r
    const cs = getComputedStyle(el)
    if (!cs.transform || cs.transform === 'none') return r
    const m = new DOMMatrixReadOnly(cs.transform)
    if (m.b || m.c || (m.a === 1 && m.d === 1 && !m.e && !m.f)) return r
    const [ox, oy] = cs.transformOrigin.split(' ').map((v) => parseFloat(v) || 0)
    return { x: r.x + ox * (1 - m.a) + m.e, y: r.y + oy * (1 - m.d) + m.f, w: r.w * m.a, h: r.h * m.d }
  }
  // 量位置(舞台座標)。調度把外框縮放、位移過時,換算成畫面上實際的位置
  const rectOf = (el: HTMLElement): Rect => {
    const cam = $('.st-cam')
    const r = ownScaled(el, kit.rectIn(el, cam))
    const slot = el.closest<HTMLElement>('.slot')
    // 工具列的按鈕包在 .slot 裡只是為了讓點擊找得到演員:位置不受那位演員的調度(blocking)與外框縮放影響
    if (!slot || slot.dataset.toolWrap !== undefined) return r
    const xf = slot.dataset.cast ? slotXform[slot.dataset.cast] : undefined
    // 別的演員也可能用 CSS 的 scale / translate 擺放外框(例如宣傳片把課程畫面縮進框裡;原點在左上),offset 量不到,這裡補上
    if (!xf && (slot.style.scale || slot.style.translate)) {
      const o = kit.rectIn(slot, cam)
      const k = parseFloat(slot.style.scale) || 1
      const [tx = 0, ty = 0] = slot.style.translate.split(' ').map((v) => parseFloat(v) || 0)
      return { x: o.x + tx + (r.x - o.x) * k, y: o.y + ty + (r.y - o.y) * k, w: r.w * k, h: r.h * k }
    }
    if (!xf) return r
    const o = kit.rectIn(slot, cam)
    return { x: o.x + xf.tx + (r.x - o.x) * xf.s, y: o.y + xf.ty + (r.y - o.y) * xf.s, w: r.w * xf.s, h: r.h * xf.s }
  }
  const measure = (target: string): Rect | null => {
    const el = resolve(target)
    return el ? rectOf(el) : null
  }

  // ---------- renderAt ----------
  function renderAt(ms: number): void {
    lastMs = ms
    // 0. 能不能選取文字:最後一個已經開始、寫了 selectable 的步驟決定;沒寫過就不能選取
    const sel = selects.reduce((on, x) => (x.at <= ms ? x.on : on), false)
    if (root.dataset.selectable !== String(sel)) root.dataset.selectable = String(sel)
    // 1. 演員:每個演員拿到「已經開始的、屬於自己的動作」,自己畫
    const byActor: Record<string, ActorEvent[]> = Object.fromEntries(castOrder.map((id) => [id, []]))
    const fx: { card: ActorEvent | null; callout: ActorEvent | null; cursor: CursorNow | null } = {
      card: null,
      callout: null,
      cursor: null,
    }
    const vis: Record<string, Visibility> = Object.fromEntries(
      castOrder.map((id) => [id, { shown: !cast[id].hidden, ev: null, place: cast[id].place, move: null }]),
    )
    // 有狀態的演員:最後一個已經開始的動作決定 prev/state;還在進行中就帶上 ev
    const layoutEvents: LayoutEvent[] = []
    const spotEvents: SpotlightEvent[] = []
    const sceneryCues: SceneryCue[] = []
    const partsNow: Record<string, Record<string, boolean>> = Object.fromEntries(castOrder.map((id) => [id, cast[id].parts]))
    views = {}
    frameNow = { touch: {}, openAt: {}, cats: [] }
    for (const id in cast0) views[id] = { state: cast0[id], prev: cast0[id], ev: null }
    // 上一次有虛擬滑鼠的操作:下一次從它點過的地方移過去,不必每次都從畫面角落進來
    let pointed: { actor: string; target: string; end: number } | null = null
    for (const ev of timeline) {
      if (ms < ev.start) break
      const local = ms - ev.start
      const e: ActorEvent = { kind: ev.kind, step: ev.s, start: ev.start, dur: ev.dur, local, p: kit.clamp(local / ev.dur) }
      if (ev.actor && ev.actor in views && ev.state) {
        const going = local < ev.dur
        // 退場淡出的過程中照退場前的樣子畫(temp 在退場完成後才清掉)
        views[ev.actor] = { state: going && ev.kind === 'hide' ? ev.prev : ev.state, prev: ev.prev, ev: going ? e : null }
      }
      if (ev.kind === 'show' || ev.kind === 'hide') {
        const id = ev.actor as string
        vis[id] = { ...vis[id], shown: ev.kind === 'show', ev: e }
        // show/hide 帶的其他欄位當成給演員的動作(例如 Finder 的 files)
        byActor[id].push({ ...e, kind: 'props' })
      } else if (ev.kind === 'move') {
        for (const [id, spec] of movesOf(ev.s as StageStepOf<'move'>)) {
          const to = placeOf(spec, aspect)
          vis[id] = { ...vis[id], move: { from: vis[id].place, to, e } }
          vis[id].place = to
        }
      } else if (ev.kind === 'layout') {
        layoutEvents.push({ start: ev.start, set: (ev.s as StageStepOf<'layout'>).layout })
        for (const [ref, p] of Object.entries((ev.s as StageStepOf<'layout'>).layout.place ?? {})) if (p?.show === true) frameNow.openAt[ref.split(':')[0]] = ev.start
      } else if (ev.kind === 'spotlight') {
        spotEvents.push({ start: ev.start, target: (ev.s as StageStepOf<'spotlight'>).spotlight })
      } else if (ev.kind === 'scenery') {
        // fadeMs:錄影展開(flattenDemos)把步驟長度改成到下一個動作,淡化長度另外帶
        // mid:到下一步的中點才直接換
        if (ev.cutAt === undefined) sceneryCues.push({ value: (ev.s as StageStepOf<'scenery'>).scenery, age: local, dur: (ev.s as { fadeMs?: number }).fadeMs ?? ev.dur })
        else if (ms >= ev.cutAt) sceneryCues.push({ value: (ev.s as StageStepOf<'scenery'>).scenery, age: ms - ev.cutAt, dur: 1 })
      } else if (ev.kind === 'parts') {
        const id = ev.actor as string
        partsNow[id] = { ...partsNow[id], ...(ev.s as StageStepOf<'parts'>).set }
      } else if (ev.actor) {
        byActor[ev.actor].push(e)
        // 誰最近動過、動作的種類(面板互斥與窄畫面滑開用,見 stagePanels.ts)
        frameNow.touch[ev.actor] = ev.start
        const touchedPane = paneOfStep(ev.s)
        if (touchedPane) frameNow.touch[`${ev.actor}#${touchedPane}`] = ev.start
        frameNow.cats.push({ panel: !!cast[ev.actor].inst.toolState, local, dur: ev.dur, attn: isPanelAttention(isAiActor(cast[ev.actor].def.name), ev.kind, ev.s), soft: isPanelSoft(isAiActor(cast[ev.actor].def.name), ev.kind) })
        const plan = cast[ev.actor].def.cursor?.(ev.kind, ev.s, ev.prev)
        if (plan) {
          if (local < ev.dur) fx.cursor = { plan, local, actor: ev.actor, prev: pointed, joined: !!pointed && ev.start - pointed.end < 100 }
          const last = plan.moves[plan.moves.length - 1]
          if (last) pointed = { actor: ev.actor, target: last.target, end: ev.start + ev.dur }
        }
      } else if (ev.kind === 'card' || ev.kind === 'callout') {
        if (local < ev.dur) fx[ev.kind] = e
      }
    }
    // 觸發式回應:每位演員取最後一個已經開始的回應動作(蓋過時間軸上的狀態);還在演就帶上 ev
    let reactLayout = null as LayoutSpec | null
    // 示範/學員回應裡的 layout.yield(依序;age = 這一步已經過的毫秒,重演的舊步驟是 Infinity):互動頁的 demo[].do[] 走這裡,頁面不一定是 data-static(示範還在演、學員還沒接手)
    const reactYields: (YieldState & { age: number })[] = []
    let reactYieldState: YieldState = YIELD_OFF
    let reactSpot: string | null | undefined
    // 排位造成的淡入淡出看「改完多久了」:時間軸用影片時間,觸發式回應(互動示範)用它自己的時鐘
    const changes: LayoutChange[] = [...layoutEvents].sort((a, b) => a.start - b.start).filter((e) => e.start <= ms).map((e) => ({ set: e.set, age: ms - e.start, first: e.start === 0 }))
    for (const e of reactLog) {
      const t = reactClock[e.rid] ?? 0
      if (t < e.at) continue
      if (e.tool) {
        learnerTools[e.tool.id] = e.tool.open
        delete e.tool
      }
      if (e.actor === '') {
        if (e.kind === 'layout') {
          reactLayout = mergeSpec(reactLayout, (e.s as StageStepOf<'layout'>).layout)
          const yv = (e.s as StageStepOf<'layout'>).layout.yield
          if (yv !== undefined) {
            reactYieldState = yieldStep(reactYieldState, yv)
            reactYields.push({ ...reactYieldState, age: (e.s as { replay?: boolean }).replay === true ? Infinity : t - e.at })
          }
          // 示範重演時前面已做完的動作都以 ms:1 瞬間重送(demoEngine.screenOf 的 instant):那是舊 layout,不是剛發生,不再淡(age 無限大);只有現在才演的新 layout 淡 300ms
          const replay = (e.s as { replay?: boolean }).replay === true
          changes.push({ set: (e.s as StageStepOf<'layout'>).layout, age: replay ? Infinity : t - e.at })
        }
        else if (e.kind === 'spotlight') reactSpot = (e.s as StageStepOf<'spotlight'>).spotlight
        else if (e.kind === 'scenery') sceneryCues.push({ value: (e.s as { scenery: SceneryChange }).scenery, age: t - e.at, dur: e.dur })
        continue
      }
      const local = t - e.at + e.lead
      const full = e.dur + e.lead
      const going = t - e.at < e.dur
      frameNow.cats.push({ panel: !!cast[e.actor].inst.toolState, local, dur: full, attn: isPanelAttention(isAiActor(cast[e.actor].def.name), e.kind, e.s), soft: isPanelSoft(isAiActor(cast[e.actor].def.name), e.kind) })
      views[e.actor] = { state: e.state, prev: e.prev, ev: going ? { kind: e.kind, step: e.s, start: 0, dur: full, local, p: kit.clamp(local / full) } : null }
    }
    if (tabIds.length) {
      // 目前的頁籤:學員點的;沒點就是腳本最後讓誰出場(換人中間兩位都不在時停在前一位)
      let active = tabIds.find((id) => !cast[id].hidden) ?? tabIds[0]
      for (const ev of timeline) {
        if (ms < ev.start) break
        if (ev.kind === 'show' && tabIds.includes(ev.actor as string)) active = ev.actor as string
      }
      if (peeked) {
        active = peeked
        for (const id of tabIds) vis[id] = { ...vis[id], shown: id === peeked, ev: null, move: null }
        // 說明框和虛擬滑鼠指的是腳本的畫面,自己切頁籤時不畫
        fx.callout = fx.cursor = null
      }
      for (const el of root.querySelectorAll<HTMLElement>('[data-stage-tab]')) el.setAttribute('aria-selected', String(el.dataset.stageTab === active))
    }
    // 版面狀態(layout 步驟):版位 rail 開或關,寫在頁面根節點(.fs-root)的 data-fs-rail,CSS 讀它決定右側要不要保留空間(flatStage.css);
    // 不在 flat 舞台裡沒有版位,不寫。互動(靜態演員層)期間頁面的 data-static 讓 rail 一律開著
    // react 的 yield 照步驟順序算出的狀態為準(mergeSpec 只保留最後一步,true 之後的 { fade } 會丟掉 on)
    const merged: LayoutState = mergeLayout(layoutAt(layoutEvents, ms), reactLayout)
    const layout: LayoutState = reactYields.length ? { ...merged, yield: reactYieldState.on, yieldFade: reactYieldState.fade } : merged
    const fsRoot = root.closest<HTMLElement>('.fs-root')
    // 浮動工具退避:有示範/回應(react)寫的 yield 就以它為準(照它的經過時間演動畫);互動期間(data-static)沒寫就是 0;影片時間軸由 layout 步驟的開始時間決定進度(seek 一致);不在 flat 舞台沒有裝置分級,不退避
    {
      const safeY = fsRoot?.querySelector<HTMLElement>('[data-fs-safe]')
      let p = 0
      let f = 0
      let tier: YieldTier = 'desktop'
      if (fsRoot && safeY) {
        const reduced = reducedMotion()
        if (reactYields.length) {
          const ev: YieldEvent[] = reactYields.map((y) => ({ start: Math.max(-1e9, -y.age), on: y.on, fade: y.fade }))
          p = yieldProgress(ev, 0, reduced)
          f = yieldProgress(ev, 0, reduced, 'fade')
        } else if (!fsRoot.hasAttribute('data-static')) {
          // 時間軸:layout 步驟的開始時間;所屬 checkpoint 場景結束(下一個 checkpoint 步驟開始)自動結束退避,不洩漏到後面的場景
          const steps = layoutEvents.filter((e) => e.set.yield !== undefined).map((e) => ({ start: e.start, yield: e.set.yield as YieldValue }))
          if (steps.length) {
            const ev = yieldEvents(steps, timeline.filter((x) => x.kind === 'checkpoint').map((x) => x.start))
            p = yieldProgress(ev, ms, reduced)
            f = yieldProgress(ev, ms, reduced, 'fade')
          }
        }
        // 版面還沒排好(寬度 0 或量不到)不分級,退避進度視為 0
        const fw = fullWidthOf(fsRoot, safeY)
        if (!(fw > 0)) p = f = 0
        // 面板自己在演時復原(完整演出:退避與淡化一起;只退出淡化的演出如 aiSend:位移維持、淡化關掉),別人在演才退避(含淡化狀態)
        p = effectiveYield(p, workShare(frameNow.cats))
        f = effectiveYield(f, fadeShare(frameNow.cats))
        tier = yieldTier(fw, FLAT.narrowPx, FLAT.widePx)
      }
      yieldNow = { p, f, tier, look: yieldLook(tier, p, f) }
    }
    // 同一個頁面(.fs-root)可能有好幾個舞台(影片舞台、互動時的靜態演員層…):只有「這個舞台有 layout 資料,或之前寫過非預設值要還原」才寫,
    // 沒有 layout 資料的舞台(例如互動頁的影片舞台)不去蓋掉別的舞台寫的值
    const hasLayout = layoutEvents.length > 0 || !!reactLayout || timeline.some((ev) => ev.kind === 'layout')
    if (fsRoot && (hasLayout || wroteRail)) {
      wroteRail = !layout.rail
      const rail = layout.rail ? 'on' : 'off'
      if (fsRoot.dataset.fsRail !== rail) {
        // 連續播放中(離上一格 400ms 內往前)才淡出入;跳時間(拖進度條)直接到位
        fsRoot.dataset.fsRailAnim = ms >= lastRailMs && lastRailMs >= 0 && ms - lastRailMs < 400 ? 'on' : 'off'
        fsRoot.dataset.fsRail = rail
      }
      lastRailMs = ms
    }
    // 版面的 inset(縮小基底、讓出空間)與過渡時間:寫成 --fs-dyn-*-set(px)與 --fs-layout-ms,flatStage.css 乘上 --fs-dyn-on(互動期間 data-static 為 0,回預設);
    // 同樣只有「這個舞台有 layout 資料,或之前寫過非零值要還原」才寫;連續播放才有過渡(data-fs-layout-anim),拖進度條直接到位
    const insetSet = INSET_SIDES.some((side) => layout.inset[side] !== DEFAULT_LAYOUT.inset[side])
    if (fsRoot && (hasLayout || wroteInset)) {
      wroteInset = insetSet
      const key = INSET_SIDES.map((side) => layout.inset[side]).join(',')
      if (fsRoot.dataset.fsInset !== key) {
        fsRoot.dataset.fsLayoutAnim = ms >= lastInsetMs && lastInsetMs >= 0 && ms - lastInsetMs < 400 ? 'on' : 'off'
        fsRoot.style.setProperty('--fs-layout-ms', `${layout.ms}ms`)
        for (const side of INSET_SIDES) fsRoot.style.setProperty(`--fs-dyn-${side}-set`, `${layout.inset[side]}px`)
        fsRoot.dataset.fsInset = key
      }
      lastInsetMs = ms
    }
    // 排位(layout.place):各層的位置、大小與前後順序(只動這個舞台自己的演員容器,不會蓋掉別的舞台寫的)
    if (fsRoot && (hasLayout || placedEls.size || Object.keys(learnerTools).length)) renderPlacements(fsRoot, layout.place, ms, layout.ms, 'layer', !!layout.msSet)
    // 新舞台標記:管理檢視(?draft=1 或 ?scenes=1)時在畫面左上角顯示小標籤,確認載入的是有版位(slots)的新舞台
    if (fsRoot && !fsRoot.dataset.fsStage) {
      fsRoot.dataset.fsStage = 'layout-v1'
      const q = new URLSearchParams(window.location.search)
      if (q.get('draft') === '1' || q.get('scenes') === '1') fsRoot.dataset.fsMark = '1'
    }
    spotAt = reactSpot !== undefined ? reactSpot : spotlightAt(spotEvents, ms)
    const marks: Record<string, Mark> = blocking ? blockingAt(blockCues, ms, aspect) : {}
    // 先把每位演員的位置、透明度、排位都定好,最後才叫演員畫:演員畫的時候會量自己的大小(排位後的)
    const drawn: string[] = []
    for (const id of castOrder) {
      const c = cast[id]
      const v = vis[id]
      // 拿掉的演員不畫(不在文件裡,量不到版面);放回時整格重畫
      if (!c.slot.parentNode) continue
      // 出場/退場/移動
      let placed: Place = v.place
      if (v.move) {
        const { from, to, e } = v.move
        const p = kit.ease.inOutCubic(e.p)
        const lerp = (k: keyof Place): number | null => (from[k] == null || to[k] == null ? to[k] : kit.lerp(from[k] as number, to[k] as number, p))
        placed = { x: lerp('x') as number, y: lerp('y') as number, w: lerp('w') as number, h: lerp('h') }
      }
      applyPlace(c.slot, placed)
      lastPlaced[id] = placed
      let style: Styles
      if (!v.ev) style = { opacity: v.shown ? '1' : '0', transform: 'none' }
      else if (v.shown) style = kit.enter(kit.progress(v.ev.local, 0, 420), { dist: '1.5em', scale: 0.96 })
      else style = kit.enter(1 - kit.progress(v.ev.local, 0, 320), { dist: '1.5em', scale: 0.96 })
      const mark = marks[id]
      if (mark) applyMark(id, c.slot, placed, mark, style)
      style.visibility = Number(style.opacity) > 0 ? 'visible' : 'hidden'
      kit.css(c.slot, style)
      drawn.push(id)
    }
    // 排位(演員本身):舞台每格先寫演員外框的位置與透明度,排位在它之後蓋上去
    if (fsRoot && (hasLayout || placedEls.size || Object.keys(learnerTools).length)) renderPlacements(fsRoot, layout.place, ms, layout.ms, 'actor', !!layout.msSet)
    // 雙主角排版(基底 + AI 助手):先照上一格的決定讓位,演員畫的時候量到的就是讓位後的大小
    const duetBefore = duetIds
    applyDuet(drawn, duetBefore)
    const voiceLevel = voiceFn ? voiceFn() : voiceLevelAt(voiceLines, voiceDur, voiceLevels, ms)
    if (sceneryMod) sceneryNow = sceneryMod.sceneryFrame(sceneryBase ?? null, sceneryCues)
    const tint = sceneryMod?.tintOf(sceneryNow) ?? null
    const draw = (id: string): void => cast[id].inst.render({ events: byActor[id], view: views[id] ?? null, voiceLevel, tint }, ms)
    for (const id of drawn) draw(id)
    // 演員之間的訊息:演員都畫完了,問來源演員現在的訊號,有變就轉給聽的演員(下一格的 render 才畫到)
    forward()
    // 工具列(演員都畫完才問他們的工具狀態);互動期間(data-static)版面回預設
    renderToolbar(layout, vis, !!fsRoot?.hasAttribute('data-static'))
    // 演員畫完、面板互斥定了才知道這一格 AI 面板開不開:決定變了就重新讓位,大小改變的基底重畫一次
    duetPlace = effectivePlace(layout.place, learnerTools, !!fsRoot?.hasAttribute('data-static'))
    duetOn = layout.beside
    duetIds = decideDuet(drawn)
    if (JSON.stringify(duetIds) !== JSON.stringify(duetBefore)) {
      const touchedIds = new Set([duetBefore, duetIds].flatMap((d) => (d ? [...d.base, ...d.panel] : [])))
      for (const id of drawn) if (touchedIds.has(id)) applyPlace(cast[id].slot, lastPlaced[id])
      if (fsRoot && (hasLayout || placedEls.size || Object.keys(learnerTools).length)) renderPlacements(fsRoot, layout.place, ms, 0, 'actor', !!layout.msSet)
      applyDuet(drawn, duetIds)
      for (const id of drawn) if (touchedIds.has(id)) draw(id)
    } else applyDuet(drawn, duetIds, false) // 基底在畫之前已經讓過位,再映射一次會縮兩次
    applyFade(drawn, changes, layout.place, duetPlace, Object.fromEntries(drawn.map((id) => [id, vis[id].shown])))
    applySlide(drawn, ms)
    applyPanelExtend(drawn) // 先定左右緣(退避的位移以它為準)
    applyYield(drawn)

    applyParts(partsNow)

    // 2. 鏡頭(要在演員排版完成後才能量位置)
    renderCamera(ms)
    // 3. 教學效果
    renderCard(fx.card)
    renderCallout(fx.callout)
    renderSpotlight(spotAt)
    renderCursor(showCursor ? fx.cursor : null)
  }

  /** 雙主角排版(duet.ts):這一格要讓位的基底演員(null = 不排)、實際生效的排位、每位演員排位前的位置(重新讓位時寫回) */
  let duetIds: { base: string[]; panel: string[] } | null = null
  let duetPlace: LayoutState['place'] = {}
  /** 腳本這一段寫了 layout.beside(沒寫 = AI 浮在上面,什麼都不讓) */
  let duetOn = false
  const lastPlaced: Record<string, Place> = {}

  function decideDuet(drawn: readonly string[]): { base: string[]; panel: string[] } | null {
    if (!duetOn || !root.closest('.fs-root')) return null
    const actors: DuetActor[] = drawn.map((id) => {
      const slot = cast[id].slot
      const ai = isAiActor(cast[id].def.name)
      const wrap = ai ? slot.querySelector<HTMLElement>('.aa-wrap') : null
      const show = slot.dataset.placeShow
      return {
        id,
        ai,
        // 置中的 AI 面板是腳本要它當主角,不讓位
        open: !!wrap && wrap.dataset.open === 'true' && !slot.hasAttribute('data-panel-off') && wrap.querySelector('[data-slot="panel"]')?.getAttribute('data-place') !== 'center',
        shown: show ? show === 'on' : slot.style.visibility !== 'hidden',
        place: duetPlace[id],
      }
    })
    return duetGroups(actors)
  }

  /** 把讓位套到畫面上:基底演員外框映射進左側/上方的區域,AI 面板的位置寫成 CSS 變數(樣式在 flatStage.css)。不加過渡:演員畫的時候要量到最後的大小 */
  function applyDuet(drawn: readonly string[], ids: { base: string[]; panel: string[] } | null, moveBase = true): void {
    const host = $('.st-cast')
    const fs = root.closest<HTMLElement>('.fs-root')
    const safe = fs?.querySelector<HTMLElement>('[data-fs-safe]')
    const w = host?.clientWidth ?? 0
    const h = host?.clientHeight ?? 0
    const narrow = !!fs && !!safe && isCompactWidth(fullWidthOf(fs, safe))
    const l = ids && fs && safe && w && h ? duetLayout(w, h, narrow) : null
    let base = l?.base
    // 寬畫面:基底此刻還是原本大小,量內容的左右緣決定要不要移、要不要縮
    if (l && !narrow && moveBase && ids!.base.length) base = { ...l.base, ...fitBase(spanOf(host, drawn.filter((id) => ids!.base.includes(id))), l.base.w, w) }
    for (const id of drawn) {
      const slot = cast[id].slot
      if (isAiActor(cast[id].def.name)) {
        slot.toggleAttribute('data-duet', !!l)
        if (!l) continue
        const vars = { x: l.ai.x, y: l.ai.y, w: l.ai.w / l.ai.k, h: l.ai.h / l.ai.k }
        for (const [k, v] of Object.entries(vars)) slot.style.setProperty(`--duet-${k}`, `${v.toFixed(2)}px`)
        slot.style.setProperty('--duet-k', l.ai.k.toFixed(3))
        // 兩邊不重疊了,窄畫面不用再把 AI 面板滑開
        const panel = slot.querySelector<HTMLElement>('[data-slot="panel"]')
        panel?.removeAttribute('data-st-away')
        panel?.style.setProperty('--st-away', '0.000')
      } else if (moveBase && l && !narrow && ids!.panel.includes(id)) {
        const st = slot.style
        const p = fitPanel(slot.offsetLeft, slot.offsetWidth, l.base.w)
        st.transition = 'none'
        st.left = `${p.left.toFixed(2)}px`
        st.width = `${p.width.toFixed(2)}px`
      } else if (moveBase && base && ids!.base.includes(id)) {
        const st = slot.style
        st.transition = 'none' // 排位的過渡會讓寬度逐格漂移,量到的也不是最後的大小
        st.left = mapInto(st.left, w, base.x, base.w, false)
        st.top = mapInto(st.top, h, base.y, base.h, false)
        st.width = mapInto(st.width, w, base.x, base.w, true)
        st.height = mapInto(st.height, h, base.y, base.h, true)
      }
    }
  }

  /** 排位造成的出現/消失淡 300ms(fade.ts);學員互動中被改掉的排位(實際生效和時間軸不一樣)不淡 */
  function applyFade(drawn: readonly string[], changes: readonly LayoutChange[], scripted: LayoutState['place'], effective: LayoutState['place'], shownNow: Readonly<Record<string, boolean>>): void {
    // shownNow:這一格 show／hide 步驟的結果(不是開場的 hidden):已被 hide 藏掉的不會因排位閃出再淡掉,show 叫出的由排位藏掉時照樣淡出
    const still = reducedMotion()
    const fades = still || !changes.length ? {} : fadesAt(changes, shownNow)
    for (const id of drawn) {
      const slot = cast[id].slot
      const f = scripted[id]?.show === effective[id]?.show ? fades[id] : undefined
      if (f) {
        slot.dataset.fade = f.dir
        slot.style.setProperty('--fs-fade', f.p.toFixed(3))
      } else if (slot.dataset.fade) {
        delete slot.dataset.fade
        slot.style.removeProperty('--fs-fade')
      }
    }
  }

  const spanCache = new Map<string, { l: number; r: number }>()
  let slideHold: SlideHold | null = null
  let slideMs = -1

  /** 同一組基底、同一個舞台大小只量一次:內容的動畫、換畫面不會讓位置一直變 */
  function spanOf(host: HTMLElement, ids: readonly string[]): { l: number; r: number } | null {
    const key = `${ids.join()}|${host.clientWidth}x${host.clientHeight}`
    const cached = spanCache.get(key)
    if (cached) return cached
    const span = contentSpan(host, ids)
    // 字型或圖片還沒載完時量到的寬不記,下一格重量
    const settled = document.fonts?.status !== 'loading' && [...host.querySelectorAll('img')].every((i) => i.complete)
    if (settled && span && span.r - span.l > host.clientWidth * 0.3) spanCache.set(key, span)
    return span
  }

  /** 版面位置(offset*),不受進場縮放、位移動畫影響 */
  function leftIn(host: HTMLElement, el: HTMLElement): number {
    let x = 0
    for (let e: HTMLElement | null = el; e && e !== host; e = e.offsetParent as HTMLElement | null) x += e.offsetLeft
    return x
  }

  /** 浮動(沒並排)的寬畫面:右側有浮動面板時基底往左平移讓位(只用 translate,版面與演員量到的大小都不變) */
  function applySlide(drawn: readonly string[], ms: number): void {
    const host = $('.st-cast')
    const fs = root.closest<HTMLElement>('.fs-root')
    const safe = fs?.querySelector<HTMLElement>('[data-fs-safe]')
    const w = host?.clientWidth ?? 0
    const shown = (id: string): boolean => {
      const s = cast[id].slot
      return !s.hasAttribute('data-panel-off') && (s.dataset.placeShow ? s.dataset.placeShow === 'on' : s.style.visibility !== 'hidden')
    }
    const off = !w || !fs || !safe || duetIds !== null || isCompactWidth(fullWidthOf(fs, safe)) || drawn.some((id) => shown(id) && duetPlace[id]?.x !== undefined)
    const bases = off ? [] : drawn.filter((id) => !isAiActor(cast[id].def.name) && onBase(duetPlace[id]) && shown(id))
    let panelLeft: number | null = null
    for (const id of off ? [] : drawn) {
      if (!shown(id)) continue
      const ai = isAiActor(cast[id].def.name)
      if (ai ? cast[id].slot.querySelector<HTMLElement>('.aa-wrap')?.dataset.open !== 'true' : duetPlace[id]?.slot !== 'panel') continue
      const panel = ai ? cast[id].slot.querySelector<HTMLElement>('[data-slot="panel"]') : cast[id].slot
      if (!panel?.offsetWidth) continue
      const left = leftIn(host, panel)
      if (onRight(left, panel.offsetWidth, w)) panelLeft = Math.min(panelLeft ?? Infinity, left)
    }
    let dx = 0
    if (bases.length) {
      const chapter = chapters.filter((c) => c.at <= ms).length
      const key = `${chapter}|${bases.join()}|${w}x${host.clientHeight}`
      slideHold = holdSlide(slideHold, key, ms, slideDx(spanOf(host, bases), panelLeft))
      dx = slideHold?.dx ?? 0
    }
    // 連續播放(或學員剛點)才滑過去;跳時間直接到位
    const smooth = slideMs >= 0 && ms >= slideMs && ms - slideMs < 400 && !reducedMotion()
    slideMs = ms
    for (const id of drawn) {
      const st = cast[id].slot.style
      // 淡出中的舊基底停在原地淡掉,不要先跳回中間
      if (cast[id].slot.dataset.fade === 'out') continue
      const value = bases.includes(id) && dx ? `${(-dx).toFixed(2)}px 0px` : ''
      if (!value && !st.translate) continue
      const others = st.transition.split(/,(?![^(]*\))/).map((s) => s.trim()).filter((s) => s && s !== 'none' && !s.startsWith('translate'))
      st.transition = [...others, ...(smooth ? ['translate 350ms ease'] : [])].join(', ') || 'none'
      st.translate = value
    }
  }

  /** 窄版面板左緣離基底左緣的終點(px;applyPanelExtend 算好,退避的位移用它,不受排位過渡中途的位置影響) */
  const panelLeftTarget = new WeakMap<HTMLElement, number>()
  /** 窄畫面 AI 面板(抽屜)左緣延伸到基底左緣 + 小間隙(PANEL_EXT_GAP):量外框離基底左緣多遠,寫 --st-ext-l(flatStage.css 的抽屜規則用它當 left);寬畫面、外框貼左緣、其他位置(角落小視窗、停靠)不寫 */
  function applyPanelExtend(drawn: readonly string[]): void {
    const host = $('.st-cast')
    const fs = root.closest<HTMLElement>('.fs-root')
    const safe = fs?.querySelector<HTMLElement>('[data-fs-safe]')
    const narrow = !!fs && !!safe && isCompactWidth(fullWidthOf(fs, safe))
    const gapVar = fs ? parseFloat(getComputedStyle(fs).getPropertyValue('--st-ext-gap')) : NaN
    const gap = Number.isFinite(gapVar) ? gapVar : PANEL_EXT_GAP
    for (const id of drawn) {
      if (!isAiActor(cast[id].def.name)) continue
      const panel = cast[id].slot.querySelector<HTMLElement>('[data-slot="panel"]')
      if (!panel) continue
      const frame = panel.offsetParent as HTMLElement | null
      let left = frame && host ? leftWithin(frame as unknown as OffsetNode, host as unknown as OffsetNode) : null
      let width = frame?.offsetWidth ?? 0
      // 排位有過渡時,量到的是過渡中途的位置:演員外框直接排在 host 裡、面板的外框就是它的內層時,改用排位寫的終點(px),暫停後停在中途也是對的
      const slot = cast[id].slot
      const sl = parseFloat(slot.style.left)
      const sw = parseFloat(slot.style.width)
      if (left !== null && slot.offsetParent === host && frame?.offsetParent === slot && slot.style.left.endsWith('px') && slot.style.width.endsWith('px') && Number.isFinite(sl) && Number.isFinite(sw)) {
        left = sl + frame.offsetLeft
        width = sw
      }
      const ext = narrow && left !== null ? panelLeftExtend(true, left, gap) : 0
      if (narrow && left !== null) panelLeftTarget.set(panel, left - ext)
      else panelLeftTarget.delete(panel)
      const v = ext ? `${ext}px` : ''
      if (panel.style.getPropertyValue('--st-ext-l') !== v) {
        if (v) panel.style.setProperty('--st-ext-l', v)
        else panel.style.removeProperty('--st-ext-l')
      }
      // 右緣:對齊基底右緣 − 間隙(--st-ext-r;右側工具列浮在面板上面)
      const rr = narrow && left !== null && host ? panelRightExtend(true, host.clientWidth - left - width, gap) : null
      const vr = rr === null ? '' : `${rr}px`
      if (panel.style.getPropertyValue('--st-ext-r') !== vr) {
        if (vr) panel.style.setProperty('--st-ext-r', vr)
        else panel.style.removeProperty('--st-ext-r')
      }
    }
  }

  /**
   * 浮動工具退避(layout.yield):開著的浮動工具(AI 面板、工具面板、pane 層)依裝置分級半透明、右移(stageYield.ts);基底與停靠/排在 base 的演員完全不動。
   * 寫 --st-yield-o、--st-yield-x 與 data-st-yield 在工具的外框上(AI 是裡面的 [data-slot="panel"],內容工具是演員外框或 pane 層),樣式在 flatStage.css;
   * 不碰 pointer-events,聊天與按鈕照常可操作。沒寫 yield(進度 0)時什麼都不寫,已寫的清掉。
   */
  let yieldTouched = false
  function applyYield(drawn: readonly string[]): void {
    const els = new Set<HTMLElement>()
    if (yieldNow.p > 0) {
      const place = duetPlace
      for (const id of drawn) {
        const ai = isAiActor(cast[id].def.name)
        const items = tools.filter((t) => t.id === id)
        if (!ai && !items.length) continue
        if (atBase(place, id, true) || dockedIn(place, id, true)) continue
        const slot = cast[id].slot
        if (ai) {
          const panel = slot.querySelector<HTMLElement>('[data-slot="panel"]')
          if (panel) els.add(panel)
        } else for (const t of items) {
          const el = t.pane ? layerOf(`${id}:${t.pane}`) : slot
          if (el) els.add(el)
        }
      }
    }
    const o = yieldNow.look.opacity.toFixed(3)
    if (!els.size && !yieldTouched) return
    yieldTouched = els.size > 0
    for (const el of root.querySelectorAll<HTMLElement>('[data-st-yield]')) {
      if (els.has(el)) continue
      el.removeAttribute('data-st-yield')
      el.style.removeProperty('--st-yield-o')
      el.style.removeProperty('--st-yield-x')
    }
    const host = $('.st-cast')
    for (const el of els) {
      // 位移(px):手機 = 面板左緣移到基底寬度一半(offset 量未位移的位置,不受 translate 影響);平板 = 面板寬度 7%;桌機 0
      const left = panelLeftTarget.get(el) ?? (host ? leftWithin(el as unknown as OffsetNode, host as unknown as OffsetNode) : null)
      const px = yieldShiftPx(yieldNow.tier, yieldNow.p, left ?? 0, el.offsetWidth, host?.clientWidth ?? 0)
      const x = `${px.toFixed(2)}px`
      if (el.style.getPropertyValue('--st-yield-o') !== o) el.style.setProperty('--st-yield-o', o)
      if (el.style.getPropertyValue('--st-yield-x') !== x) el.style.setProperty('--st-yield-x', x)
      if (!el.hasAttribute('data-st-yield')) el.setAttribute('data-st-yield', '')
    }
  }

  /** 基底演員畫面實際畫到的左右緣(演員容器 px):往下找到第一層有底色、框線、陰影、圖或文字的元素就停,透明的外框與留白不算 */
  function contentSpan(host: HTMLElement, ids: readonly string[]): { l: number; r: number } | null {
    let l = Infinity
    let r = -Infinity
    const todo: Element[] = ids.filter((id) => cast[id].slot.style.visibility !== 'hidden').flatMap((id) => [...cast[id].slot.children])
    for (let i = 0; i < todo.length; i++) {
      const el = todo[i]
      const cs = getComputedStyle(el)
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') continue
      const paints =
        !/^(transparent|rgba\(.*, 0\))$/.test(cs.backgroundColor) || cs.backgroundImage !== 'none' || cs.boxShadow !== 'none' || parseFloat(cs.borderTopWidth) > 0 ||
        /^(img|svg|canvas|video|iframe)$/i.test(el.tagName) || [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())
      const box = el as HTMLElement
      if (paints && box.offsetWidth > 1 && box.offsetHeight > 1) {
        const x = leftIn(host, box)
        l = Math.min(l, x)
        r = Math.max(r, x + box.offsetWidth)
      } else todo.push(...el.children)
    }
    return r > l ? { l, r } : null
  }

  // 調度的站位疊在出場/退場的效果上:位移與縮放放在前面(以外框左上角為原點),透明度相乘
  // 外框大小直接用位置(舞台 px)算,不量版面;只有依內容高度(h 是 null)時才量
  function applyMark(id: string, slot: HTMLElement, placed: Place, mark: Mark, style: Styles): void {
    const tx = mark.tx * placed.w
    const ty = mark.ty * (placed.h ?? slot.offsetHeight)
    slotXform[id] = { tx, ty, s: mark.s }
    style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${mark.s.toFixed(4)}) ${style.transform === 'none' ? '' : style.transform}`.trim()
    style.transformOrigin = '0 0'
    style.opacity = (Number(style.opacity) * mark.opacity).toFixed(3)
    style.zIndex = String(Math.round(mark.z))
    const fx: string[] = []
    if (mark.bright < 0.999) fx.push(`brightness(${mark.bright.toFixed(3)})`)
    if (mark.blur > 0.05) fx.push(`blur(${mark.blur.toFixed(2)}px)`)
    if (mark.shadow > 0.01) fx.push(`drop-shadow(0 18px 36px rgba(0,0,0,${(0.28 * mark.shadow).toFixed(3)}))`)
    style.filter = fx.join(' ') || 'none'
  }

  function renderCamera(ms: number): void {
    const cam = $('.st-cam')
    const view = { w: cam.clientWidth, h: cam.clientHeight }
    const pose = cameraPoseAt(camKeys, ms, view, measure)
    kit.css(cam, kit.cameraStyle(pose))
    scenery?.draw(pose, view, ms, sceneryPreview === undefined ? sceneryNow : { from: sceneryPreview, to: sceneryPreview, p: 1 })
  }

  function renderCard(e: ActorEvent | null): void {
    const card = $('.st-card')
    if (!e) {
      card.hidden = true
      return
    }
    const s = e.step as StageStepOf<'card'>
    card.hidden = false
    card.style.opacity = Math.min(kit.progress(e.local, 0, 380), kit.progress(e.dur - e.local, 0, 380)).toFixed(3)
    if (s.fx === 'rise') {
      renderRiseCard(card, e, s)
      return
    }
    const html = `<div class="card-in">${s.eyebrow ? `<div class="eyebrow">${kit.rich(s.eyebrow)}</div>` : ''}<h1>${kit.rich(s.card)}</h1>${s.sub ? `<p>${kit.rich(s.sub)}</p>` : ''}</div>`
    kit.setIf(card, 'html', html)
    kit.css(card.firstElementChild as HTMLElement, kit.enter(kit.progress(e.local, 120, 600), { dist: '1.2em' }))
  }

  // 逐字浮現的章節卡:小標先進場,標題每個字錯開 55ms 由模糊浮現,全部落定後強調字畫上螢光筆,副標最後進場
  function renderRiseCard(card: HTMLElement, e: ActorEvent, s: StageStepOf<'card'>): void {
    const chars = kit.richChars(s.card)
    let title = ''
    chars.forEach((c, i) => {
      const prevEm = i > 0 && chars[i - 1].em
      if (c.em && !prevEm) title += '<em class="k-em">'
      if (!c.em && prevEm) title += '</em>'
      title += c.br ? '<br>' : `<span class="ch">${kit.esc(c.ch)}</span>`
    })
    if (chars.length && chars[chars.length - 1].em) title += '</em>'
    const html = `<div class="card-in rise">${s.eyebrow ? `<div class="eyebrow">${kit.rich(s.eyebrow)}</div>` : ''}<h1>${title}</h1>${s.sub ? `<p>${kit.rich(s.sub)}</p>` : ''}</div>`
    kit.setIf(card, 'html', html)
    const inner = card.firstElementChild as HTMLElement
    const eyebrow = inner.querySelector<HTMLElement>('.eyebrow')
    if (eyebrow) kit.css(eyebrow, kit.enter(kit.progress(e.local, 0, 500), { dist: '0.8em' }))
    const spans = inner.querySelectorAll<HTMLElement>('h1 .ch')
    spans.forEach((el, i) => kit.css(el, kit.blurIn(kit.progress(e.local, 200 + i * 55, 480))))
    const landed = 200 + Math.max(0, spans.length - 1) * 55 + 480
    inner.querySelectorAll<HTMLElement>('h1 .k-em').forEach((el) => kit.css(el, kit.marker(kit.progress(e.local, landed + 100, 500))))
    const sub = inner.querySelector<HTMLElement>('p')
    if (sub) kit.css(sub, kit.enter(kit.progress(e.local, landed - 150, 500), { dist: '0.8em' }))
  }

  /** 目前被 callout 圈著的元素 */
  let marked: HTMLElement | null = null
  /** 乾淨舞台的 callout 霧化穿透層(第一次用到才建) */
  let fog: ReturnType<typeof kit.spotlightLayer> | null = null
  function renderCallout(e: ActorEvent | null): void {
    const bubble = $('.st-bubble')
    const step = e?.step as StageStepOf<'callout'> | undefined
    const target = e && step ? resolve(step.callout) : null
    const o = e ? Math.min(kit.progress(e.local, 0, 320), kit.progress(e.dur - e.local, 0, 320)) : 0
    // 會自己畫標示的演員(例如標在 3D 部件上):接手了就不畫下面的圈選和說明框
    const [owner, name] = step ? step.callout.split(':') : []
    let handled = false
    for (const id in cast) {
      const on = id === owner && target && step ? { target: name, text: step.text || '', opacity: o } : null
      if (cast[id].inst.callout?.(on) && on) handled = true
    }
    // 乾淨舞台(flat)不畫圈選和說明框:改用共通的霧化穿透(kit.spotlightLayer):目標周圍蓋淡灰霧、目標處穿透,說明交給旁白
    const flat = !!bubble.closest('.fs-root')
    if (flat && e && step && target && !handled) {
      fog ??= kit.spotlightLayer($('.st-cam'), { z: 40 })
      const r = rectOf(target)
      fog.show({ x: r.x, y: r.y, w: r.w, h: r.h })
      fog.el.style.opacity = o.toFixed(3)
    } else fog?.show(null)
    // 圈選標在目標元素本身(mark.ts);演員自己畫標示時不標
    const mark = e && step && target && !handled && !flat ? target : null
    if (marked && marked !== mark) clearMark(marked)
    marked = mark
    if (!e || !step || !target || handled || flat) {
      bubble.hidden = true
      return
    }
    const r = rectOf(target)
    setMark(target, o * (0.2 + 0.12 * Math.cos((e.local / 1400) * 2 * Math.PI)))
    bubble.hidden = false
    kit.setIf(bubble, 'text', step.text || '')
    // 指到網頁大小呈現(look: card)的演員:說明框的字也用網頁大小,舞台縮小時不跟著變小
    const web = !!target.closest('.slot.card')
    bubble.classList.toggle('web', web)
    const canvas = bubble.closest<HTMLElement>('.live-stage')
    const shrink = web && canvas?.offsetWidth ? canvas.getBoundingClientRect().width / canvas.offsetWidth : 0
    bubble.style.fontSize = shrink ? `${(webFontPx() / shrink).toFixed(2)}px` : ''
    // 目標下方放得下就放下方,否則放上方;水平對齊目標並夾在舞台內
    const sw = $('.st-cam').clientWidth
    const sh = $('.st-cam').clientHeight
    const below = r.y + r.h + 24 + bubble.offsetHeight < sh
    const bs = kit.enter(kit.progress(e.local, 150, 400), { dir: below ? 'up' : 'down', dist: '0.6em' })
    bs.opacity = Math.min(Number(bs.opacity), o).toFixed(3)
    bs.left = `${kit.clamp(r.x, 16, sw - bubble.offsetWidth - 16)}px`
    bs.top = `${below ? r.y + r.h + 22 : r.y - bubble.offsetHeight - 22}px`
    kit.css(bubble, bs)
  }

  function renderCursor(c: CursorNow | null): void {
    const cur = $('.st-cursor')
    const rip = $('.st-ripple')
    if (!c) {
      cur.hidden = true
      rip.hidden = true
      return
    }
    const points = c.plan.moves.map((m) => {
      const el = resolve(`${c.actor}:${m.target}`)
      if (!el) return null
      const r = rectOf(el)
      return [r.x + r.w * 0.55, r.y + r.h * 0.6] as const
    })
    if (points.some((p) => !p)) {
      cur.hidden = true
      rip.hidden = true
      return
    }
    const sw = $('.st-cam').clientWidth
    const sh = $('.st-cam').clientHeight
    const moves = c.plan.moves.map((m, i) => ({ at: m.at, ms: 550, to: points[i] as readonly [number, number], click: i === c.plan.moves.length - 1 }))
    // 上一個點過的目標現在量不到(換了面板、演員退場)就照舊從角落進來
    const before = c.prev ? resolve(`${c.prev.actor}:${c.prev.target}`) : null
    const at = before && before.offsetWidth ? rectOf(before) : null
    const from: readonly [number, number] = at ? [at.x + at.w * 0.55, at.y + at.h * 0.6] : [sw * 0.78, sh * 0.95]
    const k = kit.cursor(c.local, moves, { from, clickMs: 220 })
    cur.hidden = false
    // 游標型式:滑鼠到了哪一點(每段移動 550ms)就用那一點的型式;還沒到第一點用箭頭
    let shape: CursorShape = 'arrow'
    for (const m of c.plan.moves) if (c.local >= m.at + 550) shape = m.shape ?? 'arrow'
    if (cur.dataset.shape !== shape) cur.dataset.shape = shape
    cur.style.transform = `translate(${k.x.toFixed(1)}px, ${k.y.toFixed(1)}px) scale(${k.down ? 0.88 : 1})`
    cur.style.opacity = (at && c.joined ? 1 : kit.progress(c.local, 0, 200)).toFixed(3)
    if (k.ripple) {
      rip.hidden = false
      rip.style.transform = `translate(${k.ripple.x}px, ${k.ripple.y}px) scale(${(0.3 + k.ripple.r * 1.2).toFixed(3)})`
      rip.style.opacity = (k.ripple.o * 0.6).toFixed(3)
    } else rip.hidden = true
  }

  /** 演員目前的狀態:最後一個觸發的回應,沒有就是時間軸結尾的狀態 */
  /** fromFrame:沒有演過回應時,接在畫面目前的狀態(不是時間軸結尾) */
  function stateNow(id: string, fromFrame = false): unknown {
    for (let i = reactLog.length - 1; i >= 0; i--) if (reactLog[i].actor === id) return reactLog[i].state
    if (fromFrame && id in views) return views[id].state
    for (let i = timeline.length - 1; i >= 0; i--) if (timeline[i].actor === id && timeline[i].state !== undefined) return timeline[i].state
    return cast0[id]
  }

  function react(steps: Step[], opts: { fromFrame?: boolean } = {}): { id: number; duration: number } {
    const rid = ++reactSeq
    const now: Record<string, unknown> = {}
    const offset: Record<string, number> = {}
    const planned: ReactEvent[] = []
    const queue: Step[] = [...steps]
    let dispatched = 0
    for (let i = 0; i < queue.length; i++) {
      const s = queue[i]
      const where = `回應的第 ${Math.min(i + 1, steps.length)} 步 ${JSON.stringify(s).slice(0, 80)}`
      // 舞台層級的 layout / spotlight 可以寫在回應裡(互動課 demo[].do[]):互動頁沒有影片時間軸,用這個辦法讓版位與聚光跟著示範演出
      const sk = stageKindOf(s)
      if (sk && isResponseKind(sk)) {
        if (sk === 'scenery' && !sceneryMod) throw new Error(`${where}:這個舞台沒有載入佈景(載入的腳本裡沒有任何 scenery)`)
        checkStageStep(sk, s, null, where)
        // 學員用工具列開關面板:演出時才記他開了哪些(按下去但被互動頁擋下、沒演的不留痕跡)
        const tool = toggledTool(s)
        // 寫了 afterPrev 的開關(例如指令跑完才收面板):輪到它演時才記(renderAt),其他照舊馬上記
        const later = !!tool && !!(s as { afterPrev?: unknown }).afterPrev
        // 同一個面板之後又被操作:還沒輪到的舊開關作廢
        if (tool) for (const e of [...reactLog, ...planned]) if (e.tool?.id === tool.id) delete e.tool
        if (tool && !later) learnerTools[tool.id] = tool.open
        // 面板互斥比新舊:這一步把哪些演員排成 show:true,記下序號(越大越新)
        for (const [ref, p] of Object.entries(sk === 'layout' ? ((s as StageStepOf<'layout'>).layout.place ?? {}) : {})) if (p?.show === true) learnerTouch[ref.split(':')[0]] = ++touchSeq
        const at = startAt(offset, '', (s as { afterPrev?: unknown }).afterPrev)
        offset[''] = at + 1
        let dur = 1
        if (sk === 'scenery') {
          dur = s.ms ?? (stageVerb(sk)!.ms as number)
          // 接在時間軸全部換景、已演過的回應與這一批前面的換景之後
          try {
            checkScenery([
              ...timeline.filter((x) => x.kind === 'scenery').map((x) => x.s),
              ...[...reactLog, ...planned].filter((x) => x.kind === 'scenery').map((x) => x.s),
              s,
            ].map((x) => ({ value: (x as StageStepOf<'scenery'>).scenery, age: 0, dur: 1 })))
          } catch (e) {
            throw new Error(`${where}:${e instanceof Error ? e.message : e}`)
          }
        }
        planned.push({ rid, actor: '', kind: sk, s, prev: null, state: null, at, dur, lead: 0, ...(later ? { tool: tool! } : {}) })
        continue
      }
      if (sk) throw new Error(`${where}:回應只能是演員的動作(舞台步驟只有 ${RESPONSE_KINDS.join('、')} 可以)`)
      if (s.on && !cast[s.on]) throw new Error(`${where}:演員表裡沒有「${s.on}」`)
      const able = (s.on ? [s.on] : castOrder).filter((x) => cast[x].def.kinds.some((k) => k in s))
      if (!able.length) throw new Error(`${where}:沒有演員會這個動作`)
      if (able.length > 1) throw new Error(`${where}:${able.join('、')} 都會這個動作,請用 "on" 指定演員`)
      const id = able[0]
      const def = cast[id].def
      if (!def.apply) throw new Error(`${where}:「${id}」沒有狀態,不能演回應`)
      const kind = def.kinds.find((k) => k in s) as string
      const prev = id in now ? now[id] : stateNow(id, opts.fromFrame)
      let state: unknown
      try {
        state = def.apply(prev, kind, s)
      } catch (e) {
        throw new Error(`${where}:${e instanceof Error ? e.message : e}`)
      }
      // 使用者自己點的:沒有虛擬滑鼠,略過滑鼠移過去的那一段
      const lead = Math.max(0, def.cursor?.(kind, s, prev)?.clickAt ?? 0)
      const dur = Math.max(1, (s.ms ?? def.duration(kind, s, cast[id].props, prev)) - lead)
      const at = startAt(offset, id, (s as { afterPrev?: unknown }).afterPrev)
      offset[id] = at + dur
      now[id] = state
      planned.push({ rid, actor: id, kind, s, prev, state, at, dur, lead })
      learnerTouch[id] = ++touchSeq
      const learnerPane = paneOfStep(s)
      if (learnerPane) learnerTouch[`${id}#${learnerPane}`] = touchSeq
      // 結果派送(Actor.dispatch):這一步要送給別的演員的結果,接在後面一起演
      if (def.dispatch) {
        let extra: Step[]
        try {
          extra = dispatchSteps(id, def.dispatch(kind as never, s as never, cast[id].props as never, state as never))
          if ((dispatched += extra.length) > MAX_DISPATCH) throw new Error(`結果派送超過 ${MAX_DISPATCH} 筆(演員之間是不是互相派來派去?)`)
        } catch (e) {
          throw new Error(`${where}:${e instanceof Error ? e.message : e}`)
        }
        // 瞬間重播的步驟(示範引擎把演過的步驟寫成 ms: 1),它派送出去的結果也要瞬間演完;否則結果照原速度重演,示範每走一步預覽就退回舊版再重做一次
        if (s.ms === 1) extra = extra.map((x) => ({ ...x, ms: 1 }) as Step)
        queue.splice(i + 1, 0, ...extra)
      }
    }
    // 同一位演員上一段還沒演完:那一段直接跳到結果
    const touched = new Set(planned.map((e) => e.actor))
    for (const e of reactLog) if (touched.has(e.actor)) reactClock[e.rid] = Infinity
    reactLog.push(...planned)
    reactClock[rid] = 0
    // 讓演員出現或消失的排位步驟還要淡 300ms:時鐘得走完,不然停在半透明
    const fadeEnds = planned.filter((e) => e.actor === '' && e.kind === 'layout' && Object.values((e.s as StageStepOf<'layout'>).layout.place ?? {}).some((p) => p?.show !== undefined)).map((e) => e.at + FADE_MS)
    const sceneryEnds = planned.filter((e) => e.kind === 'scenery').map((e) => e.at + e.dur)
    return { id: rid, duration: Math.max(0, ...Object.values(offset), ...fadeEnds, ...sceneryEnds) }
  }

  const stageApi: Stage = {
    load,
    destroy,
    renderAt,
    previewScenery(spec) {
      sceneryPreview = spec
      if (scenery) renderCamera(lastMs)
    },
    react,
    peek(id) {
      peeked = id && tabIds.includes(id) ? id : null
      renderAt(lastMs)
    },
    unreact() {
      peeked = null
      reactLog = []
      reactClock = {}
      learnerTools = {}
      learnerTouch = {}
    },
    dispatch(d) {
      if (!cast[d.from]) throw new Error(`派送 ${d.from} → ${d.to}:演員表裡沒有「${d.from}」`)
      return react(dispatchSteps(d.from, [{ to: d.to, action: d.action }]), { fromFrame: true })
    },
    reactAt(id, ms) {
      reactClock[id] = ms
      renderAt(lastMs)
    },
    detach(ids) {
      detached = new Set(ids)
      if (applyDetached()) renderAt(lastMs)
    },
    setParts(id, parts) {
      cast[id].parts = checkParts(id, parts)
    },
    element: resolve,
    pressable: (id) => !!cast[id]?.inst.press,
    // 演員回的操作步驟沒寫 on 時,別的演員也會同一個動作(多位頂層演員,例如兩個 ai-assistant 都有 aiOpen)就補上 on:這位演員,不然 react 分不出交給誰
    press: (id, name) => {
      // 舞台自己處理的工具列按鈕(內容演員沒有 press):開著就關、關著就開;互動期間(排位回預設)記在 learnerTools,演出時才排得進 panel 版位
      const toolId = toolIdOf(name)
      if (toolId) {
        if (!cast[toolId] || !tools.some((t) => t.id === toolId) || toolDocked[toolId]) return null
        return toggleSteps(toolId, !!toolOpen[toolId]) as unknown as Step[]
      }
      // 演員自己處理的按鈕(AI 的「交給 AI」、pane 按鈕)被別的面板擠掉時:按下去 = 把擠掉它的(舞台處理的)面板收起,它自己就回來;演員的 press 只會照自己的狀態開關,不能用
      const item = tools.find((t) => t.id === id && t.press === name)
      if (item && toolLoser[item.key]) {
        const w = panelWinner && tools.find((t) => t.key === panelWinner)
        // 擠掉它的是同一位演員的別顆 pane 按鈕(演員自己處理):照演員自己的 press 走,打開它就是最新的,會把另一顆擠掉
        if (!(w && w.press)) return w && !toolDocked[w.key] ? (toggleSteps(w.id, true) as unknown as Step[]) : null
      }
      const steps = cast[id]?.inst.press?.(name) as Step[] | null | undefined
      if (!steps) return null
      return steps.map((s) => (s.on || !cast[id].def.kinds.some((k) => k in s) || castOrder.filter((x) => cast[x]?.def.kinds.some((k) => k in s)).length < 2 ? s : { ...s, on: id }))
    },
    // 舞台的步驟(layout)只是改排位:看得見的觀看操作,不停影片
    interrupts: (id, steps) => {
      if (steps.length && steps.every((s) => stageKindOf(s as Step))) return false
      const ask = cast[id]?.def.interrupts
      return !ask || steps.some((s) => ask.call(cast[id].def, s as never) !== false)
    },
    pressClass: (id, name) => {
      if (toolIdOf(name) || paneOf(name)) return 'view'
      const ask = cast[id]?.def.pressClass
      return ask && ask.call(cast[id].def, name) === 'view' ? 'view' : 'advance'
    },
    controls: (id) => cast[id]?.inst.controls?.() ?? null,
    auto: (id) => (cast[id]?.inst.auto?.() as Step[] | null) ?? null,
    get aspect() {
      return aspect
    },
    get duration() {
      return total
    },
    get captions() {
      return captions
    },
    get chapters() {
      return chapters
    },
    get stops() {
      return stops
    },
    setVoiceLevel(fn) {
      voiceFn = fn
    },
    setExtraVoice(lines: StageNarration[]) {
      voiceLines = mergeVoiceLines(speakerLines, lines) as StageNarration[]
    },
    get speakerLines() {
      return speakerLines
    },
    get narrations() {
      return narrations
    },
    get cameraKeys() {
      return camKeys
    },
    get steps() {
      return timeline.map(({ kind, s, start, dur, actor }) => ({ kind, actor, start, dur, step: s }))
    },
  }
  registerStage(root, stageApi)
  return stageApi
}

// 開發時引擎的程式一改就整頁重新載入:舞台、外殼、演員是掛上去就一直在跑的物件,不是 React 元件,
// 交給 LivePlayer 熱更新的話它的 effect 不會重跑,畫面仍是舊程式建出來的舊物件,看起來像沒有熱重載。
// 必須直接寫 import.meta.hot.accept(Vite 靠這段文字判斷模組會自己處理更新,包成函式它就認不得)。
if (import.meta.hot) import.meta.hot.accept(() => location.reload())
