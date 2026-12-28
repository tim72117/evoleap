// 演員表(腳本 cast)異動比對(純函式):MCP 新增/修改演員時,時間軸對應的圖層列閃爍。
import type { StageScript } from '../../live/stage'

export interface CastDiff {
  /** 新增或內容改變的演員代號(要閃爍) */
  changed: string[]
  /** 新增的代號(changed 的子集) */
  added: string[]
  /** 被刪除的代號(不閃,供異動紀錄) */
  removed: string[]
}

/** 鍵排序後再序列化:鍵順序不同視為相同 */
function stable(v: unknown): string {
  return JSON.stringify(v ?? null, (_k, val) => {
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      const o = val as Record<string, unknown>
      return Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]]))
    }
    return val
  })
}

function castOf(s: StageScript | null | undefined): Record<string, unknown> {
  const c = (s as unknown as { cast?: unknown } | null | undefined)?.cast
  return c && typeof c === 'object' && !Array.isArray(c) ? (c as Record<string, unknown>) : {}
}

export function diffCast(prev: StageScript | null | undefined, next: StageScript | null | undefined): CastDiff {
  const a = castOf(prev)
  const b = castOf(next)
  const out: CastDiff = { changed: [], added: [], removed: [] }
  for (const id of Object.keys(b)) {
    if (!(id in a)) {
      out.added.push(id)
      out.changed.push(id)
    } else if (stable(a[id]) !== stable(b[id])) out.changed.push(id)
  }
  for (const id of Object.keys(a)) if (!(id in b)) out.removed.push(id)
  return out
}
