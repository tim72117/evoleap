// 宣傳影片錄影掛鉤頁的路由(只有路徑):頁面本身由 App.tsx 另外延遲載入 RecordApp,不經過 StudioApp。
// scripts/seo.mjs 與 pages.test 用 StudioApp 的 allInternalRoutes 把它和 SEO 資料對照。
export const recordRoutes: { path: string }[] = [{ path: '/record' }]
