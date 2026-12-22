// SEO 與 server 回應的回歸測試:sitemap 每一頁的 <head>、內部頁 noindex、robots.txt、
// 404/301、快取標頭。全部是 HTTP 請求(不開瀏覽器頁面),只在 desktop project 跑一次。
import { expect, test } from '@playwright/test'
import { databaseCoursePages, databaseLessonPages, desktopOnly, distPagePaths, distSitemapPages, isInternal, mapLessons, ORIGIN, parseHead, sitemapPaths, GATED, unpublished } from './support'

test.beforeEach(({}, testInfo) => {
  test.skip(desktopOnly(testInfo), 'HTTP 檢查只在 desktop project 跑')
})

test('sitemap 的每個網址:200、head 標籤完整且正確', async ({ request }) => {
  const res = await request.get('/sitemap.xml')
  expect(res.status()).toBe(200)
  expect(res.headers()['content-type']).toContain('xml')
  const paths = sitemapPaths(await res.text())
  expect(paths.length, 'sitemap 至少要有首頁與課程頁').toBeGreaterThan(10)
  expect(new Set(paths).size, 'sitemap 不可有重複網址').toBe(paths.length)

  const titles = new Map<string, string>()
  for (const path of paths) {
    expect.soft(path, 'sitemap 只能有站內絕對網址').toMatch(/^\//)
    expect.soft(path === '/' || !path.endsWith('/'), `${path}:不應以斜線結尾`).toBe(true)
    expect.soft(isInternal(path), `${path}:內部頁不應在 sitemap`).toBe(false)

    const r = await request.get(path, { maxRedirects: 0 })
    expect.soft(r.status(), `${path}:狀態碼`).toBe(200)
    expect.soft(r.headers()['content-type'], `${path}:content-type`).toContain('text/html')
    expect.soft(r.headers()['x-robots-tag'], `${path}:公開頁不應有 X-Robots-Tag`).toBeUndefined()
    const h = parseHead(await r.text())
    const url = ORIGIN + path

    expect.soft(h.htmlLang, `${path}:<html lang>`).toBe(path === '/en' || path.startsWith('/en/') ? 'en' : 'zh-Hant')
    expect.soft(h.titles.length, `${path}:<title> 數量`).toBe(1)
    expect.soft(h.titles[0]?.trim().length ?? 0, `${path}:<title> 不可為空`).toBeGreaterThan(0)
    expect.soft(h.meta('description').length, `${path}:meta description 數量`).toBe(1)
    expect.soft(h.meta('description')[0]?.trim().length ?? 0, `${path}:description 不可為空`).toBeGreaterThan(0)
    expect.soft(h.canonical, `${path}:canonical`).toEqual([url])
    expect.soft(h.meta('og:url'), `${path}:og:url`).toEqual([url])
    expect.soft(h.meta('og:title'), `${path}:og:title 與 <title> 一致`).toEqual([h.titles[0]])
    expect.soft(h.meta('og:description'), `${path}:og:description`).toEqual(h.meta('description'))
    expect.soft(h.meta('og:image').length, `${path}:og:image 數量`).toBe(1)
    expect.soft(h.meta('og:image')[0] ?? '', `${path}:og:image 須為絕對網址`).toMatch(new RegExp(`^${ORIGIN}/.+`))
    expect.soft(h.meta('twitter:card'), `${path}:twitter:card`).toEqual(['summary_large_image'])
    expect.soft(h.meta('robots').join(' '), `${path}:不可 noindex`).not.toContain('noindex')
    for (const ld of h.jsonLd) {
      let data: Record<string, unknown> | undefined
      expect.soft(() => (data = JSON.parse(ld)), `${path}:JSON-LD 須為合法 JSON`).not.toThrow()
      expect.soft(data?.['@context'], `${path}:JSON-LD @context`).toBe('https://schema.org')
    }
    if (path === '/' || path.startsWith('/courses/')) expect.soft(h.jsonLd.length, `${path}:應有 JSON-LD(組織/課程/麵包屑)`).toBeGreaterThan(0)

    const title = h.titles[0]
    if (title) {
      expect.soft(titles.get(title), `${path}:<title> 與 ${titles.get(title)} 重複`).toBeUndefined()
      titles.set(title, path)
    }
  }
})

test('og:image 檔案存在', async ({ request }) => {
  const h = parseHead(await (await request.get('/')).text())
  const img = h.meta('og:image')[0]
  const r = await request.get(new URL(img).pathname)
  expect(r.status()).toBe(200)
  expect(r.headers()['content-type']).toContain('image/')
})

// 一課或一章的頁面:/courses/<課程>/<課號或章節>、/topics/<主題>/<課號>
// 「做出自己的軟體」的零基礎階段(ai-tools,課號 1.x～3.x,網址 /courses/software/1-0…3-3)先不公開;課程頁本身照常收錄
const HIDDEN_PAGE = /^\/courses\/software\/[1-3]-\d$/
const LESSON_PAGE = /^\/(courses|topics)\/[^/]+\/[^/]+$/

test('每個預先產生的頁面與資料庫裡的單課頁:不是在 sitemap,就是 noindex', async ({ request }) => {
  const sitemap = new Set(sitemapPaths(await (await request.get('/sitemap.xml')).text()))
  const pages = [...distPagePaths(), ...(await databaseCoursePages(request)), ...(await databaseLessonPages(request)).map((p) => p.path)]
  for (const p of ['/login', '/admin', '/docs/live', '/studio', '/materials', '/materials/cover-designer', '/record']) {
    expect(pages, `dist 應有內部頁 ${p}`).toContain(p)
  }
  const { isDraft } = await unpublished(request)
  // 規劃中章節頁:資料庫沒有對應的課時不檢查
  const missing = new Set<string>()
  const maps = new Map<string, Set<string>>()
  for (const p of distSitemapPages()) {
    if (!p.lesson) continue
    const { course, id } = p.lesson
    if (!maps.has(course)) maps.set(course, new Set((await mapLessons(request, course)).map((l) => l.id)))
    if (!maps.get(course)!.has(id)) missing.add(p.loc.slice(ORIGIN.length))
  }
  let hidden = 0
  let notOpen = 0
  for (const path of pages) {
    if (missing.has(path)) continue
    // 未發布主題的頁:404、不進 sitemap(訪客的完整檢查見下面的測試)
    if (isDraft(path)) {
      expect.soft(sitemap.has(path), `${path}:未發布的主題不可在 sitemap`).toBe(false)
      expect.soft((await request.get(path, { maxRedirects: 0 })).status(), `${path}:狀態碼`).toBe(404)
      continue
    }
    // 有預先產生 HTML、但伺服器直接 301 的舊網址(轉址表)
    if (['/admin', '/studio', '/studio/git-sandbox'].includes(path)) {
      expect.soft(sitemap.has(path), `${path}:轉址不可在 sitemap`).toBe(false)
      expect.soft((await request.get(path, { maxRedirects: 0 })).status(), `${path}:狀態碼`).toBe(301)
      continue
    }
    if (isInternal(path)) {
      expect.soft(sitemap.has(path), `${path}:內部頁不可在 sitemap`).toBe(false)
      const r = await request.get(path, { maxRedirects: 0 })
      expect.soft(r.status(), `${path}:狀態碼`).toBe(200)
      expect.soft(r.headers()['x-robots-tag'], `${path}:X-Robots-Tag`).toBe('noindex, nofollow')
      const h = parseHead(await r.text())
      expect.soft(h.meta('robots'), `${path}:meta robots`).toEqual(['noindex, nofollow'])
      expect.soft(h.titles.length, `${path}:<title> 數量`).toBe(1)
    } else if (HIDDEN_PAGE.test(path)) {
      // 先不公開的單元:網址打得開,但不收錄、不進 sitemap
      hidden++
      expect.soft(sitemap.has(path), `${path}:先不公開的課不可在 sitemap`).toBe(false)
      const h = parseHead(await (await request.get(path)).text())
      expect.soft(h.meta('robots'), `${path}:先不公開的課要 noindex`).toEqual(['noindex, nofollow'])
    } else if (!sitemap.has(path)) {
      // 還沒開放或還沒有腳本的課不放進 sitemap,頁面也 noindex;其他公開頁都要在 sitemap
      notOpen++
      expect.soft(LESSON_PAGE.test(path), `${path}:公開頁應在 sitemap(或改為內部頁)`).toBe(true)
      const h = parseHead(await (await request.get(path)).text())
      expect.soft(h.meta('robots'), `${path}:還沒開放的課要 noindex`).toEqual(['noindex, nofollow'])
    }
  }
  expect(hidden, '要檢查到先不公開的課').toBeGreaterThan(0)
  expect(notOpen, '要檢查到還沒開放的課').toBeGreaterThan(0)
  // 英文課程總覽 /en/courses/<課> 對應中文的 /courses/<課>(有沒有英文版由 server 看資料庫的譯文)
  for (const path of sitemap) expect.soft(pages, `sitemap 的 ${path} 不是任何頁面`).toContain(path.replace(/^\/en(\/courses\/[^/]+)$/, '$1'))
})

// /sitemap.xml 的單課頁由 server 依資料庫展開:課開放(open)、有腳本而且單元沒有先不公開才收錄
test('sitemap 的課頁依資料庫:課開放才收錄', async ({ request }) => {
  const sitemap = new Set(sitemapPaths(await (await request.get('/sitemap.xml')).text()))
  let inCount = 0
  let outCount = 0
  const { isDraft } = await unpublished(request)
  for (const { path, course, lesson } of await databaseLessonPages(request)) {
    if (isDraft(path)) continue
    const open = lesson.status === 'open' && !(lesson as { hidden?: boolean }).hidden
    expect.soft(sitemap.has(path), `${path}(${course} ${lesson.id},資料庫 ${open ? 'open' : '未開放'})`).toBe(open)
    expect.soft((await request.get(path, { maxRedirects: 0 })).status(), `${path}:資料庫有的課都有頁面`).toBe(200)
    if (open) inCount++
    else outCount++
  }
  expect(inCount, '資料裡要有開放的課').toBeGreaterThan(0)
  expect(outCount, '資料裡要有還沒開放的課').toBeGreaterThan(0)
})

test('未發布的主題:訪客看不到主題頁、課程、單課、地圖與腳本,也不在 sitemap;已發布的照常', async ({ request }) => {
  const { topics, published, courses, topicPaths, isDraft } = await unpublished(request)
  const withPath = published.filter((t) => t.path)
  expect(topics.length, '資料裡要有未發布的主題').toBeGreaterThan(0)
  expect(withPath.length, '資料裡要有已發布、有主題頁的主題').toBeGreaterThan(0)
  expect(published.length, '資料裡要有已發布、沒有主題頁的主題').toBeGreaterThan(withPath.length)
  const visit = async (path: string, status: number) =>
    expect.soft((await request.get(GATED + path, { maxRedirects: 0 })).status(), path).toBe(status)

  const lessonPages = await databaseLessonPages(request)
  let scripts = 0
  for (const path of topicPaths) await visit(path, 404)
  for (const t of topics) await visit(`/api/topics/${t.id}/page`, 404)
  for (const c of courses) {
    for (const path of [`/courses/${c.id}`, `/en/courses/${c.id}`, `/api/courses/${c.id}/map`]) await visit(path, 404)
    for (const l of await mapLessons(request, c.id)) {
      if (l.status !== 'open' || !l.script) continue
      // 管理員拿得到,訪客的 404 是因為主題未發布,不是沒有這個檔
      expect((await request.get(`/api/scripts/${l.script}`)).status(), l.script).toBe(200)
      await visit(`/api/scripts/${l.script}`, 404)
      scripts++
    }
  }
  const pages = lessonPages.filter((p) => isDraft(p.path))
  for (const { path } of pages) await visit(path, 404)
  expect(scripts, '未發布的課要有開放、有腳本的課').toBeGreaterThan(0)
  expect(pages.length, '未發布的課要有單課頁').toBeGreaterThan(0)

  const sitemap = sitemapPaths(await (await request.get(`${GATED}/sitemap.xml`)).text())
  expect(sitemap.filter(isDraft), 'sitemap 不可有未發布的網址').toEqual([])
  for (const t of withPath) {
    await visit(t.path!, 200)
    expect.soft(sitemap, t.path).toContain(t.path)
  }
})

// 主題頁的結構化資料(JSON-LD)裡,課程清單的一課附不附 url 由 server 依資料庫決定:開放(open)的附、沒開放的不附,標記欄位不出現在回應裡
for (const { course, path } of [
  { course: 'kids', path: '/courses/kids' },
  { course: 'web', path: '/courses/web' },
  { course: 'launch', path: '/courses/launch' },
  { course: 'claude-code', path: '/courses/claude-code' },
]) {
  test(`${path} 的結構化資料:課程連結依資料庫`, async ({ request }) => {
    const html = await (await request.get(path)).text()
    expect(html).not.toContain('evoleapLesson')
    const blocks = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]) as { '@type': string })
    const list = blocks.find((b) => b['@type'] === 'ItemList') as unknown as { itemListElement: { name: string; url?: string }[] }
    const lessons = await mapLessons(request, course)
    const withUrl = new Set(list.itemListElement.filter((x) => x.url).map((x) => x.name.split(' ')[0]))
    // 有 url 的一定是資料庫裡開放的課(開放但還沒有課程頁的課不附,所以不要求每個開放的課都有)
    for (const id of withUrl) expect(lessons.find((l) => l.id === id)?.status, `${id} 附了 url`).toBe('open')
    expect(withUrl.size, '至少有一個開放的課附了 url').toBeGreaterThan(0)
    // 沒開放的課都沒有 url
    const notOpen = lessons.filter((l) => l.status !== 'open')
    expect(notOpen.length, '資料裡要有沒開放的課').toBeGreaterThan(0)
    for (const l of notOpen) expect(withUrl.has(l.id), `${l.id} 沒開放卻附了 url`).toBe(false)
  })
}

