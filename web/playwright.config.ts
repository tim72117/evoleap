import { defineConfig, devices } from '@playwright/test'

// E2E 測試(npm run test:e2e):對「正式 build」測試,不是 dev server。
// 先 npm run build 產生 dist/,再由 Go server 以 -dist 直接提供(含各頁 SEO HTML、404、依資料庫產生的 sitemap),
// 資料庫用暫存 SQLite,每次測試都是乾淨的。port 8198 避開開發用的 8190/5190。
// 管理員必須用 Google 登入,E2E 做不到,所以測內部頁功能的 server(8198)加 -open-studio 不檢查權限;
// 權限本身由另一台照正式設定跑的 server(8199)測試,見 e2e/studio-access.spec.ts。
// 同時有別的 session 在跑 E2E 時可以用 E2E_PORT 換一組埠(GATED、EDIT 用後面兩個)
const PORT = Number(process.env.E2E_PORT ?? 8198)
// 手動課程互動檢查(e2e/course-interactive.spec.ts,@course):COURSE_BASE 指到已經在跑的 server(例如 http://localhost:5190),
// 設了就不另外啟動測試用 server,baseURL 也改成它;沒設就用上面的測試 server
const COURSE_BASE = process.env.COURSE_BASE
const GATED_PORT = PORT + 1
// 會改課程資料的測試(runtime-lesson.spec.ts)用自己的 server 與資料庫,不影響其他測試
const EDIT_PORT = PORT + 2
const tmpDb = (name: string) => `${process.env.RUNNER_TEMP ?? process.env.TEMP ?? '/tmp'}/shuttle-e2e-${name}-${Date.now()}.db`
// -env= :不讀 server/.env(本機的 Google 登入、Paddle 等設定),和 CI 一樣用乾淨的環境
const server = (port: number, flags: string, db: string) => ({
  command: `go run ./cmd/server -addr 127.0.0.1:${port} -dist ../web/dist -db "${db}" -seed internal/store/storetest/fixture -env=${flags}`,
  cwd: '../server',
  url: `http://127.0.0.1:${port}/api/health`,
  reuseExistingServer: false,
  timeout: 120_000,
  // server 的日誌(api: 錯誤、SQL 錯誤)接出來,測試失敗時才查得到原因
  stdout: 'pipe' as const,
  stderr: 'pipe' as const,
})

export default defineConfig({
  testDir: 'e2e',
  // 研發基地(/studio)的項目不測;權限把關(studio-access.spec.ts)照測
  testIgnore: ['**/actors.spec.ts', '**/promo.spec.ts'],
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: COURSE_BASE || `http://127.0.0.1:${PORT}`,
    // 網站依瀏覽器語言決定介面語言(src/i18n/locale.ts);測試以繁中為準,英文版另外在 i18n.spec.ts 測
    locale: 'zh-TW',
    trace: 'retain-on-failure',
    // 本機直接用已安裝的 Chrome(免下載瀏覽器);CI 用 Playwright 內建的 Chromium。
    channel: process.env.CI ? undefined : 'chrome',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: COURSE_BASE ? [] : [server(PORT, ' -open-studio', tmpDb('open')), server(GATED_PORT, '', tmpDb('gated')), server(EDIT_PORT, ' -open-studio', tmpDb('edit'))],
})
