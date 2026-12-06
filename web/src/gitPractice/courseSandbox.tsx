import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { loginHref } from '../auth/paths'
import { MCP_ICON } from '../courses/mcpLessons'
import { remoteNote, stateAfter } from '../live/actors/fc2-git/actor'
import type { Stage } from '../live/stage'
import type { ScriptStep } from '../live/types'
import { useCopy } from '../site/useCopy'
import styles from './courseSandbox.module.css'
import { operatorText, useOperator, type Operator } from './useOperator'

// 課程裡的 Git 互動區接上自己的練習場(server/internal/api/gitsandbox.go 的場景,例如 launch-0.3):
// 登入的會員、而且這個網站有開遠端 MCP 時,互動區在畫面上就用 SSE 連著(後端才讓他的 AI 工具操作),
// 點按送到後端,畫面只照後端的狀態演;其他情況(訪客、正式站沒開 MCP、連不上)維持只在瀏覽器裡的點按練習。
// 舞台起始狀態是腳本裡演員的 props,後端的起始狀態要相同;之後的步驟用舞台的 react 接上去,不重新載入。

type Snapshot = { version: number; run: number; props: Record<string, unknown>; steps: Record<string, unknown>[]; history: string[]; operator?: Operator }
type Conn = 'off' | 'connecting' | 'live' | 'retrying' | 'failed'

/** 這個網站的遠端 MCP 有沒有開(Cloud Run、非本機網址回 404/403);有開回傳要填的網址 */
export async function remoteMcpUrl(): Promise<string | null> {
  try {
    const res = await fetch('/.well-known/oauth-protected-resource/mcp', { headers: { Accept: 'application/json' } })
    const data = res.ok ? ((await res.json()) as { resource?: unknown }) : null
    return typeof data?.resource === 'string' ? `${window.location.origin}/mcp` : null
  } catch {
    return null
  }
}

const sorted = (v: unknown): string =>
  JSON.stringify(v, (_, x: unknown) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b))) : x))
/** 後端的起始狀態和腳本裡的演員一樣,步驟才接得上 */
export const sameStart = (server: Record<string, unknown>, script: Record<string, unknown>): boolean =>
  // 瀏覽器練習場的起始狀態是 Console 裡原有的訊息
  ('console' in server ? ['console'] : ['commits', 'work', 'ignore']).every((k) => sorted(server[k] ?? []) === sorted(script[k] ?? []))

/** 畫面上演過 shown 這些步驟,收到 next:接著演哪幾步;reset 表示要回到起始狀態重來 */
export function stepsToPlay(shown: { run: number; keys: string[] } | null, next: { run: number; steps: unknown[] }): { reset: boolean; steps: unknown[]; keys: string[] } {
  const keys = next.steps.map((s) => JSON.stringify(s))
  const extended = !!shown && shown.run === next.run && shown.keys.every((k, i) => keys[i] === k)
  return { reset: !extended, steps: next.steps.slice(extended ? shown.keys.length : 0), keys }
}

const opOf = (step: Record<string, unknown>): Record<string, unknown> | null => {
  if (typeof step.commit === 'string') return { op: 'commit', message: step.commit }
  const op = ['add', 'unstage', 'ignore', 'unignore', 'drop'].find((k) => typeof step[k] === 'string')
  return op ? { op, path: step[op] } : null
}

type Options = {
  /** 後端的場景;undefined 表示這個互動區不接後端 */
  scene: string | undefined
  /** 載入好的舞台;換舞台會重新連線、從頭套用 */
  stage: Stage | null
  /** 腳本裡這位演員的 props */
  props: Record<string, unknown>
  /** 把步驟接在舞台目前的狀態上;reset 時先回到起始狀態 */
  show: (steps: ScriptStep[], how: { reset: boolean; animate: boolean }) => void
  /** 面板上的那一行說明 */
  say: (text: string, bad: boolean) => void
  /** 第一次連上 */
  onLive: () => void
}

