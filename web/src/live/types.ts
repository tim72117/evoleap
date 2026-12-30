// types.ts — 即時教學畫面引擎共用的型別:腳本格式、演員介面、舞台與演員之間傳遞的資料。
// 規格見 README.md「舞台與演員」。演員一律用 defineActor 宣告,缺少必要成員或型別不符時 tsc 會報錯。
import type { StageKind } from './stageVerbs'
import type { Point, Rect } from './kit'
import type { SceneryChange, StageScenery } from './sceneryModel'
import type { LayoutSpec } from './stageLayout'
import type { DispatchOut } from './stageBridge'
import type { ToolDefault, ToolSpec, ToolState } from './stageToolbar'

// ---------- 腳本(JSON) ----------

export type PlaceName = 'window' | 'full' | 'left' | 'right' | 'center'
/** 舞台方向:landscape 是 1920×1080、portrait 是 1080×1920(方向是播放時的參數,不寫在腳本裡,同一支腳本兩種方向都能播) */
export type Aspect = 'landscape' | 'portrait'
/** 單一方向的位置:名稱,或畫布的 px / "50%" 這種百分比(百分比相對於該方向的畫布;h 可省略,依內容高度) */
export type PlaceBase = PlaceName | { x?: number | string; y?: number | string; w?: number | string; h?: number | string | null }
/** 位置:同一個寫法兩種方向共用,或 { landscape, portrait } 各寫一種(缺的方向沿用另一個) */
export type PlaceSpec = PlaceBase | { landscape?: PlaceBase; portrait?: PlaceBase }
export type Place = { x: number; y: number; w: number; h: number | null }

/** 演員表的一筆:代號 → 演員與登場設定 */
export interface CastEntry {
  actor: string
  props?: Record<string, unknown>
  place?: PlaceSpec
  hidden?: boolean
  /** 哪些區塊要顯示:區塊名稱見演員的 parts,沒寫的照常顯示,例如 { "sidebar": false } */
  parts?: Record<string, boolean>
  /** 自由操作:影片舞台上隨時可以點(演員要有 press);look: "card" 與 selfPress 的演員不用寫(README「自由操作」) */
  free?: boolean
  /**
   * 右側浮動工具列的按鈕(舞台畫、舞台管;見 stageToolbar.ts):物件 = 這位演員有一顆按鈕(label、icon、bar、pane、when、show、panelShow),
   * 清單 = 好幾顆(每顆一個 pane:演員自己的分頁/面板,例如 env-tabs 的 float 分頁),false = 關掉演員預設的按鈕;沒寫就照演員定義的預設(沒有就沒有按鈕)
   */
  tool?: ToolSpec | ToolSpec[] | false
  /** 訊息轉發(見 stageBridge.ts):這位演員聽誰的訊號。來源演員的 signals() 一有變,舞台就呼叫這位的 hear(來源代號, 訊號);由狀態推導、拖進度條也正確 */
  listens?: string | string[]
  /** 頁籤名稱:寫了的演員(兩位以上、look: "card"、同一個位置)上方出現切換頁籤,學員隨時可以切(README「自由操作」) */
  tab?: string
  /** 浮動工具類演員(Actor.floating)的層級:不寫 = 由舞台保證在所有基底之上;"free" = 照 layout.place 的 z 字面意義(刻意要基底蓋住它時才用) */
  stack?: 'free'
}

/** 目標:「演員代號:目標名稱」,只寫代號表示整個演員 */
export type TargetRef = string
/** 鏡頭:推近目標(可指定倍率);false 拉回全景 */
export type FocusSpec = false | TargetRef | { target: TargetRef; zoom?: number }

/** 每一步都能加的欄位(用 type 而不是 interface:型別別名才有隱含的索引簽章,各演員的步驟才能和寬鬆的 Step 互相轉換) */
export type CommonStepFields = {
  narration?: string
  chapter?: string
  lessonStep?: number
  /** 覆寫這一步的長度(毫秒) */
  ms?: number
  /** 這一步之後的停頓(預設 250) */
  pause?: number
  /** 從這一步開始,學員能不能用滑鼠選取舞台上的文字(預設不能) */
  selectable?: boolean
  focus?: FocusSpec
  /** 有多個演員都會這個動作時,指定由誰演 */
  on?: string
  /** 調度(頂層有 blocking 時):換到前景的演員 */
  foreground?: string
  /** 調度:換構圖 */
  shot?: 'depth' | 'pip' | 'single'
  /** 調度:這次輪替的轉場,預設 rack(轉焦) */
  transition?: 'rack' | 'cut'
}

