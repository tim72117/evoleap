// 獨立工具的「停靠」:浮動面板飛到基底的展示區、長成那個大小,放開時再飛回來。
// 全部是純函式:矩形怎麼算、動畫走到哪一格(只看狀態與這一步的進度,不靠計時器),renderAt 隨時可以 seek。
export interface Rect { x: number; y: number; w: number; h: number }

/** 停靠、放開的動畫預設時間(毫秒);動作可用 ms 改 */
export const DOCK_MS = 700

const inOutCubic = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

/**
 * 展示區矩形(座標都是外框 wrap 的左上角起算的版面像素)。
 * area:展示區原本的範圍(flat 舞台是 .fs-safe,含 maxWidth、inset、右側工具列預留;非 flat 是基底 host;窄畫面是整個基底區);
 * reserveRight:右側還要讓給工具列的寬(flat 的安全區已經讓過就給 0)。結果夾在 wrap 裡面,至少 1px。
 */
export function dockRect(wrap: Rect, area: Rect, reserveRight = 0): Rect {
  const x = Math.max(wrap.x, area.x)
  const y = Math.max(wrap.y, area.y)
  const right = Math.min(wrap.x + wrap.w, area.x + area.w - Math.max(0, reserveRight))
  const bottom = Math.min(wrap.y + wrap.h, area.y + area.h)
  return { x, y, w: Math.max(1, right - x), h: Math.max(1, bottom - y) }
}

/** 兩個矩形之間走到 d(0 = a,1 = b):位置與寬高一起過渡 */
export function lerpRect(a: Rect, b: Rect, d: number): Rect {
  const m = (u: number, v: number): number => u + (v - u) * d
  return { x: m(a.x, b.x), y: m(a.y, b.y), w: m(a.w, b.w), h: m(a.h, b.h) }
}

/** 面板內字級的倍數:停靠後面板變大,字跟著放大(寬高各自的比例取小的,版面才不會爆);d 是目前停靠的程度 */
export function dockFontScale(from: Rect, to: Rect, d: number): number {
  const k = Math.min(to.w / Math.max(1, from.w), to.h / Math.max(1, from.h))
  return 1 + (k - 1) * d
}

/** 停靠程度(0 = 浮動、1 = 停靠在展示區):不在動畫那一步就是目標值;動畫那一步依 local(這一步已經過的毫秒)算,放開的方向反過來 */
export function dockProgress(docked: boolean, anim: { ms: number; animate: boolean } | null, local: number | null, reduced = false): number {
  const target = docked ? 1 : 0
  if (!anim || !anim.animate || local === null || reduced) return target
  const p = inOutCubic(Math.min(1, Math.max(0, local / Math.max(1, anim.ms))))
  return docked ? p : 1 - p
}
