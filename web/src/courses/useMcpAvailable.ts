import { useEffect, useState } from 'react'

// 這個站有沒有開遠端 MCP(GET /api/mcp/status,不用登入)。Cloud Run 上沒開,課程清單就不標「MCP」。
// 整個頁面只問一次;讀不到當作沒開。
let asked: Promise<boolean> | null = null
const ask = (): Promise<boolean> =>
  (asked ??= fetch('/api/mcp/status', { credentials: 'same-origin' })
    .then((r) => (r.ok ? r.json() : { mcp: false }))
    .then((j: { mcp?: boolean }) => j.mcp === true)
    .catch(() => false))

export function useMcpAvailable(): boolean {
  const [on, setOn] = useState(false)
  useEffect(() => {
    let live = true
    void ask().then((v) => live && setOn(v))
    return () => {
      live = false
    }
  }, [])
  return on
}