/** 舞台自己的動作 */
export type StageStep = CommonStepFields &
  (
    | { card: string; eyebrow?: string; sub?: string; fx?: 'rise' }
    | { callout: TargetRef; text?: string }
    | { show: string; [action: string]: unknown }
    | { hide: string; [action: string]: unknown }
    | { move: string; to: PlaceSpec }
    | { move: Record<string, PlaceSpec> }
    | { checkpoint: string; body?: string }
    | { wait: number }
    | { parts: string; set: Record<string, boolean> }
    | { layout: LayoutSpec }
    | { spotlight: string | null }
    /** 換佈景:部分覆寫(深度合併到目前的佈景)或 false 關掉;ms 是交叉淡化長度 */
    | { scenery: SceneryChange; /** 不佔時間,到下一步的中點直接換(翻頁時用) */ mid?: boolean }
  )
export type { StageKind }
export type StageStepOf<K extends StageKind> = Extract<StageStep, Record<K, unknown>>

/** 演員的動作:鍵名就是動作種類,其餘欄位依演員而定 */
export type ActorStepLoose = CommonStepFields & { [action: string]: unknown }
export type ScriptStep = StageStep | ActorStepLoose

/** 調度的設定(見 blocking.ts) */
export type BlockingSpecJson = { cast: string[]; shot?: 'depth' | 'pip' | 'single'; auto?: boolean }

/** flat 舞台的安全區覆寫(單位 px);沒寫的用預設:最大寬 1200、左右各留 12 */
export type SafeAreaSpec = {
  /** 內容最大寬,置中;"none" = 不限(取整個安全區寬) */
  maxWidth?: number | 'none'
  /** 額外內距,疊加在舞台自動讓開的標題列、進度列、控制列之上 */
  inset?: { top?: number; right?: number; bottom?: number; left?: number }
  /** 舞台統一替右側浮動工具列(ai-assistant 的 .aa-bar)保留的空間;tools: "auto"(預設)= 有 ai-assistant 且工具列顯示時,安全區右側讓出工具列的寬;"none" = 不保留(工具列壓在安全區內) */
  reserve?: { tools?: 'auto' | 'none' }
}

/** 舞台底層的佈景;定義在 sceneryModel.ts */
export type { StageScenery }

/** 舞台腳本(JSON) */
export interface LessonPage {
  title: string
  intro: string
  /** 下載按鈕下方的說明 */
  note?: string
  /** 是否開討論區 */
  discussion?: boolean
  stages?: { v: string; title: string; text: string; changes?: string[]; prompts?: string[]; promptNote?: string; trial?: string }[]
  /** 還在製作中的版本名稱 */
  upcoming?: string[]
  /** 更多影片;沒有 url 顯示「即將推出」 */
  videos?: { title: string; url?: string }[]
}

export interface StageScript {
  title: string
  lesson?: string
  /** 舞台種類:"flat" = 乾淨無縮放的舞台(真實 CSS px、有安全區,見 flatStage.ts);"scaled" 或不寫 = 原本 1920×1080 縮放舞台 */
  stage?: 'flat' | 'scaled'
  /** flat 舞台的安全區覆寫(都選填;標題列、進度列、字幕、控制列由舞台自動讓開,不用寫) */
  safeArea?: SafeAreaSpec
  camera?: 'auto'
  /** 舞台底層的佈景(選填);沒寫就是原本的底色 */
  scenery?: StageScenery
  /** staticScript 設:原腳本有步驟換景(可能在示範裡、這份腳本看不到),載入時要先下載佈景模組 */
  usesScenery?: boolean
  /** 靜態舞台:原腳本其他地方(這份沒帶到的回應)還會用到的場景組,載入時一起要 */
  sceneryRefs?: string[]
  /** 成品下載(選填):單課頁右上角放一顆下載連結;url 只收 https */
  download?: { label: string; url: string }
  /** 課程專頁(選填):有寫才有 /courses/<課>/<單課>/project(courses/lessonPage/) */
  page?: LessonPage
  /** 課前封面(選填):學員進入單課、按下播放前看到的畫面,按下才開始播;已有進度(續播)時不蓋。沒寫就完全不變。見 cover.ts */
  cover?: { art: string; label?: string; title?: string; subtitle?: string; play?: string }
  /** 調度:幾位演員共用一塊位置時的前後景輪替(見 blocking.ts)。章節格式「場景」上的 blocking(走位:誰上場/主畫面/在前/不在場)是另一回事,見 studio/interactive/sceneLines.mjs */
  blocking?: BlockingSpecJson | { landscape?: BlockingSpecJson; portrait?: BlockingSpecJson }
  cast: Record<string, CastEntry>
  steps: ScriptStep[]
  /** 課程播放頁頂列下方的段落進度:顯示名稱,和這一段從哪個互動點(id,或「互動點id/示範項目id」)開始;第一段從頭算。沒寫就沒有這一排 */
  phases?: { label: string; from: string }[]
  /** 播放中提供「動手試試」按鈕,打開靜態的 Claude Code(claude-desktop)讓學員按標籤按鈕練習;props 是演員的登場設定(沒寫就用預設) */
  practice?: { props?: Record<string, unknown> }
  /** 影片開頭的老師介紹(所有課程共用,見 teacher.ts):say 是對話泡泡,line 是旁白「今天要來…」 */
  teacher?: { say: string; line: string; /** 換掉共用的招呼語(其他語言的試做用,例如英文語音) */ greeting?: string; greetingSay?: string }
  /** 旁白語音設定(scripts/voice.mjs 讀;覆寫預設的 model、voice、style,例如英文語音的語氣) */
  voice?: { /** 語音設定檔(scripts/voice.mjs):default、kids、showcase、news、campus;沒寫時 kids/ 底下用 kids */ profile?: 'default' | 'kids' | 'showcase' | 'news' | 'campus'; model?: string; voice?: string; style?: string; /** 角色自己的聲音:{ 演員代號: { voice, style } },那位演員的 say 台詞(含互動點 demo[].do 裡的)用這組聲音另外錄 */ speakers?: Record<string, { voice?: string; style?: string }>; /** 整段錄時單獨錄的句子 */ solo?: string[]; /** 旁白之間至少留多久(毫秒) */ gap?: number }
}

