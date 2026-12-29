import * as curvegraph from './curvegraph.ts'
import * as diagrams from './diagrams.ts'
import * as effects from './effects.ts'
import { describeAction } from './curves.ts'
import type { Sfx } from './effects.ts'
import { expandScene } from './expand.ts'
import * as render from './render.ts'
import type { Scene, SceneActor } from './types.ts'
export * from './types.ts'
export { BUILTIN } from './characters.ts'

export { characterSheetSvg, probeSvg, type Boxes } from './sheet.ts'
export { contract, metrics, ROLES } from './rig.ts'
export { matrixSvg } from './diagrams.ts'
export { expandScene } from './expand.ts'
export { characterOf } from './render.ts'
export { canonical, channelValue, curvesFromKeys, describeAction, easeAt, editAction, movingSpan, stagger, stiffHint, type ChannelEdit, type CurvesAction } from './curves.ts'
export { MOODS, SETS } from './sets.ts'
export { cameraAt, factor, project } from './depth.ts'
export { checkScene, formatIssues } from './check.ts'
export { mergeScenery, placeScenery, sceneryErrors } from './scenery.ts'

// 對外的入口都先展開具名位置
const ready = (s: Scene): Scene => expandScene(s).scene
export const frameSvg = (s: Scene, ms: number): string => render.frameSvg(ready(s), ms)
export const sheetSvg = (s: Scene, o?: render.SheetOpts): string => render.sheetSvg(ready(s), o)
export const sheetTimes = render.sheetTimes
export const previewHtml = (s: Scene, o?: Parameters<typeof render.previewHtml>[1]): string => render.previewHtml(ready(s), o && { ...o, compare: o.compare && ready(o.compare) })
export const solveActor = (s: Scene, a: SceneActor, ms: number) => {
  const scene = ready(s)
  return render.solveActor(scene, scene.actors.find((q) => q.id === a.id) ?? a, ms)
}
export const trailSvg = (s: Scene, o?: diagrams.SpanOpts): string => diagrams.trailSvg(ready(s), o)
export const speedSvg = (s: Scene, o?: diagrams.SpanOpts): string => diagrams.speedSvg(ready(s), o)
export const sfxEvents = (s: Scene): Sfx[] => effects.sfxEvents(ready(s))
export const graphSvg = (s: Scene, o?: curvegraph.GraphOpts): string => curvegraph.graphSvg(ready(s), o)
/** 文字版攝影表:每個角色每段 curves / keys 的通道 */
export function listChannels(s: Scene, actor?: string): string {
  const scene = ready(s)
  const actors = actor ? [curvegraph.graphActor(scene, actor)] : scene.actors
  return actors
    .flatMap((a) => (a.actions ?? []).flatMap((q, i) => (q.do === 'curves' || q.do === 'keys' ? [`${a.id} actions[${i}] ${q.do} @${q.at}ms\n${describeAction(render.characterOf(scene, a), q)}`] : [])))
    .join('\n') || '沒有 curves / keys 動作(用圖加 channels 可以看內建動作的實際曲線)'
}
