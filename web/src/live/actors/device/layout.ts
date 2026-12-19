// device 的純計算:依容器寬度挑裝置、props 驗證(單元測試見 actor.test.ts)
export type DeviceKind = 'mac' | 'ipad' | 'iphone'
export type DeviceMode = 'auto' | DeviceKind
export const DEVICE_KINDS: readonly DeviceKind[] = ['mac', 'ipad', 'iphone']
export const DEVICE_MODES: readonly DeviceMode[] = ['auto', ...DEVICE_KINDS]

/** 容器寬度(px,不含縮放)小於等於 iphone 就是 iPhone,小於等於 ipad 就是 iPad,再寬是 Mac */
export interface Breakpoints {
  iphone: number
  ipad: number
}
export const DEFAULT_BREAKPOINTS: Breakpoints = { iphone: 600, ipad: 1024 }

/** 合併預設值並檢查:兩個都要是正數,而且 iphone < ipad */
export function normalizeBreakpoints(input: unknown): Breakpoints {
  if (input === undefined) return DEFAULT_BREAKPOINTS
  if (typeof input !== 'object' || !input || Array.isArray(input)) throw new Error('device:breakpoints 要寫成 { iphone, ipad }')
  const b = { ...DEFAULT_BREAKPOINTS, ...(input as Partial<Breakpoints>) }
  for (const k of ['iphone', 'ipad'] as const) if (typeof b[k] !== 'number' || !Number.isFinite(b[k]) || b[k] <= 0) throw new Error(`device:breakpoints.${k} 要是大於 0 的數字`)
  if (b.iphone >= b.ipad) throw new Error('device:breakpoints.iphone 要小於 breakpoints.ipad')
  return b
}

/** 依模式與容器寬度決定現在要畫哪種裝置;固定模式不看寬度 */
export function pickDevice(width: number, mode: DeviceMode, bp: Breakpoints = DEFAULT_BREAKPOINTS): DeviceKind {
  if (mode !== 'auto') return mode
  if (width <= bp.iphone) return 'iphone'
  if (width <= bp.ipad) return 'ipad'
  return 'mac'
}
