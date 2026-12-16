import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { COURSES } from '../content/catalog'

// 轉址元件(Navigate)在 effect 才會轉,靜態渲染看不到;換成把目標記下來的替身
let navigated: unknown
vi.mock('react-router-dom', async (orig) => ({
  ...(await orig<typeof import('react-router-dom')>()),
  Navigate: ({ to }: { to: unknown }) => {
    navigated = to
    return null
  },
}))

const { courseRoutes, legacyCourseRoutes } = await import('./routes')

/** 在舊網址上跑轉址路由,回傳 Navigate 的目標 */
function redirectOf(url: string): unknown {
  navigated = undefined
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        {[...courseRoutes, ...legacyCourseRoutes].map((r) => (
          <Route key={r.path} path={r.path} element={r.element} />
        ))}
      </Routes>
    </MemoryRouter>,
  )
  return navigated
}

// 舊網址轉址(站內連結、網頁內導覽;伺服器另外 301)。表本身的案例在 content/redirects.test.ts
describe('舊網址轉址路由', () => {
  it('保留 search 與 hash', () => {
    expect(redirectOf('/courses/tools?a=1')).toEqual({ pathname: '/courses/software', search: '?a=1', hash: '#stage-tools' })
    expect(redirectOf('/courses/vibe-coding/4-3?a=1#x')).toEqual({ pathname: '/courses/software/2-2', search: '?a=1', hash: '#x' })
    expect(redirectOf('/topics/web/1-2?a=1#x')).toEqual({ pathname: '/courses/web/1-2', search: '?a=1', hash: '#x' })
    expect(redirectOf('/topics/launch/1-4')).toEqual({ pathname: '/courses/launch/1-2', search: '', hash: '' })
    expect(redirectOf('/courses/ai-agent/unit-0')).toEqual({ pathname: '/topics/ai-apps', search: '', hash: '' })
    expect(redirectOf('/topics/claude-code?a=1#remote')).toEqual({ pathname: '/courses/claude-code/2', search: '?a=1', hash: '#remote' })
  })

  it('現有課程的單課網址、內部頁、/courses 不掛轉址路由', () => {
    expect(legacyCourseRoutes.some((r) => /^\/courses\/(software|launch)\//.test(r.path))).toBe(false)
    expect(legacyCourseRoutes.some((r) => r.path.startsWith('/studio') || r.path === '/admin' || r.path === '/courses')).toBe(false)
  })

  it('課程路由不再有 /courses/ai-agent(不然轉址會被專屬頁蓋掉)', () => {
    expect(courseRoutes.some((r) => r.path.startsWith('/courses/ai-agent'))).toBe(false)
    expect(COURSES.some((c) => c.slug === 'ai-agent')).toBe(false)
  })
})
