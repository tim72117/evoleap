import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { mcpAuthApi, type McpConnection } from '../auth/mcpApi'
import { GIT_PRACTICE_PATH, loginHref } from '../auth/paths'
import { mountShell, type Shell } from '../live/shell'
import '../live/shell.css'
import { createStage, type Stage, type StageScript } from '../live/stage'
import { SiteLayout } from '../site/SiteLayout'
import { LessonPresence } from './LessonPresence'
import { operatorText, useOperator, type Operator } from './useOperator'
import styles from './GitPracticePage.module.css'

// Git 練習場(/practice/git,要登入):使用者在自己的 AI 工具裡透過 MCP 模擬操作 git,這一頁訂閱推播,
// 用舞台演員 fc2-git 演出每個操作。狀態與規則都在後端(server/internal/api/gitsandbox.go),這一頁只負責演,
// 另外顯示接法步驟與已授權的連線(server/internal/api/oauth.go)。

type Snapshot = {
  version: number
  /** 重置次數:變了就從頭演 */
  run: number
  props: Record<string, unknown>
  steps: Record<string, unknown>[]
  history: string[]
  status: string
  /** 剛呼叫工具的 AI 軟體 */
  operator?: Operator
}

type Conn = 'connecting' | 'open' | 'retrying'
const CONN_LABEL: Record<Conn, string> = { connecting: '連線中…', open: '已連線', retrying: '連線中斷，重新連線中…' }

const scriptOf = (s: Snapshot) => ({ title: 'Git 練習場（模擬）', cast: { git: { actor: 'fc2-git', props: s.props } }, steps: s.steps }) as unknown as StageScript

export function GitPracticePage() {
  const { status, user } = useAuth()
  return (
    <SiteLayout title="Git 練習場" narrow>
      <h1>Git 練習場（模擬）</h1>
      <p className={styles.lead}>
        在你自己的 AI 工具裡用說的操作 git，這裡即時演出。全部是<strong>模擬</strong>：不會碰你電腦上的任何檔案，也不會執行真的 git。
      </p>
      {status === 'loading' ? (
        <p>讀取中…</p>
      ) : user ? (
        // 換帳號時整塊重來:重新訂閱、重新讀連線清單
        <Practice key={user.id} email={user.email} />
      ) : (
        <p>
          <Link to={loginHref(GIT_PRACTICE_PATH)}>登入或註冊</Link>後就能用自己的練習場。
        </p>
      )}
    </SiteLayout>
  )
}

function Practice({ email }: { email: string }) {
  const mcpUrl = `${window.location.origin}/mcp`
  return (
    <>
      <LessonPresence course="" lesson="" />
      <p className={styles.account}>
        目前帳號：<strong>{email}</strong>
      </p>
      <h2>接上你的 AI 工具</h2>
      <ol className={styles.setup}>
        <li>
          在 AI 工具新增一個<strong>遠端 MCP（HTTP）</strong>連接器，名稱自訂，網址填：
          <code className={styles.url}>{mcpUrl}</code>
        </li>
        <li>第一次使用時工具會打開瀏覽器：用上面這個帳號登入，按「同意」。</li>
        <li>讓這一頁開著、看得到，跟 AI 說：「用 Git 練習場，帶我新增一個檔案然後 commit。」</li>
        <li>Git 工具只在停在這一頁（或課程裡的 Git 互動區）時出現；AI 工具的清單沒跟著更新時，重新連線這個連接器（Claude Code：<code>/mcp</code>）。</li>
      </ol>
      <p className={styles.hint}>
        目前是本機版：AI 工具要和這個網站在同一台電腦上。claude.ai 網頁版與雲端連接器連不到本機網址。
      </p>
      <Sandbox />
      <Connections />
    </>
  )
}

