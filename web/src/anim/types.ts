// anim:給 AI 操作的 2D 動畫(角色、動作、場景)。全部是純資料 + 純函式,同一個時間一定畫出同一張圖。
// 角度是度,正值 = 順時針;朝右的角色,手腳「往前擺」是負值。座標 y 向下。
import type { Scenery } from './scenery.ts'
export type Vec = [number, number]

export interface Part {
  id: string
  /** 父部件 id;省略 = 根(掛在角色腳底原點) */
  parent?: string
  /** 支點,相對父部件支點 */
  at: Vec
  /** 疊放順序,大的在上 */
  z: number
  /** 以支點為原點的 SVG 片段 */
  svg?: string
  /** 可替換的部件(眼、嘴、手):名稱 → SVG 片段;第一個是預設 */
  variants?: Record<string, string>
  /** 次要動作:移動時慢半拍甩動的幅度 */
  sway?: number
  /** 末端點(手指尖、腳掌),檢查出框與 IK 用 */
  tip?: Vec
}

export interface Character {
  parts: Part[]
  /** 身體位置 → 部件名;沒寫的用標準名(見 rig.ts) */
  roles?: Partial<Record<import('./rig.ts').Role, string>>
  /** 覆蓋預設表情用哪些替換件 */
  expressions?: Partial<Record<import('./rig.ts').Expression, import('./rig.ts').Face>>
  /** 動作個性:步幅與彈性的倍率,預設 1 */
  motion?: { stride?: number; bounce?: number }
}

/** 一個部件的姿勢:相對預設的旋轉、位移、換哪個部件 */
export interface PartPose {
  rot?: number
  x?: number
  y?: number
  variant?: string
  sx?: number
  sy?: number
}
export type Pose = Record<string, PartPose>

export type Ease = 'linear' | 'in' | 'out' | 'inOut' | 'back' | 'elastic' | 'bounce' | 'cut'
export type Hand = 'front' | 'back'

/** 曲線通道的緩動:Ease 之外多了預備、衝過頭,或自訂 cubic-bezier [x1,y1,x2,y2] */
export type CurveEase = Ease | 'anticipate' | 'overshoot' | 'anticipateOvershoot' | [number, number, number, number]
export interface CurveKey {
  /** 相對「動作 at + 通道 delay」的毫秒 */
  t: number
  /** 數值;variant 通道是替換件名 */
  v: number | string
  ease?: CurveEase
}
export interface Channel {
  keys: CurveKey[]
  delay?: number
  /** 疊加在其他動作上(sx/sy 是相乘),預設是取代 */
  add?: boolean
}

export type Action =
  | { do: 'walk'; at: number; dur: number; toX?: number; toDepth?: number; to?: string; offset?: number }
  | { do: 'wave'; at: number; dur: number; hand?: Hand }
  | { do: 'jump'; at: number; dur: number; height?: number; toX?: number }
  | { do: 'surprise' | 'angry' | 'sad' | 'shrug'; at: number; dur: number }
  | { do: 'talk'; at: number; dur: number }
  | { do: 'reach'; at: number; dur: number; hand?: Hand; target: Vec }
  | { do: 'keys'; at: number; keys: { t: number; ease?: Ease; pose: Pose }[] }
  | { do: 'curves'; at: number; channels: Record<string, Channel> }

export interface SceneActor {
  id: string
  /** 內建角色名,或 scene.characters 裡的名稱 */
  character: string
  /** 用 start 時可以不寫 */
  x: number
  /** 場景組的具名位置,取代 x / depth */
  start?: string
  /** 站在具名位置旁邊的 x 偏移 */
  offset?: number
  facing?: 'right' | 'left'
  scale?: number
  /** 深度:0 = 表演面,越大越遠,負值在前面(最小 -500) */
  depth?: number
  actions?: Action[]
}

export interface CameraKey {
  at: number
  /** 鏡頭水平跟著這個角色(取代 x),到下一個寫 x 或 follow 的關鍵影格為止 */
  follow?: string
  x?: number
  y?: number
  zoom?: number
  /** 到這一格時震動的幅度(px),約 0.4 秒消退 */
  shake?: number
  ease?: Ease
}
/** 立在地上的景物;svg 以底部中心為原點,大小照深度 0 畫 */
/** 畫面方向;圖層、景物寫了就只在那個方向畫(直式另外擺位置用) */
export type Aspect = 'landscape' | 'portrait'
export interface Prop {
  aspect?: Aspect
  id: string
  /** 循環:每隔這個寬度重複一個(無限) */
  repeat?: number
  x: number
  depth: number
  svg: string
}
/** 背景層;svg 照鏡頭在原位時看到的樣子畫,span 是圖涵蓋的 x 範圍 */
export interface Layer {
  aspect?: Aspect
  /** 只在這些色調畫(例如窗外的太陽只在黃昏、檯燈的光只在晚上);沒寫 = 都畫 */
  moods?: string[]
  /** 以 (x, y) 為支點左右擺(鐘擺);angle 度、period 毫秒 */
  sway?: { x: number; y: number; angle: number; period: number }
  id: string
  /** 循環:圖寬這麼多,左右無限接續(圖的兩端要接得起來) */
  repeat?: number
  depth: number
  span: Vec
  svg: string
}
export interface Mood {
  sky?: string
  ground?: string
  tint?: [number, number, number]
}
export type { Motion, Scatter, Scenery, SceneryObject } from './scenery.ts'

export interface SetDef extends Scenery {
  anchors?: Record<string, { x: number; depth: number }>
  /** 走出這個範圍會提醒 */
  walkable?: { x: Vec; depth: Vec }
  moods?: Record<string, Mood>
  sky: string
  ground: string
  layers: Layer[]
  props: Prop[]
}

export interface Scene extends Scenery {
  /** 預備/收尾、擠壓拉伸、次要動作、漫畫效果;預設開 */
  lively?: boolean
  /** 毫秒 */
  duration: number
  /** 地面的 y,預設 900 */
  ground?: number
  /** 背景 SVG 片段(舞台 1920×1080) */
  background?: string
  /** 場景組名稱(park)或直接給內容 */
  set?: string | SetDef
  /** 專案自己的場景組(名稱 → 內容) */
  sets?: Record<string, SetDef>
  /** day / dusk / night,或場景組自訂 */
  mood?: string
  /** 這個場景另外加的景物 */
  props?: Prop[]
  camera?: CameraKey[]
  characters?: Record<string, Character>
  actors: SceneActor[]
}

export const W = 1920
export const H = 1080
