// 場景組清單與改名、封存、設為官方(後端:server/internal/api/scenerysets.go)。內容本身由 live/sceneryRegistry 讀。
import { useCallback, useEffect, useState } from 'react'
import { rememberTitles } from './sceneryNames'

export interface SetItem {
  id: string
  title: string
  description: string
  visibility: 'official' | 'private'
  latestVersion: number
  mine: boolean
}

let cache: SetItem[] | null = null

async function call(path: string, init?: RequestInit): Promise<unknown> {
  let res: Response
  try {
    res = await fetch(path, { credentials: 'same-origin', ...init })
  } catch {
    throw new Error('連不上後端')
  }
  const body = (await res.json().catch(() => null)) as { message?: string } | null
  if (!res.ok) throw new Error(body?.message || `後端回 ${res.status}`)
  return body
}

/** 清單:先給上次的,背景重讀;error 有值時 sets 可能是舊的 */
export function useSceneryList() {
  const [sets, setSets] = useState<SetItem[] | null>(cache)
  const [error, setError] = useState('')
  const reload = useCallback(async () => {
    setError('')
    try {
      const body = (await call('/api/scenery-sets')) as { sets?: SetItem[] } | null
      if (!Array.isArray(body?.sets)) throw new Error('回應不是場景組清單')
      cache = body.sets
      rememberTitles(cache)
      setSets(cache)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [])
  useEffect(() => void reload(), [reload])
  return { sets, error, reload }
}

export const patchSet = (id: string, body: { title?: string; archived?: true; visibility?: 'official' }): Promise<unknown> =>
  call(`/api/scenery-sets/${encodeURIComponent(id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