// ---------- 舞台 → 演員 ----------

/** 演員拿到的「已經開始的動作」:local 是這個動作開始後的毫秒、p 是進度 0–1 */
export interface ActorEvent<S = ActorStepLoose, K extends string = string> {
  kind: K
  step: S
  start: number
  dur: number
  local: number
  p: number
}

/** 有狀態的演員:最後一個已經開始的動作決定 prev/state;還在進行中就帶上 ev */
export interface ActorView<St> {
  state: St
  prev: St
  ev: ActorEvent | null
}
/** 一格畫面交給演員的資料:events 是屬於它、已經開始的動作;view 只有有狀態的演員才有 */
export interface ActorFrame<St = undefined> {
  events: ActorEvent[]
  view: ActorView<St> | null
  /** 這一刻正在念的「角色台詞」(腳本裡角色自己的聲音)的音量 0..1(已平滑);旁白不算;沒有台詞在念、或那段沒有音量資料時是 null。由時間軸時間算出,不依賴 <audio>,錄影也一樣 */
  voiceLevel?: number | null
  /** 這一刻佈景色調的各色版倍率(dusk、night 等;換景中是兩景之間),沒有是 null。畫面是「露在佈景上的前景」的演員可以跟著染色;不理它就維持原色 */
  tint?: [number, number, number] | null
}

/**
 * 演員目前可以被點的地方(互動層用):點 target 就演出 step;有 input 時先讓使用者打字,用打的字產生步驟。
 * 演員只描述「可以做什麼」,不處理點擊事件,畫面仍只由時間決定。
 */
export interface Hotspot<S = ActorStepLoose> {
  target: string
  label: string
  step?: S
  input?: { placeholder: string; step: (text: string) => S }
  /** 目標平常看不見時,疊在點擊區上的符號(例如側欄的 ⋯) */
  glyph?: string
}

/** 虛擬滑鼠的游標型式:arrow 箭頭(預設)、text 輸入游標(I 字形,輸入框、程式碼區)、pointer 手指(按鈕、連結)、grab 抓取(拖曳) */
export type CursorShape = 'arrow' | 'text' | 'pointer' | 'grab'

/**
 * 虛擬滑鼠:要移動的時間表(時間相對於動作開始),最後一點到達後點擊。
 * 游標型式由演員依目標物件給(`shape`):滑鼠移到那一點之後換成該型式,沒寫就是箭頭。
 */
export interface CursorPlan {
  moves: { at: number; target: string; shape?: CursorShape }[]
  clickAt: number
}

/** 鏡頭提示點:at 是相對於動作開始的毫秒;target 同 autoFocus 的回傳值 */
export interface Cue<T extends string = string> {
  at?: number
  target: T | false | undefined
}

// ---------- 演員介面 ----------

/** 浮空按鈕:name 同身上的目標名稱;group 相同的是一組切換,on 是目前選到的 */
export type ActorControl = { name: string; label: string; sub?: string; group?: string; on?: boolean; primary?: boolean }

