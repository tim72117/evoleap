// 把舞台排好的時間表(stage.steps、narrations、chapters)整理成時間軸要畫的資料。純函式。
import type { Stage, StageScript } from '../../live/stage'
import type { SceneBlock, Step, TimelineBlock, TimelineData } from './contract'
import type { DemoExpansion } from './previewDemos'

const SKIP = new Set(['narration', 'chapter', 'ms', 'pause', 'on', 'focus', 'lessonStep', 'selectable', 'foreground', 'shot', 'transition'])

/** 區塊上的短標籤:動作種類 + 第一個有意義的值 */
export function blockLabel(kind: string, step: Step): string {
  const v = step[kind]
  if (typeof v === 'string') return `${kind}:${v.length > 14 ? v.slice(0, 14) + '…' : v}`
  if (typeof v === 'number') return `${kind} ${v}`
  const other = Object.keys(step).find((k) => !SKIP.has(k) && k !== kind)
  if (other && typeof step[other] === 'string') return `${kind}:${String(step[other]).slice(0, 14)}`
  return kind
}

/** script 是實際載入舞台的腳本(有 demo 時是展開後的副本);expansion 提供對照表,讓區塊索引對回原腳本 */
export function deriveTimeline(script: StageScript, stage: Stage, expansion?: DemoExpansion | null): TimelineData {
  const steps = script.steps as unknown as Step[]
  const used = new Set<number>()
  const blocks: TimelineBlock[] = stage.steps.map((e, i) => {
    // 舞台載入時可能複製過步驟:先比參照,再比內容,依序認領還沒對應過的索引
    let idx = steps.findIndex((s, j) => !used.has(j) && s === e.step)
    if (idx < 0) idx = steps.findIndex((s, j) => !used.has(j) && JSON.stringify(s) === JSON.stringify(e.step))
    if (idx >= 0) used.add(idx)
    return { id: `${idx >= 0 ? idx : `x${i}`}:${e.kind}`, index: idx, kind: e.kind, actor: e.actor, start: e.start, dur: e.dur, label: blockLabel(e.kind, e.step as Step), step: e.step as Step }
  })
  const scenes: SceneBlock[] = []
  const chapters = stage.chapters.map((c) => ({ at: c.at, label: c.label }))
  let outBlocks = blocks
  if (expansion) {
    // 每個互動點在影片上的起點 = 它那一步(長度 0)的區塊起點
    const startOf = new Map<number, number>()
    for (const b of blocks) if (b.index >= 0 && !startOf.has(b.index)) startOf.set(b.index, b.start)
    const ranges = expansion.checkpoints.flatMap((cp) => {
      const at = startOf.get(cp.expIndex)
      return at === undefined ? [] : [{ cp, at }]
    })
    for (const { cp, at } of ranges) {
      for (const sc of cp.plan.scenes ?? []) {
        scenes.push({ checkpoint: cp.id, step: cp.step + 1, id: sc.id, title: sc.title, start: at + sc.from, end: at + sc.to, interact: sc.interact || undefined })
        if (sc.title) chapters.push({ at: at + sc.from, label: sc.title })
      }
    }
    scenes.sort((a, b) => a.start - b.start)
    chapters.sort((a, b) => a.at - b.at)
    outBlocks = blocks.map((b) => {
      const orig = b.index >= 0 ? expansion.origin[b.index] : -1
      const inRange = ranges.find(({ cp, at }) => b.start >= at && b.start < at + cp.plan.total && b.index !== cp.expIndex)
      let label = b.label
      if (inRange) {
        const rel = b.start - inRange.at
        let item = 0
        inRange.cp.plan.starts.forEach((st, i) => {
          if (st <= rel) item = i
        })
        label = `${inRange.cp.id} › ${inRange.cp.plan.items[item]?.id ?? item + 1} · ${b.label}`
      }
      if (orig === b.index && label === b.label) return b
      // 展開出來的假步驟:索引 -1(唯讀),id 不能和真實步驟撞
      return { ...b, index: orig ?? -1, id: orig !== undefined && orig >= 0 ? `${orig}:${b.kind}` : `d${b.start}:${b.kind}:${b.actor ?? ''}`, label }
    })
  }
  return {
    blocks: outBlocks,
    narrations: stage.narrations.map((n) => ({ start: n.at, text: n.text })),
    chapters,
    scenes,
    cast: Object.entries(script.cast ?? {}).map(([id, c]) => ({ id, actor: c.actor, place: c.place, hidden: c.hidden })),
  }
}
