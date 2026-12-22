// 異動紀錄的比對:前後兩版腳本的差異(場景、角色定義、步驟數)。
import type { StageScript } from '../../live/stage'
import type { ChangeLogItem } from './contract'
import { describeChange, diffScenes } from './sceneDiff'

/** 所有步驟的 define 內容簽章(角色定義有沒有變) */
export const defineSig = (sc: StageScript): string => JSON.stringify((sc.steps ?? []).map((st) => (st && typeof st === 'object' ? (st as Record<string, unknown>).define ?? null : null)))

/** 角色(define)依名稱彙整所有步驟的 define */
const defineMap = (sc: StageScript): Map<string, string> => {
  const m = new Map<string, string>()
  for (const st of sc.steps ?? []) {
    const d = st && typeof st === 'object' ? (st as Record<string, unknown>).define : null
    if (d && typeof d === 'object') for (const [k, v] of Object.entries(d as Record<string, unknown>)) m.set(k, JSON.stringify(v))
  }
  return m
}

export function diffAll(prev: StageScript, next: StageScript): ChangeLogItem[] {
  const items: ChangeLogItem[] = []
  for (const c of diffScenes(prev, next)) items.push({ kind: 'scene', op: c.kind, text: describeChange(c) })
  const a = defineMap(prev)
  const b = defineMap(next)
  for (const [k, v] of b) {
    if (!a.has(k)) items.push({ kind: 'character', op: 'added', text: `新增角色 ${k}` })
    else if (a.get(k) !== v) items.push({ kind: 'character', op: 'changed', text: `修改角色 ${k} 的部件` })
  }
  for (const k of a.keys()) if (!b.has(k)) items.push({ kind: 'character', op: 'removed', text: `刪除角色 ${k}` })
  const n0 = prev.steps?.length ?? 0
  const n1 = next.steps?.length ?? 0
  if (n0 !== n1) items.push({ kind: 'steps', op: n1 > n0 ? 'added' : 'removed', text: `步驟數 ${n0} → ${n1}` })
  return items
}
