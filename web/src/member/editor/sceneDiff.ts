// 場景大綱與場景異動比對(純函式)。場景寫在有 demo 的互動點上:scenes[] 的 from/to 是 demo[] 項目 id,範圍含頭尾。
import type { StageScript } from '../../live/stage'
import type { SceneChange } from './contract'

type Rec = Record<string, unknown>

export interface OutlineScene {
  id: string
  title: string
  from: string
  to: string
  interact: boolean
  /** 範圍內的 demo 項目數;範圍無效是 0 */
  demoCount: number
  invalid: boolean
}
export interface OutlineCheckpoint {
  /** 第幾步(1 起算) */
  step: number
  /** 互動點 id,沒有是空字串 */
  checkpoint: string
  title: string
  scenes: OutlineScene[]
}

const arr = (v: unknown): Rec[] => (Array.isArray(v) ? (v.filter((x) => x && typeof x === 'object') as Rec[]) : [])
const str = (v: unknown): string => (typeof v === 'string' ? v : '')

/** 場景高亮用的 key */
export const sceneKey = (checkpoint: string, step: number, sceneId: string): string => `${checkpoint || step}/${sceneId}`

/** 範圍內的 demo 項目;範圍無效回 null */
function rangeItems(demo: Rec[], sc: Rec): Rec[] | null {
  const a = demo.findIndex((d) => d.id === sc.from)
  const b = demo.findIndex((d) => d.id === sc.to)
  if (a < 0 || b < 0 || a > b) return null
  return demo.slice(a, b + 1)
}

export function sceneOutline(script: StageScript | null | undefined): OutlineCheckpoint[] {
  const out: OutlineCheckpoint[] = []
  arr(script?.steps).forEach((st, i) => {
    const demo = arr(st.demo)
    const scenes = arr(st.scenes)
    if (!demo.length && !scenes.length) return
    out.push({
      step: i + 1,
      checkpoint: str(st.id),
      title: str(st.checkpoint),
      scenes: scenes.map((sc) => {
        const items = rangeItems(demo, sc)
        return {
          id: str(sc.id),
          title: str(sc.title),
          from: str(sc.from),
          to: str(sc.to),
          interact: sc.interact === true,
          demoCount: items ? items.length : 0,
          invalid: !items,
        }
      }),
    })
  })
  return out
}

const j = (v: unknown): string => JSON.stringify(v ?? null)
const FIELD_NAMES: Record<string, string> = { title: '標題', from: '起點', to: '終點', interact: '互動', initial: '開場(initial)', trigger: '觸發按鈕' }

interface Snap {
  checkpoint: string
  step: number
  id: string
  scene: Rec
  items: Rec[] | null
}
function snapshot(script: StageScript | null | undefined): Map<string, Snap> {
  const m = new Map<string, Snap>()
  arr(script?.steps).forEach((st, i) => {
    const demo = arr(st.demo)
    const checkpoint = str(st.id)
    for (const sc of arr(st.scenes)) {
      const id = str(sc.id)
      m.set(sceneKey(checkpoint, i + 1, id), { checkpoint, step: i + 1, id, scene: sc, items: rangeItems(demo, sc) })
    }
  })
  return m
}

/** 比對兩版腳本的場景(設定與範圍內的 demo 項目內容) */
export function diffScenes(prev: StageScript | null | undefined, next: StageScript | null | undefined): SceneChange[] {
  const a = snapshot(prev)
  const b = snapshot(next)
  // 互動點有 id 時用 id 配對;沒 id 用步號,步序變動會被當成刪除+新增(限制)
  const out: SceneChange[] = []
  for (const [k, n] of b) {
    const p = a.get(k)
    const title = str(n.scene.title) || undefined
    if (!p) {
      out.push({ checkpoint: n.checkpoint, step: n.step, scene: n.id, kind: 'added', fields: [], title })
      continue
    }
    const fields: string[] = []
    for (const f of new Set([...Object.keys(p.scene), ...Object.keys(n.scene)])) {
      if (f === 'id') continue
      if (j(p.scene[f]) !== j(n.scene[f])) fields.push(FIELD_NAMES[f] ?? f)
    }
    const pc = p.items?.length ?? 0
    const nc = n.items?.length ?? 0
    if (pc !== nc) fields.push(`demo 項目數 ${pc}→${nc}`)
    if (p.items && n.items && j(p.items) !== j(n.items)) fields.push('demo 內容')
    if (fields.length) out.push({ checkpoint: n.checkpoint, step: n.step, scene: n.id, kind: 'changed', fields, title })
  }
  for (const [k, p] of a) {
    if (!b.has(k)) out.push({ checkpoint: p.checkpoint, step: p.step, scene: p.id, kind: 'removed', fields: [], title: str(p.scene.title) || undefined })
  }
  return out
}

/** 一則變動的人話描述(不含來源) */
export function describeChange(c: SceneChange): string {
  const where = `互動點 ${c.checkpoint || `第 ${c.step} 步`}`
  if (c.kind === 'added') return `新增場景 ${c.scene}(${where})`
  if (c.kind === 'removed') return `刪除場景 ${c.scene}(${where})`
  return `修改場景 ${c.scene}:${c.fields.join('、')}`
}
