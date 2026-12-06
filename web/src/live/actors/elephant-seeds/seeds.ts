// 大象種子搬運的狀態與規則(純函式)。位置是橫向的比例座標(0–1),0 在左邊的母樹林,1 在右邊的空地。
// 數字與時間都是示意,不是實測:大象吃了果子,種子在肚子裡跟著走一段路,隔一陣子才隨糞便落地。
import type { ScriptStep } from '../../types'

export type Tree = { id: string; name: string; x: number; color: string }
/** 三種結果實的樹,都長在左邊;右邊是沒有樹的空地 */
export const TREES: readonly Tree[] = [
  { id: 'a', name: '野芒果', x: 0.24, color: '#e8a21a' },
  { id: 'b', name: '榕樹', x: 0.38, color: '#c2410c' },
  { id: 'c', name: '大果樹', x: 0.52, color: '#7c3aed' },
]
export const TREE_IDS = TREES.map((t) => t.id)
export const GAP_FROM = 0.62
/** 肚子最多裝幾種子 */
export const GUT_MAX = 6

export const KINDS = ['eat', 'walk', 'dung', 'grow', 'again'] as const
export type Kind = (typeof KINDS)[number]
export type Step = { eat?: string; walk?: number; dung?: boolean; grow?: boolean; again?: boolean; ms?: number }
export type Seed = { tree: string; x: number; sprout: boolean }
export type SeedState = {
  /** 大象的位置 */
  x: number
  /** 肚子裡的種子(吃了哪棵樹的果子) */
  gut: string[]
  /** 落在地上的種子,從哪棵樹來、落在哪裡 */
  seeds: Seed[]
  /** 目前走了多遠(累計,畫面上用) */
  walked: number
  note: '' | 'eat' | 'full' | 'dung' | 'none' | 'grow'
}

export const initState = (): SeedState => ({ x: 0.14, gut: [], seeds: [], walked: 0, note: '' })

const treeOf = (id: unknown): Tree => {
  const t = TREES.find((x) => x.id === id)
  if (!t) throw new Error(`沒有叫「${String(id)}」的樹(可用 ${TREE_IDS.join('、')})`)
  return t
}

export function applyStep(st: SeedState, kind: Kind, step: Step): SeedState {
  switch (kind) {
    case 'eat': {
      const t = treeOf(step.eat)
      if (st.gut.length >= GUT_MAX) return { ...st, x: t.x - 0.1, walked: st.walked + Math.abs(st.x - t.x + 0.1), note: 'full' }
      const at = t.x - 0.1
      return { ...st, x: at, walked: st.walked + Math.abs(st.x - at), gut: [...st.gut, t.id], note: 'eat' }
    }
    case 'walk': {
      const x = Number(step.walk)
      if (!(x >= 0 && x <= 1)) throw new Error(`walk 要是 0 到 1 的位置,現在是 ${String(step.walk)}`)
      return { ...st, x, walked: st.walked + Math.abs(st.x - x), note: '' }
    }
    case 'dung': {
      if (!st.gut.length) return { ...st, note: 'none' }
      // 種子隨糞便落在大象身後(它還在往前走),彼此稍微錯開
      const seeds = st.gut.map((tree, i) => ({ tree, x: Math.min(1, Math.max(0, st.x - 0.12 + ((i % 3) - 1) * 0.035)), sprout: false }))
      return { ...st, gut: [], seeds: [...st.seeds, ...seeds], note: 'dung' }
    }
    case 'grow':
      if (!st.seeds.length) throw new Error('地上還沒有種子可以發芽')
      return { ...st, seeds: st.seeds.map((s) => ({ ...s, sprout: true })), note: 'grow' }
    case 'again':
      return initState()
  }
}

/** 落在空地(離母樹林夠遠)的種子 */
export const farSeeds = (st: SeedState): Seed[] => st.seeds.filter((s) => s.x >= GAP_FROM)

/** 學員把種子帶到空地了嗎(最遠一顆離它的母樹多遠,0–1) */
export function reach(st: SeedState): number {
  return st.seeds.reduce((m, s) => Math.max(m, s.x - treeOf(s.tree).x), 0)
}

export function messageOf(st: SeedState): string {
  switch (st.note) {
    case 'eat':
      return `吃了果子，肚子裡有 ${st.gut.length} 顆種子。種子要跟著走一段路`
    case 'full':
      return '肚子裝滿了，先帶著走一段路吧'
    case 'dung':
      return farSeeds(st).length ? '種子隨糞便落在遠方的空地，這裡原本沒有樹' : '種子落在母樹旁邊，離母樹很近，樹苗會擠在一起'
    case 'none':
      return '肚子裡沒有種子。先去吃一些果子'
    case 'grow':
      return farSeeds(st).length ? '空地上長出新的樹苗：大象把森林帶到了遠方' : '樹苗都擠在母樹旁邊，森林沒有擴大'
    default:
      return st.gut.length ? '往右走到空地，再讓種子落地' : '點樹吃果子，或點地面讓大象走過去'
  }
}

/** 學員做了 target 這個操作時要演的步驟;不能做回傳 null。target:tree:<id>、ground:<0–100>、dung、grow、again */
export function pressSteps(st: SeedState, target: string): ScriptStep[] | null {
  const one = (step: Step) => [step as ScriptStep]
  const [what, arg] = target.split(':')
  switch (what) {
    case 'tree':
      return TREE_IDS.includes(arg) ? one({ eat: arg }) : null
    case 'ground': {
      const x = Number(arg) / 100
      return x >= 0 && x <= 1 ? one({ walk: x }) : null
    }
    case 'dung':
      return one({ dung: true })
    case 'grow':
      return st.seeds.some((s) => !s.sprout) ? one({ grow: true }) : null
    case 'again':
      return one({ again: true })
  }
  return null
}
