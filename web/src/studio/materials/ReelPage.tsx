import { useCallback, useEffect, useState } from 'react'
import { ProposalLayout } from '../proposal/ProposalLayout'
import ui from '../proposal/proposal.module.css'
import styles from './ReelPage.module.css'
import type { ReelJob, ReelSource } from './reelTypes'

// 錄 Reel:貼宣傳片預覽網址或腳本路徑,由本機開發站(web/viteReelRecorder.ts)跑 record-live 錄成直式 mp4。
// 只有在這台電腦用 localhost 開的開發站能用。

type Output = { name: string; bytes: number; mtime: number; srt: string | null }
type State = { job: ReelJob | null; files: Output[] }

const API = '/__studio/reel'
const fileUrl = (name: string, download = false) => `${API}/file/${encodeURIComponent(name)}${download ? '?download=1' : ''}`
const STATUS = { running: '錄製中…', done: '完成', error: '失敗' }

/** 讀回應的 JSON;不是 JSON(例如正式站回的網頁、沒權限的 404)就說明只能在哪裡用 */
async function call(init?: RequestInit): Promise<unknown> {
  const res = await fetch(API, init)
  const body = (await res.json().catch(() => null)) as { error?: string } | null
  if (!res.ok || !body) throw new Error(body?.error ?? '連不到錄製服務:只能在本機開發站(http://localhost:5190,以管理員登入)使用')
  return body
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e))

export function ReelPage() {
  const [input, setInput] = useState('')
  const [source, setSource] = useState<ReelSource>('local')
  const [state, setState] = useState<State | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  const refresh = useCallback(async () => {
    try {
      setState((await call()) as State)
      setLoadError(null)
    } catch (e) {
      setLoadError(message(e))
    }
  }, [])

  const job = state?.job ?? null
  const running = job?.status === 'running'

  useEffect(() => {
    void refresh()
  }, [refresh])
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => void refresh(), 1000)
    return () => clearInterval(timer)
  }, [running, refresh])

  const record = async () => {
    setError(null)
    setSending(true)
    try {
      await call({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ input, source }) })
      await refresh()
    } catch (e) {
      setError(message(e))
    } finally {
      setSending(false)
    }
  }

  const seconds = job ? Math.round(((job.endedAt ?? Date.now()) - job.startedAt) / 1000) : 0

  return (
    <ProposalLayout title="錄 Reel" footer="研發基地 · 只在本機開發站可用；成品在 web/recordings/promo/（不進版控）">
      <h1>錄 Reel</h1>
      <p className={ui.lead}>把宣傳片腳本錄成直式 1080×1920 的 mp4 與 srt 字幕。腳本有旁白語音才會有聲音。</p>

      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault()
          void record()
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="宣傳片預覽網址，或 tech-news/檔名.json"
          aria-label="宣傳片預覽網址或腳本路徑"
          data-testid="reel-input"
        />
        <div className={styles.row}>
          <label>
            腳本來源{' '}
            <select value={source} onChange={(e) => setSource(e.target.value as ReelSource)} data-testid="reel-source">
              <option value="local">本機資料庫</option>
              <option value="prod">正式機（evoleap.io）</option>
            </select>
          </label>
          <button type="submit" className={ui.btn} disabled={running || sending} data-testid="reel-record">
            {running ? '錄製中…' : '錄製'}
          </button>
        </div>
      </form>

      {error && <p role="alert" className={styles.error}>{error}</p>}
      {loadError && <p role="alert" className={styles.error}>{loadError}</p>}

      {job && (
        <section className={ui.card} data-testid="reel-job">
          <div className={ui['card-head']}>
            <div className={ui['head-left']}>
              <div>
                <h3 className={styles.name}>{job.script}</h3>
                <div className={ui.meta} role="status">
                  {STATUS[job.status]} · {job.source === 'local' ? '本機資料庫' : '正式機'} · {seconds} 秒
                </div>
              </div>
            </div>
          </div>
          <div className={ui['card-body']}>
            {job.error && <p className={styles.error}>{job.error}</p>}
            <pre className={styles.log}>{job.log.join('\n') || '啟動中…'}</pre>
            {job.status === 'done' && job.mp4 && (
              <>
                {/* 同名重錄時用開始時間讓播放器重新載入 */}
                <video key={job.startedAt} className={styles.video} src={`${fileUrl(job.mp4)}?t=${job.startedAt}`} controls playsInline preload="metadata" />
                <div className={ui.links}>
                  <a className={ui.btn} href={fileUrl(job.mp4, true)} download={job.mp4}>下載 mp4</a>
                  {job.srt && <a className={`${ui.btn} ${ui.ghost}`} href={fileUrl(job.srt, true)} download={job.srt}>下載 srt</a>}
                </div>
              </>
            )}
          </div>
        </section>
      )}

      <h2>已錄好的影片</h2>
      {state && !state.files.length && <p className={ui.lead}>web/recordings/promo/ 底下還沒有 mp4。</p>}
      <ul className={styles.files}>
        {state?.files.map((f) => (
          <li key={f.name}>
            <div>
              <div className={styles.name}>{f.name}</div>
              <div className={ui.meta}>
                {(f.bytes / 1024 / 1024).toFixed(1)} MB · {new Date(f.mtime).toLocaleString('zh-TW')}
              </div>
            </div>
            <div className={ui.links}>
              <a className={`${ui.btn} ${ui.ghost}`} href={fileUrl(f.name, true)} download={f.name}>mp4</a>
              {f.srt && <a className={`${ui.btn} ${ui.ghost}`} href={fileUrl(f.srt, true)} download={f.srt}>srt</a>}
            </div>
          </li>
        ))}
      </ul>
    </ProposalLayout>
  )
}