// 瀏覽器執行 JS 之後(爬蟲轉譯後的 DOM)結構化資料還是 server 依資料庫處理過的版本:開放的課有 url、沒有內部標記
test('/courses/kids 轉譯後的結構化資料仍附資料庫開放的課的 url', async ({ page, request }) => {
  await page.goto('/courses/kids')
  await expect(page.locator('h1').first()).toBeVisible()
  await page.waitForLoadState('networkidle')
  const texts = await page.locator('script[type="application/ld+json"][data-seo]').allTextContents()
  expect(texts.join('')).not.toContain('evoleapLesson')
  const list = texts.map((t) => JSON.parse(t) as { '@type': string }).find((b) => b['@type'] === 'ItemList') as unknown as { itemListElement: { url?: string }[] }
  const open = (await mapLessons(request, 'kids')).filter((l) => l.status === 'open')
  expect(open.length).toBeGreaterThan(0)
  expect(list.itemListElement.filter((x) => x.url).length, '轉譯後仍有開放的課的 url').toBeGreaterThan(0)
})

test('所有 /studio 頁都是 noindex', async ({ request }) => {
  const proposal = distPagePaths().filter((p) => p === '/studio' || p.startsWith('/studio/'))
  expect(proposal.length).toBeGreaterThanOrEqual(9)
  for (const path of proposal) {
    const r = await request.get(path)
    expect.soft(r.headers()['x-robots-tag'], path).toBe('noindex, nofollow')
    expect.soft(parseHead(await r.text()).meta('robots'), path).toEqual(['noindex, nofollow'])
  }
})

