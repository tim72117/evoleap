import { Component, lazy, Suspense, type ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { adminRoutes } from './admin/routes'
import { authRoutes } from './auth/routes'
import { gitPracticeRoutes } from './gitPractice/routes'
import { dbCourseRoutes, courseRoutes, legacyCourseRoutes } from './courses/routes'
import { homeRoutes } from './home/routes'
import { isKidsModePath, KIDS_MODE_HOME, useKidsMode } from './kidsMode/KidsModeContext'
import { legalRoutes } from './legal/routes'
import { memberRoutes } from './member/routes'
import { projectRoutes } from './projects/routes'
import { routerBasename } from './i18n/locale'
import { usePageMeta } from './seo/usePageMeta'
import { useAnalyticsPageView } from './site/analytics'
import { isInternalPath } from './site/internalPaths'
import { NotFoundPage } from './site/NotFoundPage'

// 研發基地(/base、/docs、/materials)是獨立的 chunk,放在 assets/internal/,由 Go server 限管理員下載。
// 不要從公開頁面靜態 import src/studio/ 底下的東西(studio/interactive 除外),vite.config.ts 會讓 build 失敗。
const StudioApp = lazy(() => import('./studio/StudioApp'))
// 宣傳影片錄影掛鉤頁(/record)也是內部 chunk,獨立於研發基地(src/record/,同樣放在 assets/internal/)。
const RecordApp = lazy(() => import('./record/RecordApp'))

// scripts/seo.mjs 會檢查這裡與 studio/StudioApp 的 internalRoutes 的每個路由在 SEO 資料裡都有一筆。
export const routes = [...homeRoutes, ...courseRoutes, ...legalRoutes, ...authRoutes, ...memberRoutes, ...adminRoutes, ...gitPracticeRoutes, ...projectRoutes]

// 內部頁的 SEO 資料在 StudioApp 裡,公開的打包內容不包含內部頁清單。
// 公開頁的資料(seo/pages.ts)用到才下載(第一次載入的標籤 server 回傳的 HTML 已經帶好);課程相關頁面的資料向 server 讀
const publicPageMeta = (pathname: string) => (isInternalPath(pathname) ? null : import('./seo/pages').then((m) => m.resolvePage((routerBasename() ?? '') + pathname)))

/** 下載不到內部 chunk(沒有權限,例如在頁面裡登出後按上一頁):和伺服器一樣顯示找不到頁面。 */
class StudioBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? <NotFoundPage /> : this.props.children
  }
}

function Fallback() {
  const { pathname } = useLocation()
  if (!isInternalPath(pathname)) return <NotFoundPage />
  return (
    <StudioBoundary>
      <Suspense fallback={null}>
        {pathname === '/record' || pathname.startsWith('/record/') ? <RecordApp /> : <StudioApp />}
      </Suspense>
    </StudioBoundary>
  )
}

export function App() {
  usePageMeta(publicPageMeta)
  useAnalyticsPageView()
  const { mode } = useKidsMode()
  const { pathname } = useLocation()
  // 兒童模式:只顯示兒童課程,其他網址都帶回兒童課的課程地圖(伺服器另外擋腳本)
  if (mode?.active && !isKidsModePath(pathname)) return <Navigate to={KIDS_MODE_HOME} replace />
  return (
    <Routes>
      {routes.map((r) => (
        <Route key={r.path} path={r.path} element={r.element} />
      ))}
      {legacyCourseRoutes.map((r) => (
        <Route key={r.path} path={r.path} element={r.element} />
      ))}
      {dbCourseRoutes.map((r) => (
        <Route key={r.path} path={r.path} element={r.element} />
      ))}
      <Route path="*" element={<Fallback />} />
    </Routes>
  )
}
