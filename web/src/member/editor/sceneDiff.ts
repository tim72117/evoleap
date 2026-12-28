// 場景大綱與場景異動比對(純函式)。場景有兩種存放位置:腳本頂層 scenes[](通用),或有 demo 的互動點底下 steps[].scenes[](舊格式);
// from/to 都是 demo[] 項目 id,範圍含頭尾。讀取前先 normalizeScenes 把頂層場景分配回步驟底下,並記住哪些原本是頂層。
import type { StageScript } from '../../live/stage'
import { normalizeScenes } from '../../studio/interactive/sceneNormalize'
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
  /** 存放位置:top = 腳本頂層 scenes;checkpoint = 互動點底下 */
  location: SceneLocation
  /** 場景實際歸屬的互動點(頂層場景由 from 所在的步驟決定) */
  step: number
  checkpoint: string
}
export type SceneLocation = 'top' | 'checkpoint'
export const locationLabel = (l: SceneLocation | undefined): string => (l === 'top' ? '頂層' : '互動點底下')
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
export const sceneKey = (checkpoint: string, step: number, sceneId: string, top = false): string => (top ? `top/${sceneId}` : `${checkpoint || step}/${sceneId}`)

interface Normalized {
  script: StageScript | null
  /** 原本寫在頂層的場景 id */
  topIds: Set<string>
  /** normalize 失敗的訊息(此時 script 是 null,視為無場景) */
  error?: string
}
function normalized(script: StageScript | null | undefined): Normalized {
  const topIds = new Set<string>()
  if (!script) return { script: null, topIds }
  for (const sc of arr((script as unknown as Rec).scenes)) topIds.add(str(sc.id))
  try {
    return { script: normalizeScenes(script) as StageScript, topIds }
  } catch (e) {
    return { script: null, topIds: new Set(), error: e instanceof Error ? e.message : String(e) }
  }
}

/** 範圍內的 demo 項目;範圍無效回 null */
function rangeItems(demo: Rec[], sc: Rec): Rec[] | null {
  const a = demo.findIndex((d) => d.id === sc.from)
  const b = demo.findIndex((d) => d.id === sc.to)
  if (a < 0 || b < 0 || a > b) return null
  return demo.slice(a, b + 1)
}

export interface SceneOutline {
  /** 互動點底下的場景(舊格式) */
  checkpoints: OutlineCheckpoint[]
  /** 腳本頂層場景(通用格式),依步驟順序 */
  top: OutlineScene[]
  /** 場景設定有誤(normalize 丟錯)時的訊息 */
  error?: string
}

export function sceneOutline(script: StageScript | null | undefined): SceneOutline {
  const { script: sc0, topIds, error } = normalized(script)
  const checkpoints: OutlineCheckpoint[] = []
  const top: OutlineScene[] = []
  arr(sc0?.steps).forEach((st, i) => {
    const demo = arr(st.demo)
    const scenes = arr(st.scenes)
    const mk = (sc: Rec): OutlineScene => {
      const items = rangeItems(demo, sc)
      return {
        id: str(sc.id),
        title: str(sc.title),
        from: str(sc.from),
        to: str(sc.to),
        interact: sc.interact === true,
        demoCount: items ? items.length : 0,
        invalid: !items,
        location: topIds.has(str(sc.id)) ? 'top' : 'checkpoint',
        step: i + 1,
        checkpoint: str(st.id),
      }
    }
    const all = scenes.map(mk)
    top.push(...all.filter((x) => x.location === 'top'))
    const own = all.filter((x) => x.location === 'checkpoint')
    // 只有頂層場景的互動點不重複列在互動點群組
    if (!demo.length && !own.length) return
    if (!own.length && all.length) return
    checkpoints.push({ step: i + 1, checkpoint: str(st.id), title: str(st.checkpoint), scenes: own })
  })
  return { checkpoints, top, error }
}

const j = (v: unknown): string => JSON.stringify(v ?? null)
const FIELD_NAMES: Record<string, string> = { title: '標題', from: '起點', to: '終點', interact: '互動', initial: '開場(initial)', trigger: '觸發按鈕' }

interface Snap {
  checkpoint: string
  step: number
  id: string
  scene: Rec
  items: Rec[] | null
  top: boolean
}
function snapshot(n: Normalized): Map<string, Snap> {
  const m = new Map<string, Snap>()
  arr(n.script?.steps).forEach((st, i) => {
    const demo = arr(st.demo)
    const checkpoint = str(st.id)
    for (const sc of arr(st.scenes)) {
      const id = str(sc.id)
      const top = n.topIds.has(id)
      m.set(sceneKey(checkpoint, i + 1, id, top), { checkpoint, step: i + 1, id, scene: sc, items: rangeItems(demo, sc), top })
    }
  })
  return m
}

/** 比對兩版腳本的場景(設定與範圍內的 demo 項目內容) */
export function diffScenes(prev: StageScript | null | undefined, next: StageScript | null | undefined): SceneChange[] {
  const na = normalized(prev)
  const nb = normalized(next)
  // 任一版場景設定有誤:無法可靠比對,不報異動(錯誤由場景面板顯示)
  if (na.error || nb.error) return []
  const a = snapshot(na)
  const b = snapshot(nb)
  // 互動點有 id 時用 id 配對;沒 id 用步號,步序變動會被當成刪除+新增(限制)
  const out: SceneChange[] = []
  for (const [k, n] of b) {
    const p = a.get(k)
    const title = str(n.scene.title) || undefined
    if (!p) {
      out.push({ checkpoint: n.checkpoint, step: n.step, scene: n.id, kind: 'added', fields: [], title, location: n.top ? 'top' : 'checkpoint' })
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
    if (fields.length) out.push({ checkpoint: n.checkpoint, step: n.step, scene: n.id, kind: 'changed', fields, title, location: n.top ? 'top' : 'checkpoint' })
  }
  for (const [k, p] of a) {
    if (!b.has(k)) out.push({ checkpoint: p.checkpoint, step: p.step, scene: p.id, kind: 'removed', fields: [], title: str(p.scene.title) || undefined, location: p.top ? 'top' : 'checkpoint' })
  }
  return out
}

/** 一則變動的人話描述(不含來源) */
export function describeChange(c: SceneChange): string {
  const where = c.location === 'top' ? '腳本頂層' : `互動點 ${c.checkpoint || `第 ${c.step} 步`}`
  if (c.kind === 'added') return `新增場景 ${c.scene}(${where})`
  if (c.kind === 'removed') return `刪除場景 ${c.scene}(${where})`
  return `修改場景 ${c.scene}:${c.fields.join('、')}`
}