function Sandbox() {
  const boxRef = useRef<HTMLDivElement>(null)
  const [conn, setConn] = useState<Conn>('connecting')
  const [snap, setSnap] = useState<Snapshot | null>(null)
  const [error, setError] = useState('')
  const { name: operator, see } = useOperator()

  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    const stageEl = document.createElement('div')
    const stage: Stage = createStage(stageEl)
    const vp: Shell = mountShell(box, { stage: stageEl, title: 'Git 練習場（模擬）', globalKeys: false })
    let disposed = false
    let busy = false
    let pending: Snapshot | null = null
    // 舞台上目前演到哪裡:第幾輪、幾步、整份腳本
    let shown: { run: number; steps: number; key: string } | null = null
    let duration = 0
    let settleTimer = 0

    // 停在最新狀態。播放器在頁面被蓋住時會自己暫停(背景頁的動畫也不跑),不補這一步就停在半路
    const settle = () => {
      window.clearTimeout(settleTimer)
      if (disposed || !duration || vp.time >= duration) return
      vp.pause()
      vp.seek(duration)
      stage.renderAt(duration)
    }

    const apply = async (s: Snapshot) => {
      if (busy) {
        pending = s
        return
      }
      busy = true
      try {
        const script = scriptOf(s)
        const key = JSON.stringify([s.run, script])
        // 內容沒變(例如改了被忽略的檔案、重新連線):不用重新載入,只確認有停在最新狀態
        if (shown?.key !== key) {
          window.clearTimeout(settleTimer)
          duration = await stage.load(script, { cursor: false })
          if (disposed) return
          vp.update({ duration, renderAt: (ms) => stage.renderAt(ms), chapters: [], stops: [] })
          // 只播新增的步驟;剛打開頁面或看不到畫面時直接停在最後;重置回到開頭
          const visible = document.visibilityState === 'visible'
          const from = visible && shown && shown.run === s.run && s.steps.length > shown.steps ? stage.steps[shown.steps] : null
          vp.pause()
          vp.seek(from ? from.start : shown && shown.run !== s.run && !s.steps.length ? 0 : duration)
          stage.renderAt(vp.time)
          if (from) {
            vp.play()
            // 保底:播放該結束時還沒到最後(被暫停、動畫被瀏覽器停掉)就直接跳到最後
            settleTimer = window.setTimeout(settle, duration - from.start + 1500)
          }
          shown = { run: s.run, steps: s.steps.length, key }
        } else if (!vp.playing && s.steps.length) {
          settle()
        }
        setError('')
      } catch (e) {
        if (!disposed) setError(e instanceof Error ? e.message : String(e))
      } finally {
        busy = false
        const next = pending
        pending = null
        if (next && !disposed) void apply(next)
      }
    }

    // 只在切到這一頁時連線:後端看有沒有連線,決定這個帳號的 AI 工具能不能操作練習場
    let es: EventSource | null = null
    const connect = () => {
      if (es || document.visibilityState === 'hidden') return
      setConn('connecting')
      es = new EventSource('/api/git-sandbox/events')
      es.onopen = () => setConn('open')
      es.onerror = () => setConn('retrying')
      es.addEventListener('state', (ev) => {
        const s = JSON.parse((ev as MessageEvent<string>).data) as Snapshot
        setSnap(s)
        see(s.operator)
        void apply(s)
      })
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        es?.close()
        es = null
        see(undefined)
      } else {
        settle()
        connect()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    connect()
    return () => {
      disposed = true
      window.clearTimeout(settleTimer)
      document.removeEventListener('visibilitychange', onVisibility)
      es?.close()
      vp.destroy()
    }
  }, [see])

  return (
    <>
      <div className={styles.status} role="status">
        <span className={`${styles.dot} ${styles[conn]}`} aria-hidden="true" />
        <span>{CONN_LABEL[conn]}</span>
        <span>模擬</span>
        {operator !== null && <strong>{operatorText(operator)}</strong>}
      </div>
      {error && (
        <p className={styles.error} role="alert">
          畫面載入失敗：{error}
        </p>
      )}
      <div ref={boxRef} className={styles.box} />
      {snap && (
        <div className={styles.panels}>
          <section>
            <h3>操作紀錄</h3>
            <pre>{snap.history.join('\n') || '還沒有操作'}</pre>
          </section>
          <section>
            <h3>git status（模擬）</h3>
            <pre>{snap.status}</pre>
          </section>
        </div>
      )}
    </>
  )
}

const when = (iso: string) => new Date(iso).toLocaleString('zh-TW', { dateStyle: 'medium', timeStyle: 'short' })

function Connections() {
  const [list, setList] = useState<McpConnection[] | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    mcpAuthApi
      .connections()
      .then((l) => {
        setList(l)
        setError('')
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : '讀不到連線清單'))
  }, [])

  // 在別的分頁按完同意、切回來就會更新
  useEffect(() => {
    load()
    window.addEventListener('focus', load)
    return () => window.removeEventListener('focus', load)
  }, [load])

  const revoke = (id: string) => {
    mcpAuthApi
      .revoke(id)
      .then(load)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : '撤銷失敗'))
  }

  return (
    <section>
      <h2>已授權的連線</h2>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {list && !list.length && <p className={styles.hint}>還沒有任何工具取得授權。</p>}
      {!!list?.length && (
        <ul className={styles.connections}>
          {list.map((c) => (
            <li key={c.id}>
              <span>
                <strong>{c.name}</strong>（工具自報的名稱）
                <small>
                  授權於 {when(c.createdAt)}・最後使用 {when(c.lastUsedAt)}
                </small>
              </span>
              <button type="button" onClick={() => revoke(c.id)}>
                撤銷
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