test('robots.txt 有 Sitemap、沒有封鎖全站', async ({ request }) => {
  const r = await request.get('/robots.txt')
  expect(r.status()).toBe(200)
  expect(r.headers()['content-type']).toContain('text/plain')
  const body = await r.text()
  expect(body).toMatch(new RegExp(`^Sitemap: ${ORIGIN}/sitemap\\.xml$`, 'm'))
  expect(body).toMatch(/^User-agent: \*$/m)
  expect(body).not.toMatch(/^Disallow:\s*\/\s*$/m)
})

for (const path of ['/nope', '/courses/nope', '/courses/software/999', '/courses/web/9-99', '/courses/advanced/1', '/docs/nope']) {
  test(`不存在的頁面回 404 + noindex:${path}`, async ({ request }) => {
    const r = await request.get(path, { maxRedirects: 0 })
    expect(r.status()).toBe(404)
    expect(r.headers()['content-type']).toContain('text/html')
    expect(r.headers()['x-robots-tag']).toBe('noindex, nofollow')
    const h = parseHead(await r.text())
    expect(h.meta('robots')).toEqual(['noindex, nofollow'])
    expect(h.canonical, '404 頁不應有 canonical').toEqual([])
    expect(h.titles).toHaveLength(1)
  })
}

// 研發基地沒有預先產生 HTML 的網址:管理員拿到研發基地首頁的 HTML(仍是 noindex),
// 前端路由顯示找不到頁面。沒有權限的人照舊導向登入或 404(e2e/studio-access.spec.ts)
test('研發基地不存在的頁面:管理員拿到研發基地的 HTML,前端顯示找不到頁面', async ({ request, page }) => {
  const r = await request.get('/studio/nope', { maxRedirects: 0 })
  expect(r.status()).toBe(200)
  expect(r.headers()['x-robots-tag']).toBe('noindex, nofollow')
  expect(parseHead(await r.text()).meta('robots')).toEqual(['noindex, nofollow'])
  await page.goto('/studio/nope')
  await expect(page.getByRole('heading', { level: 1, name: '找不到頁面' })).toBeVisible()
})

