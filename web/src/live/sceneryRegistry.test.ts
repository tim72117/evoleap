import { afterEach, describe, expect, it, vi } from 'vitest'
import spec from '../../../server/internal/scriptcheck/scenespec/spec.json'
import { MOODS, SETS } from '../anim/sets'
import { MIN_DEPTH } from '../parallax/parallax'
import { scoped } from './stageScenery'
import { unsafeSvg } from './svgSafety'
import { canonicalRef, collectSetRefs, ensureSets, getSet, parseSetRef } from './sceneryRegistry'
import { resolveScenery } from './sceneryModel'

const reply = (status: number, body: unknown): Response => new Response(JSON.stringify(body), { status })

describe('場景組引用', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('裸名只限內建,固定第 1 版;自訂要寫版本', () => {
    expect(canonicalRef('park')).toBe('park@1')
    expect(canonicalRef('ss_x@3')).toBe('ss_x@3')
    expect(parseSetRef('ss_x')).toBeNull()
    for (const bad of ['park@0', 'park@', 'a/b@1', '../x@1', 5]) expect(parseSetRef(bad)).toBeNull()
  })
  it('收集頂層、步驟、示範、章節場景用到的場景組', () => {
    const script = {
      scenery: { set: 'park' },
      steps: [{ scenery: { set: 'classroom' } }, { demo: [{ do: { scenery: { set: 'a@1' } } }], options: [{ steps: [{ scenery: { set: 'b@2' } }] }] }, { scenery: false }],
      chapters: [{ scenes: [{ scenery: { set: 'bobo-home' }, content: [] }] }],
      sceneryRefs: ['bobo-park'],
    }
    expect(collectSetRefs(script).sort()).toEqual(['a@1', 'b@2', 'bobo-home', 'bobo-park', 'classroom', 'park'])
  })
  it('向後端要一次就留著;失敗丟錯、下次再要', async () => {
    const fetch = vi.fn().mockResolvedValue(reply(404, { error: 'not found' }))
    vi.stubGlobal('fetch', fetch)
    await expect(ensureSets(['ss_old@1'])).rejects.toThrow('讀不到場景組「ss_old@1」:後端回 404')
    expect(getSet('ss_old@1')).toBeUndefined()
    fetch.mockResolvedValue(reply(404, { error: 'scenery_set_not_found' }))
    await expect(ensureSets(['gone@2'])).rejects.toThrow('找不到場景組「gone@2」')
    fetch.mockReset()
    fetch.mockImplementation(() => Promise.resolve(reply(200, { content: { ...SETS.park, schemaVersion: 1 } })))
    await Promise.all([ensureSets(['park', 'prak']), ensureSets(['park@1'])])
    await ensureSets(['park'])
    expect(fetch.mock.calls.map((c) => c[0])).toEqual(['/api/scenery-sets/park@1'])
    expect(resolveScenery({ set: 'park' }).set).toBe(getSet('park@1'))
    expect(() => resolveScenery({ set: 'prak' })).toThrow('找不到場景組「prak」')
  })
})

describe('後端要不到場景組', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('暫時性失敗再試一次', async () => {
    const fetch = vi.fn().mockRejectedValueOnce(new TypeError('斷線')).mockResolvedValueOnce(reply(200, { content: { ...SETS.park, schemaVersion: 1 } }))
    vi.stubGlobal('fetch', fetch)
    await ensureSets(['ss_retry@1'])
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(getSet('ss_retry@1')).toBeDefined()
  })
  it('內建第 1 版改用打包的那一份;其他版本與自訂組照樣丟錯', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply(404, { error: 'not found' })))
    await ensureSets(['classroom'])
    expect(getSet('classroom')).toBe(SETS.classroom)
    await expect(ensureSets(['classroom@2'])).rejects.toThrow('讀不到場景組')
    await expect(ensureSets(['ss_gone@1'])).rejects.toThrow('讀不到場景組')
    vi.restoreAllMocks()
  })
})

describe('場景組的前端防線', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('後端給的 svg 不在白名單就不用(圖層、景物、物件都看)', async () => {
    const base = { sky: '#000000', ground: 'none', layers: [], props: [], schemaVersion: 1 }
    const cases = [{ ...base, layers: [{ svg: '<script/>' }] }, { ...base, props: [{ svg: '<g onload="x"/>' }] }, { ...base, objects: { a: { svg: '<image/>' } } }]
    for (const [i, content] of cases.entries()) {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply(200, { content })))
      await expect(ensureSets([`bad@${i + 1}`])).rejects.toThrow('讀不到場景組')
    }
  })
  it('id 與 url(#id) 大小寫寫法一起加前綴', () => {
    expect(scoped('<g ID="a"/><rect fill="URL(#a)"/>', 'p-')).toBe('<g ID="p-a"/><rect fill="URL(#p-a)"/>')
  })
  it('內建四組都過 svg 白名單;色調名稱和 spec 一致', () => {
    expect(Object.keys(MOODS)).toEqual(spec.moods)
    expect(Object.keys(SETS)).toEqual(spec.builtinSets)
    expect(MIN_DEPTH).toBe(spec.minDepth)
    for (const set of Object.values(SETS))
      for (const item of [...set.layers, ...set.props, ...Object.values(set.objects ?? {})]) expect(unsafeSvg(item.svg)).toBeNull()
  })
})
