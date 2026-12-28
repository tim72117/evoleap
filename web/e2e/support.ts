// E2E 共用工具(不是測試檔;Playwright 只收 *.spec.ts)。
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, type APIRequestContext, type Locator, type Page, type TestInfo } from '@playwright/test'

export const ORIGIN = 'https://evoleap.io'
export const DIST = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist')

/** 內部頁(不收錄、不進 sitemap):網址開頭 */
export const INTERNAL_PREFIXES = ['/login', '/admin', '/docs', '/base', '/studio', '/materials', '/member', '/connect', '/practice', '/record']
export const isInternal = (path: string) =>
  INTERNAL_PREFIXES.some((p) => path === p || path.startsWith(p + '/'))

/** 只在 desktop project 跑(純 HTTP 檢查,不需要每個 viewport 重跑) */
export function desktopOnly(testInfo: TestInfo) {
  return testInfo.project.name !== 'desktop'
}

function readDist(file: string): string {
  try {
    return readFileSync(join(DIST, file), 'utf8')
  } catch {
    throw new Error(`找不到 dist/${file}:E2E 測的是正式 build,請先在 web/ 執行 npm run build`)
  }
}

/** sitemap.xml 的 <loc> → 站內路徑 */
export function sitemapPaths(xml: string): string[] {
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => {
    const url = m[1].replace(/&amp;/g, '&')
    return url.startsWith(ORIGIN) ? url.slice(ORIGIN.length) || '/' : url
  })
}

/** build 產生的「可收錄的頁面清單」(dist/sitemap-pages.json);/sitemap.xml 由 server 依資料庫從這份清單產生 */
export interface SitemapPageEntry {
  loc: string
  priority?: number
  lesson?: { course: string; id: string }
  /** 一門課的單課頁(loc 是課程網址),server 依資料庫展開;build 的清單已不含(課程相關頁面由資料庫決定) */
  lessonsOf?: { course: string; staged?: boolean }
}
export function distSitemapPages(): SitemapPageEntry[] {
  return JSON.parse(readDist('sitemap-pages.json')) as SitemapPageEntry[]
}

/** 收集測試時(server 還沒啟動)從磁碟讀固定網址的可收錄頁面路徑(主題頁、課程總覽、單課頁在資料庫,見 databaseCoursePages、databaseLessonPages) */
export function distSitemapPaths(): string[] {
  return distSitemapPages().filter((p) => !p.lessonsOf).map((p) => (p.loc.startsWith(ORIGIN) ? p.loc.slice(ORIGIN.length) || '/' : p.loc))
}

/** 資料庫裡有自己總覽頁的課(管理員看得到全部,含未發布主題的課;沒有主題的課不是公開頁) */
async function databaseCourses(request: APIRequestContext): Promise<string[]> {
  const res = await request.get('/api/courses')
  expect(res.status()).toBe(200)
  const { courses } = (await res.json()) as { courses: { id: string; topicId?: string; overview?: boolean }[] }
  return courses.filter((c) => c.topicId && c.overview !== false).map((c) => c.id)
}

/** 資料庫裡的主題頁(/topics/<主題>)與課程總覽:有哪些頁由資料庫決定,不在 dist 裡 */
export async function databaseCoursePages(request: APIRequestContext): Promise<string[]> {
  const res = await request.get('/api/topics')
  expect(res.status()).toBe(200)
  const { topics } = (await res.json()) as { topics: { id: string; path?: string }[] }
  const topicPages = topics.map((t) => t.path || `/topics/${t.id}`).filter((p) => p.startsWith('/topics/'))
  return [...topicPages, ...(await databaseCourses(request)).map((id) => `/courses/${id}`)]
}

/** 資料庫裡每一課的單課網址(網址規則同 src/content/catalog.ts 的 lessonUrl) */
export async function databaseLessonPages(request: APIRequestContext): Promise<{ path: string; course: string; lesson: MapLesson }[]> {
  const out: { path: string; course: string; lesson: MapLesson }[] = []
  for (const course of await databaseCourses(request)) {
    const staged = course === 'software'
    for (const lesson of await mapLessons(request, course)) {
      const num = staged && lesson.id.startsWith('0.') ? lesson.id.slice(2) : lesson.id
      out.push({ path: `/courses/${course}/${num.split('.').join('-')}`, course, lesson })
    }
  }
  return out
}

/** dist 內所有預先產生的頁面路徑(dist/<路由>/index.html) */
export function distPagePaths(): string[] {
  readDist('index.html')
  const out: string[] = []
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name)
      if (statSync(full).isDirectory()) {
        if (name !== 'assets') walk(full)
      } else if (name === 'index.html') {
        const rel = relative(DIST, dir).split(sep).join('/')
        out.push(rel ? `/${rel}` : '/')
      }
    }
  }
  walk(DIST)
  return out.sort()
}

