import { describe, expect, it, vi } from 'vitest'
import { routes } from '../App'
import { allInternalRoutes } from '../studio/StudioApp'
import { isInternalPath } from '../site/internalPaths'
import { SITE_ORIGIN } from '../site/siteInfo'
import { hasEnglishPage, localeTarget } from '../i18n/locale'
import { COURSE_SHELLS, courseManifest, EN_PAGES, PAGES, renderCourseShell, robotsTxt, sitemapPages } from './build'
import { isCoursePage } from './coursePages'
import { COURSE_LIST } from '../content/topics'
import { findInternalPage } from './internalPages'
import { absoluteUrl, findPage, headTags, NOT_FOUND, PAGES as PUBLIC_PAGES, resolvePage } from './pages'

const indexable = PAGES.filter((p) => !p.noindex)
const INTERNAL_PREFIXES = ['/studio', '/docs', '/materials', '/record', '/login', '/admin', '/member', '/connect', '/practice']
const isInternal = (path: string) => INTERNAL_PREFIXES.some((p) => path === p || path.startsWith(p + '/'))
const shell = (kind: (typeof COURSE_SHELLS)[number]['kind']) => renderCourseShell('<html lang="zh-Hant"><head><title>x</title></head></html>', COURSE_SHELLS.find((s) => s.kind === kind)!)

describe('課程相關頁面(有哪些頁、內容都由 server 讀資料庫填,server/cmd/server/courseseo.go)', () => {
  it('沒有課程或主題清單:build 只輸出站名網址,新增課、主題不用改這裡', () => {
    expect(courseManifest()).toEqual({ site: expect.any(String), origin: SITE_ORIGIN, courseList: { name: COURSE_LIST.name, path: COURSE_LIST.path } })
    const home = PAGES.find((p) => p.path === '/')!
    expect(home.description).toBe(COURSE_LIST.description)
    expect(home.description!.length).toBeLessThanOrEqual(160)
    // 靜態頁裡沒有課程、主題頁(它們不在 PAGES、不進 sitemap-pages.json,由 server 依資料庫列)
    expect(PAGES.filter((p) => /^\/(courses|topics)\/[^/]+/.test(p.path))).toEqual([])
    expect(sitemapPages().filter((p) => /\/(courses|topics)\/[^/]+/.test(p.loc))).toEqual([])
  })

  it('任何課程網址的形狀都算課程頁(存不存在由 server 看資料庫);不像課程網址的不算', () => {
    const yes = ['/topics/software', '/topics/tech-news', '/courses/web', '/courses/tech-news', '/courses/tech-news/1-2', '/courses/software/intro', '/en/courses/web', '/courses/advanced/topic-1']
    expect(yes.filter((p) => !isCoursePage(p))).toEqual([])
    const no = ['/', '/courses', '/en/courses', '/topics', '/courses/web/a/b', '/courses/web/x.png', '/en/courses/web/1-3', '/courses/Web', '/topics/x/y', '/privacy']
    expect(no.filter(isCoursePage)).toEqual([])
  })

  it('單課頁的 HTML 樣板:canonical、og:url 與 og:type 留著空位', () => {
    const lesson = shell('lesson')
    expect(lesson).toContain('rel="canonical" href="https://evoleap.io%SEO_PATH%"')
    expect(lesson).toContain('content="%SEO_OGTYPE%"')
    expect(lesson).toContain('%SEO_TITLE%')
    expect(lesson).not.toContain('hreflang')
  })

  it('HTML 只留空位,不寫任何課程內容;課程總覽樣板有中英文 hreflang', () => {
    const overview = shell('overview')
    expect(overview).toContain('<title>%SEO_TITLE%</title>')
    expect(overview).toMatch(/<meta name="description" content="%SEO_DESCRIPTION%" data-seo><!--seo:robots-->/)
    expect(overview).toContain('<!--seo:jsonld--></head>')
    expect(overview).toContain(`rel="canonical" href="${SITE_ORIGIN}%SEO_PATH%"`)
    expect(overview).toContain(`hreflang="en" href="${SITE_ORIGIN}/en%SEO_PATH%"`)
    expect(overview).toContain(`hreflang="x-default" href="${SITE_ORIGIN}%SEO_PATH%"`)
    expect(overview).not.toContain('ld+json')
    // 主題頁沒有英文版
    expect(shell('topic')).not.toContain('hreflang')
    const en = shell('overview-en')
    expect(en).toContain('<html lang="en">')
    expect(en).toContain(`rel="canonical" href="${SITE_ORIGIN}/en%SEO_PATH%"`)
    expect(en).toContain(`hreflang="zh-Hant" href="${SITE_ORIGIN}%SEO_PATH%"`)
  })

  it('換頁時向 server 讀:沒有這一頁是 NOT_FOUND,讀不到是 null,/en 的單課頁 noindex', async () => {
    const page = { path: '/courses/web/0-1', title: 't', description: 'd' }
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(page)))
    vi.stubGlobal('fetch', fetchMock)
    expect(await resolvePage('/courses/web/0-1/')).toEqual(page)
    expect(await resolvePage('/en/courses/web/0-1')).toEqual({ ...page, noindex: true })
    expect(fetchMock).toHaveBeenLastCalledWith('/api/seo/page?path=%2Fcourses%2Fweb%2F0-1', expect.anything())
    fetchMock.mockImplementation(async () => new Response('', { status: 404 }))
    expect(await resolvePage('/courses/web')).toBe(NOT_FOUND)
    fetchMock.mockImplementation(async () => new Response('', { status: 503 }))
    expect(await resolvePage('/courses/web')).toBeNull()
    // 英文課程總覽用自己的網址向 server 讀(有沒有英文版由 server 決定),不另加 noindex
    fetchMock.mockImplementation(async () => new Response(JSON.stringify({ ...page, path: '/en/courses/web', lang: 'en' })))
    expect(await resolvePage('/en/courses/web')).toEqual({ ...page, path: '/en/courses/web', lang: 'en' })
    expect(fetchMock).toHaveBeenLastCalledWith('/api/seo/page?path=%2Fen%2Fcourses%2Fweb', expect.anything())
    // 不是課程頁(含課程清單的英文頁)不打 API
    fetchMock.mockClear()
    expect((await resolvePage('/en/courses'))?.lang).toBe('en')
    expect(await resolvePage('/privacy')).toBe(findPage('/privacy'))
    expect(fetchMock).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
})

