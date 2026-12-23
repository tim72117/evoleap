import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { SiteLayout } from '../site/SiteLayout'
import { ApiError } from './api'
import { useAuth } from './AuthContext'
import { loginHref } from './paths'
import { mcpAuthApi, type McpAuthorizeInfo } from './mcpApi'
import styles from './LoginPage.module.css'

// AI 工具連線的同意頁(/connect/mcp?…,OAuth 的 authorization endpoint,見 server/internal/api/oauth.go)。
// 要網站登入;打開這一頁不會授權任何東西,按下「同意」(POST,帶 CSRF token)才會發授權碼並導回那個工具。

type State = { kind: 'loading' } | { kind: 'ready'; info: McpAuthorizeInfo } | { kind: 'error'; message: string } | { kind: 'sending' }

export function McpConnectPage() {
  const { status, user } = useAuth()
  const { pathname, search } = useLocation()
  const [state, setState] = useState<State>({ kind: 'loading' })
  const framed = window.top !== window.self

  useEffect(() => {
    if (!user?.id || framed) return
    let cancelled = false
    setState({ kind: 'loading' })
    mcpAuthApi
      .request(search)
      .then((info) => !cancelled && setState({ kind: 'ready', info }))
      .catch((e: unknown) => !cancelled && setState({ kind: 'error', message: e instanceof ApiError ? e.message : '讀不到這個授權要求' }))
    return () => {
      cancelled = true
    }
  }, [search, user?.id, framed])

  const decide = (info: McpAuthorizeInfo, approve: boolean) => {
    setState({ kind: 'sending' })
    mcpAuthApi
      .decide(search, info.csrf, approve)
      .then((redirect) => window.location.assign(redirect))
      .catch((e: unknown) => setState({ kind: 'error', message: e instanceof ApiError ? e.message : '送出失敗,請重新整理再試' }))
  }

  let body: ReactNode
  if (framed) body = <p className={styles.error}>這一頁不能嵌在其他網頁裡。</p>
  else if (status === 'loading') body = <p className={styles.loading}>讀取中…</p>
  else if (status === 'disabled') body = <p className={styles.error}>登入功能尚未開放。</p>
  else if (!user)
    body = (
      <p className={styles.subtitle}>
        要先登入才能決定是否讓 AI 工具連線。<Link to={loginHref(pathname + search)}>登入或註冊</Link>
      </p>
    )
  else if (state.kind === 'error') body = <p className={styles.error} role="alert">{state.message}</p>
  else if (state.kind !== 'ready') body = <p className={styles.loading}>{state.kind === 'sending' ? '處理中…' : '讀取中…'}</p>
  else
    body = (
      <>
        <p className={styles.subtitle}>
          自稱「<strong>{state.info.clientName}</strong>」的工具想用你的帳號 <strong>{state.info.email}</strong> 操作 Git 練習場(模擬)。
        </p>
        <p className={styles.subtitle}>
          它只能讀取和操作你的練習場,碰不到你的帳號資料、課程進度,也碰不到你電腦上的檔案。同意後會回到 <strong>{state.info.redirectHost}</strong>。
          如果不是你自己剛剛發起的連線,請按拒絕。
        </p>
        <p className={styles.subtitle}>
          如果你是管理員而且伺服器開著這項功能,它也能讀取和修改你的影片編輯器專案(腳本、素材、設定),但不能執行素材裡的程式。
        </p>
        <div className={styles.actions}>
          <button type="button" className={styles.primary} onClick={() => decide(state.info, true)}>
            同意
          </button>
          <button type="button" className={styles.secondary} onClick={() => decide(state.info, false)}>
            拒絕
          </button>
        </div>
      </>
    )

  return (
    <SiteLayout title="連接 AI 工具" narrow>
      <div className={styles.wrap}>
        <div className={styles.card}>
          <h1 className={styles.title}>連接 AI 工具</h1>
          {body}
        </div>
      </div>
    </SiteLayout>
  )
}
