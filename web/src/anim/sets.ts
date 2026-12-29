// 內建場景組:資料在 data/sets/*.json。專案自己的場景放 web/art/anim/sets/。
import classroom from './data/sets/classroom.json' with { type: 'json' }
import park from './data/sets/park.json' with { type: 'json' }
import type { Mood, SetDef } from './types.ts'

export const SETS: Record<string, SetDef> = { park: park as unknown as SetDef, classroom: classroom as unknown as SetDef }

/** 色調:tint 是各色版的倍率;場景組可用 moods 覆蓋 */
export const MOODS: Record<string, Mood> = {
  day: {},
  dusk: { sky: '#f7b98b', tint: [1, 0.84, 0.72] },
  night: { sky: '#24345c', tint: [0.5, 0.58, 0.82] },
}