describe('PAGES', () => {
  it('paths are unique', () => {
    const paths = PAGES.map((p) => p.path)
    expect(paths.filter((p, i) => paths.indexOf(p) !== i)).toEqual([])
  })

  it.each(PAGES.map((p) => p.path))('%s is a clean site path', (path) => {
    expect(path.startsWith('/')).toBe(true)
    if (path !== '/') expect(path.endsWith('/')).toBe(false)
    expect(path.split('/').pop()).not.toContain('.')
  })

  it('titles are unique among indexable pages', () => {
    const titles = indexable.map((p) => p.title)
    expect(titles.filter((t, i) => titles.indexOf(t) !== i)).toEqual([])
  })

  it.each(indexable.map((p) => [p.path, p.description] as const))('%s has a 20–160 char description', (_, d) => {
    expect(d.trim()).toBe(d)
    expect(d.length).toBeGreaterThanOrEqual(20)
    expect(d.length).toBeLessThanOrEqual(160)
  })

  it('every page has a non-empty title and description', () => {
    for (const p of PAGES) {
      expect(p.title.trim(), p.path).not.toBe('')
      expect(p.description.trim(), p.path).not.toBe('')
    }
  })

  it('internal prefixes are noindex, public pages are indexable', () => {
    for (const p of PAGES) expect(!!p.noindex, p.path).toBe(isInternal(p.path))
  })

  it('home and the course pages are indexable', () => {
    expect(indexable.map((p) => p.path)).toEqual(expect.arrayContaining(['/', '/privacy', '/terms', '/refund']))
  })
})

