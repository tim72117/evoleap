import { Fragment, useEffect, type JSX } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { courseMapId, lessonIdFromSlug, lessonUrl, type Course } from '../content/catalog'
import { useCourseMap } from '../content/courseMap'
import { resolveRedirect } from '../content/redirects'
import { NotFoundPage } from '../site/NotFoundPage'
import { TableRedirect } from '../site/TableRedirect'

// 參數化的單課路由 /courses/<課程>/:lesson:這個網址是哪一課照課程地圖 API(和 server 的 courseseo.go 同一個規則,見 lessonUrl),
// 前端不列課號,CLI 新增的課不用重新 build。地圖裡沒有這一課時看轉址表(舊課號);表裡也沒有就整頁載入一次,
// 讓 server 照改號紀錄回 301/410,server 也沒有轉才顯示「找不到頁面」;
// 地圖還在讀、讀不到時交給該課程的單課頁畫讀取中/讀不到(它用同一份地圖),課號先照網址推回。

// 這份文件是在哪個網址載入的(主程式在任何站內導覽之前就執行):server 已經判斷過這個網址,不再重新載入,所以不會循環
const loadedPath = typeof window === 'undefined' ? undefined : window.location.pathname

/** 站內導覽到沒有課的網址:整頁載入一次交給 server;直接打開的就是找不到頁面 */
function AskServer() {
  const reload = loadedPath !== undefined && window.location.pathname !== loadedPath
  useEffect(() => {
    if (reload) window.location.reload()
  }, [reload])
  return reload ? null : <NotFoundPage />
}

export function LessonRoute({ course, render }: { course: Course; render: (id: string) => JSX.Element }) {
  const slug = useParams().lesson!
  const state = useCourseMap(courseMapId(course))
  const { pathname, hash } = useLocation()
  const path = `/courses/${course.slug}/${slug}`
  const found = state.status === 'ready' ? state.map.units.flatMap((u) => u.lessons).find((l) => lessonUrl(course.slug, l.id) === path) : undefined
  if (state.status === 'ready' && !found) return resolveRedirect(pathname, hash) ? <TableRedirect /> : <AskServer />
  const id = found?.id ?? lessonIdFromSlug(course.slug, slug)
  // key:換課時整頁重新掛載(播放器、面板的狀態不沿用上一課)
  return <Fragment key={slug}>{render(id)}</Fragment>
}
