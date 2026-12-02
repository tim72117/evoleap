// print3d-design 的「列印」分頁(prop print):設計 → 列印(檢查、裝料、選檔、開始)→ 取件。純函式,不碰畫面。
// 做法和 print3d-nametag 一致(裝料→選檔→開始→取件、熱床降到 30°C 以下才拿得起來),印表機畫面沿用 print3d-layers。
// 檢查規則是簡化的模擬,不是真的切片結果。型別從 shape.ts 來(只用 type,避免循環引用)。
import { SAFE, TEMPS } from '../print3d-nametag/tag'
import { ringAt } from '../../../shapes/mesh'
import type { ScriptStep } from '../../types'
import type { DesignState, Step } from './shape'

export const MODES = ['make', 'print', 'pickup'] as const
export type Mode = (typeof MODES)[number]
export const MODE_NAMES: Record<Mode, string> = { make: '設計', print: '列印', pickup: '取件' }
export const PRINT_KINDS = ['mode', 'load', 'browse', 'file', 'close', 'start', 'again', 'cool', 'take'] as const
export type PrintKind = (typeof PRINT_KINDS)[number]
export { SAFE, TEMPS }

/** 每層厚 mm */
export const LAYER_MM = 0.2

const oneOf = <T extends string>(v: unknown, list: readonly T[], name: string): T => {
  if (!list.includes(v as T)) throw new Error(`${name} 要是 ${list.join('、')}`)
  return v as T
}

export function applyPrint(st: DesignState, kind: PrintKind, step: Step): DesignState {
  if (!st.print) throw new Error('沒有列印分頁:登場設定要寫 print(例如 "print": "coaster")')
  switch (kind) {
    case 'mode':
      return { ...st, mode: oneOf(step.mode, MODES, 'mode'), tooHot: false, folder: false }
    case 'load':
      return { ...st, loaded: true }
    case 'browse':
      if (!st.loaded) throw new Error('要先裝料(load)才能打開檔案夾選檔')
      return { ...st, folder: true }
    case 'file':
      if (!st.loaded) throw new Error('要先裝料(load)才能選檔')
      return { ...st, folder: false, filed: true, printed: false, cooled: 0, tooHot: false, taken: false }
    case 'close':
      return { ...st, folder: false }
    case 'start':
      if (!st.loaded || !st.filed) throw new Error('要先裝料(load)、選檔(file)才能開始')
      if (st.printed) throw new Error('已經印好了;要重印先 again')
      return { ...st, folder: false, printed: true, cooled: 0, taken: false }
    case 'again':
      return { ...st, folder: false, loaded: false, filed: false, printed: false, cooled: 0, tooHot: false, taken: false }
    case 'cool':
      if (!st.printed) throw new Error('還沒印好,熱床不用降溫')
      return { ...st, cooled: step.cool === 'all' ? TEMPS.length - 1 : Math.min(TEMPS.length - 1, st.cooled + 1), tooHot: false }
    case 'take':
      if (!st.printed) throw new Error('還沒印好,沒有東西可以拿')
      return TEMPS[st.cooled] > SAFE ? { ...st, tooHot: true } : { ...st, tooHot: false, taken: true }
  }
}

const NAMES = ['load', 'file', 'pick', 'close', 'start', 'again', 'cool', 'take']
export const isPrintName = (name: string): boolean => name.startsWith('mode:') || NAMES.includes(name)

/** 學員點了列印相關的按鈕(data-t);不能點回傳 null */
export function pressPrint(st: DesignState, name: string): ScriptStep[] | null {
  const one = (step: Step) => [step as ScriptStep]
  if (name.startsWith('mode:')) {
    const mode = name.slice(5) as Mode
    return MODES.includes(mode) && mode !== st.mode ? one({ mode }) : null
  }
  switch (name) {
    case 'load':
      return st.loaded ? null : one({ load: true })
    // 只點按鈕是打開檔案夾;點到檔案(pick)才算選好
    case 'file':
      return st.loaded && !st.printed ? one({ browse: true }) : null
    case 'pick':
      return st.folder ? one({ file: true }) : null
    case 'close':
      return st.folder ? one({ close: true }) : null
    case 'start':
      return st.filed && !st.printed ? one({ start: true }) : null
    case 'again':
      return st.printed ? one({ again: true }) : null
    case 'cool':
      return st.printed && !st.taken && st.cooled < TEMPS.length - 1 ? one({ cool: true }) : null
    case 'take':
      return st.printed && !st.taken ? one({ take: true }) : null
  }
  return null
}

// ---------- 列印前檢查(杯墊) ----------
export type Level = 'ok' | 'note' | 'bad'
export type Check = { key: 'flat' | 'size' | 'thick' | 'sides'; level: Level; title: string; message: string }

/** 杯墊直徑(mm)在這個範圍裡才放得穩杯子;熱床最大 80 mm */
export const COASTER_DIAMETER = [60, 80] as const
/** 杯墊厚度(mm):太薄會翹,太厚浪費 */
export const COASTER_THICK = [4, 6] as const
/** 邊數到這麼多就看起來接近圓 */
export const ROUND_SIDES = 12

export function checksOf(p: { sides: number; radius: number; height: number }): Check[] {
  const d = p.radius * 2
  const h = p.height
  const n = Math.round(p.sides)
  const [dMin] = COASTER_DIAMETER
  const [hMin, hMax] = COASTER_THICK
  return [
    { key: 'flat', level: 'ok', title: '✓ 底面是平的', message: '整個底面貼在平台上，不容易歪，最好印。' },
    d >= dMin
      ? { key: 'size', level: 'ok', title: '✓ 大小夠', message: `直徑 ${d} mm，放得下杯子。` }
      : { key: 'size', level: 'bad', title: '！ 有點小', message: `直徑只有 ${d} mm，杯子會放不穩。要 ${dMin} mm 以上。` },
    h < hMin
      ? { key: 'thick', level: 'bad', title: '！ 太薄', message: `${h} mm 很薄，印的時候容易翹起來、印不牢。` }
      : h > hMax
        ? { key: 'thick', level: 'note', title: '！ 有點厚', message: `${h} mm 會印比較久，也用掉比較多線材。` }
        : { key: 'thick', level: 'ok', title: '✓ 厚度剛好', message: `${h} mm 夠硬，又不浪費。` },
    n >= ROUND_SIDES
      ? { key: 'sides', level: 'ok', title: '✓ 夠圓了', message: `${n} 個邊，轉角很小，摸起來很順。` }
      : n <= 4
        ? { key: 'sides', level: 'note', title: '！ 轉角很尖', message: `只有 ${n} 個邊，角尖尖的，拿的時候會刮到手。` }
        : { key: 'sides', level: 'note', title: '！ 還看得到角', message: `${n} 個邊。邊數越多越圓，可以拉到 ${ROUND_SIDES} 以上。` },
  ]
}

export const hasBad = (checks: Check[]): boolean => checks.some((c) => c.level === 'bad')

/** 層數(模擬) */
export const layersOf = (p: { height: number }): number => Math.max(1, Math.round(p.height / LAYER_MM))

/** 列印時間(模擬,分鐘):體積越大越久 */
export function minutesOf(p: Parameters<typeof ringAt>[0]): number {
  const ring = ringAt(p, 0)
  let area = 0
  for (let i = 0; i < ring.length; i++) {
    const [x, y] = ring[i]
    const [nx, ny] = ring[(i + 1) % ring.length]
    area += x * ny - nx * y
  }
  return Math.max(5, Math.round((Math.abs(area / 2) * p.height * (p.scale || 1)) / 600) + 5)
}
