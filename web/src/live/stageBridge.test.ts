import { describe, expect, it } from 'vitest'
import { startAt, checkListens, cleanSignals, dispatchStep, forwardPlan, routesOf, signalKey } from './stageBridge'

describe('listens', () => {
  it('字串或陣列、去重;壞的丟錯', () => {
    expect(checkListens('as', 'ads', ['ads', 'as'])).toEqual(['ads'])
    expect(checkListens('as', ['ads', 'ws', 'ads'], ['ads', 'ws', 'as'])).toEqual(['ads', 'ws'])
    expect(() => checkListens('as', 'as', ['as'])).toThrow(/不能聽自己/)
    expect(() => checkListens('as', 'x', ['as'])).toThrow(/沒有這位/)
    expect(() => checkListens('as', [], ['as'])).toThrow(/listens/)
    expect(() => checkListens('as', 3, ['as'])).toThrow(/listens/)
  })
  it('routesOf:照 cast 順序展開', () => {
    expect(routesOf(['ads', 'ws', 'as'], { ws: { listens: 'ads' }, as: { listens: ['ads', 'ws'] } })).toEqual([
      { from: 'ads', to: 'ws' },
      { from: 'ads', to: 'as' },
      { from: 'ws', to: 'as' },
    ])
    expect(routesOf(['a'], {})).toEqual([])
  })
})

describe('signalKey', () => {
  it('鍵順序不影響;沒有訊號或全是空值是 ""', () => {
    expect(signalKey({ b: 1, a: 'x' })).toBe(signalKey({ a: 'x', b: 1 }))
    expect(signalKey(null)).toBe('')
    expect(signalKey({ a: null, b: undefined })).toBe('')
    expect(signalKey({ a: 'x' })).not.toBe(signalKey({ a: 'y' }))
  })
  it('cleanSignals 拿掉 undefined', () => {
    expect(cleanSignals({ a: 1, b: undefined, c: null })).toEqual({ a: 1, c: null })
  })
})

describe('dispatchStep', () => {
  const kinds = (id: string) => ({ ws: ['site', 'click'], as: ['aiOpen'] })[id]
  const stage = (s: Record<string, unknown>) => 'layout' in s
  it('補上 on:目標', () => {
    expect(dispatchStep({ from: 'as', to: 'ws', action: { click: '.x' } }, kinds, stage)).toEqual({ click: '.x', on: 'ws' })
  })
  it('目標不在、派給自己、不是物件、舞台步驟、不會的動作都丟錯', () => {
    expect(() => dispatchStep({ from: 'as', to: 'zz', action: { click: 1 } }, kinds, stage)).toThrow(/沒有「zz」/)
    expect(() => dispatchStep({ from: 'as', to: 'as', action: { aiOpen: true } }, kinds, stage)).toThrow(/自己/)
    expect(() => dispatchStep({ from: 'as', to: 'ws', action: null as never }, kinds, stage)).toThrow(/物件/)
    expect(() => dispatchStep({ from: 'as', to: 'ws', action: { layout: {} } }, kinds, stage)).toThrow(/舞台/)
    expect(() => dispatchStep({ from: 'as', to: 'ws', action: { nope: 1 } }, kinds, stage)).toThrow(/沒有這個動作/)
  })
})

describe('forwardPlan(舞台每格要轉發什麼)', () => {
  const routes = [{ from: 'ws', to: 'as' }, { from: 'api', to: 'as2' }]
  const all = () => true
  it('有訊號就送,並記下;同樣的狀態再畫一次不重複送', () => {
    const sig = { ws: { 'base:ask': 'scan' } as Record<string, unknown> }
    const a = forwardPlan(routes, undefined, {}, (id) => sig[id as 'ws'], all)
    // 第一次每條路線都要送(沒有訊號的 api 路線送空訊號,聽的演員才知道目前「什麼都沒有」)
    expect(a.deliveries).toEqual([{ from: 'ws', to: 'as', signals: { 'base:ask': 'scan' } }, { from: 'api', to: 'as2', signals: {} }])
    const b = forwardPlan(routes, undefined, a.heard, (id) => sig[id as 'ws'], all)
    expect(b.deliveries).toEqual([])
  })
  it('訊號變了才再送;回到沒有訊號也會送(空訊號),聽的演員要能收到「沒有了」', () => {
    const a = forwardPlan(routes, 'ws', {}, () => ({ x: 1 }), all)
    const b = forwardPlan(routes, 'ws', a.heard, () => ({ x: 2 }), all)
    expect(b.deliveries).toHaveLength(1)
    const c = forwardPlan(routes, 'ws', b.heard, () => ({ x: undefined }), all)
    expect(c.deliveries).toEqual([{ from: 'ws', to: 'as', signals: {} }])
  })
  it('src 有給只看來源是它的路線', () => {
    const r = forwardPlan(routes, 'api', {}, () => ({ k: 1 }), all)
    expect(r.deliveries.map((d) => d.to)).toEqual(['as2'])
  })
  it('來源或聽的演員不在(已拆掉)就跳過、不改記錄;傳進來的 heard 不被改動', () => {
    const heard = { 'ws>as': 'x' }
    const r = forwardPlan(routes, undefined, heard, () => ({ k: 1 }), (id) => id !== 'as')
    expect(r.deliveries.map((d) => d.to)).toEqual(['as2'])
    expect(heard).toEqual({ 'ws>as': 'x' })
  })
})

describe('startAt(回應步驟的起始時間)', () => {
  const offset = { term: 900, map: 100 }
  it('沒寫 afterPrev:只接在自己的上一步之後(和原本一樣)', () => {
    expect(startAt(offset, 'map', undefined)).toBe(100)
    expect(startAt(offset, 'as', false)).toBe(0)
  })
  it('afterPrev:等前面所有演員演完;型別錯丟錯', () => {
    expect(startAt(offset, 'map', true)).toBe(900)
    expect(startAt({}, 'map', true)).toBe(0)
    expect(() => startAt(offset, 'map', 'yes')).toThrow('afterPrev')
  })
})
