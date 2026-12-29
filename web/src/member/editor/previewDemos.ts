// 預覽用的 demo 展開:有 demo 的互動點,在「載入用的副本」上展開成主時間軸的一般步驟(和課程播放器、錄影工具同一套 flattenDemos)。
// 原腳本不改。這裡另外建立「展開後步驟 → 原步驟索引」的對照表,時間軸、錯誤訊息靠它對回真實腳本。
import type { StageScript } from '../../live/stage'
import { withDemoTimeline } from '../../studio/interactive/demoTimeline'
import type { DemoPlan } from '../../studio/interactive/demoEngine'
import { flattenDemos } from '../../studio/interactive/demoTimeline'
import { momentsOf } from '../../studio/interactive/scene'
import { normalizeScenes } from '../../studio/interactive/sceneNormalize'

export interface ExpandedCheckpoint {
  id: string
  title?: string
  /** 原腳本的步驟索引(0 起算) */
  step: number
  /** 展開後腳本的步驟索引(互動點那一步,長度 0) */
  expIndex: number
  plan: DemoPlan
}

export interface DemoExpansion {
  /** 播放用腳本(原腳本的副本,demo 已展開) */
  script: StageScript
  /** 展開後步驟索引 → 原腳本步驟索引;展開出來的假步驟是 -1 */
  origin: number[]
  checkpoints: ExpandedCheckpoint[]
  /** 原本寫在腳本頂層 scenes 的場景 id(場景軌標示用) */
  topScenes: Set<string>
  /** 章節格式:腳本沒有步驟可改,時間軸區塊一律唯讀 */
  chapters: boolean
}

export const hasDemo = (script: StageScript): boolean => (script.steps as unknown as { demo?: unknown }[]).some((x) => x && Array.isArray(x.demo))

/** 沒有 demo 的腳本回 null(行為完全不變) */
export function expandDemos(raw: StageScript, durations: Record<string, number> | undefined): DemoExpansion | null {
  // 頂層 scenes 先分配回步驟底下(沒有頂層時原樣回傳,已 normalize 過再 normalize 也不變);錯誤直接丟出,由載入端顯示
  const topScenes = new Set<string>()
  for (const sc of (raw as unknown as { scenes?: { id?: unknown }[] }).scenes ?? []) if (typeof sc?.id === 'string') topScenes.add(sc.id)
  const script = normalizeScenes(raw) as StageScript
  if (!hasDemo(script)) return null
  const moments = momentsOf(script)
  const { plans } = withDemoTimeline(script, moments, durations)
  if (!Object.keys(plans).length) return null
  const flat = flattenDemos(script, moments, durations)
  const origin: number[] = []
  const checkpoints: ExpandedCheckpoint[] = []
  script.steps.forEach((raw, i) => {
    const id = (raw as { id?: string }).id
    const plan = id ? plans[id] : undefined
    // 單獨展開這一步,得到它展開成幾步(沿用 flattenDemos 的規則,不重寫)
    const count = plan ? flattenDemos({ ...script, steps: [raw] }, moments, durations).steps.length : 1
    if (id && plan) checkpoints.push({ id, title: (raw as { checkpoint?: string }).checkpoint, step: i, expIndex: origin.length, plan })
    for (let k = 0; k < count; k++) origin.push(k === 0 ? i : -1)
  })
  if (origin.length !== flat.steps.length) throw new Error(`demo 展開的步數對不上(${origin.length} ≠ ${flat.steps.length})`)
  return { script: flat, origin, checkpoints, topScenes, chapters: 'chapters' in raw }
}

/** 把舞台錯誤訊息裡的「第 N 步」(展開後)換算回真實腳本的步號;換算不出來(展開出來的假步驟)就保持原樣並在前面註明「展開後」 */
export function remapErrorSteps(message: string, origin: number[]): string {
  let unmapped = false
  const text = message.replace(/第 (\d+) 步/g, (all, n: string) => {
    const o = origin[Number(n) - 1]
    if (o === undefined) return all
    if (o < 0) {
      unmapped = true
      return all
    }
    return `第 ${o + 1} 步`
  })
  return unmapped ? `展開後:${text}` : text
}
