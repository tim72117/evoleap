import type { Step } from '../contract'

export interface Row {
  id: number
  text: string
}

export interface Parsed {
  props?: Record<string, unknown>
  propsErr?: string
  steps: { id: number; step: Step }[]
  stepErrs: Record<number, string>
  bad: boolean
}

const COMMON = new Set(['narration', 'chapter', 'lessonStep', 'ms', 'pause', 'selectable', 'focus', 'on', 'foreground', 'shot', 'transition'])
export const pretty = (v: unknown): string => JSON.stringify(v, null, 2)
export const fmt = (ms: number): string => `${(ms / 1000).toFixed(1)}s`
/** 演員有 kinds 時用它找(欄位順序不可靠),沒有才猜第一個非共通欄位 */
export const kindOfStep = (s: Step, kinds?: readonly string[]): string => kinds?.find((k) => k in s) ?? Object.keys(s).find((k) => !COMMON.has(k)) ?? '?'
export const errMsg = (e: unknown): string => (e instanceof Error ? e.message : String(e))

export function parseObj(text: string): { v?: Record<string, unknown>; err?: string } {
  try {
    const v = JSON.parse(text) as unknown
    if (!v || typeof v !== 'object' || Array.isArray(v)) return { err: '必須是 JSON 物件 { … }' }
    return { v: v as Record<string, unknown> }
  } catch (e) {
    return { err: `JSON 語法錯誤:${errMsg(e)}` }
  }
}
