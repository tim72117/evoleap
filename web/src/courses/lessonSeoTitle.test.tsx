// 單課的 seoTitle:單課頁的 document.title(SiteLayout 的 title,只接站名)與 h1 用它;沒填照舊。清單、上一課/下一課、麵包屑仍用課名。
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { CourseMapState, MapLesson } from '../content/courseMap'
import { COURSES } from '../content/catalog'
import { lessonDocTitle, lessonHeading } from '../content/lessonDisplay'
import { zh } from '../i18n/zh'

let state: CourseMapState = { status: 'loading' }
vi.mock('../content/courseMap', async (orig) => {
  const real = await orig<typeof import('../content/courseMap')>()
  const lessonOf = (id: string) => (state.status === 'ready' ? real.mapLessonOf(state.map, id) : undefined)
  return {
    ...real,
    useCourseMap: () => state,
    useCourseName: () => '課程名',
    useLessonTitle: () => (id: string) => lessonOf(id)?.title ?? id,
    useLessonSeoTitle: (_: string, id: string) => lessonOf(id)?.seoTitle,
  }
})
vi.mock('../auth/AuthContext', () => ({ useAuth: () => ({ status: 'guest' }) }))
vi.mock('../i18n/I18nProvider', () => ({ useT: () => zh }))
vi.mock('../site/SiteLayout', () => ({ SiteLayout: ({ title, children }: { title?: string; children: ReactNode }) => <div data-title={title}>{children}</div> }))
vi.mock('../courses/guestActivity', () => ({ PageView: ({ children }: { children: ReactNode }) => <>{children}</> }))

const { TopicBlocked } = await import('../home/TopicBlocked')
const { PlannedChapterPage } = await import('./PlannedPages')

const lesson = (seoTitle?: string): MapLesson => ({ id: '1.1', title: '一課', seoTitle, summary: '學會', access: 'free', status: 'planned' })
const render = (node: ReactNode) => renderToStaticMarkup(<MemoryRouter>{node}</MemoryRouter>)

describe('單課的 seoTitle', () => {
  it('頁名與 h1:有填就用它(不接課程名稱),沒填或空字串照舊', () => {
    expect(lessonDocTitle('一課', '課程名', '搜尋標題')).toBe('搜尋標題')
    expect(lessonHeading('一課', '搜尋標題')).toBe('搜尋標題')
    expect(lessonDocTitle('一課', '課程名', '')).toBe('一課｜課程名')
    expect(lessonHeading('一課')).toBe('一課')
  })

  it('還沒開放的提示頁', () => {
    const page = (seoTitle?: string) => {
      state = { status: 'ready', map: { id: 'web', title: '課程名', access: 'free', units: [{ id: '1', title: '單元', subtitle: '', lessons: [lesson(seoTitle)] }] } }
      return render(<TopicBlocked reason="closed" course="web" topic={{ path: '/courses/web' }} id="1.1" title="一課" />)
    }
    expect(page('搜尋標題')).toContain('data-title="搜尋標題"')
    expect(page('搜尋標題')).toContain('<h1>搜尋標題</h1>')
    expect(page()).toContain('data-title="一課｜課程名"')
    expect(page()).toContain('<h1>一課</h1>')
  })

  it('規劃中章節頁:麵包屑與上一章、下一章仍用課名', () => {
    const course = COURSES.find((c) => c.slug === 'software')!
    const chapter = { slug: '1-1', label: '1.1', id: '1.1', title: '一課', summary: '學會' }
    const other = { slug: '1-2', label: '1.2', id: '1.2', title: '二課', seoTitle: '二課搜尋標題', summary: '' }
    const current = { ...chapter, seoTitle: '搜尋標題' }
    const html = render(<PlannedChapterPage course={course} chapter={current} siblings={[current, other]} />)
    expect(html).toContain('data-title="搜尋標題"')
    expect(html).toContain('<h1>搜尋標題</h1>')
    expect(html).toContain('二課')
    expect(html).not.toContain('二課搜尋標題')
    const plain = render(<PlannedChapterPage course={course} chapter={chapter} siblings={[chapter]} />)
    expect(plain).toContain('<h1>一課</h1>')
    expect(plain).toMatch(/data-title="[^"]*1\.1[^"]* 一課"/)
  })
})
