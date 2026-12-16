import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../content/courseMap', async (orig) => ({
  ...(await orig<typeof import('../content/courseMap')>()),
  useCourseMap: () => ({ status: 'ready', map: { units: [] } }),
}))
vi.mock('../site/NotFoundPage', () => ({ NotFoundPage: () => 'not-found' }))

/** 文件在 loaded 載入、站內導覽到 now 之後的畫面(effect 不會跑,重新載入時是空白) */
async function renderAt(loaded: string, now: string) {
  const location = { pathname: loaded }
  vi.stubGlobal('window', { location })
  vi.resetModules()
  const { LessonRoute } = await import('./LessonRoute')
  location.pathname = now
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[now]}>
      <Routes>
        <Route path="/courses/software/:lesson" element={<LessonRoute course={{ slug: 'software', lessonPages: true, planned: [] }} render={() => <p />} />} />
      </Routes>
    </MemoryRouter>,
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('沒有課、轉址表也沒有的單課網址', () => {
  it('站內導覽過來:整頁載入交給 server', async () => {
    expect(await renderAt('/courses/software', '/courses/software/99-9')).toBe('')
  })

  it('文件就是在這個網址載入的:找不到頁面,不再重新載入', async () => {
    expect(await renderAt('/courses/software/99-9', '/courses/software/99-9')).toBe('not-found')
  })
})
