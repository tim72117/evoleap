// 編輯器和後端即時腳本的連線:SSE 訂閱(收新版本、截圖、操控指令)+ 存檔(PUT 整份腳本)。
// 和 /studio/live-script、MCP 共用同一份文件,API 見 server/internal/api/livescript.go。
import type { StageScript } from '../../live/stage'
import { LIVE_EVENTS } from '../../live/liveScript'
import type { LiveCaptureReq, LiveControl } from './contract'
import type { EditorStore } from './editorStore'

type Incoming = {
  version: number
  script: StageScript
  assets?: Record<string, { title?: string; html: string; css?: string; js?: string }>
  capture?: LiveCaptureReq
  control?: LiveControl
}

/** 開始訂閱;回傳取消函式。分頁隱藏時斷線,回來再連(後端看有沒有人連著,決定 MCP 讀不讀得到)。 */
export function connectLiveDoc(store: EditorStore): () => void {
  let es: EventSource | null = null
  const connect = () => {
    if (es || document.visibilityState === 'hidden') return
    store.set({ conn: 'connecting' })
    es = new EventSource(LIVE_EVENTS)
    es.onopen = () => store.set({ conn: 'open' })
    es.onerror = () => store.set({ conn: 'retrying' })
    es.addEventListener('script', (ev) => {
      let s: Incoming
      try {
        s = JSON.parse((ev as MessageEvent<string>).data) as Incoming
      } catch {
        return
      }
      if (s.capture) return void store.handlers.capture?.(s.capture)
      if (s.control) return store.handlers.control?.(s.control)
      if (typeof s.version !== 'number' || !s.script) return
      const cur = store.get()
      if (cur.version === s.version && JSON.stringify(cur.script) === JSON.stringify(s.script)) return
      store.receiveScript(s.version, s.script, s.assets ?? {})
    })
  }
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') {
      es?.close()
      es = null
    } else connect()
  }
  document.addEventListener('visibilitychange', onVisibility)
  connect()
  return () => {
    document.removeEventListener('visibilitychange', onVisibility)
    es?.close()
    es = null
  }
}

/** 把整份腳本存回後端(失敗丟出後端的錯誤訊息) */
export async function commitScript(script: StageScript): Promise<void> {
  const res = await fetch('/api/live-script', {
    method: 'PUT',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ script }),
  })
  if (!res.ok) {
    let msg = `存檔失敗(${res.status})`
    try {
      const j = (await res.json()) as { message?: string }
      if (j.message) msg = j.message
    } catch {
      // 保持預設訊息
    }
    throw new Error(msg)
  }
}