// ---- 簡易 HTML <head> 解析(build 產物格式固定,不需要完整 parser) ----

function attrs(tag: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const m of tag.matchAll(/([a-zA-Z:_-]+)(?:="([^"]*)")?/g)) {
    if (m[1] === 'meta' || m[1] === 'link') continue
    out[m[1].toLowerCase()] = (m[2] ?? '')
      .replace(/&quot;/g, '"')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
  }
  return out
}

export interface Head {
  htmlLang: string | undefined
  titles: string[]
  metas: Record<string, string>[]
  links: Record<string, string>[]
  jsonLd: string[]
  /** name= 或 property= 為 key 的 meta 的所有 content */
  meta(key: string): string[]
  canonical: string[]
}

export function parseHead(html: string): Head {
  const head = html.split(/<\/head>/i)[0]
  const metas = [...head.matchAll(/<meta\b[^>]*>/gi)].map((m) => attrs(m[0]))
  const links = [...head.matchAll(/<link\b[^>]*>/gi)].map((m) => attrs(m[0]))
  return {
    htmlLang: html.match(/<html\b[^>]*\blang="([^"]*)"/i)?.[1],
    titles: [...head.matchAll(/<title>([\s\S]*?)<\/title>/gi)].map((m) =>
      m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&'),
    ),
    metas,
    links,
    jsonLd: [...head.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]),
    meta: (key) => metas.filter((m) => m.name === key || m.property === key).map((m) => m.content ?? ''),
    canonical: links.filter((l) => l.rel === 'canonical').map((l) => l.href ?? ''),
  }
}

// ---- 瀏覽器錯誤收集 ----

/** 收集 console.error、未捕捉的例外與失敗的請求;回傳的陣列會持續累積 */
export function collectErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console.error: ${m.text()} (${m.location().url})`)
  })
  page.on('requestfailed', (r) => {
    // 換頁時中斷的請求不算錯誤
    if (r.failure()?.errorText !== 'net::ERR_ABORTED') errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`)
  })
  page.on('response', (r) => {
    if (r.status() >= 400 && new URL(r.url()).origin === new URL(page.url() || r.url()).origin) {
      errors.push(`HTTP ${r.status()}: ${r.url()}`)
    }
  })
  return errors
}

// ---- 登入 ----

