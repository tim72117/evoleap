import { useEffect } from 'react'
import { useAuth } from '../auth/AuthContext'

// 告訴後端「這個帳號目前停在哪一課」,遠端 MCP 依它列工具(server/internal/api/mcplocation.go)。
// 只有登入、分頁看得到、而且這個帳號有有效的 MCP 授權時才回報,只送課程與課號(練習頁兩者是空字串);
// 離開、藏起分頁就清掉,後端超過 45 秒沒收到也會清掉。剛開啟、切回、點按時帶 active:多開分頁時以最後互動的那一頁為準。

const BEAT_MS = 15_000
/** 還沒授權時多久再問一次(切回分頁、視窗取得焦點時也會問) */
const ASK_MS = 60_000
const CLICK_MS = 3000

export function watchPresence(course: string, lesson: string): () => void {
  const page = Math.random().toString(36).slice(2, 12)
  let track = false
  let off = false // 這個站沒開遠端 MCP:不用再問
  let done = false
  let asked = 0
  let sent = 0
  const visible = (): boolean => document.visibilityState !== 'hidden'
  const post = async (body: Record<string, unknown>): Promise<void> => {
    try {
      const res = await fetch('/api/mcp/presence', { method: 'POST', credentials: 'same-origin', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ page, ...body }) })
      const data = (await res.json()) as { track?: boolean }
      if (!body.gone) track = res.ok && !!data.track
    } catch {
      // 回報失敗不影響上課
    }
  }
  const send = (active: boolean): void => {
    sent = Date.now()
    void post({ course, lesson, active })
  }
  const ask = async (): Promise<void> => {
    if (off || done || !visible()) return
    asked = Date.now()
    try {
      const res = await fetch('/api/mcp/presence', { credentials: 'same-origin' })
      if (!res.ok) return
      const data = (await res.json()) as { mcp?: boolean; track?: boolean }
      off = !data.mcp
      track = !!data.track
      if (track && !done && visible()) send(true)
    } catch {
      // 同上
    }
  }
  const gone = (): void => {
    if (track) void post({ gone: true })
  }
  const back = (): void => {
    if (!visible()) return gone()
    if (track) send(true)
    else void ask()
  }
  const click = (): void => {
    if (track && visible() && Date.now() - sent > CLICK_MS) send(true)
  }
  const timer = window.setInterval(() => {
    if (!visible()) return
    if (track) send(false)
    else if (Date.now() - asked >= ASK_MS) void ask()
  }, BEAT_MS)
  document.addEventListener('visibilitychange', back)
  window.addEventListener('focus', back)
  window.addEventListener('pagehide', gone)
  window.addEventListener('pointerdown', click, true)
  void ask()
  return () => {
    done = true
    window.clearInterval(timer)
    document.removeEventListener('visibilitychange', back)
    window.removeEventListener('focus', back)
    window.removeEventListener('pagehide', gone)
    window.removeEventListener('pointerdown', click, true)
    gone()
  }
}

export function LessonPresence({ course, lesson }: { course: string; lesson: string }) {
  const userId = useAuth().user?.id
  useEffect(() => (userId ? watchPresence(course, lesson) : undefined), [userId, course, lesson])
  return null
}
