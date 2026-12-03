import { useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { useMcpAvailable } from './useMcpAvailable'

// 播放器控制列的 MCP 圖示狀態:
//   off  這個站沒開遠端 MCP(不顯示圖示)
//   idle 有開,但這個帳號還沒授權(或沒登入)
//   on   這個帳號有有效的 MCP 授權(GET /api/mcp/presence 的 track)
// 「on」是帳號已授權,不代表 AI 軟體此刻正開著;登入後每 30 秒與切回分頁時重新問。
export type McpLink = 'off' | 'idle' | 'on'

const POLL_MS = 30_000

export function useMcpLink(): McpLink {
  const available = useMcpAvailable()
  const userId = useAuth().user?.id
  const [track, setTrack] = useState(false)
  useEffect(() => {
    if (!available || !userId) {
      setTrack(false)
      return
    }
    let live = true
    const ask = (): void => {
      if (document.visibilityState === 'hidden') return
      void fetch('/api/mcp/presence', { credentials: 'same-origin' })
        .then((r) => (r.ok ? (r.json() as Promise<{ track?: boolean }>) : { track: false }))
        .then((j) => live && setTrack(!!j.track))
        .catch(() => {})
    }
    ask()
    const timer = window.setInterval(ask, POLL_MS)
    document.addEventListener('visibilitychange', ask)
    return () => {
      live = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', ask)
    }
  }, [available, userId])
  if (!available) return 'off'
  return track ? 'on' : 'idle'
}
