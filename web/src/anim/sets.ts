// 內建場景組:資料在 data/sets/*.json。專案自己的場景放 web/art/anim/sets/。
// 舞台執行期不從這裡拿內容(向後端要,見 live/sceneryRegistry.ts);這裡給離線工具、種子產生器、不接後端的示範頁與測試用。
import boboHome from './data/sets/bobo-home.json' with { type: 'json' }
import boboPark from './data/sets/bobo-park.json' with { type: 'json' }
import classroom from './data/sets/classroom.json' with { type: 'json' }
import park from './data/sets/park.json' with { type: 'json' }
import type { SetDef } from './types.ts'

export { forAspect, forMood, MOODS, swayOf } from './setHelpers.ts'

export const SETS: Record<string, SetDef> = { park: park as unknown as SetDef, classroom: classroom as unknown as SetDef, 'bobo-park': boboPark as unknown as SetDef, 'bobo-home': boboHome as unknown as SetDef }
