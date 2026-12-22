import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { adminApi } from '../../admin/api'
import { ApiError } from '../../auth/api'
import { loginHref } from '../../auth/paths'
import { ProposalLayout } from './ProposalLayout'
import styles from './OmixorTimelinePage.module.css'

// 開發實戰課(DOC-47)素材:omixor 開發過程中使用者本人輸入的提示詞,依主題歸類,
// 同一件事的多句提示詞合併成一張卡。已排除圖片、工具輸出、系統訊息、git 操作、進度詢問等。
type P = { s: string; l: number; ts: string; t: string; q?: number; img?: number }
type Card = { d: string; m?: string; p: P[] }
type Topic = { n: string; c: Card[] }

// 資料不在程式碼庫:由管理員 API 載入(server/internal/api/omixortopics.go),上傳方式見 UPLOAD_HELP
type Load = { kind: 'loading' } | { kind: 'ready'; data: Topic[] } | { kind: 'guest' } | { kind: 'forbidden' } | { kind: 'empty' } | { kind: 'error'; message: string }
const UPLOAD_HELP = 'evoleap -api http://localhost:8190 omixor-topics push -file web/recordings/omixor/omixorTopics.json'

const isTopics = (v: unknown): v is Topic[] =>
  Array.isArray(v) && v.every((t) => t && typeof t.n === 'string' && Array.isArray(t.c) && t.c.every((c: Card) => typeof c?.d === 'string' && Array.isArray(c.p) && c.p.length > 0))

const SESSIONS = [
  { id: '9b2d9f27', label: '主 session', cls: 'A' },
  { id: '49cc2964', label: 'MCP 與 Issue', cls: 'B' },
] as const
const FMT_DAY = new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', month: '2-digit', day: '2-digit' })
const FMT_TIME = new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', hour: '2-digit', minute: '2-digit', hour12: false })
const at = (ts: string) => new Date(ts.replace(' ', 'T') + ':00Z')
const cardText = (c: Card) => c.m ?? c.p.map((p) => p.t.replace(/^\s*\d+\.\s*/, '').trim()).join('\n')
const clsOf = (s: string) => SESSIONS.find((x) => x.id === s)?.cls ?? 'A'

function CopyButton({ text }: { text: string }) {
  const [state, setState] = useState<'idle' | 'ok' | 'fail'>('idle')
  const copy = () => {
    const done = (v: 'ok' | 'fail') => {
      setState(v)
      window.setTimeout(() => setState('idle'), 1500)
    }
    if (!navigator.clipboard) return done('fail')
    navigator.clipboard.writeText(text).then(() => done('ok'), () => done('fail'))
  }
  return (
    <button type="button" onClick={copy}>
      {state === 'ok' ? '已複製' : state === 'fail' ? '複製失敗' : '複製提示詞'}
    </button>
  )
}

function useOmixorTopics(): Load {
  const [state, setState] = useState<Load>({ kind: 'loading' })
  useEffect(() => {
    let cancelled = false
    adminApi
      .omixorTopics()
      .then((d) => {
        if (cancelled) return
        if (!isTopics(d)) setState({ kind: 'error', message: '資料格式不正確,請重新上傳' })
        else setState(d.length ? { kind: 'ready', data: d } : { kind: 'empty' })
      })
      .catch((err: unknown) => {
        if (cancelled) return
        if (err instanceof ApiError && err.status === 401) setState({ kind: 'guest' })
        else if (err instanceof ApiError && err.status === 403) setState({ kind: 'forbidden' })
        else if (err instanceof ApiError && err.status === 404) setState({ kind: 'empty' })
        else setState({ kind: 'error', message: err instanceof ApiError ? err.message : '連線失敗,請檢查網路後再試一次' })
      })
    return () => {
      cancelled = true
    }
  }, [])
  return state
}

