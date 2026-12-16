// 訪客上課紀錄(src/courses/guestActivity.ts、server/internal/api/guest.go):
// 未登入打開一課時記一筆、伺服器發 evoleap_guest cookie,播放後暫停會回報播放時間;登入的會員不記。
import { expect, test } from '@playwright/test'
import { GATED, desktopOnly, expectLabel, loginAsNewStudent, mapLessons } from './support'

// 訪客能直接看的只有序章
const LESSON = '/courses/software/intro?aspect=landscape'

test.describe('訪客上課紀錄', () => {
  test.beforeEach(({}, info) => {
    test.skip(desktopOnly(info), '只在桌面版測一次')
  })

  test('訪客打開一課記一筆,播放再暫停後回報播放時間', async ({ page, context }) => {
    const opened = page.waitForResponse((r) => r.url().endsWith('/api/guest/views') && r.request().method() === 'POST')
    // 播放器載入完成也回報一次(訪客漏斗用):帶 readyMs
    const ready = page.waitForRequest((r) => /\/api\/guest\/views\/[0-9a-f]{32}$/.test(r.url()) && r.method() === 'PUT' && 'readyMs' in JSON.parse(r.postData() ?? '{}'))
    await page.goto(LESSON)
    const res = await opened
    expect(res.status()).toBe(200)
    expect(JSON.parse(res.request().postData() ?? '{}')).toEqual({ lesson: 'live:l0/0.intro.json', lang: 'zh-Hant', from: '' })
    const cookie = (await context.cookies()).find((c) => c.name === 'evoleap_guest')
    expect(cookie?.httpOnly).toBe(true)
    expect(cookie?.value).toMatch(/^[0-9a-f]{32}$/)

    const player = page.locator('.vp')
    await expect(player.getByRole('slider', { name: '播放進度' })).not.toHaveAttribute('aria-valuemax', '0', { timeout: 15_000 })
    expect((JSON.parse((await ready).postData() ?? '{}') as { readyMs: number }).readyMs).toBeGreaterThan(0)
    const watched = page.waitForRequest((r) => /\/api\/guest\/views\/[0-9a-f]{32}$/.test(r.url()) && r.method() === 'PUT' && (JSON.parse(r.postData() ?? '{}') as { watchedMs: number }).watchedMs > 0)
    await player.getByRole('button', { name: /播放/ }).first().click()
    await expect(player).not.toHaveClass(/paused/)
    await page.waitForTimeout(3500)
    // 播放中控制列會自動隱藏,先移到播放器上叫出來
    await player.hover()
    await player.getByRole('button', { name: '暫停' }).first().click()
    const put = await watched
    const body = JSON.parse(put.postData() ?? '{}') as { watchedMs: number; visibleMs: number }
    const ms = body.watchedMs
    expect(body.visibleMs).toBeGreaterThanOrEqual(ms)
    expect(ms).toBeGreaterThanOrEqual(2000)
    expect(ms).toBeLessThan(10_000)
    expect((await put.response())?.status()).toBe(204)
  })

  test('從做好到上線:打開課程地圖記 page:,第一課記 live:;要登入的課顯示登入提示;草稿對訪客是規劃中,提示頁也記一筆', async ({ page }) => {
    const opened = (lesson: string) =>
      page.waitForRequest((r) => r.url().endsWith('/api/guest/views') && r.method() === 'POST' && (JSON.parse(r.postData() ?? '{}') as { lesson: string }).lesson === lesson)
    // 照正式設定跑的 server:訪客看到的狀態和正式站一樣
    const gated = GATED
    const lessons = await mapLessons(page.request, 'launch', gated)
    const free = lessons.find((l) => l.status === 'open' && l.access === 'free')!
    // 要登入的開放課:從資料找(這門課開放的課目前都免費預覽時,用別門課的)
    const loginCourse = (await Promise.all(['launch', 'kids', 'web'].map(async (c) => [c, c === 'launch' ? lessons : await mapLessons(page.request, c, gated)] as const))).find(([, ls]) => ls.some((l) => l.status === 'open' && l.access !== 'free'))!
    const needLogin = loginCourse[1].find((l) => l.status === 'open' && l.access !== 'free')!
    const notOpen = lessons.find((l) => l.status !== 'open')!
    const pathOf = (id: string) => `/courses/launch/${id.replace('.', '-')}`
    const map = opened('page:/courses/launch')
    await page.goto(`${gated}/courses/launch#map`)
    await map
    const rows = page.locator('#map li')
    // 每一課的標示依資料庫的課程地圖(免費預覽、登入後學習、規劃中)
    for (const l of lessons) await expectLabel(rows.filter({ hasText: l.title }), l)
    const lesson = opened(`live:${free.script}`)
    await page.goto(`${gated}${pathOf(free.id)}`)
    await lesson
    // 要登入的開放課:訪客看到登入視窗
    await page.goto(`${gated}${loginCourse[0] === 'kids' ? '/courses/kids' : `/courses/${loginCourse[0]}`}/${needLogin.id.replace('.', '-')}`)
    // 登入視窗彈出來
    await expect(page.getByRole('dialog', { name: '登入' })).toBeVisible()
    // 還沒開放的課(草稿對訪客是規劃中):提示頁也記一筆
    const notice = opened(`page:${pathOf(notOpen.id)}`)
    await page.goto(`${gated}${pathOf(notOpen.id)}`)
    await notice
    await expect(page.getByText('這一課還沒開放')).toBeVisible()
  })

  test('打開首頁(全部課程)記成 page:/(首頁沒有展示影片,不會有 home: 紀錄)', async ({ page }) => {
    const lessons: string[] = []
    page.on('request', (r) => {
      if (r.url().endsWith('/api/guest/views') && r.method() === 'POST') lessons.push((JSON.parse(r.postData() ?? '{}') as { lesson: string }).lesson)
    })
    await page.goto('/')
    await expect.poll(() => lessons).toEqual(['page:/'])
    await page.waitForTimeout(1500)
    expect(lessons).toEqual(['page:/'])
  })

  test('打開主題課程頁記成 page:/topics', async ({ page }) => {
    const lessons: string[] = []
    page.on('request', (r) => {
      if (r.url().endsWith('/api/guest/views') && r.method() === 'POST') lessons.push((JSON.parse(r.postData() ?? '{}') as { lesson: string }).lesson)
    })
    await page.goto('/topics')
    await expect.poll(() => lessons).toEqual(['page:/topics'])
    await page.waitForTimeout(1500)
    expect(lessons).toEqual(['page:/topics'])
  })

  test('展示頁記成 page:/showcase;展示影片按下播放才另外記(home:)', async ({ page }) => {
    const lessons: string[] = []
    page.on('request', (r) => {
      if (r.url().endsWith('/api/guest/views') && r.method() === 'POST') lessons.push((JSON.parse(r.postData() ?? '{}') as { lesson: string }).lesson)
    })
    await page.goto('/showcase')
    const player = page.locator('.vp').first()
    await expect(player.getByRole('slider', { name: '播放進度' })).not.toHaveAttribute('aria-valuemax', '0', { timeout: 15_000 })
    await page.waitForTimeout(1500)
    expect(lessons).toEqual(['page:/showcase']) // 只打開展示頁:記這一頁,展示影片不記
    await player.getByRole('button', { name: /播放/ }).first().click()
    await expect.poll(() => lessons).toEqual(['page:/showcase', 'home:live:l0/0.intro.json'])
  })

  test('登入的會員不記訪客紀錄', async ({ page, context }) => {
    await loginAsNewStudent(page, 'guest-skip')
    const calls: string[] = []
    page.on('request', (r) => {
      if (r.url().includes('/api/guest/')) calls.push(r.url())
    })
    await page.goto(LESSON)
    await expect(page.locator('.vp')).toBeVisible()
    await page.waitForTimeout(1500)
    expect(calls).toEqual([])
    expect((await context.cookies()).some((c) => c.name === 'evoleap_guest')).toBe(false)
  })
})