export function useCourseSandbox(options: Options): { press: (steps: ScriptStep[]) => boolean; run: (step: ScriptStep) => boolean; live: boolean; bar: ReactNode } {
  const { scene, stage } = options
  const { user } = useAuth()
  const userId = user?.id
  const latest = useRef(options)
  latest.current = options
  const [mcpUrl, setMcpUrl] = useState<string | null>(null)
  const [conn, setConn] = useState<Conn>('off')
  const connRef = useRef<Conn>('off')
  const shown = useRef<{ run: number; keys: string[]; version: number; steps: unknown[] } | null>(null)
  /** 自己點按、還沒收到回應的數量:這段時間的更新不是別處來的 */
  const pending = useRef(0)
  const { name: operator, see } = useOperator()

  const become = (c: Conn): void => {
    connRef.current = c
    setConn(c)
  }

  useEffect(() => {
    if (!scene) return
    let cancelled = false
    void remoteMcpUrl().then((url) => !cancelled && setMcpUrl(url))
    return () => {
      cancelled = true
    }
  }, [scene])

  const apply = useCallback((snap: Snapshot) => {
    const prev = shown.current
    if (prev && snap.version < prev.version) return
    see(snap.operator)
    const { show, say, props } = latest.current
    const next = stepsToPlay(prev, snap)
    if (!next.reset && !next.steps.length) return
    show(next.steps as ScriptStep[], { reset: next.reset, animate: !next.reset && document.visibilityState === 'visible' })
    shown.current = { run: snap.run, keys: next.keys, version: snap.version, steps: snap.steps }
    if (prev && !next.reset && !pending.current) {
      const note = remoteNote(stateAfter(props, prev.steps), stateAfter(props, snap.steps), snap.history.at(-1) ?? '')
      say(note.text, note.bad)
    }
  }, [see])

  const enabled = !!scene && !!userId && !!mcpUrl && !!stage
  useEffect(() => {
    if (!enabled) return
    let es: EventSource | null = null
    const close = (): void => {
      es?.close()
      es = null
      shown.current = null
      see(undefined)
      become('off')
    }
    const connect = (): void => {
      if (es || document.visibilityState === 'hidden') return
      become('connecting')
      const source = new EventSource(`/api/git-sandbox/events?scene=${encodeURIComponent(scene!)}`)
      es = source
      source.addEventListener('state', (ev) => {
        const snap = JSON.parse((ev as MessageEvent<string>).data) as Snapshot
        // 重新連上時(含伺服器重啟)一律照後端的狀態重來
        if (connRef.current !== 'live') shown.current = null
        try {
          if (!sameStart(snap.props, latest.current.props)) throw new Error('起始狀態不同')
          apply(snap)
        } catch (e) {
          console.error('git 練習場的狀態演不出來', e)
          source.close()
          become('failed')
          return
        }
        if (connRef.current !== 'live') {
          become('live')
          latest.current.onLive()
        }
      })
      source.onerror = () => {
        // CLOSED 是伺服器拒絕(不會再試);其他是斷線、重試中
        if (source.readyState === EventSource.CLOSED) become('failed')
        else if (connRef.current === 'live' || connRef.current === 'retrying') become('retrying')
      }
    }
    const onVisibility = (): void => (document.visibilityState === 'hidden' ? close() : connect())
    document.addEventListener('visibilitychange', onVisibility)
    connect()
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      close()
    }
  }, [enabled, scene, userId, stage, apply, see])

  const post = async (body: Record<string, unknown>, silent = false): Promise<void> => {
    pending.current++
    try {
      const res = await fetch(`/api/git-sandbox/ops?scene=${encodeURIComponent(scene!)}`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = (await res.json().catch(() => ({}))) as Snapshot & { message?: string }
      if (!res.ok) throw new Error(data.message ?? '操作沒有成功,請再試一次')
      // 離開或斷線後才回來的回應不套用,重新連上時照後端的狀態演
      if (connRef.current === 'live') apply(data)
    } catch (e) {
      if (!silent) latest.current.say(e instanceof TypeError ? '連不到伺服器,這次操作沒有送出' : e instanceof Error ? e.message : String(e), true)
    } finally {
      pending.current--
    }
  }

  /** 送出的操作排隊,一個回來才送下一個 */
  const queue = useRef<Promise<void>>(Promise.resolve())
  const send = (step: ScriptStep, silent: boolean): void => {
    const body = opOf(step as Record<string, unknown>)
    if (body) queue.current = queue.current.then(() => (connRef.current === 'live' ? post(body, silent) : undefined))
  }

  /** 腳本示範的一步:接著後端時送出去(做不到就算了,不打擾學員),回傳 true;沒接後端回 false */
  const run = (step: ScriptStep): boolean => {
    if (connRef.current !== 'live' && connRef.current !== 'retrying') return false
    send(step, true)
    return true
  }

  const press = (steps: ScriptStep[]): boolean => {
    if (connRef.current === 'retrying') {
      latest.current.say('連線中斷,重新連線中,請稍後再點一次', true)
      return true
    }
    if (connRef.current !== 'live') return false
    for (const step of steps) send(step, false)
    return true
  }

  const reset = (): void => {
    void post({ op: 'reset' }).then(() => latest.current.say('已重置成一開始的檔案', false))
  }

  return {
    press,
    run,
    live: conn === 'live' || conn === 'retrying',
    bar: scene && mcpUrl ? <Bar url={mcpUrl} email={user?.email} conn={conn} operator={conn === 'live' ? operator : null} onReset={reset} /> : null,
  }
}