export interface ActorInstance<St = undefined> {
  /** 畫出 ms 時的畫面(只用 frame 與 ms 決定,不依賴上一次) */
  render(frame: ActorFrame<St>, ms: number): void
  /** 目標名稱 → 元素(給鏡頭、聚光燈、滑鼠用);找不到回傳 null */
  target(name: string, view: ActorView<St> | null): HTMLElement | null
  /**
   * 選用:演員自己處理點擊。學員點了身上標著 data-t 的元素時,依目前的狀態回傳要演的步驟(不能點回傳 null)。
   * 有寫的演員,靜態互動不疊透明按鈕:外層標 data-pressable,演員把可以點的東西畫成真正的 <button>(README 第 2A.7 節)
   */
  press?(name: string): ScriptStep[] | null
  /**
   * 選用:演員自己畫 callout(例如 3D 部件上的標籤)。回傳 true 表示接手了,舞台不畫圈選和說明框。
   * 沒有 callout 或指到別的演員時傳 null,讓演員清掉
   */
  callout?(on: { target: string; text: string; opacity: number } | null): boolean
  /**
   * 選用:右側浮動工具列上這位演員的按鈕狀態(開著沒、用過沒、輪到用它、有新訊息),舞台每格在演員畫完後問;
   * 按鈕本身、位置、展開收合都由舞台畫,按下去交給 press(演員定義的 toolbar.press)或由舞台改排位
   */
  toolState?(pane?: string): ToolState | null
  /**
   * 選用:現在對外的訊號(代號 → 值),由演員自己的狀態推導(不是一次性事件;同樣的狀態一定回同樣的訊號)。
   * 腳本在別的演員的 cast 寫 listens: "<這位的代號>",舞台每格畫完(或收到這位發的 DOM 事件 'actor:signal')就問,有變就轉給聽的演員的 hear。值要能 JSON 序列化
   */
  signals?(): Record<string, unknown>
  /** 選用:收到來源演員(from)現在的訊號(整份,不是差異;可能重複收到同樣的內容,要能重複處理)。腳本在這位的 cast 寫 listens 才會被呼叫。不要在裡面同步改演員自己的畫面,記下來等下一次 render */
  hear?(from: string, signals: Record<string, unknown>): void
  /** 選用:舞台銷毀時呼叫(清掉自己的計時器、監聽);沒寫就不呼叫 */
  destroy?(): void
  /** 選用:放在舞台左側的浮空按鈕(靜態互動時由播放頁畫,點了和點身上的 data-t 一樣);沒有回傳 null */
  controls?(): ActorControl[] | null
  /** 選用:自動示範的下一步(靜態互動時載入後、每段回應演完後問一次);沒有下一步回傳 null */
  auto?(): ScriptStep[] | null
}

/**
 * 演員:只負責「自己長什麼樣、每個動作畫成什麼樣子」。
 * K 是動作種類、S 是步驟、P 是登場設定、St 是狀態(無狀態的演員是 undefined)、T 是目標名稱。
 * 用 method 語法宣告,讓登記表可以放不同型別的演員。
 */
