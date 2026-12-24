import { describe, expect, it } from 'vitest'
import { COVER_ART_NAMES, coverShouldShow, parseCover } from './cover'

describe('parseCover', () => {
  it('完整欄位照樣解析', () => {
    expect(parseCover({ art: 'kids-tree', label: '第 0.2 課', title: 'T', subtitle: 'S', play: '開始' })).toEqual({ art: 'kids-tree', label: '第 0.2 課', title: 'T', subtitle: 'S', play: '開始' })
  })
  it('只有 art 也可以,其他欄位是 undefined', () => {
    expect(parseCover({ art: 'kids-tree' })).toEqual({ art: 'kids-tree', label: undefined, title: undefined, subtitle: undefined, play: undefined })
  })
  it('向後相容:沒寫、格式不對、插圖代號不認得都當沒有封面', () => {
    for (const bad of [undefined, null, 'kids-tree', [], {}, { art: 'nope' }, { art: 3 }]) expect(parseCover(bad)).toBeNull()
  })
  it('內建插圖都解析得出來', () => {
    for (const art of COVER_ART_NAMES) expect(parseCover({ art })).not.toBeNull()
  })
})

describe('coverShouldShow', () => {
  const cover = parseCover({ art: 'kids-tree' })
  const fresh = { timeMs: 0, playing: false, dismissed: false }
  it('沒有 cover 永遠不蓋', () => {
    expect(coverShouldShow(null, fresh)).toBe(false)
  })
  it('還在開頭、沒播過:蓋', () => {
    expect(coverShouldShow(cover, fresh)).toBe(true)
  })
  it('按下開始後(dismissed + 播放中)不再蓋,暫停回開頭也不再蓋', () => {
    expect(coverShouldShow(cover, { timeMs: 200, playing: true, dismissed: true })).toBe(false)
    expect(coverShouldShow(cover, { timeMs: 0, playing: false, dismissed: true })).toBe(false)
  })
  it('已有續播進度或已經在播:不蓋', () => {
    expect(coverShouldShow(cover, { ...fresh, timeMs: 42000 })).toBe(false)
    expect(coverShouldShow(cover, { ...fresh, playing: true })).toBe(false)
  })
})
