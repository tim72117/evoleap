import { describe, expect, it } from 'vitest'
import cases from './redirects.cases.json'
import { REDIRECT_AS_OF, REDIRECT_RULES, resolveRedirect } from './redirects'

const moves = REDIRECT_RULES.filter((r) => r.kind === 'exact' || r.kind === 'prefix')
const gone = REDIRECT_RULES.filter((r) => r.kind === 'gone')

describe('轉址表', () => {
  it('同一種規則的 from 不重複(hash 另外看錨點)', () => {
    const keys = REDIRECT_RULES.map((r) => `${r.kind} ${r.from} ${r.hash ?? ''}`)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('不轉兩次:to 不會再命中 exact、prefix,也不在已刪除的網址裡', () => {
    for (const r of REDIRECT_RULES.filter((r) => r.to)) {
      const [path] = r.to!.split('#')
      // prefix 的 to 底下的網址也不能命中
      const probes = r.kind === 'prefix' && !r.dropRest ? [path, `${path}/x`] : [path]
      for (const p of probes) {
        expect(moves.some((m) => m.kind === 'exact' && m.from === p), p).toBe(false)
        expect(moves.some((m) => m.kind === 'prefix' && p.startsWith(`${m.from}/`)), p).toBe(false)
        expect(gone.some((g) => p === g.from || p.startsWith(`${g.from}/`)), p).toBe(false)
      }
    }
  })

  // 和 server/cmd/server/redirects_test.go 同一份案例;瀏覽器端沒有 410(伺服器回),/en 是 router 的 basename
  it('共用案例', () => {
    for (const c of cases) {
      const url = new URL(c.url, 'https://example.test')
      const en = url.pathname.startsWith('/en/')
      const got = resolveRedirect(en ? url.pathname.slice(3) : url.pathname, url.hash)
      if (c.status !== 301) {
        expect(got, c.url).toBeUndefined()
        continue
      }
      const want = new URL(c.location, 'https://example.test')
      expect(got, c.url).toEqual({ pathname: want.pathname.replace(/^\/en(?=\/)/, ''), hash: want.hash })
    }
  })

  // 搜尋引擎收錄過的網址;/courses/tools 的目的地在共用案例,另外兩個現在就是頁面,不可以被轉走
  it('已收錄的網址', () => {
    expect(resolveRedirect('/courses/tools')).toEqual({ pathname: '/courses/software', hash: '#stage-tools' })
    expect(resolveRedirect('/courses/software')).toBeUndefined()
    expect(resolveRedirect('/courses/web/1-2')).toBeUndefined()
    // ai-agent 現在有課:課號網址不轉;只有曾存在的舊路徑 unit-0 與課程總覽轉到主題頁
    expect(resolveRedirect('/courses/ai-agent/1-1-ai')).toBeUndefined()
    expect(resolveRedirect('/courses/ai-agent/unit-0')).toEqual({ pathname: '/topics/ai-apps', hash: '' })
  })

  it('asOf 是 YYYY-MM-DD', () => {
    expect(REDIRECT_AS_OF).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('錨點:Claude Code 舊影片錨點轉到情境課頁,#scenarios 變 #map,壞掉的百分比編碼不丟錯', () => {
    expect(resolveRedirect('/topics/claude-code', '#remote')).toEqual({ pathname: '/courses/claude-code/2', hash: '#remote' })
    expect(resolveRedirect('/courses/claude-code', '#fork')).toEqual({ pathname: '/courses/claude-code/1', hash: '#fork' })
    expect(resolveRedirect('/courses/claude-code', '#scenarios')).toEqual({ pathname: '/courses/claude-code', hash: '#map' })
    expect(resolveRedirect('/topics/claude-code', '#%E0%A4%A')).toEqual({ pathname: '/courses/claude-code', hash: '#%E0%A4%A' })
    expect(resolveRedirect('/courses/claude-code', '#%')).toBeUndefined()
  })
})
