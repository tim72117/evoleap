import { useEffect, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useCourseMap, type MapLesson } from '../content/courseMap'
import { LessonPresence } from '../gitPractice/LessonPresence'
import { LoginGate } from './LoginGate'
import { DraftSlot } from './draftSlot'
import { DraftSwitch } from './DraftSwitch'
import { draftHref, lessonDraft, useScriptDrafts } from './scriptDraft'

// 單課頁共用的把關(軟體課、網頁、上線、兒童、Claude Code 都用這個),全部照課程地圖 API(GET /api/courses/{id}/map):
// 能上的是 status open 或 draft(草稿只有管理員拿得到)的課(requireScript 時還要有腳本);
// access free 的不用登入,其他要登入(LoginGate)。通過後把這一課與前後能上的課交給 children;上一課、下一課跳過先不公開(unit.hidden)單元的課(不會從起步直接帶進零基礎),本身就在那個單元的課照原順序。
// 地圖讀取中、讀不到、這一課不能上(沒有這一課、還沒開放)由呼叫端用 blocked 決定畫什麼(提示頁或規劃中的章節頁)。
// 腳本檔本身由伺服器依同樣的規則把關(GET /api/scripts,見 live/scripts.ts)。
// 管理員:這一課有腳本草稿時右上角可以切換已發布/草稿(DraftSwitch);只有草稿的課直接轉到草稿(?draft=1)。

export type LessonBlock = 'loading' | 'error' | 'closed'

type Props = {
  /** 課程地圖 id(資料庫),例如 web */
  course: string
  /** 這一課的課號 */
  id: string
  /** 一定要有腳本才算能上(腳本在地圖裡) */
  requireScript?: boolean
  /** 要登入時 LoginGate 的文字 */
  login: { kicker: string; title: string; docTitle: string; back: { to: string; label: string }; note: string }
  /** 讀取中、讀不到、不能上時畫什麼 */
  blocked: (reason: LessonBlock) => ReactNode
  children: (lesson: MapLesson, prev?: MapLesson, next?: MapLesson) => ReactNode
}

export function LessonGate({ course, id, requireScript, login, blocked, children }: Props) {
  const { status: auth, user } = useAuth()
  const map = useCourseMap(course)
  const admin = !!user?.isAdmin
  const draftParam = useSearchParams()[0].get('draft')
  const viewing = draftParam === '1'
  const drafts = useScriptDrafts(admin)
  const target = map.status === 'ready' ? map.map.units.flatMap((u) => u.lessons).find((l) => l.id === id) : undefined
  const draft = admin && drafts && target ? lessonDraft(drafts, course, id, target.script) : null
  // 只有草稿、網址沒帶 ?draft=1:讀已發布版本一定失敗,轉到草稿
  // 開發站:有草稿的課預設開草稿(網址沒寫 draft);要看已發布版本用 ?draft=0(DraftSwitch 切回已發布時帶上)
  const toDraft = !!draft && !viewing && (!!draft.onlyDraft || (import.meta.env.DEV && draftParam === null))
  useEffect(() => {
    if (toDraft) window.location.replace(draftHref(window.location.href, true))
  }, [toDraft])
  // 等登入狀態確定後才判斷,免得管理員先閃過「還沒開放」
  // 管理員沒帶 ?draft=1 時,等知道這一課是不是只有草稿再建播放器
  if (map.status === 'loading' || auth === 'loading' || toDraft || (!viewing && drafts === null)) return <>{blocked('loading')}</>
  // 讀不到不代表課沒開放(資料庫或網路暫時有問題),不要說成還沒開放
  if (map.status === 'error') return <>{blocked('error')}</>
  const hiddenIds = new Set(map.map.units.filter((u) => u.hidden).flatMap((u) => u.lessons.map((l) => l.id)))
  const playable = map.map.units
    .flatMap((u) => u.lessons)
    // 只有草稿的課(可能還是規劃中、地圖上沒有腳本):看草稿時當成草稿課
    .map((l) => (l.id === id && draft?.onlyDraft ? { ...l, script: draft.path, status: 'draft' as const } : l))
    .filter((l) => (l.status === 'open' || l.status === 'draft') && (!requireScript || l.script))
  const lesson = playable.find((l) => l.id === id)
  if (!lesson) return <>{blocked('closed')}</>
  // 上一課、下一課:先不公開單元的課不列給公開單元的人;本身就在先不公開的單元則照原順序
  const neighbors = hiddenIds.has(id) ? playable : playable.filter((l) => l === lesson || !hiddenIds.has(l.id))
  const index = neighbors.indexOf(lesson)
  // 有遠端 MCP 授權的人:回報停在這一課(工具清單依它而定)
  const content = (
    <>
      <LessonPresence course={course} lesson={id} />
      <DraftSlot.Provider value={admin && (draft || viewing) ? <DraftSwitch viewing={viewing} hasDraft={!!draft} onlyDraft={!!draft?.onlyDraft} /> : null}>
        {children(lesson, neighbors[index - 1], neighbors[index + 1])}
      </DraftSlot.Provider>
    </>
  )
  // 本機開發伺服器(Vite dev)不擋登入,測試機上不用登入就能看;正式建置不受影響
  if (lesson.access === 'free' || import.meta.env.DEV) return <>{content}</>
  return (
    <LoginGate key={id} {...login}>
      {content}
    </LoginGate>
  )
}