const CONN_TEXT: Record<Conn, string> = { off: '連線中…', connecting: '連線中…', live: '已連線', retrying: '連線中斷,重新連線中…', failed: '連不上練習場,這裡先用點按練習' }

/** 膠囊裡的 MCP 圖示(插頭) */
function McpIcon() {
  return (
    <svg className={styles.mcp} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={MCP_ICON} />
    </svg>
  )
}

function Bar({ url, email, conn, operator, onReset }: { url: string; email: string | undefined; conn: Conn; operator: string | null; onReset: () => void }) {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const { state, copy } = useCopy()
  const command = `claude mcp add --transport http evoleap ${url}`
  if (!email)
    return (
      <div className={styles.bar} data-testid="git-link">
        <Link className={styles.login} to={loginHref(pathname)}>
          <McpIcon />
          登入後也可以用你的 Claude 操作
        </Link>
      </div>
    )
  return (
    <div className={styles.bar} data-testid="git-link">
      <span className={styles.status} role="status">
        <i className={conn === 'live' ? styles.on : styles.dot} aria-hidden="true" />
        {CONN_TEXT[conn]}
        {conn === 'live' && <b>{email}</b>}
      </span>
      <span role="status" className={operator === null ? undefined : styles.operator}>
        {operator !== null && operatorText(operator)}
      </span>
      {conn !== 'failed' && (
        <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          <McpIcon />
          也可以用你的 Claude 操作 {open ? '▴' : '▾'}
        </button>
      )}
      {conn === 'live' && (
        <button type="button" onClick={onReset}>
          重置
        </button>
      )}
      {open && (
        <div className={styles.how}>
          <ol>
            <li>
              在終端機執行,幫 Claude Code 加上連接器:
              <code>{command}</code>
              <button type="button" onClick={() => copy(command)} aria-live="polite">
                {state === 'copied' ? '已複製' : state === 'failed' ? '複製失敗' : '複製'}
              </button>
            </li>
            <li>
              在 Claude Code 輸入 <kbd>/mcp</kbd>,選 evoleap 授權,用 {email} 登入並按「同意」。
            </li>
            <li>停在這個互動區,跟 Claude 說:「先看 current_lesson,再用 Git 練習場看 git status,只把該存的檔 commit。」</li>
          </ol>
          <p>其他支援遠端 MCP(HTTP)的工具,網址填 {url}。claude.ai 網頁版連不到這個網址。</p>
          <p>Git 工具只在停在這裡(或 Git 練習頁)時出現;Claude 的清單沒跟著更新時,輸入 /mcp 重新連線。</p>
          <p>同時開著多個課程或練習分頁時,以最後開啟、切回或點按的那一頁為準。</p>
        </div>
      )}
    </div>
  )
}