test('結尾斜線與 /index.html 以 301 導向正式網址(保留 query)', async ({ request }) => {
  const cases: [string, string][] = [
    ['/courses/software/', '/courses/software'],
    ['/studio/', '/studio/docs'],
    ['/courses/software/1/', '/courses/software/1'],
    ['/index.html', '/'],
    ['/courses/software/index.html', '/courses/software'],
    ['/courses/software/?a=1', '/courses/software?a=1'],
  ]
  for (const [from, to] of cases) {
    const r = await request.get(from, { maxRedirects: 0 })
    expect.soft(r.status(), from).toBe(301)
    expect.soft(r.headers()['location'], from).toBe(to)
  }
  // 不存在的頁面加斜線不導向,直接 404
  expect((await request.get('/nope/', { maxRedirects: 0 })).status()).toBe(404)
})

test('靜態檔:找不到回 404 而不是 HTML;/assets 長期快取、頁面 no-cache', async ({ request }) => {
  const missing = await request.get('/assets/does-not-exist.js')
  expect(missing.status()).toBe(404)
  expect(missing.headers()['content-type'] ?? '').not.toContain('text/html')
  expect((await request.get('/nope.css')).status()).toBe(404)

  const home = await request.get('/')
  expect(home.headers()['cache-control']).toBe('no-cache')
  expect(home.headers()['etag']).toBeTruthy()
  expect((await request.get('/courses/software')).headers()['cache-control']).toBe('no-cache')
  expect((await request.get('/nope')).headers()['cache-control']).toBe('no-cache')

  const html = await home.text()
  const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1])
  expect(assets.length, 'index.html 應引用 /assets/ 下的 JS/CSS').toBeGreaterThan(0)
  for (const a of assets) {
    const r = await request.get(a)
    expect.soft(r.status(), a).toBe(200)
    expect.soft(r.headers()['cache-control'], a).toBe('public, max-age=31536000, immutable')
  }
  const fav = await request.get('/favicon.svg')
  expect(fav.status()).toBe(200)
  expect(fav.headers()['cache-control']).toBe('public, max-age=3600')
})

