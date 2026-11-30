// print3d-layers 的部位操作:認識部位、移動三個方向、送料、加熱。介紹文字與狀態的純函式,不碰畫面。
import { FILAMENTS, type FilamentColor, type Part } from './gl'

export type Mode = 'layers' | 'parts' | 'move' | 'feed' | 'heat'
export const MODES: readonly Mode[] = ['layers', 'parts', 'move', 'feed', 'heat']

export const MODE_NAMES: Record<Mode, string> = { parts: '部位', move: '移動', feed: '送料', heat: '加熱', layers: '層高' }

export const PARTS: Record<Part, { name: string; text: string }> = {
  spool: { name: '線材捲', text: '捲著一大圈塑膠線，是列印用的材料。入門常用的是 PLA。' },
  nozzle: { name: '噴頭', text: '把塑膠線加熱融化，從很細的噴嘴擠出來。風扇讓剛擠出的塑膠快點變硬。' },
  bed: { name: '熱床', text: '作品就長在這塊平台上。它會加熱，讓第一層黏得牢。' },
  xaxis: { name: 'X 軸橫桿', text: '噴頭沿著它左右移動，由皮帶拉著走。' },
  yaxis: { name: 'Y 軸滑軌', text: '熱床架在上面，前後移動。' },
  zaxis: { name: 'Z 軸螺桿', text: '兩根螺桿一起轉，把橫桿和噴頭升高或降低。' },
  screen: { name: '控制螢幕', text: '看溫度和進度，也在這裡開始、暫停、停止列印。' },
}
export const PART_IDS = Object.keys(PARTS) as Part[]
/** 加熱時會燙手的部位 */
export const HOT_PARTS: readonly Part[] = ['nozzle', 'bed']

export const COLOR_NAMES: Record<FilamentColor, string> = { teal: '藍綠', orange: '橘', purple: '紫' }
export const COLOR_IDS = Object.keys(FILAMENTS) as FilamentColor[]

/** 噴嘴的位置:x 左右、bed 熱床前後的位移、z 高度(mm) */
export type Pose = { x: number; bed: number; z: number }
export const HOME: Pose = { x: 0, bed: 0, z: 24 }
export const AXES = {
  x: { key: 'x', step: 12, min: -24, max: 24 },
  y: { key: 'bed', step: 12, min: -24, max: 24 },
  z: { key: 'z', step: 8, min: 8, max: 40 },
} as const
export type Jog = `${keyof typeof AXES}${'+' | '-'}`

export function jog(pose: Pose, move: string): Pose {
  const m = /^([xyz])(?:([+-])|=(-?\d+))$/.exec(move)
  if (!m) throw new Error(`jog 要是 x+、x-、y+、y-、z+、z- 或 x=12 這種指定位置(現在是 ${move})`)
  const a = AXES[m[1] as keyof typeof AXES]
  const next = m[3] !== undefined ? Number(m[3]) : pose[a.key] + (m[2] === '+' ? a.step : -a.step)
  return { ...pose, [a.key]: Math.min(a.max, Math.max(a.min, next)) }
}

/** 亮點:畫在熱床上的位置(x、y)與高度 z;跟著熱床一起前後移動 */
export type Dot = { x: number; y: number; z: number }
export const DOT: Dot = { x: 24, y: -12, z: 8 }
export const reached = (pose: Pose, dot: Dot): boolean => pose.x === dot.x && pose.bed + dot.y === 0 && pose.z === dot.z
