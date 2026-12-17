import { Route, Routes } from 'react-router-dom'
import { recordRoutes } from '../record/routes'
import { findInternalPage } from '../seo/internalPages'
import { usePageMeta } from '../seo/usePageMeta'
import { NotFoundPage } from '../site/NotFoundPage'
import { docsRoutes } from './docs/routes'
import { materialsRoutes } from './materials/routes'
import { proposalRoutes } from './proposal/routes'

// 研發基地的入口,整包是獨立 chunk(由 App.tsx 延遲載入),Go server 限管理員下載。

/** 內部頁的所有路由;scripts/seo.mjs 與 pages.test 用來和 SEO 資料對照 */
export const internalRoutes = [...proposalRoutes, ...materialsRoutes, ...docsRoutes]
/** 加上不經過 StudioApp 的 /record(src/record/RecordApp.tsx),只用來對照 SEO 資料 */
export const allInternalRoutes: { path: string }[] = [...internalRoutes, ...recordRoutes]

export default function StudioApp() {
  usePageMeta(findInternalPage)
  return (
    <Routes>
      {internalRoutes.map((r) => (
        <Route key={r.path} path={r.path} element={r.element} />
      ))}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
