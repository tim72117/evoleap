import { describe, expect, it } from 'vitest'
import type { SceneChange, TimelineBlock, TimelineData } from './contract'
import { crossesInsert, decideInsertAnim, planInsertAnim, timelineEnd } from './insertAnim'

const blk = (start: number, dur: number): TimelineBlock => ({ id: `${start}:wait`, index: 0, kind: 'wait', actor: null, start, dur, label: '', step: {} as never })
const tl = (blocks: TimelineBlock[], scenes: TimelineData['scenes']): TimelineData => ({ blocks, narrations: [], chapters: [], scenes, cast: [] })
const sc = (id: string, start: number, end: number, top = true) => ({ checkpoint: '', step: 1, id, start, end, top })
const added = (scene: string, location: 'top' | 'checkpoint' = 'top'): SceneChange => ({ checkpoint: '', step: 1, scene, kind: 'added', fields: [], location })

describe('planInsertAnim', () => {
  const prev = tl([blk(0, 2000), blk(2000, 2000)], [sc('a', 0, 2000), sc('c', 2000, 4000)])
  it('中間插入新場景:位置與讓出的寬度', () => {
    const next = tl([blk(0, 2000), blk(2000, 1500), blk(3500, 2000)], [sc('a', 0, 2000), sc('b', 2000, 3500), sc('c', 3500, 5500)])
    expect(planInsertAnim(prev, next, [added('b')])).toEqual({ at: 2000, shift: 1500, sceneKeys: ['top/1/b'] })
  })
  it('時間軸沒變長:只長出新場景,shift 為 0', () => {
    const next = tl(prev.blocks, [sc('a', 0, 1000), sc('b', 1000, 2000), sc('c', 2000, 4000)])
    expect(planInsertAnim(prev, next, [added('b')])?.shift).toBe(0)
  })
  it('shift 不超過新場景長度', () => {
    const next = tl([blk(0, 9000)], [sc('b', 0, 1000)])
    expect(planInsertAnim(prev, next, [added('b')])?.shift).toBe(1000)
  })
  it('沒有新增、初次載入、找不到新場景都回 null', () => {
    const changed: SceneChange = { ...added('a'), kind: 'changed' }
    expect(planInsertAnim(prev, prev, [changed])).toBeNull()
    expect(planInsertAnim(null, prev, [added('a')])).toBeNull()
    expect(planInsertAnim(tl([], []), prev, [added('a')])).toBeNull()
    expect(planInsertAnim(prev, prev, [added('zzz')])).toBeNull()
  })
  it('頂層與互動點底下同名場景不混淆', () => {
    const next = tl([blk(0, 5000)], [sc('b', 0, 1000, false)])
    expect(planInsertAnim(prev, next, [added('b', 'top')])).toBeNull()
    expect(planInsertAnim(prev, next, [added('b', 'checkpoint')])?.sceneKeys).toEqual(['/1/b'])
  })
  it('timelineEnd 取區塊與場景最大結束', () => {
    expect(timelineEnd(tl([blk(0, 100)], [sc('a', 0, 900)]))).toBe(900)
  })
})

describe('crossesInsert', () => {
  it('起點在前、結束在後才算跨過', () => {
    expect(crossesInsert(0, 5000, 2000)).toBe(true)
    expect(crossesInsert(2000, 5000, 2000)).toBe(false)
    expect(crossesInsert(0, 2000, 2000)).toBe(false)
    expect(crossesInsert(0, 1000, 2000)).toBe(false)
    expect(crossesInsert(NaN, 5000, 2000)).toBe(false)
  })
})

describe('decideInsertAnim', () => {
  const entry = (at: number, source: 'mcp' | 'editor' = 'mcp') => ({ at, version: 1, source, changes: [] })
  it('時間軸沒變就不處理、也不消耗', () => {
    expect(decideInsertAnim([entry(10)], 0, false)).toEqual({ entry: null, handledAt: 0 })
  })
  it('新的一筆在第一次時間軸變更時播,並只消耗一次', () => {
    const es = [entry(10)]
    const r = decideInsertAnim(es, 0, true)
    expect(r.entry).toBe(es[0])
    expect(r.handledAt).toBe(10)
    expect(decideInsertAnim(es, r.handledAt, true).entry).toBeNull()
  })
  it('不看時間戳:很久以前收到的也會播', () => {
    expect(decideInsertAnim([entry(1)], 0, true).entry).not.toBeNull()
  })
  it('更新的一筆進來就只處理最新一筆(舊的作廢)', () => {
    const es = [entry(20), entry(10)]
    const r = decideInsertAnim(es, 0, true)
    expect(r.entry?.at).toBe(20)
    expect(r.handledAt).toBe(20)
  })
  it('非 MCP 來源只標記已處理、不播', () => {
    expect(decideInsertAnim([entry(10, 'editor')], 0, true)).toMatchObject({ entry: null, handledAt: 10 })
  })
  it('沒有異動紀錄不播', () => {
    expect(decideInsertAnim([], 0, true).entry).toBeNull()
  })
})