test('條件式請求:帶 ETag 回 304', async ({ request }) => {
  const etag = (await request.get('/courses/software')).headers()['etag']
  const r = await request.get('/courses/software', { headers: { 'If-None-Match': etag } })
  expect(r.status()).toBe(304)
})

test('HEAD 請求:頁面 200、找不到 404,都沒有 body', async ({ request }) => {
  const ok = await request.head('/courses/software')
  expect(ok.status()).toBe(200)
  expect(ok.headers()['content-type']).toContain('text/html')
  expect((await ok.body()).length).toBe(0)
  const nf = await request.head('/nope')
  expect(nf.status()).toBe(404)
  expect(nf.headers()['x-robots-tag']).toBe('noindex, nofollow')
  expect((await nf.body()).length).toBe(0)
  const internal = await request.head('/studio')
  expect(internal.status()).toBe(200)
  expect(internal.headers()['x-robots-tag']).toBe('noindex, nofollow')
})

// 英文課程總覽:server 讀資料庫的譯文填 <head>(假資料 fixture.I18nEN);瀏覽器執行後的標題與描述和 server 一致
test('/en/courses/web:head 來自資料庫的譯文,瀏覽器端一致', async ({ page, request }) => {
  const h = parseHead(await (await request.get('/en/courses/web')).text())
  expect(h.titles).toEqual(['Test Course Four: test search title · evoleap'])
  expect(h.meta('description')).toEqual(['Test description: web.'])
  await page.goto('/en/courses/web')
  await page.waitForLoadState('networkidle')
  await expect(page).toHaveTitle(h.titles[0])
  await expect(page.locator('meta[name="description"][data-seo]')).toHaveAttribute('content', 'Test description: web.')
})
