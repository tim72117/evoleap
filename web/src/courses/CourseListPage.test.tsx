// 全部課程頁:清單來自 GET /api/courses;這裡驗證分組、主題連結、讀取中與讀不到的畫面。
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { fetchCourseList, groupByTopic, type CourseListItem, type CourseListState } from '../content/courseList'
import type { CourseMapState } from '../content/courseMap'
import { zh } from '../i18n/zh'

vi.mock('../content/courseMap', async (orig) => ({
  ...(await orig<typeof import('../content/courseMap')>()),
  useCourseMapStates: (ids: string[]): Record<string, CourseMapState> => Object.fromEntries(ids.map((id) => [id, mapOf(id)])),
}))
function mapOf(id: string): CourseMapState {
  return id === 'software'
      ? {
          status: 'ready',
          map: {
            id,
            title: '做出自己的軟體',
            access: 'login-free',
            units: [
              { id: '1', title: '起步', subtitle: '', label: '起步', lessons: [{ id: '1.1', title: 'a', summary: '', access: 'free', status: 'open', script: 'a.json' }, { id: '1.2', title: 'b', summary: '', access: 'free', status: 'planned' }] },
              { id: '2', title: '藏起來', subtitle: '', hidden: true, lessons: [{ id: '2.1', title: 'c', summary: '', access: 'free', status: 'open' }] },
            ],
          },
        }
      : id === 'gone'
        ? { status: 'error', missing: true }
      : id === 'agent'
        ? { status: 'ready', map: { id, title: '代理', access: 'login-free', units: [{ id: '0', title: '單元', subtitle: '', lessons: [] }] } }
        : id === 'dev'
          ? {
              status: 'ready',
              map: {
                id,
                title: '研發素材',
                access: 'login-free',
                units: [{ id: '1', title: '待融入', subtitle: '', hidden: true, lessons: [{ id: '1.1', title: 'd', summary: '', access: 'free', status: 'draft', script: 'x.json' }, { id: '1.2', title: 'e', summary: '', access: 'free', status: 'draft', script: 'y.json' }] }],
              },
            }
          : { status: 'loading' }
}
let list: CourseListState = { status: 'loading' }
vi.mock('../content/courseList', async (orig) => ({ ...(await orig<typeof import('../content/courseList')>()), useCourseList: () => list }))
let admin = false
vi.mock('../auth/AuthContext', () => ({ useAuth: () => (admin ? { status: 'user', user: { id: 'a', isAdmin: true } } : { status: 'guest' }) }))
vi.mock('../i18n/I18nProvider', () => ({ useT: () => zh, useLocale: () => ({ locale: 'zh' }) }))
vi.mock('../site/SiteLayout', () => ({ SiteLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }))

const { CourseListPage } = await import('./CourseListPage')

const item = (id: string, topic: string, extra: Partial<CourseListItem> = {}): CourseListItem => ({ id, title: `課 ${id}`, access: 'login-free', topicId: topic.toLowerCase(), topic, topicSlogan: `${topic}標語`, ...extra })

describe('groupByTopic', () => {
  it('連續同主題的課分成一組,順序不變', () => {
    const g = groupByTopic([item('a', 'A'), item('b', 'A'), item('c', 'B'), item('d', 'A')])
    expect(g.map((x) => [x.topic, x.courses.map((c) => c.id)])).toEqual([['A', ['a', 'b']], ['B', ['c']], ['A', ['d']]])
  })
  it('topicPath 省略時連到這組第一門課的總覽頁', () => {
    const g = groupByTopic([item('a', 'A', { topicPath: '/topics/x' }), item('b', 'B'), item('c', 'B')])
    expect(g.map((x) => x.topicPath)).toEqual(['/topics/x', '/courses/b'])
  })
  it('空清單沒有組', () => expect(groupByTopic([])).toEqual([]))
})

const render = (state: CourseListState) => {
  list = state
  return renderToStaticMarkup(
    <MemoryRouter>
      <CourseListPage />
    </MemoryRouter>,
  )
}

