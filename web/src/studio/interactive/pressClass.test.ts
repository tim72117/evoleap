import { describe, expect, it } from 'vitest'
import { allowPress, classifyPress, overlayStillValid, pressActorOf, scriptHereMarks, scriptRunning, shouldSkipPointer } from './pressClass'
import { initialState, reduce, type Area } from './playMode'

// 通用性測試:用假的分類宣告與假的區間,不引用任何一支課或演員。
const declared = (name: string) => (name.startsWith('tab:') || name === 'toggle' ? 'view' : 'advance')

describe('classifyPress', () => {
  it('演員宣告 view 的目標是 view,其餘是 advance', () => {
    expect(classifyPress(declared, 'tab:a')).toBe('view')
    expect(classifyPress(declared, 'toggle')).toBe('view')
    expect(classifyPress(declared, 'send')).toBe('advance')
  })
  it('沒宣告一律 advance(最安全)', () => {
    expect(classifyPress(undefined, 'tab:a')).toBe('advance')
  })
  it('宣告函式丟錯、或回傳怪值,都當 advance', () => {
    expect(classifyPress(() => { throw new Error('x') }, 'tab:a')).toBe('advance')
    expect(classifyPress((() => 'whatever') as never, 'tab:a')).toBe('advance')
  })
})

describe('allowPress / scriptRunning', () => {
  it('view 任何狀態都能做', () => {
    for (const s of [{ playing: true }, { playing: false }, { playing: true, frozen: true }, { playing: true, phase: 'interacting' }]) expect(allowPress('view', s)).toBe(true)
  })
  it('advance:腳本在跑(播放中、沒凍結)時不能做', () => {
    expect(allowPress('advance', { playing: true })).toBe(false)
    expect(allowPress('advance', { playing: true, phase: 'waiting' })).toBe(false)
    expect(scriptRunning({ playing: true, phase: 'auto' })).toBe(true)
  })
  it('advance:暫停時可以做', () => {
    expect(allowPress('advance', { playing: false })).toBe(true)
  })
  it('advance:互動中(舞台凍結)即使旁白在播也可以做', () => {
    expect(allowPress('advance', { playing: true, frozen: true })).toBe(true)
    expect(allowPress('advance', { playing: true, phase: 'interacting' })).toBe(true)
  })
})

describe('觀看類操作不影響播放狀態機', () => {
  const AREAS: Area[] = [{ from: 10_000, to: 30_000 }]
  it('區間外動手(takeover)不進互動、狀態不變', () => {
    const s0 = reduce(initialState('interact'), { type: 'load', mode: 'interact' }, { areas: AREAS }).state
    const s1 = reduce(s0, { type: 'tick', t: 2_000, playing: true }, { areas: AREAS }).state
    const r = reduce(s1, { type: 'takeover' }, { areas: AREAS })
    expect(r.state).toEqual(s1)
    expect(r.effects).toEqual([])
  })
})

describe('scriptHereMarks', () => {
  it('只標腳本開、學員沒開的', () => {
    expect(scriptHereMarks({ a: true, b: false, c: true, d: false }, { a: false, b: true, c: true, d: false })).toEqual(['a'])
  })
  it('學員多開的、兩邊都開、兩邊都關,都不標', () => {
    expect(scriptHereMarks({ a: false }, { a: true })).toEqual([])
    expect(scriptHereMarks({ a: true }, { a: true })).toEqual([])
    expect(scriptHereMarks({ a: false }, { a: false })).toEqual([])
  })
  it('實際狀態沒有這個元素時不標', () => {
    expect(scriptHereMarks({ a: true }, {})).toEqual([])
  })
})