describe('公開與內部資料分開', () => {
  it('公開的 PAGES 不列研發基地的內部頁', () => {
    expect(PUBLIC_PAGES.filter((p) => isInternalPath(p.path)).map((p) => p.path)).toEqual([])
  })

  it('findInternalPage 找得到內部頁,結尾斜線視為同一頁', () => {
    expect(findInternalPage('/studio').path).toBe('/studio')
    expect(findInternalPage('/studio/').path).toBe('/studio')
    expect(findInternalPage('/studio/no-such-page')).toBe(NOT_FOUND)
  })
})

describe('URL helpers', () => {
  it('absoluteUrl uses https://evoleap.io', () => {
    expect(SITE_ORIGIN).toBe('https://evoleap.io')
    expect(absoluteUrl('/')).toBe('https://evoleap.io/')
    expect(absoluteUrl('/courses/software')).toBe('https://evoleap.io/courses/software')
  })

  it('findPage ignores a trailing slash and falls back to NOT_FOUND', () => {
    expect(findPage('/').path).toBe('/')
    expect(findPage('/privacy/').path).toBe('/privacy')
    expect(findPage('/no-such-page')).toBe(NOT_FOUND)
  })

  it('canonical / og:url point at the absolute URL; robots noindex only on noindex pages', () => {
    for (const p of PAGES) {
      const tags = headTags(p)
      const canonical = tags.find((t) => t.tag === 'link' && t.attrs.rel === 'canonical')
      expect(canonical?.attrs.href, p.path).toBe(absoluteUrl(p.path))
      expect(canonical?.attrs.href.startsWith('https://evoleap.io')).toBe(true)
      const robots = tags.find((t) => t.tag === 'meta' && t.attrs.name === 'robots')
      expect(!!robots, p.path).toBe(!!p.noindex)
    }
  })

  it('NOT_FOUND has no canonical and is noindex', () => {
    const tags = headTags(NOT_FOUND)
    expect(tags.some((t) => t.tag === 'link' && t.attrs.rel === 'canonical')).toBe(false)
    expect(tags.some((t) => t.tag === 'meta' && t.attrs.name === 'robots')).toBe(true)
  })

  it('JSON-LD is escaped and parses', () => {
    for (const p of PAGES)
      for (const t of headTags(p))
        if (t.tag === 'script') {
          expect(t.text).not.toContain('<')
          expect(() => JSON.parse(t.text)).not.toThrow()
        }
  })
})

describe('sitemap 頁面清單(sitemap-pages.json)', () => {
  const pages = sitemapPages()

  it('只有可收錄的靜態頁面:不含 noindex 與內部頁,網址不重複;課程相關頁面由 server 依資料庫列', () => {
    expect(pages.map((p) => p.loc)).toEqual([...PAGES, ...EN_PAGES].filter((p) => !p.noindex).map((p) => absoluteUrl(p.path)))
    expect(new Set(pages.map((p) => p.loc)).size).toBe(pages.length)
    for (const p of pages) expect(isInternal(new URL(p.loc).pathname), p.loc).toBe(false)
    expect(pages.some((p) => p.lessonsOf || p.lesson)).toBe(false)
  })

  it('priorities are within 0–1', () => {
    for (const p of pages) {
      if (p.priority === undefined) continue
      expect(p.priority).toBeGreaterThanOrEqual(0)
      expect(p.priority).toBeLessThanOrEqual(1)
    }
  })
})

describe('robots.txt', () => {
  const txt = robotsTxt()
  it('points at the sitemap and does not block the site', () => {
    expect(txt).toContain('Sitemap: https://evoleap.io/sitemap.xml')
    expect(txt).toContain('User-agent: *')
    expect(txt).not.toMatch(/^Disallow:\s*\/\s*$/m)
  })
})