export interface Actor<K extends string = string, S extends object = object, P extends object = object, St = undefined, T extends string = string> {
  readonly name: string
  readonly kinds: readonly K[]
  /** 可以關掉的區塊:名稱 → CSS 選擇器(相對於演員的根元素)。腳本用 cast 的 parts 或舞台的 parts 動作控制 */
  readonly parts?: Readonly<Record<string, string>>
  /** 靜態互動時舞台太小可以收合的區塊:parts 的名稱 → 舞台比這個寬度(px)窄時收合;互動點的 stage.zone 列出的區塊不收合 */
  readonly collapsible?: Readonly<Record<string, number>>
  /** 尺寸照 1920 寬的舞台設計(固定 px,不跟著舞台寬度調整):靜態互動時照它在主舞台上的大小演出,再整個等比例縮放到畫面裡 */
  readonly fixedSize?: boolean
  /** 靜態互動時當一般網頁排版(限寬、可捲動);實例要有 press,自己處理點擊 */
  readonly page?: boolean
  /** 當一般網頁排版時,演員自己已經畫了卡片(例如分頁加對話),外面不再畫一層框(page 演員才需要寫) */
  readonly bare?: boolean
  /** 靜態互動時照固定尺寸演出,但自己處理點擊(實例有 press);互動點寫了 interact 時不適用 */
  readonly selfPress?: boolean
  /**
   * 學員自己做的這一步,要不要停下影片(自由操作的共通介面,README「自由操作」)。
   * 會產生新的畫面或文字(回應、改內容、送出)→ true,影片停下來讓學員看;單純點選觀看(切分頁、選取、展開、看細節)→ false,
   * 照常播放,這一下的結果直接疊在畫面上。沒寫就是 true。每個動作各自決定,播放器不猜。
   */
  interrupts?(step: S): boolean
  /**
   * 學員按的這個目標(press 的 name)屬於哪一類(README「操作分類」):'view' = 切換觀看的項目(顯示/隱藏、分頁),播放中也能做、
   * 不暫停、不影響腳本;'advance' = 觸發腳本進行(送出、套用、確認),腳本在跑的時候不能做。沒寫、或沒涵蓋到的目標一律 advance。
   */
  pressClass?(name: string): 'view' | 'advance'
  /** 選用:這個演員在右側浮動工具列的預設按鈕(腳本不用在 cast 寫 tool;label 可由 props 決定);按下去交給演員的 press(press 名稱) */
  toolbar?(props: P): ToolDefault
  /** 選用:浮動工具類演員(ai-assistant 的浮動面板):舞台渲染時外框 z = 所有基底類演員當下最大 z + 1 起算,腳本的 z 只決定浮動工具之間的順序;cast.<代號>.stack: "free" 可關閉(README「浮動工具的層級」) */
  floating?: boolean
  /**
   * 選用:這個動作要把結果送給別的演員演(結果派送,見 stageBridge.ts):回傳 [{ to: 目標演員代號, action: 目標演員的動作 }],
   * 舞台在這一步之後多演一步 { ...action, on: to }(載入腳本時就展開進時間軸;學員互動的 react 也展開)。state 是這個動作演完後的狀態;沒有要送回傳空陣列
   */
  dispatch?(kind: K, step: S, props: P, state: St): DispatchOut[]
  /** 這個動作要多久(毫秒) */
  duration(kind: K, step: S, props: P, prev: St | undefined): number
  /** camera 為 auto 時建議看哪裡;false = 全景,undefined = 沿用上一個鏡頭 */
  autoFocus?(kind: K, step: S): T | false | undefined
  /** 一個動作需要多次運鏡時才寫(有 cues 就不用 autoFocus) */
  cues?(kind: K, step: S): Cue<T>[]
  /** 目前狀態下可以被點的地方(選用;寫了才有互動層) */
  hotspots?(state: St, props: P): Hotspot<S>[]
  /** 需要虛擬滑鼠的動作回傳時間表 */
  cursor?(kind: K, step: S, prev: St | undefined): CursorPlan | null
  /** 有狀態的演員:起始狀態(props 不合法就丟錯) */
  init?(props: P): St
  /** 有狀態的演員:純函式,回傳新狀態;操作對不上狀態時丟錯 */
  apply?(state: St, kind: K, step: S): St
  /** 排時間之前要先下載的素材(例如 browser 的網頁),拿到整份腳本自己找用到哪些 */
  load?(script: unknown): Promise<void>
  mount(root: HTMLElement, props: P): ActorInstance<St>
}

/** 宣告一個演員:只做型別檢查與推論,不改內容 */
export function defineActor<K extends string, S extends object, P extends object, St = undefined, T extends string = string>(
  actor: Actor<K, S, P, St, T>,
): Actor<K, S, P, St, T> {
  return actor
}

/** 登記表裡的演員(各自的型別被抹掉;method 語法讓具體的演員可以放進來) */
export type AnyActor = Actor<string, object, object, unknown, string>

// ---------- 舞台 → 外殼 ----------

/** 章節;step 是腳本裡標的 lessonStep(對應課程的第幾步) */
export type StageChapter = { at: number; label: string; step?: number }
export type StageCaption = { from: number; to: number; text: string }
export type StageStop = { at: number; title: string; body: string }
export type StageNarration = { at: number; text: string }

/** 鏡頭關鍵點:從 at 開始過渡到 target(null 是全景)。auto 表示由演員建議(不是腳本明寫) */
export type CameraKey = { at: number; target: string | null; zoom: number; auto: boolean }

export type { Point, Rect }

// 開發時引擎的程式一改就整頁重新載入:舞台、外殼、演員是掛上去就一直在跑的物件,不是 React 元件,
// 交給 LivePlayer 熱更新的話它的 effect 不會重跑,畫面仍是舊程式建出來的舊物件,看起來像沒有熱重載。
// 必須直接寫 import.meta.hot.accept(Vite 靠這段文字判斷模組會自己處理更新,包成函式它就認不得)。
if (import.meta.hot) import.meta.hot.accept(() => location.reload())
