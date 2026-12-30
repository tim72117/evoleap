// 場景組的共用小工具(不帶任何場景組資料):舞台執行期從這裡拿,場景組內容改由後端提供(live/sceneryRegistry.ts);
// 離線工具(anim、canvas)照舊用 sets.ts(帶內建 JSON)。
import type { Aspect, Mood } from './types.ts'

/** 圖層、景物裡只給某個方向的(寫了 aspect)挑掉另一個方向的 */
export const forAspect = <T extends { aspect?: Aspect }>(list: readonly T[] | undefined, aspect: Aspect): T[] => (list ?? []).filter((x) => !x.aspect || x.aspect === aspect)

/** 圖層裡寫了 moods 的,只留目前色調的 */
export const forMood = <T extends { moods?: string[] }>(list: readonly T[], mood: string): T[] => list.filter((x) => !x.moods || x.moods.includes(mood))
/** 鐘擺類圖層在 ms 時的旋轉(SVG transform 片段);沒有 sway 是空字串 */
export const swayOf = (sway: { x: number; y: number; angle: number; period: number } | undefined, ms: number): string =>
  sway ? ` rotate(${Math.round(sway.angle * Math.sin((ms / sway.period) * Math.PI * 2) * 100) / 100} ${sway.x} ${sway.y})` : ''

/** 色調:tint 是各色版的倍率;場景組可用 moods 覆蓋 */
export const MOODS: Record<string, Mood> = {
  day: {},
  dusk: { sky: '#f7b98b', tint: [1, 0.84, 0.72] },
  night: { sky: '#24345c', tint: [0.5, 0.58, 0.82] },
}