describe('routes ↔ PAGES', () => {
  const routePaths = [...routes, ...allInternalRoutes].map((r) => r.path)
  const pagePaths = PAGES.map((p) => p.path)
  // 主題頁、課程總覽、單課的 SEO 由 server 看資料庫,不需要 PAGES 條目
  const courseRoute = (p: string) => isCoursePage(p.replace(/:[a-z]+/g, 'x'))

  it('route paths are unique', () => {
    expect(routePaths.filter((p, i) => routePaths.indexOf(p) !== i)).toEqual([])
  })

  it('every route has a PAGES entry', () => {
    // /courses 只給 /en/courses 用(中文由 server 301 到 /),不需要 PAGES 條目
    const REDIRECT_ONLY = ['/courses']
    expect(routePaths.filter((p) => !pagePaths.includes(p) && !REDIRECT_ONLY.includes(p) && !courseRoute(p))).toEqual([])
  })

  it('every PAGES entry has a route', () => {
    expect(pagePaths.filter((p) => !routePaths.includes(p))).toEqual([])
  })
})

describe('英文版(/en/...)', () => {
  const en = sitemapPages().filter((p) => p.loc.startsWith(absoluteUrl('/en/')))

  const enAll = [...EN_PAGES, { path: '/en/courses/web', lang: 'en' as const, title: 't', description: 'd' }]
  const alternates = (p: Parameters<typeof headTags>[0]) => headTags(p).filter((t) => t.tag === 'link' && t.attrs.rel === 'alternate')

  it('課程清單與每門課的總覽有英文頁,各自有 canonical 與 hreflang(中文頁與英文頁互相指)', () => {
    expect(en.map((p) => p.loc)).toContain(absoluteUrl('/en/courses'))
    for (const p of enAll) expect(alternates(p).map((t) => t.attrs.hreflang), p.path).toEqual(['zh-Hant', 'en', 'x-default'])
    // 中文首頁(全部課程)與 /en/courses 互相指,x-default 指中文首頁
    const hrefs = (p: Parameters<typeof headTags>[0]) => Object.fromEntries(alternates(p).map((t) => [t.attrs.hreflang, t.attrs.href]))
    const want = { 'zh-Hant': absoluteUrl('/'), en: absoluteUrl('/en/courses'), 'x-default': absoluteUrl('/') }
    expect(hrefs(PAGES.find((p) => p.path === '/')!)).toEqual(want)
    expect(hrefs(EN_PAGES.find((p) => p.path === '/en/courses')!)).toEqual(want)
    const zh = alternates({ path: '/courses/web', title: 't', description: 'd' })
    expect(zh.map((t) => t.attrs.href)).toContain(absoluteUrl('/en/courses/web'))
    // server 說這門課沒有英文版:不放 hreflang
    expect(alternates({ path: '/courses/web', title: 't', description: 'd', noEnglish: true })).toEqual([])
  })

  it('英文課程總覽不寫任何課程內容:只留空位,哪一課有英文版由 server 看資料庫', () => {
    const html = shell('overview-en')
    expect(html).toContain('<html lang="en">')
    expect(html).toContain('<title>%SEO_TITLE%</title>')
    expect(html).toContain(`rel="canonical" href="${absoluteUrl('/en')}%SEO_PATH%"`)
  })

  it('沒有英文版的 /en/... 頁用中文頁的資料並 noindex;英文頁不在中文路由裡', () => {
    expect(findPage('/en/login').noindex).toBe(true)
    expect(findPage('/en/nope')).toBe(NOT_FOUND)
    expect(enAll.every((p) => p.lang === 'en' && !routes.some((r) => r.path === p.path))).toBe(true)
  })
  it('語言切換的判斷(locale.ts)與英文頁清單一致:每個英文頁都換得過去,/en/ 底下不是英文頁的路徑不會被導去', () => {
    for (const p of enAll) {
      const zhPath = p.path.slice('/en'.length)
      expect(hasEnglishPage(zhPath)).toBe(true)
      expect(localeTarget('en', zhPath)).toBe(p.path)
    }
    expect(localeTarget('en', '/login')).toBeNull()
  })
})