describe('CourseListPage', () => {
  it('讀取中顯示佔位', () => {
    const html = render({ status: 'loading' })
    expect(html).toContain('data-testid="lesson-list-loading"')
    expect(html).not.toContain('<li')
  })

  it('讀不到顯示「無法讀取課程資訊」', () => {
    const html = render({ status: 'error' })
    expect(html).toContain('data-testid="lesson-list-error"')
    expect(html).toContain('無法讀取課程資訊')
  })

  it('沒有任何開放的課程:顯示空狀態,不是讀取失敗(無 role=alert)', () => {
    const html = render({ status: 'ready', courses: [] })
    expect(html).toContain('data-testid="lesson-list-empty"')
    expect(html).toContain(zh.courses.overview.listEmpty)
    expect(html).not.toContain('role="alert"')
    expect(html).not.toContain('lesson-list-error')
  })

  it('h1 走 i18n 字典', () => {
    expect(render({ status: 'ready', courses: [item('software', 'S')] })).toContain(`>${zh.courses.list.heading}</h1>`)
  })

  it('以單堂課為單位:只列已開放的課,連到單課網址,不列隱藏單元與規劃中的課', () => {
    const html = render({ status: 'ready', courses: [item('software', 'S', { summary: '簡介文字' })] })
    expect(html.match(/<li[\s>]/g)).toHaveLength(1) // 不能只比 <li:封面插圖的 <linearGradient 也會中
    expect([...html.matchAll(/<h3[^>]*><a href="([^"]*)"/g)].map((m) => m[1])).toEqual(['/courses/software/1-1'])
    expect(html).toContain('>a<')
    expect(html).toContain('>S</p>') // 卡片下方第二行是主題
    expect(html).not.toContain('>b<')
    expect(html).not.toContain('>c<')
  })

  it('整門課沒有開放的課:用一張規劃中的課程卡,連到課程頁(overview:false 連主題頁)', () => {
    const html = render({
      status: 'ready',
      courses: [item('agent', 'A', { topicPath: '/topics/ai-apps', overview: false })],
    })
    expect([...html.matchAll(/<h3[^>]*><a href="([^"]*)"/g)].map((m) => m[1])).toEqual(['/topics/ai-apps'])
    expect(html).toContain(zh.courses.planned)
  })

  it('地圖回 404 的課不列,也不當成規劃中', () => {
    const html = render({ status: 'ready', courses: [item('software', 'S'), item('gone', 'G')] })
    expect(html.match(/<li[\s>]/g)).toHaveLength(1) // 不能只比 <li:封面插圖的 <linearGradient 也會中
    expect(html).not.toContain('課 gone')
    expect(html).not.toContain(zh.courses.planned)
  })

  it('還有課程地圖在讀時整頁維持佔位,不先畫一部分(側欄會閃掉)', () => {
    const html = render({ status: 'ready', courses: [item('software', 'S'), item('loading1', 'L')] })
    expect(html).toContain('data-testid="lesson-list-loading"')
    expect(html).not.toContain('<li')
  })
})

describe('CourseListPage:管理員與草稿課', () => {
  const courses = [item('software', 'S'), item('dev', 'S')]
  it('一般人:全部單元都先不公開的課不列、不列草稿', () => {
    admin = false
    const html = render({ status: 'ready', courses })
    expect(html).not.toContain('/courses/dev')
  })
  it('管理員:列出隱藏課的草稿,標草稿、連到單課網址(?draft=1)', () => {
    admin = true
    const html = render({ status: 'ready', courses })
    admin = false
    expect(html).toContain('href="/courses/dev/1-1?draft=1"')
    expect(html).toContain(zh.home.map.draft)
  })
  it('管理員:規劃中的課也各列一張卡;一般人不列', () => {
    admin = true
    const html = render({ status: 'ready', courses: [item('software', 'S')] })
    admin = false
    expect(html).toContain(zh.courses.planned)
    expect(render({ status: 'ready', courses: [item('software', 'S')] })).not.toContain(zh.courses.planned)
  })
})

describe('CourseListPage:未發布主題', () => {
  it('管理員:未發布主題的課與側欄主題標草稿', () => {
    admin = true
    const html = render({ status: 'ready', courses: [item('software', 'S', { draft: true }), item('agent', 'A')] })
    admin = false
    // 軟體課三張卡片(含規劃中的一堂)、側欄一個主題
    expect(html.split(`>${zh.home.map.draft}<`)).toHaveLength(5)
  })
})

describe('fetchCourseList', () => {
  it('讀 /api/courses 取出 courses;失敗時丟錯', async () => {
    const courses = [item('a', 'A')]
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ courses }) })))
    expect(await fetchCourseList()).toEqual(courses)
    expect(vi.mocked(fetch).mock.calls[0][0]).toBe('/api/courses')
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 500 }))
    await expect(fetchCourseList()).rejects.toThrow()
    vi.unstubAllGlobals()
  })
})