/** 註冊一個新帳號(註冊後即登入,cookie 留在 page 的 context):序章以外的單課要登入才能看 */
export async function loginAsNewStudent(page: Page, tag = 'student'): Promise<void> {
  const email = `e2e-${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
  expect((await page.request.post('/api/auth/register', { data: { email, password: 'secret-pass-123', name: '' } })).status()).toBe(200)
}

/** 手機直拿時影片預設是直式舞台;要測橫式版面時,網址加上 ?aspect=landscape */
export const landscape = (path: string): string => `${path}${path.includes('?') ? '&' : '?'}aspect=landscape`

/** 用點連結進到播放頁之後,手機上改成橫式(同一頁加 ?aspect=landscape 重新開) */
export async function ensureLandscape(page: Page): Promise<void> {
  await page.locator('.vp').first().waitFor()
  if (await page.locator('.vp-portrait').count()) await page.goto(landscape(new URL(page.url()).pathname))
}

/** 照正式設定跑的 server(訪客看到的狀態和正式站一樣;預設的 server 為 -open-studio,每個人都當管理員) */
export const GATED = `http://127.0.0.1:${Number(process.env.E2E_PORT ?? 8198) + 1}`

/** 課程地圖裡的一課,加上依資料算出來的、未登入的人在課程清單看到的標示 */
export interface MapLesson {
  /** 在先不公開的單元裡 */
  hidden?: boolean
  id: string
  title: string
  status: string
  script?: string
  /** 這一課實際的存取方式:課沒寫就照整門課 */
  access: string
  label: '' | '登入後學習' | '規劃中' | '草稿'
}

/**
 * 讀課程地圖(GET /api/courses/{id}/map),依順序回傳每一課。標示由資料決定,不寫死課號或「前幾課」:
 * 開放的課 access 是 free 不標示,其他標「登入後學習」;還沒開放的標「規劃中」(管理員看到草稿標「草稿」)。
 * base 是要測的 server(預設測試的 server;訪客的畫面用 GATED)。
 */
/** units:只取這幾個單元的課(「做出自己的軟體」的單元是階段:tools、ai-tools、vibe-coding-basics) */
export async function mapLessons(request: APIRequestContext, courseId: string, base = '', units?: string[]): Promise<MapLesson[]> {
  const res = await request.get(`${base}/api/courses/${courseId}/map`)
  expect(res.status()).toBe(200)
  const map = (await res.json()) as { access: string; units: { id: string; hidden?: boolean; lessons: { id: string; title: string; status: string; script?: string; access?: string }[] }[] }
  return map.units.filter((u) => !units || units.includes(u.id)).flatMap((u) =>
    u.lessons.map((l) => {
      const access = l.access || map.access
      const label = l.status === 'open' ? (access === 'free' ? '' : '登入後學習') : l.status === 'draft' ? '草稿' : '規劃中'
      return { id: l.id, title: l.title, status: l.status, script: l.script, access, label, hidden: u.hidden } as MapLesson
    }),
  )
}

/** 課程清單裡的這一列標示和資料算出來的一樣(開放的課有標示、還沒開放的沒有連結) */
export async function expectLabel(row: Locator, lesson: MapLesson): Promise<void> {
  if (lesson.label === '登入後學習') await expect(row.getByRole('img', { name: '登入後學習' }), lesson.id).toBeVisible()
  else if (lesson.label) await expect(row, lesson.id).toContainText(lesson.label)
  else {
    await expect(row.getByText('試看', { exact: true }), lesson.id).toHaveCount(0)
    await expect(row.getByRole('img', { name: '登入後學習' }), lesson.id).toHaveCount(0)
  }
  if (lesson.status !== 'open' && lesson.label === '規劃中') await expect(row.getByRole('link'), lesson.id).toHaveCount(0)
}

/** 從各章節刻度往前一點開始播,播到互動點(某個選項出現)為止 */
export async function reachMoment(page: Page, option: Locator): Promise<void> {
  const slider = page.locator('.vp-bar')
  await expect(page.locator('.vp-ticks i').first()).toBeAttached({ timeout: 15_000 })
  const marks = [0, ...(await page.locator('.vp-ticks i').evaluateAll((els) => els.map((el) => parseFloat((el as HTMLElement).style.left))))]
  for (const pct of marks) {
    if (await option.isVisible()) return
    const box = (await page.locator('.vp-track').boundingBox())!
    await slider.dispatchEvent('pointerdown', { clientX: box.x + (box.width * Math.max(0, pct - 0.3)) / 100, clientY: box.y + box.height / 2, pointerId: 1, button: 0, isPrimary: true })
    await slider.dispatchEvent('pointerup', { clientX: box.x + (box.width * Math.max(0, pct - 0.3)) / 100, clientY: box.y + box.height / 2, pointerId: 1, button: 0, isPrimary: true })
    const paused = await page.locator('.vp').evaluate((el) => el.classList.contains('paused'))
    if (paused) await page.locator('.vp-play').first().dispatchEvent('click')
    // 等到下一個章節刻度為止(最多 30 秒),互動點可能在章節中段
    const dur = Number(await slider.getAttribute('aria-valuemax'))
    const next = marks.find((m) => m > pct + 0.01) ?? 100
    await option.waitFor({ state: 'visible', timeout: Math.min(30_000, ((next - pct) / 100) * dur * 1000 + 2_000) }).catch(() => {})
  }
  await expect(option).toBeVisible()
}

/**
 * 資料庫裡未發布的主題與它們的課(讀 -open-studio 的 server,管理員看得到)。
 * isDraft:這個頁面路徑是不是它們的(主題頁、課程頁與底下的單課頁,含英文版),訪客打開是 404、不進 sitemap。
 */
export async function unpublished(request: APIRequestContext) {
  const list = async <T>(url: string, key: string) => {
    const res = await request.get(url)
    expect(res.status(), url).toBe(200)
    return ((await res.json()) as Record<string, T[]>)[key]
  }
  const all = await list<{ id: string; path?: string; draft?: boolean }>('/api/topics', 'topics')
  const courses = (await list<{ id: string; topicId: string; draft?: boolean }>('/api/courses', 'courses')).filter((c) => c.draft)
  const topics = all.filter((t) => t.draft)
  const topicPaths = new Set(topics.flatMap((t) => [`/topics/${t.id}`, ...(t.path ? [t.path] : [])]))
  const isDraft = (path: string) => {
    const p = path.replace(/^\/en(?=\/)/, '')
    return topicPaths.has(p) || courses.some((c) => p === `/courses/${c.id}` || p.startsWith(`/courses/${c.id}/`))
  }
  return { topics, published: all.filter((t) => !t.draft), courses, topicPaths, isDraft }
}
