// 把場景裡的具名位置換成座標。渲染、檢查、音效之前都先過這一步;已經展開的場景再展開一次不會變。
import { SETS } from './sets.ts'
import type { Scene, SetDef } from './types.ts'

export const setDef = (s: Scene): SetDef | undefined => (typeof s.set === 'string' ? (s.sets?.[s.set] ?? SETS[s.set]) : s.set)

export function expandScene(scene: Scene): { scene: Scene; errors: string[] } {
  const anchors = setDef(scene)?.anchors ?? {}
  const errors: string[] = []
  const find = (name: string): { x: number; depth: number } | undefined => {
    const a = anchors[name]
    if (!a) errors.push(`沒有位置「${name}」(有:${Object.keys(anchors).join('、') || '這個場景沒有具名位置'})`)
    return a
  }
  const actors = (scene.actors ?? []).map((actor) => {
    let next = actor
    if (actor.start !== undefined) {
      const a = find(actor.start)
      if (a) next = { ...next, x: a.x + (actor.offset ?? 0), depth: a.depth, start: undefined }
    }
    if (next.actions?.some((q) => q.do === 'walk' && q.to !== undefined)) {
      next = {
        ...next,
        actions: next.actions.map((q) => {
          if (q.do !== 'walk' || q.to === undefined) return q
          const a = find(q.to)
          return a ? { ...q, toX: a.x + (q.offset ?? 0), toDepth: a.depth, to: undefined } : q
        }),
      }
    }
    return next
  })
  return { scene: { ...scene, actors }, errors }
}
