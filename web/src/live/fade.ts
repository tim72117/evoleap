// 排位(layout.place)造成的退場/進場淡出淡入(舞台通用):只由時間軸的 layout 步驟與 ms 決定,拖進度條、暫停停在中途結果都一樣。
// show／hide 步驟本來就有淡入淡出;這裡只管 layout 讓演員出現或消失。位置與大小直接是最終版位。
import { DEFAULT_LAYOUT, mergeLayout, type LayoutSpec } from './stageLayout'

export const FADE_MS = 300

export interface Fade { dir: 'in' | 'out'; p: number }

/** 一次版面改動:age 是改完到現在的毫秒;first = 開場第一格(不算換場)。依套用順序排 */
export interface LayoutChange { set: LayoutSpec; age: number; first?: boolean }

/** 正在淡入/淡出的演員 → 不透明度 p。shownByDefault:沒有排位指定 show 時這位演員看不看得到 */
export function fadesAt(changes: readonly LayoutChange[], shownByDefault: Readonly<Record<string, boolean>>): Record<string, Fade> {
  let state = { ...DEFAULT_LAYOUT }
  const shown = { ...shownByDefault }
  const changed: Record<string, { age: number; on: boolean }> = {}
  for (const c of changes) {
    state = mergeLayout(state, c.set)
    for (const id of Object.keys(shown)) {
      const on = state.place[id]?.show ?? shownByDefault[id]
      if (on === shown[id]) continue
      shown[id] = on
      if (!c.first) changed[id] = { age: c.age, on }
    }
  }
  const out: Record<string, Fade> = {}
  for (const [id, c] of Object.entries(changed)) {
    const k = c.age / FADE_MS
    if (k < 1) out[id] = { dir: c.on ? 'in' : 'out', p: c.on ? k : 1 - k }
  }
  return out
}
