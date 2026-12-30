// 編輯器的佈景純運算:某一步之前的佈景、改完合不合法、時間軸的分段。不碰 React 與 store。
import type { StageScript } from '../../../live/stage'
import { applyScenery, resolveScenery, type SceneryChange, type StageScenery } from '../../../live/sceneryModel'
import type { Step, TimelineBlock } from '../contract'
import { chaptersOf, type ChapterScene } from '../chaptersModel'

export const DEFAULT_CHANGE_MS = 800

type Rec = Record<string, unknown>

const baseOf = (script: StageScript): StageScenery | null => script.scenery ?? null

/** 第 index 步開始前的佈景(照步驟順序疊上去) */
export function stateBeforeStep(script: StageScript, index: number): StageScenery | null {
  let state = baseOf(script)
  for (const s of ((script.steps ?? []) as unknown as Step[]).slice(0, index)) if ('scenery' in s) state = applyScenery(state, s.scenery as SceneryChange)
  return state
}

const scenesOf = (script: StageScript): ChapterScene[] => (chaptersOf(script) ?? []).flatMap((c) => c.scenes)

/** 這個場景開始前的佈景 */
export function stateBeforeScene(script: StageScript, sceneId: string): StageScenery | null {
  let state = baseOf(script)
  for (const sc of scenesOf(script)) {
    if (sc.id === sceneId) break
    if ('scenery' in sc) state = applyScenery(state, sc.scenery as SceneryChange)
  }
  return state
}

/** 一景能不能用;可以回 null */
export function specProblem(spec: StageScenery | null): string | null {
  if (!spec) return null
  try {
    resolveScenery(spec)
    return null
  } catch (e) {
    return e instanceof Error ? e.message : String(e)
  }
}

/** 寫了 mid 的換景步驟:不佔時間,到下一步的中點才換 */
export const isMid = (step: object): boolean => 'scenery' in step && (step as Rec).mid === true

/** 主時間軸的 mid 寫得對不對(訊息同舞台載入) */
function midProblem(steps: Rec[]): string | null {
  for (const [i, s] of steps.entries()) {
    if (!('scenery' in s) || s.mid === undefined) continue
    if (typeof s.mid !== 'boolean') return `第 ${i + 1} 步:scenery 的 mid 只能是 true 或 false`
    if (s.mid && !steps.slice(i + 1).some((x) => !isMid(x))) return `第 ${i + 1} 步:scenery 的 mid 要接著下一步,不能是最後一步`
  }
  return null
}

/** 整份腳本的佈景(頂層 + 每個步驟/場景的換景)第一個不合法的地方;沒問題回 null */
export function scriptSceneryProblem(script: StageScript): string | null {
  const chaptered = chaptersOf(script) !== null
  const list: Rec[] = chaptered ? scenesOf(script) : ((script.steps ?? []) as unknown as Rec[])
  let state = baseOf(script)
  let problem = (chaptered ? null : midProblem(list)) ?? specProblem(state)
  for (let i = 0; !problem && i < list.length; i++) {
    if (!('scenery' in list[i]!)) continue
    state = applyScenery(state, list[i]!.scenery as SceneryChange)
    problem = specProblem(state)
    if (problem) problem = `${chaptered ? `場景「${String(list[i]!.id)}」` : `第 ${i + 1} 步`}:${problem}`
  }
  return problem
}

/** 在第 index 步前插入的換景步驟:原本沒佈景就換成公園,有的話切換白天/夜晚 */
export function newChange(prev: StageScenery | null): SceneryChange {
  if (!prev) return { set: 'park' }
  return { mood: prev.mood === 'night' ? 'day' : 'night' }
}
export const newChangeStep = (script: StageScript, index: number): Step => ({ scenery: newChange(stateBeforeStep(script, index)), ms: DEFAULT_CHANGE_MS })

export interface ScenerySegment {
  start: number
  end: number
  /** 淡入的長度(第一段的整片佈景是 0) */
  fade: number
  state: StageScenery | null
  /** 這一段是翻頁時直接換上的(start 是實際換景的時間) */
  mid?: true
  /** 造成這一段的換景區塊;null = 整片的佈景 */
  block: TimelineBlock | null
}

/** 時間軸的佈景列;整支影片沒有佈景也沒有換景回空陣列 */
export function scenerySegments(base: StageScenery | null, blocks: readonly TimelineBlock[], total: number): ScenerySegment[] {
  const changes = blocks.filter((b) => b.kind === 'scenery' && 'scenery' in b.step).sort((a, b) => a.start - b.start)
  if (!base && !changes.length) return []
  const out: ScenerySegment[] = [{ start: 0, end: total, fade: 0, state: base, block: null }]
  let state = base
  const ordered = [...blocks].sort((a, b) => a.start - b.start)
  for (const b of changes) {
    state = applyScenery(state, b.step.scenery as SceneryChange)
    // mid:舞台在下一個(不是 mid 的)步驟中點才換(stage.ts 的 cutAt)
    const next = isMid(b.step) ? ordered.slice(ordered.indexOf(b) + 1).find((x) => !isMid(x.step)) : undefined
    if (next) {
      const at = next.start + next.dur / 2
      out[out.length - 1]!.end = at
      out.push({ start: at, end: Math.max(total, at), fade: 0, state, mid: true, block: b })
      continue
    }
    out[out.length - 1]!.end = b.start
    // 展開後的示範步驟把淡化長度放在 fadeMs(見 demoTimeline.ts)
    const fade = typeof b.step.fadeMs === 'number' ? b.step.fadeMs : typeof b.step.ms === 'number' ? b.step.ms : DEFAULT_CHANGE_MS
    out.push({ start: b.start, end: Math.max(total, b.start), fade, state, block: b })
  }
  return out.filter((s) => s.end > s.start || s.block)
}
