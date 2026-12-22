// build 時把 pages.ts、coursePages.ts 的資料轉成檔案內容(只有字串處理,檔案讀寫在 scripts/seo.mjs)。
import { COURSE_LIST } from '../content/topics'
import { SITE_NAME, SITE_ORIGIN } from '../site/siteInfo'
import { INTERNAL_PAGES } from './internalPages'
import { EN_PAGES, EN_PREFIX } from './enPages'
import { absoluteUrl, headTags, languageAlternates, NOT_FOUND, PAGES as PUBLIC_PAGES, type HeadTag, type PageMeta } from './pages'

export { isCoursePage } from './coursePages'
export { EN_PAGES, NOT_FOUND }

/** 內容在 build 就決定的頁面(公開頁 + 內部頁);課程相關頁面由 server 看資料庫(COURSE_SHELLS 是它們的 HTML 樣板) */
export const PAGES: PageMeta[] = [...PUBLIC_PAGES, ...INTERNAL_PAGES]

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function renderTag(t: HeadTag): string {
  const attrs = Object.entries({ ...t.attrs, 'data-seo': '' })
    .map(([k, v]) => (v === '' ? ` ${k}` : ` ${k}="${escapeHtml(v)}"`))
    .join('')
  return t.tag === 'script' ? `<script${attrs}>${t.text}</script>` : `<${t.tag}${attrs}>`
}

/** 把 vite build 產生的 index.html 換成這一頁的 <title> 與 SEO 標籤。 */
export function renderPage(template: string, page: PageMeta): string {
  const head = [`<title>${escapeHtml(page.title)}</title>`, ...headTags(page).map(renderTag)].join('\n    ')
  let out = template.replace(/<title>[\s\S]*?<\/title>/, () => head)
  if (page.lang === 'en') out = out.replace('<html lang="zh-Hant">', '<html lang="en">')
  if (out === template) throw new Error('index.html 缺少 <title>,無法插入 SEO 標籤')
  return out
}

// 課程相關頁面 HTML 的空位:server(courseseo.go)用資料庫的資料填入,兩邊的字串要一致
const TITLE_SLOT = '%SEO_TITLE%'
const DESCRIPTION_SLOT = '%SEO_DESCRIPTION%'
const ROBOTS_SLOT = '<!--seo:robots-->'
const JSONLD_SLOT = '<!--seo:jsonld-->'
// 網址(canonical、og:url、hreflang)與 og:type 的空位:網址是這一頁的中文網址(英文總覽的 /en 前綴已寫在樣板裡)
const PATH_SLOT = '%SEO_PATH%'
const OGTYPE_SLOT = '%SEO_OGTYPE%'

/** 課程相關頁面的 HTML 樣板種類:每一種所有頁共用一份(哪些頁存在由 server 看資料庫,新增課、主題不用重新 build) */
export const COURSE_SHELLS = [
  { kind: 'topic', file: 'course-shells/topic.html', path: PATH_SLOT },
  { kind: 'overview', file: 'course-shells/overview.html', path: PATH_SLOT, alternates: true },
  { kind: 'overview-en', file: 'course-shells/overview-en.html', path: `${EN_PREFIX}${PATH_SLOT}`, lang: 'en', alternates: true },
  { kind: 'lesson', file: 'course-shells/lesson.html', path: PATH_SLOT },
] as const satisfies readonly { kind: string; file: string; path: string; lang?: 'en'; alternates?: boolean }[]

type CourseShell = (typeof COURSE_SHELLS)[number]

/** 課程相關頁面的 HTML:固定的標籤(og:image…)在這裡產生,網址與課程資料的部分留空位,不寫任何課程內容 */
export function renderCourseShell(template: string, shell: CourseShell): string {
  const lang = 'lang' in shell ? shell.lang : undefined
  let out = renderPage(template, { path: shell.path, title: TITLE_SLOT, description: DESCRIPTION_SLOT, ogType: OGTYPE_SLOT as 'website', lang })
  if ('alternates' in shell) {
    const links = [
      { lang: 'zh-Hant', path: PATH_SLOT },
      { lang: 'en', path: `${EN_PREFIX}${PATH_SLOT}` },
      { lang: 'x-default', path: PATH_SLOT },
    ].map((a) => renderTag({ tag: 'link', attrs: { rel: 'alternate', hreflang: a.lang, href: absoluteUrl(a.path) } }))
    out = out.replace(/<link rel="canonical"[^>]*>/, (m) => [m, ...links].join('\n    '))
  }
  return out.replace(/<meta name="description"[^>]*>/, (m) => `${m}${ROBOTS_SLOT}`).replace('</head>', () => `${JSONLD_SLOT}</head>`)
}

/** dist/course-pages.json:server 組課程頁用的站名與網址(沒有課程或主題清單) */
export function courseManifest() {
  return { site: SITE_NAME, origin: SITE_ORIGIN, courseList: { name: COURSE_LIST.name, path: COURSE_LIST.path } }
}

/** dist 內的輸出路徑:/ → index.html、/courses/software → courses/software/index.html */
export function outputFile(page: Pick<PageMeta, 'path'>): string {
  return page === NOT_FOUND ? '404.html' : `${page.path.slice(1)}${page.path === '/' ? '' : '/'}index.html`
}

/** sitemap-pages.json 的一筆:build 只輸出「可收錄的頁面清單」,不判斷課開放了沒有 */
export interface SitemapPage {
  loc: string
  priority?: number
  /** 各語言版本(含自己);server 輸出成 xhtml:link hreflang */
  alternates?: { lang: string; loc: string }[]
  /** 英文版取決於這門課(課程 id)有沒有英文譯文:沒有時 server 拿掉 alternates;englishOnly(本身是英文頁)整筆不列 */
  english?: string
  englishOnly?: boolean
  /** 這一頁是哪一課;server 的 /sitemap.xml 依資料庫裡那一課的狀態,只收錄已開放(open)的課 */
  lesson?: { course: string; id: string }
  /** 這一筆不是一頁,而是一門課的單課頁(loc 是課程網址):server 依資料庫展開成每個已開放的課;staged 是軟體課的網址規則 */
  lessonsOf?: { course: string; staged?: boolean }
}

/** 可收錄的靜態頁面(不含內部頁、noindex 的頁);課程相關頁面(主題頁、課程總覽與英文版、單課)不在這裡,由 server 依資料庫列出(server/cmd/server/sitemap.go) */
export function sitemapPages(): SitemapPage[] {
  const entry = (p: PageMeta): SitemapPage => {
    const alternates = languageAlternates(p.path, p.lang)
    return {
      loc: absoluteUrl(p.path),
      ...(alternates.length ? { alternates: alternates.map((a) => ({ lang: a.lang, loc: absoluteUrl(a.path) })) } : {}),
      ...(p.sitemapPriority === undefined ? {} : { priority: p.sitemapPriority }),
    }
  }
  return [...PAGES, ...EN_PAGES].filter((p) => !p.noindex).map(entry)
}

export function robotsTxt(): string {
  // 內部頁(/studio、/docs、/materials)不在這裡 Disallow:被 Disallow 的頁面爬蟲不會抓取,
  // 就看不到頁面上的 noindex,反而可能只憑外部連結把網址列進搜尋結果。
  // 內部頁改由 meta robots noindex + X-Robots-Tag 排除收錄。
  return ['User-agent: *', 'Allow: /', '', `Sitemap: ${absoluteUrl('/sitemap.xml')}`, ''].join('\n')
}
