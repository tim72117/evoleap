import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { findInternalPage } from '../seo/internalPages'
import { usePageMeta } from '../seo/usePageMeta'
import { NotFoundPage } from '../site/NotFoundPage'

// 宣傳影片錄影掛鉤頁的入口,獨立 chunk(由 App.tsx 對 /record 延遲載入),Go server 限管理員下載。
const RecordPage = lazy(() => import('./RecordPage'))

export default function RecordApp() {
  usePageMeta(findInternalPage)
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route path="/record" element={<RecordPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  )
}
