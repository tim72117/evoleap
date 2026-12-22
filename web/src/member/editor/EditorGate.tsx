// 會員空間的「影片編輯」入口:全螢幕頁面,自己處理登入檢查(不放進會員空間的窄版外框)。
// 編輯器本體是獨立的 chunk,進到這頁才下載。後端的即時腳本 API 目前只開給管理員:
// 一般會員進來會看到「尚未開放」(403),登入過期(401)則導去登入頁;
// 之後開放會員時只需要改後端權限與這裡的檢查。
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { loginHref } from '../../auth/paths'
import { useSoftwareMapLink } from '../../content/useSoftwareMapLink'
import { useT } from '../../i18n/I18nProvider'
import { MEMBER_PATH } from '../paths'
import css from './EditorGate.module.css'

const VideoEditorPage = lazy(() => import('./VideoEditorPage').then((m) => ({ default: m.VideoEditorPage })))

type Access = 'checking' | 'ok' | 'closed' | 'expired' | 'error'

/** 問後端這個帳號能不能用即時腳本:401 = 登入過期、403 = 尚未開放;其他狀態(含「頁面還沒開」的 409)都算可以 */
function useEditorAccess(enabled: boolean): Access {
  const [access, setAccess] = useState<Access>('checking')
  useEffect(() => {
    if (!enabled) return
    let dead = false
    fetch('/api/live-script', { credentials: 'same-origin' })
      .then((r) => {
        if (dead) return
        setAccess(r.status === 401 ? 'expired' : r.status === 403 ? 'closed' : r.status >= 500 ? 'error' : 'ok')
      })
      .catch(() => {
        if (!dead) setAccess('error')
      })
    return () => {
      dead = true
    }
  }, [enabled])
  return access
}

export function EditorGate() {
  const { real, checkFailed, expired } = useAuth()
  const status = real.status
  const location = useLocation()
  const t = useT()
  const m = t.member
  const g = m.editorGate
  const mapLink = useSoftwareMapLink()
  const wasUser = useRef(false)
  if (status === 'user') wasUser.current = true
  const here = location.pathname + location.search
  const access = useEditorAccess(status === 'user')

  // 啟動時確認登入狀態失敗(不確定有沒有登入):不導頁,讓人重試(與 MemberLayout 一致)
  const unsure = status === 'guest' && checkFailed && !wasUser.current
  if (status === 'guest' && !unsure) return <Navigate to={wasUser.current && !expired ? '/' : loginHref(here)} replace />
  if (unsure)
    return (
      <div className={css.note}>
        <h1>{m.unsureTitle}</h1>
        <p>{m.unsureText}</p>
        <button type="button" onClick={() => window.location.reload()}>{m.reload}</button>
        <Link to={loginHref(here)}>{m.toLogin}</Link>
      </div>
    )
  if (status === 'disabled')
    return (
      <div className={css.note}>
        <h1>{m.disabledTitle}</h1>
        <p>{m.disabledText}</p>
        <Link to={mapLink}>{m.toCourseMap}</Link>
      </div>
    )
  if (access === 'expired') return <Navigate to={loginHref(here)} replace />
  if (status !== 'user' || access === 'checking') return <div className={css.note} aria-busy="true">{g.loading}</div>
  if (access === 'closed')
    return (
      <div className={css.note}>
        <h1>{g.closedTitle}</h1>
        <p>{g.closedText}</p>
        <Link to={MEMBER_PATH}>{g.backToMember}</Link>
      </div>
    )
  if (access === 'error')
    return (
      <div className={css.note}>
        <h1>{g.serverErrorTitle}</h1>
        <button type="button" onClick={() => window.location.reload()}>{g.retry}</button>
      </div>
    )
  return (
    <Suspense fallback={<div className={css.note} aria-busy="true">{g.loadingEditor}</div>}>
      <VideoEditorPage />
    </Suspense>
  )
}
