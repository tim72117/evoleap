// 時間軸共用常數與型別。
export const LABEL_W = 170
export const H_RULER = 24
export const H_CHAPTER = 20
export const H_SCENE = 22
export const H_NARR = 28
export const H_ROW = 30
export const SNAP_PX = 8
export const MIN_DUR = 100
export const PULSE_MS = 8000

export type MenuItem = { label: string; onClick?: () => void; danger?: boolean; disabled?: boolean; sep?: boolean }
export type MenuState = { x: number; y: number; items: MenuItem[] } | null
export type Drag = { type: 'resize'; id: string; dur: number } | { type: 'move'; id: string; dx: number; line: number | null } | null

/** 輸入框中不處理快捷鍵 */
export function inTextField(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null
  return !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)
}
