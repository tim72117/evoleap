import { afterEach, describe, expect, it, vi } from 'vitest'
import { watchMeter } from './watchMeter'
import { memberProgress, shouldReturnWatched } from './progress'

describe('watchMeter', () => {
  afterEach(() => {
    watchMeter.take('x', Infinity)
    vi.unstubAllGlobals()
  })

  it('累加、領走歸零、單次上限、還回去', () => {
    watchMeter.add('x', 1500)
    watchMeter.add('x', 500)
    expect(watchMeter.peek('x')).toBe(2000)
    expect(watchMeter.take('x')).toBe(2000)
    expect(watchMeter.take('x')).toBe(0)
    watchMeter.add('x', 300_000)
    expect(watchMeter.take('x')).toBe(120_000) // 超過單次上限的留到下次
    expect(watchMeter.peek('x')).toBe(180_000)
    watchMeter.give('x', 10)
    expect(watchMeter.peek('x')).toBe(180_010)
  })

  it('存進度時帶 watchedDeltaMs 並歸零;沒有新增時不帶;送失敗還回去', async () => {
    const bodies: Record<string, unknown>[] = []
    let ok = true
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init: RequestInit) => {
      bodies.push(JSON.parse(init.body as string))
      return new Response(null, { status: ok ? 204 : 500 })
    }))
    const store = memberProgress('live:a.json', 'zh-Hant')
    watchMeter.add('live:a.json', 4200)
    store.save(5000, 10000)
    await vi.waitFor(() => expect(bodies).toHaveLength(1))
    expect(bodies[0]).toMatchObject({ lesson: 'live:a.json', positionMs: 5000, durationMs: 10000, watchedDeltaMs: 4200 })
    store.save(6000, 10000)
    await vi.waitFor(() => expect(bodies).toHaveLength(2))
    expect(bodies[1]).not.toHaveProperty('watchedDeltaMs')
    ok = false
    watchMeter.add('live:a.json', 1000)
    store.save(7000, 10000)
    await vi.waitFor(() => expect(watchMeter.peek('live:a.json')).toBe(1000))
    watchMeter.take('live:a.json')
  })

  it('shouldReturnWatched:5xx、401、429 還回去;400/404 等資料不合的不還', () => {
    for (const st of [500, 502, 503, 401, 429]) expect(shouldReturnWatched(st)).toBe(true)
    for (const st of [200, 204, 400, 403, 404, 413]) expect(shouldReturnWatched(st)).toBe(false)
  })

  it('各狀態碼實際行為:401/429 還回去,400 不還', async () => {
    let status = 401
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status })))
    const store = memberProgress('live:b.json', 'zh-Hant')
    for (const [st, kept] of [[401, 700], [429, 700], [400, 0]] as const) {
      status = st
      watchMeter.take('live:b.json', Infinity)
      watchMeter.add('live:b.json', 700)
      store.save(1000, 10000)
      await vi.waitFor(() => expect(watchMeter.peek('live:b.json')).toBe(kept))
    }
    watchMeter.take('live:b.json', Infinity)
  })

  it('網路例外(含離開頁面 keepalive 失敗)還回去', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('network') }))
    const store = memberProgress('live:c.json', 'zh-Hant')
    watchMeter.add('live:c.json', 900)
    store.save(1000, 10000)
    await vi.waitFor(() => expect(watchMeter.peek('live:c.json')).toBe(900))
    watchMeter.take('live:c.json', Infinity)
  })
})