export function OmixorTimelinePage() {
  const load = useOmixorTopics()
  const loc = useLocation()
  return (
    <ProposalLayout title="開發實戰:omixor 開發過程" footer="研發基地 · 開發實戰課素材(DOC-47)" wide>
      {load.kind === 'loading' && <p className={styles.note}>載入中…</p>}
      {load.kind === 'guest' && (
        <p className={styles.note}>
          請先 <Link to={loginHref(loc.pathname)}>登入</Link>(管理員帳號)才看得到這份資料。
        </p>
      )}
      {load.kind === 'forbidden' && <p className={styles.note}>僅管理員可以看這份資料。</p>}
      {load.kind === 'empty' && (
        <p className={styles.note}>
          資料尚未上傳。這份資料含私人內容,不放在程式碼庫,只存在資料庫。管理員用 CLI 從本機檔上傳(不加 -api 會寫到正式機):
          <br />
          <code>{UPLOAD_HELP}</code>
        </p>
      )}
      {load.kind === 'error' && <p className={styles.note}>{load.message}</p>}
      {load.kind === 'ready' && <Timeline data={load.data} />}
    </ProposalLayout>
  )
}

function Timeline({ data }: { data: Topic[] }) {
  const [sel, setSel] = useState<string>('all')
  const [q, setQ] = useState('')

  const shown = useMemo(() => {
    const kw = q.trim().toLowerCase()
    const hit = (c: Card) => !kw || c.d.toLowerCase().includes(kw) || cardText(c).toLowerCase().includes(kw) || c.p.some((p) => p.t.toLowerCase().includes(kw))
    return data
      .map((t) => ({ ...t, c: t.c.filter((c) => (sel === 'all' || c.p.some((p) => p.s === sel)) && hit(c)) }))
      .filter((t) => t.c.length)
  }, [data, sel, q])
  const total = data.reduce((n, t) => n + t.c.reduce((m, c) => m + c.p.length, 0), 0)

  return (
    <>
      <p className={styles.note}>
        只列你本人輸入的提示詞(共 {total} 則),依主題歸類;同一件事的多句提示詞已改寫成一段通順的完整提示詞,可複製;展開可看原句與時間(台北時間)。已排除圖片、工具輸出、系統訊息、git 操作、進度詢問與貼入文字,內部網址與專案 ID 已遮。
      </p>
      <div className={styles.filters}>
        <button type="button" aria-pressed={sel === 'all'} onClick={() => setSel('all')}>全部</button>
        {SESSIONS.map((s) => (
          <button key={s.id} type="button" aria-pressed={sel === s.id} onClick={() => setSel(s.id)}>{s.label}</button>
        ))}
      </div>
      <input className={styles.search} type="search" placeholder="搜尋提示詞…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className={styles.tl}>
        {shown.map((t) => (
          <section key={t.n}>
            <h3 className={styles.sec}>{t.n}<small>{t.c.length} 項</small></h3>
            {t.c.map((c) => (
              <article key={`${t.n}-${c.p[0].s}-${c.p[0].l}`} className={`${styles.ev} ${styles[clsOf(c.p[0].s)]}`}>
                <div className={styles.req}>{c.d}</div>
                <div className={styles.full}>{cardText(c)}</div>
                <div className={styles.actions}>
                  <CopyButton text={cardText(c)} />
                </div>
                {c.p.length > 1 && (
                  <details className={styles.parts}>
                    <summary>{c.p.length} 句 · {FMT_DAY.format(at(c.p[0].ts))}{FMT_DAY.format(at(c.p[0].ts)) !== FMT_DAY.format(at(c.p[c.p.length - 1].ts)) ? ` – ${FMT_DAY.format(at(c.p[c.p.length - 1].ts))}` : ''}</summary>
                    <ul className={styles.list}>
                      {c.p.map((p) => (
                        <li key={`${p.s}-${p.l}`}>
                          <span className={styles.meta}>{FMT_DAY.format(at(p.ts))} {FMT_TIME.format(at(p.ts))}{p.q ? ' · 插入' : ''}</span>
                          <span className={styles.text}>{p.t}</span>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </article>
            ))}
          </section>
        ))}
      </div>
    </>
  )
}
