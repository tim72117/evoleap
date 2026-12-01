// 腳本播放中的操作(3D 列印課):虛擬滑鼠移到按鈕上點一下,畫面才開始變。
// 學員自己點的回應由舞台略過滑鼠那一段(local 從 TAP_AT 起算),不會變慢。
import { kit } from '../../kit'
import type { ActorView, CursorPlan } from '../../types'

export const TAP_AT = 750

export const tapPlan = (target: string | null): CursorPlan | null => (target ? { moves: [{ at: 150, target }], clickAt: TAP_AT } : null)

/** 滑鼠還沒點下去:照舊的狀態畫;點下去之後,動作的進度從那一刻起算 */
export function tapped<St>(view: ActorView<St>, tap: boolean): ActorView<St> {
  const ev = view.ev
  if (!ev || !tap) return view
  if (ev.local < TAP_AT) return { state: view.prev, prev: view.prev, ev: null }
  const local = ev.local - TAP_AT
  const dur = Math.max(1, ev.dur - TAP_AT)
  return { ...view, ev: { ...ev, local, dur, p: kit.clamp(local / dur) } }
}