describe('互動模式是最高層', () => {
  const AREAS: Area[] = [{ from: 10_000, to: 30_000 }]
  const auto = () => reduce(initialState('interact'), { type: 'pressInteractMode' }, { areas: AREAS }).state
  for (const playing of [true, false]) {
    it(`自動播放:takeover(區間內、${playing ? '播放中' : '暫停'})不進互動`, () => {
      let s = auto()
      s = reduce(s, { type: 'tick', t: 15_000, playing }, { areas: AREAS }).state
      const r = reduce(s, { type: 'takeover' }, { areas: AREAS })
      expect(r.state.phase).not.toBe('interacting')
      expect(r.effects).toEqual([])
    })
  }
  it('自動播放:拉進度落入區間、tick 走到區間開頭都不進互動', () => {
    let s = auto()
    s = reduce(s, { type: 'seek', t: 15_000 }, { areas: AREAS }).state
    expect(s.phase).toBe('auto')
    s = reduce(s, { type: 'tick', t: 15_000, playing: true }, { areas: AREAS }).state
    s = reduce(s, { type: 'tick', t: 10_500, playing: true }, { areas: AREAS }).state
    expect(s.phase).toBe('auto')
  })
  it('互動模式:區間內 takeover 進互動,播放中或暫停結果一樣(只差 pause 效果)', () => {
    const base = reduce(initialState('interact'), { type: 'load', mode: 'interact' }, { areas: AREAS }).state
    const a = reduce({ ...base, t: 15_000, playing: true }, { type: 'takeover' }, { areas: AREAS })
    const b = reduce({ ...base, t: 15_000, playing: false }, { type: 'takeover' }, { areas: AREAS })
    expect(a.state.phase).toBe('interacting')
    expect(b.state.phase).toBe('interacting')
  })
})

describe('播放模式(mode auto):只有觀看類可按', () => {
  const states = [
    { playing: true },
    { playing: false },
    { playing: false, phase: 'interacting' },
    { playing: false, frozen: true },
  ]
  it('觸發類(advance)在播放模式下任何狀態都不能做', () => {
    for (const s of states) expect(allowPress('advance', { ...s, mode: 'auto' })).toBe(false)
  })
  it('觀看類(view)在播放模式下照常可以', () => {
    for (const s of states) expect(allowPress('view', { ...s, mode: 'auto' })).toBe(true)
  })
  it('互動模式或沒設模式:行為不變(暫停/互動中才可做 advance)', () => {
    expect(allowPress('advance', { playing: false, mode: 'interact' })).toBe(true)
    expect(allowPress('advance', { playing: true, mode: 'interact' })).toBe(false)
    expect(allowPress('advance', { playing: false })).toBe(true)
  })
})

describe('觀看覆蓋何時失效', () => {
  it('同一個腳本狀態(畫面 key 沒變)覆蓋有效:學員關著、腳本沒變就保持關(綠點由比對標出)', () => {
    expect(overlayStillValid('scene:tasks:2', 'scene:tasks:2')).toBe(true)
  })
  it('腳本走到新的一步(key 變了)覆蓋失效,腳本下一個「開」才打得開(學員 開→關 之後也一樣)', () => {
    expect(overlayStillValid('scene:tasks:2', 'scene:tasks:3')).toBe(false)
    expect(overlayStillValid('scene:tasks:2', 'after:1')).toBe(false)
  })
  it('還沒記到 key 時視為有效', () => {
    expect(overlayStillValid(null, 'scene:x:0')).toBe(true)
  })
})

describe('舞台游標跳過', () => {
  it('腳本要開、已經開著:跳過', () => expect(shouldSkipPointer(true, true)).toBe(true))
  it('腳本要開、現在關著:照演', () => expect(shouldSkipPointer(true, false)).toBe(false))
  it('讀不到開關狀態:照演', () => expect(shouldSkipPointer(true, null)).toBe(false))
  it('不是「打開」的點擊:照演', () => {
    expect(shouldSkipPointer(undefined, true)).toBe(false)
    expect(shouldSkipPointer(false, true)).toBe(false)
  })
})

describe('pressActorOf:工具列按鈕用自己演員的分類', () => {
  const el = (cast: string | null) => ({ closest: () => (cast === null ? null : { getAttribute: () => cast }) })
  it('包在 .slot[data-cast] 裡 → 那位演員(AI 鈕 af:open 是 view,不會被靜態層演員的 advance 鎖成停用外觀)', () => {
    expect(pressActorOf(el('as'), 'meet')).toBe('as')
  })
  it('沒有 data-cast → 靜態層自己的演員', () => {
    expect(pressActorOf(el(null), 'meet')).toBe('meet')
  })
})
