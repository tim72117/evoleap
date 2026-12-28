import { useMemo, type ReactNode } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { loginHref } from '../auth/paths'
import { useCourseMap } from '../content/courseMap'
import { lessonUrl } from '../content/catalog'
import { LivePlayer } from './LivePlayer'
import { lessonDraft, useScriptDrafts } from './scriptDraft'

// 嵌在其他頁面裡的課程播放器(例如專案示意頁的英雄區):只有播放器,沒有頁首頁尾、模擬身分膠囊與課程頁版面。
// 腳本路徑照課程地圖找(以單課網址對應,不寫死 json 路徑);草稿與登入規則和 LessonGate 一致:
// 草稿只有管理員拿得到,網址帶 ?draft=1 時讀草稿(loadScript 看網址);需要登入的課(access 非 free,開發站除外)訪客只看到提示與單課頁連結。
// 不記上課進度、不算觀看次數(saveProgress / trackView 都關);要算進度請到單課頁。

type Props = {
  /** 課程地圖 id,例如 ai-agent */
  course: string
  /** 單課頁網址,例如 /courses/ai-agent/1-1-ai(用它在課程地圖裡找這一課) */
  lessonPath: string
  /** 播放器標題(沒給用課名) */
  title?: string
}

function Note({ children }: { children: ReactNode }) {
  return (
    <div style={{ display: 'grid', placeItems: 'center', height: '100%', padding: 16, color: '#fff', textAlign: 'center' }}>
      <div>{children}</div>
    </div>
  )
}

export function EmbeddedLessonPlayer({ course, lessonPath, title }: Props) {
  const { status: auth, user, checkFailed } = useAuth()
  const map = useCourseMap(course)
  const admin = !!user?.isAdmin
  const draftParam = useSearchParams()[0].get('draft')
  const viewing = draftParam === '1'
  const drafts = useScriptDrafts(admin)
  const { pathname, search } = useLocation()
  const target = map.status === 'ready' ? map.map.units.flatMap((u) => u.lessons).find((l) => lessonUrl(course, l.id) === lessonPath) : undefined
  const draft = useMemo(() => (admin && drafts && target ? lessonDraft(drafts, course, target.id, target.script) : null), [admin, drafts, target, course])

  if (map.status === 'error') return <Note>課程讀取失敗,請稍後再試。</Note>
  if (map.status === 'loading' || auth === 'loading' || (admin && drafts === null)) return <Note>載入中…</Note>
  if (!target) return <Note>找不到這一課。</Note>
  // 只有草稿的課(地圖上沒有腳本):看草稿時用草稿路徑
  const script = draft?.onlyDraft ? draft.path : target.script
  const open = target.status === 'open' || target.status === 'draft' || draft?.onlyDraft
  if (!open || !script) return <Note>這一課還沒開放。</Note>
  if (draft?.onlyDraft && !viewing) return <Note>這一課目前只有草稿,網址加上 ?draft=1 才會播放。</Note>
  // 本機開發伺服器不擋登入(同 LessonGate)
  if (target.access !== 'free' && !import.meta.env.DEV && auth !== 'user' && auth !== 'disabled') {
    return (
      <Note>
        {checkFailed ? <p>無法確認登入狀態,請重新整理頁面。</p> : <p>這一課需要登入才能觀看。</p>}
        <p>
          {!checkFailed && <Link to={loginHref(pathname + search)} style={{ color: '#fff', marginRight: 16 }}>登入或註冊</Link>}
          <Link to={lessonPath} style={{ color: '#fff' }}>開啟課程頁</Link>
        </p>
      </Note>
    )
  }
  return <LivePlayer key={script} script={script} title={title ?? target.title} onTime={noop} saveProgress={false} trackView={false} />
}

function noop(): void {}
