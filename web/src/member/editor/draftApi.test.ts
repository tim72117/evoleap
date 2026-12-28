import { afterEach, describe, expect, it, vi } from 'vitest'
import { DraftApiError, filterDrafts, listDrafts, loadFromDraft, saveDraft, sourceLabel, type DraftItem } from './draftApi'

function stub(status: number, body: unknown) {
  const f = vi.fn(
    async () =>
      new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
  )
  vi.stubGlobal('fetch', f)
  return f
}
afterEach(() => vi.unstubAllGlobals())

describe('draftApi', () => {
  it('loadFromDraft 成功:送出 path/source 並回傳 source', async () => {
    const src = {
      path: 'profit/1.15-ai.json',
      scriptId: 's1',
      kind: 'draft',
      baseHash: 'h',
    }
    const f = stub(200, { current: 'p1', items: [{ id: 'p1', name: 'x', source: src }], source: src })
    const r = await loadFromDraft({
      path: 'profit/1.15-ai.json',
      source: 'draft',
    })
    expect(r.source).toEqual(src)
    expect(r.current).toBe('p1')
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/live-projects/from-draft')
    expect(JSON.parse(init.body as string)).toEqual({
      path: 'profit/1.15-ai.json',
      source: 'draft',
    })
  })

  it('loadFromDraft 404/400 invalid_script/413 都帶訊息', async () => {
    stub(404, { error: 'not_found', message: '找不到草稿' })
    await expect(loadFromDraft({ id: 'z' })).rejects.toMatchObject({ status: 404, message: '找不到草稿' })
    stub(400, { error: 'invalid_script', message: '不是合法腳本' })
    await expect(loadFromDraft({ path: 'a' })).rejects.toMatchObject({ code: 'invalid_script' })
  })

  it('loadFromDraft 400:訊息直接帶出', async () => {
    stub(400, { error: 'bad_request', message: '路徑不合法' })
    await expect(loadFromDraft({ path: 'x' })).rejects.toMatchObject({
      status: 400,
      message: '路徑不合法',
    })
  })

  it('loadFromDraft 413:有後端訊息用後端的,沒有用預設', async () => {
    stub(413, { error: 'too_large', message: '腳本超過上限' })
    await expect(loadFromDraft({ id: 'a' })).rejects.toMatchObject({
      status: 413,
      message: '腳本超過上限',
    })
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('too big', { status: 413 })),
    )
    await expect(loadFromDraft({ id: 'a' })).rejects.toMatchObject({
      status: 413,
      message: '內容太大,無法處理',
    })
  })

  it('saveDraft 成功', async () => {
    const f = stub(200, { path: 'a.json', draft: {}, hash: 'h2' })
    const r = await saveDraft('p 1', { path: 'a.json' })
    expect(r.hash).toBe('h2')
    expect((f.mock.calls[0] as unknown as [string])[0]).toBe('/api/live-projects/p%201/save-draft')
  })

  it('saveDraft 400 場景設定錯誤:顯示後端訊息', async () => {
    stub(400, { error: 'invalid_script', message: '場景設定有誤,未寫入:第 2 場景缺少 id' })
    const e = await saveDraft('p').catch((x) => x) as DraftApiError
    expect(e).toBeInstanceOf(DraftApiError)
    expect(e.message).toBe('場景設定有誤,未寫入:第 2 場景缺少 id')
    expect(e.isConflict).toBe(false)
    expect(e.needsPath).toBe(false)
  })

  it('saveDraft 400 缺路徑:needsPath', async () => {
    stub(400, { error: 'bad_request', message: '沒有來源,請提供 path(路徑)' })
    const e = (await saveDraft('p').catch((x) => x)) as DraftApiError
    expect(e.needsPath).toBe(true)
  })

  it('saveDraft 409 draft_conflict:isConflict,force 重送', async () => {
    stub(409, { error: 'draft_conflict', message: '草稿已被修改' })
    const e = (await saveDraft('p').catch((x) => x)) as DraftApiError
    expect(e.isConflict).toBe(true)
    const f = stub(200, { path: 'a.json', draft: {}, hash: 'h3' })
    await saveDraft('p', { force: true })
    expect(JSON.parse((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string)).toEqual({ force: true })
  })

  it('listDrafts 取 drafts;null 視為空', async () => {
    stub(200, { drafts: null })
    expect(await listDrafts()).toEqual([])
  })

  it('sourceLabel 與 filterDrafts', () => {
    expect(sourceLabel({ path: 'a.json', kind: 'draft' })).toBe('草稿:a.json')
    expect(sourceLabel({ path: 'a.json', kind: 'published' })).toBe('已發布複本:a.json')
    expect(sourceLabel(undefined)).toBe('')
    const items = [
      { path: 'profit/1.15-ai.json', title: 'AI 入門', scriptId: '1' },
      { path: 'kids/2.json', title: '孩子', scriptId: '2' },
    ] as DraftItem[]
    expect(filterDrafts(items, 'ai 入門')).toHaveLength(1)
    expect(filterDrafts(items, 'KIDS')).toHaveLength(1)
    expect(filterDrafts(items, '')).toHaveLength(2)
  })
})
