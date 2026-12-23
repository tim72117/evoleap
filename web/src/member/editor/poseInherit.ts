// 這一步之前,同一個 3D 演員累積下來的姿態(pose 表單灰字顯示的「沿用值」)。純函式。
import { applyPose, initPose, type Pose, type PoseStep } from '../../live/actors/object-3d/pose'
import type { Step } from './contract'

/** actorOf(i) 回第 i 步是哪個演員代號演的(舞台排好的結果);不合格的步驟略過(它的錯由載入結果提示) */
export function inheritedPose(steps: readonly Step[], index: number, actor: string | undefined, actorOf: (i: number) => string | undefined): Pose {
  let pose = initPose()
  for (let i = 0; i < index; i++) {
    const st = steps[i]
    if (!st || !('pose' in st) || actorOf(i) !== actor) continue
    try {
      pose = applyPose(pose, st as unknown as PoseStep)
    } catch {
      // 略過
    }
  }
  return pose
}
