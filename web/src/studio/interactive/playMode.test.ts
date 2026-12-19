import { describe, expect, it } from 'vitest'
import { tickGate, snapMoved, activeArea, areaAt, areasFromPlan, areasFromPlans, initialState, isFrozen, isTrigger, MODE_KEY, nextArea, readSavedMode, reduce, writeSavedMode, type Area, type PlayCtx, type PlayEffect, type PlayEvent, type PlayState } from './playMode'

// 通用性測試:用假的區間,不引用任何一支課的腳本。
const AREAS: Area[] = [
  { from: 10_000, to: 30_000 },
  { from: 30_000, to: 50_000 }, // 和前一個相接
  { from: 80_000, to: 100_000 },
]
const ctx = (areas: Area[] = AREAS): PlayCtx => ({ areas })

/** 依序送事件,回傳最後狀態與所有 effects */
function run(events: PlayEvent[], start: PlayState = initialState('interact'), c: PlayCtx = ctx()): { s: PlayState; fx: PlayEffect[] } {
  let s = start
  const fx: PlayEffect[] = []
  for (const e of events) {
    const r = reduce(s, e, c)
    s = r.state
    fx.push(...r.effects)
  }
  return { s, fx }
}
const tick = (t: number, playing = true): PlayEvent => ({ type: 'tick', t, playing })
/** 從 a 走到 b,每秒一次 tick(真實播放是連續的;一次跳很遠才是拉進度) */
const walk = (a: number, b: number, playing = true): PlayEvent[] => {
  const out: PlayEvent[] = []
  for (let x = a + 1_000; x < b; x += 1_000) out.push(tick(x, playing))
  out.push(tick(b, playing))
  return out
}
const types = (fx: PlayEffect[]): string[] => fx.map((e) => e.type)

describe('區間查詢', () => {
  it('areaAt 含開頭前的容差,不含結尾前的停止容差', () => {
    expect(areaAt(AREAS, 9_800)?.from).toBe(10_000)
    expect(areaAt(AREAS, 9_000)).toBeUndefined()
    expect(areaAt(AREAS, 29_950)?.from).toBe(30_000) // 接近前一區結尾 = 已經是下一區
    expect(areaAt(AREAS, 60_000)).toBeUndefined()
  })
  it('nextArea 只找開頭在之後的區間', () => {
    expect(nextArea(AREAS, 0)?.from).toBe(10_000)
    expect(nextArea(AREAS, 10_500)?.from).toBe(30_000)
    expect(nextArea(AREAS, 90_000)).toBeUndefined()
  })
})

describe('進入互動模式', () => {
  it('預設互動模式:播放中先等,走到區間開頭進入互動、舞台畫在區間開頭,語音不停', () => {
    const { s, fx } = run([{ type: 'load', mode: 'interact' }, tick(1_000), ...walk(1_000, 9_950)])
    expect(s.phase).toBe('interacting')
    expect(isFrozen(s)).toBe(true)
    expect(s.snapAt).toBe(10_000)
    expect(s.stopAt).toBe(30_000)
    expect(types(fx)).toEqual(['snapStage'])
    expect(fx.at(-1)).toEqual({ type: 'snapStage', t: 10_000 })
    expect(s.playing).toBe(true)
  })
  it('等待中不停:還沒走到之前一路播放', () => {
    const { s, fx } = run([{ type: 'load', mode: 'interact' }, tick(1_000), tick(2_000), tick(3_000)])
    expect(s.phase).toBe('waiting')
    expect(s.stopAt).toBe(10_000)
    expect(fx).toEqual([])
  })
  it('自動播放模式:不等、不停', () => {
    const { s, fx } = run([{ type: 'load', mode: 'auto' }, tick(1_000), tick(9_950), tick(12_000)])
    expect(s.phase).toBe('auto')
    expect(fx).toEqual([])
  })
  it('沒有任何區間:互動模式也不停,行為同自動播放', () => {
    const { s, fx } = run([{ type: 'load', mode: 'interact' }, tick(1_000), tick(50_000)], initialState('interact'), ctx([]))
    expect(s.phase).toBe('auto')
    expect(fx).toEqual([])
  })
  it('區間資料晚到(sync)之後才開始等', () => {
    let s = run([{ type: 'load', mode: 'interact' }, tick(1_000)], initialState('interact'), ctx([])).s
    expect(s.phase).toBe('auto')
    s = run([{ type: 'sync' }], s).s
    expect(s.phase).toBe('waiting')
    expect(s.stopAt).toBe(10_000)
  })
  it('暫停中按互動模式:不播放,等下一個區間;人在區間裡就直接進入', () => {
    const paused = run([{ type: 'load', mode: 'auto' }, tick(2_000, false)]).s
    const a = run([{ type: 'pressInteractMode' }], paused)
    expect(a.s.phase).toBe('waiting')
    expect(types(a.fx)).toEqual(['saveMode'])
    const inside = run([{ type: 'load', mode: 'auto' }, tick(15_000, false)]).s
    const b = run([{ type: 'pressInteractMode' }], inside)
    expect(b.s.phase).toBe('interacting')
    expect(b.s.snapAt).toBe(10_000)
    expect(types(b.fx)).toEqual(['saveMode', 'snapStage'])
  })
  it('已經是互動模式再按一次:關掉回自動播放並記住', () => {
    const on = run([{ type: 'load', mode: 'interact' }, tick(1_000)]).s
    const r = run([{ type: 'pressInteractMode' }], on)
    expect(r.s.mode).toBe('auto')
    expect(r.s.phase).toBe('auto')
    expect(r.s.stopAt).toBeNull()
    expect(r.fx).toEqual([{ type: 'saveMode', mode: 'auto' }])
  })
})

describe('互動中', () => {
  const inArea = () => run([{ type: 'load', mode: 'interact' }, tick(9_950)])

  it('進入互動時語音已在播:點互動按鈕不重複送 play;若學員先暫停,點了才接著播且只送一次', () => {
    const base = inArea()
    expect(run([{ type: 'operate' }], base.s).fx).toEqual([])
    const paused = run([{ type: 'pressPlayPause' }], base.s).s
    const r = run([{ type: 'operate' }, { type: 'operate' }, { type: 'operate' }], paused)
    expect(types(r.fx)).toEqual(['play'])
    expect(r.s.phase).toBe('interacting')
    expect(isFrozen(r.s)).toBe(true)
  })
  it('旁白播到區間結尾就停(不跨進下一個區間)', () => {
    const base = inArea()
    const r = run([...walk(9_950, 29_950)], base.s)
    expect(types(r.fx)).toEqual(['pause'])
    expect(r.s.phase).toBe('interacting')
    expect(r.s.playing).toBe(false)
  })
  it('停在區間結尾後再點互動按鈕:沒有東西可播,不送 play', () => {
    const base = inArea()
    const atEnd = run([{ type: 'operate' }, ...walk(9_950, 29_950)], base.s).s
    const r = run([{ type: 'operate' }], atEnd)
    expect(r.fx).toEqual([])
  })
  it('下一段:跳到區間結尾;相接的下一個區間直接進入互動,而且直接播放(不論原本是播還是停)', () => {
    const base = inArea()
    const stopped = run([{ type: 'pressPlayPause' }], base.s).s
    expect(stopped.playing).toBe(false)
    const r = run([{ type: 'pressContinue' }], stopped)
    expect(r.fx[0]).toEqual({ type: 'seek', t: 30_000 })
    expect(r.s.phase).toBe('interacting')
    expect(r.s.snapAt).toBe(30_000)
    expect(r.s.stopAt).toBe(50_000)
    expect(r.s.playing).toBe(true)
    expect(types(r.fx)).toContain('play')
    // 本來就在播:不重複送 play
    expect(types(run([{ type: 'pressContinue' }], base.s).fx)).not.toContain('play')
  })
  it('繼續播放:下一個區間有空檔 → 接著播並等它的開頭', () => {
    const second = run([{ type: 'load', mode: 'interact' }, tick(29_950, false)], initialState('interact'), ctx()).s
    // 此時在第二區間(30_000–50_000)的互動裡
    expect(second.snapAt).toBe(30_000)
    const r = run([{ type: 'pressContinue' }], second)
    expect(r.s.phase).toBe('waiting')
    expect(r.s.stopAt).toBe(80_000)
    expect(types(r.fx)).toEqual(['seek', 'play'])
    expect(r.s.mode).toBe('interact') // 繼續播放不是改成自動播放
  })
  it('最後一個區間繼續播放:後面沒有區間,恢復一般播放', () => {
    const last = run([{ type: 'load', mode: 'interact' }, tick(79_950)]).s
    const r = run([{ type: 'pressContinue' }], last)
    expect(r.s.phase).toBe('auto')
    expect(r.s.mode).toBe('interact')
    expect(types(r.fx)).toEqual(['seek'])
    // 之後的 tick 不會再停
    const after = run([tick(80_500), tick(81_000)], r.s)
    expect(after.fx).toEqual([])
  })
  it('在區間結尾按播放鍵 = 繼續播放(不會一播就被停點停住)', () => {
    const atEnd = run([{ type: 'operate' }, ...walk(9_950, 29_950)], inArea().s).s
    const r = run([{ type: 'pressPlayPause' }], atEnd)
    expect(r.fx[0]).toEqual({ type: 'seek', t: 30_000 })
    expect(r.s.snapAt).toBe(30_000)
  })
})

describe('暫停鍵獨立', () => {
  it('互動中按暫停/播放只管旁白,不改模式也不離開互動', () => {
    const s0 = run([{ type: 'load', mode: 'interact' }, tick(9_950)]).s
    expect(s0.playing).toBe(true)
    const pause = run([{ type: 'pressPlayPause' }], s0)
    expect(types(pause.fx)).toEqual(['pause'])
    const play = run([{ type: 'pressPlayPause' }], pause.s)
    expect(types(play.fx)).toEqual(['play'])
    expect(pause.s.phase).toBe('interacting')
    expect(pause.s.mode).toBe('interact')
  })
  it('等待中暫停不取消等待,再播放照樣走到區間開頭才停', () => {
    const w = run([{ type: 'load', mode: 'interact' }, tick(2_000)]).s
    const paused = run([{ type: 'pressPlayPause' }, tick(2_000, false)], w).s
    expect(paused.phase).toBe('waiting')
    expect(paused.mode).toBe('interact')
    const resumed = run([{ type: 'pressPlayPause' }, ...walk(2_000, 9_950)], paused)
    expect(resumed.s.phase).toBe('interacting')
  })
  it('等待中播放器自己停了(緩衝、被別的邏輯暫停)不算取消', () => {
    const w = run([{ type: 'load', mode: 'interact' }, tick(2_000), tick(2_500, false), tick(2_500, true)]).s
    expect(w.phase).toBe('waiting')
    expect(w.stopAt).toBe(10_000)
  })
})

describe('拉進度', () => {
  it('等待中拉到區間前:重新找新位置之後的區間開頭,不會被誤判成走到', () => {
    const w = run([{ type: 'load', mode: 'interact' }, tick(1_000)]).s
    expect(w.stopAt).toBe(10_000)
    const r = run([tick(60_000)], w) // 往後拉 59 秒,超過原本的停點
    expect(r.s.phase).toBe('waiting')
    expect(r.s.stopAt).toBe(80_000)
    expect(r.fx).toEqual([])
  })
  it('等待中拉進區間裡:直接進入互動,舞台停在該區間開頭', () => {
    const w = run([{ type: 'load', mode: 'interact' }, tick(1_000)]).s
    const r = run([tick(85_000)], w)
    expect(r.s.phase).toBe('interacting')
    expect(r.s.snapAt).toBe(80_000)
    expect(r.s.stopAt).toBe(100_000)
    expect(r.fx).toEqual([{ type: 'snapStage', t: 80_000 }])
  })
  it('互動中拉到另一個區間:換成那個區間的狀態;拉到區間外:離開互動回到等待', () => {
    const i = run([{ type: 'load', mode: 'interact' }, tick(9_950)]).s
    const other = run([tick(85_000, false)], i)
    expect(other.s.snapAt).toBe(80_000)
    const outside = run([tick(65_000, false)], i)
    expect(outside.s.phase).toBe('waiting')
    expect(outside.s.stopAt).toBe(80_000)
    expect(isFrozen(outside.s)).toBe(false)
  })
  it('往回拉也一樣處理', () => {
    const i = run([{ type: 'load', mode: 'interact' }, tick(79_950)]).s
    const r = run([tick(2_000, false)], i)
    expect(r.s.phase).toBe('waiting')
    expect(r.s.stopAt).toBe(10_000)
  })
  it('seek 事件等同拉進度;自動播放模式拉進度不會等待', () => {
    const w = run([{ type: 'load', mode: 'interact' }, tick(1_000)]).s
    expect(run([{ type: 'seek', t: 85_000 }], w).s.phase).toBe('interacting')
    const a = run([{ type: 'load', mode: 'auto' }, tick(1_000), { type: 'seek', t: 85_000 }]).s
    expect(a.phase).toBe('auto')
  })
  it('自己送出的 seek 追上位置之前,舊位置的 tick 不會被當成拉進度', () => {
    const i = run([{ type: 'load', mode: 'interact' }, tick(9_950)]).s
    // 區間 1 → 2 相接:繼續播放會 seek 到 30_000 並直接進入區間 2
    const cont = run([{ type: 'pressContinue' }], i).s
    expect(cont.pendingSeek).toBe(30_000)
    const stale = run([tick(10_000, false)], cont).s // 播放器還報舊位置
    expect(stale.phase).toBe('interacting')
    expect(stale.snapAt).toBe(30_000)
    const caught = run([tick(30_000, false)], stale).s
    expect(caught.pendingSeek).toBeNull()
    expect(caught.snapAt).toBe(30_000)
  })
})

describe('學員接手與其他事件', () => {
  it('播放中學員直接動手(takeover):互動模式才進入互動、舞台不重畫,旁白可接著播到區間結尾', () => {
    const p = run([{ type: 'load', mode: 'interact' }, tick(5_000), tick(12_000)]).s
    const r = run([{ type: 'takeover' }], p)
    expect(r.s.phase).toBe('interacting')
    expect(r.s.mode).toBe('interact')
  })
  it('自動播放模式下 takeover 一律忽略', () => {
    const p = run([{ type: 'load', mode: 'auto' }, tick(12_000)]).s
    const r = run([{ type: 'takeover' }], p)
    expect(r.s).toEqual(p)
    expect(r.fx).toEqual([])
  })
  it('區間外 takeover:不進入互動、狀態與播放都不變(互動模式與自動模式都一樣)', () => {
    for (const mode of ['auto', 'interact'] as const) {
      const p = run([{ type: 'load', mode }, tick(60_000)]).s
      const r = run([{ type: 'takeover' }], p)
      expect(r.s.phase).not.toBe('interacting')
      expect(r.s).toEqual(p)
      expect(r.fx).toEqual([])
    }
  })
  it('播完(ended):不再等待', () => {
    const w = run([{ type: 'load', mode: 'interact' }, tick(1_000)]).s
    const r = run([{ type: 'ended' }], w).s
    expect(r.phase).toBe('auto')
    expect(r.playing).toBe(false)
  })
  it('不在互動中時按繼續播放沒有作用', () => {
    const w = run([{ type: 'load', mode: 'interact' }, tick(1_000)]).s
    expect(run([{ type: 'pressContinue' }], w).fx).toEqual([])
  })
  it('參數(容差)可由 ctx 覆蓋', () => {
    const c: PlayCtx = { areas: AREAS, tuning: { stop: 1_000 } }
    const r = run([{ type: 'load', mode: 'interact' }, tick(9_950), { type: 'operate' }, ...walk(9_950, 29_100)], initialState('interact'), c)
    expect(types(r.fx)).toContain('pause')
  })
})

describe('腳本 → 區間', () => {
  const L = 1_000
  const sc = (from: number, to: number, interact: boolean) => ({ from: from * L, to: to * L, interact })
  const plan = (segment: string[], scenes?: ReturnType<typeof sc>[]) => ({
    starts: segment.map((_, i) => i * L),
    lengths: segment.map(() => L),
    segment,
    total: segment.length * L,
    scenes,
  })
  it('只有 interact 場景是區間,時間是 base + 場景起訖', () => {
    const p = plan(['a', 'a', 'a', 'a', 'b', 'b', 'b'], [sc(1, 4, true), sc(4, 5, false), sc(5, 7, true)])
    expect(areasFromPlan(p, 5_000)).toEqual([
      { from: 6_000, to: 9_000 },
      { from: 10_000, to: 12_000 },
    ])
  })
  it('有場景但都不是 interact:沒有區間(不停),不會退回 segment', () => {
    expect(areasFromPlan(plan(['a', 'b'], [sc(0, 1, false), sc(1, 2, false)]), 0)).toEqual([])
  })
  it('和 segment 並存:場景優先,segment 只管章節', () => {
    const p = plan(['a', 'a', 'b', 'b'], [sc(1, 3, true)])
    expect(areasFromPlan(p, 0)).toEqual([{ from: 1_000, to: 3_000 }])
  })
  it('沒有場景:退回大段(segment)當區間', () => {
    const p = plan(['a', 'a', 'b', 'b'])
    expect(areasFromPlan(p, 100)).toEqual([
      { from: 100, to: 2_100 },
      { from: 2_100, to: 4_100 },
    ])
  })
  it('多個互動環節合併並依時間排序,沒有 base 的略過', () => {
    const p1 = plan(['a', 'a'], [sc(0, 2, true)])
    const out = areasFromPlans({ late: p1, early: p1, nobase: p1 }, { late: 50_000, early: 1_000 })
    expect(out.map((a) => a.from)).toEqual([1_000, 50_000])
  })
  it('非 interact 場景不停:播過整段都沒有 pause', () => {
    const areas = areasFromPlan(plan(['a', 'b', 'c'], [sc(0, 1, false), sc(1, 2, false), sc(2, 3, true)]), 0)
    const r = run([{ type: 'load', mode: 'interact' }, ...walk(0, 1_600)], initialState('interact'), { areas })
    expect(types(r.fx)).not.toContain('pause')
  })
})

describe('觸發互動的按鈕', () => {
  const el = (...matching: string[]) => ({ matches: (sel: string) => matching.includes(sel) })
  it('場景沒寫 trigger:任何互動元素都算(相容舊課)', () => {
    expect(isTrigger([el('.whatever')], undefined)).toBe(true)
  })
  it('寫了:點擊路徑上任一元素符合任一選擇器才算,其他不算', () => {
    const path = [el('.inner'), el('.af-chip'), el('.panel')]
    expect(isTrigger(path, ['.af-chip'])).toBe(true)
    expect(isTrigger(path, ['.nope', '.panel'])).toBe(true)
    expect(isTrigger(path, ['.af-fab'])).toBe(false)
  })
  it('空清單:沒有按鈕會觸發;非元素與不合法選擇器不會丟錯', () => {
    expect(isTrigger([el('.a')], [])).toBe(false)
    expect(isTrigger([{}, { matches: () => { throw new Error('bad selector') } }], ['@@'])).toBe(false)
  })
  it('區間帶出 trigger;互動中用 stopAt 找到現在這個區間', () => {
    const plan = { starts: [0, 1_000], lengths: [1_000, 1_000], segment: ['a', 'a'], total: 2_000, scenes: [{ from: 0, to: 1_000, interact: true, trigger: ['.x'] }, { from: 1_000, to: 2_000, interact: true }] }
    const areas = areasFromPlan(plan, 0)
    expect(areas[0].trigger).toEqual(['.x'])
    expect(areas[1].trigger).toBeUndefined()
    const s = { ...initialState('interact'), phase: 'interacting' as const, stopAt: 1_000 }
    expect(activeArea(areas, s)).toBe(areas[0])
    expect(activeArea(areas, { ...s, phase: 'auto' })).toBeUndefined()
  })
  it('trigger 不影響狀態機:operate 事件照常恢復旁白(判斷在點擊那一層)', () => {
    const areas = [{ from: 10_000, to: 30_000, trigger: ['.x'] }]
    const r = run([{ type: 'load', mode: 'interact' }, tick(9_950)], initialState('interact'), { areas })
    expect(r.s.phase).toBe('interacting')
    const paused = run([{ type: 'pressPlayPause' }], r.s, { areas }).s
    expect(types(run([{ type: 'operate' }], paused, { areas }).fx)).toContain('play')
  })
})

describe('模式記憶', () => {
  const store = () => {
    const m = new Map<string, string>()
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
  }
  it('沒選過預設互動;記下 auto 之後重整讀回來還是 auto', () => {
    const s = store()
    expect(readSavedMode(s)).toBe('interact')
    writeSavedMode('auto', s)
    expect(s.getItem(MODE_KEY)).toBe('auto')
    expect(readSavedMode(s)).toBe('auto')
    writeSavedMode('interact', s)
    expect(readSavedMode(s)).toBe('interact')
  })
  it('讀寫失敗(私密瀏覽)不丟錯,預設互動', () => {
    const broken = {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('denied')
      },
    }
    expect(readSavedMode(broken)).toBe('interact')
    expect(() => writeSavedMode('auto', broken)).not.toThrow()
  })
  it('切換模式會送出 saveMode;載入記住的 auto 就不會進入等待', () => {
    const toggled = run([{ type: 'load', mode: 'interact' }, { type: 'pressInteractMode' }, { type: 'pressInteractMode' }])
    expect(toggled.fx.filter((e) => e.type === 'saveMode')).toEqual([
      { type: 'saveMode', mode: 'auto' },
      { type: 'saveMode', mode: 'interact' },
    ])
    expect(run([{ type: 'load', mode: 'auto' }, tick(1_000)]).s.phase).toBe('auto')
  })
})

describe('拉進度條的閘門(tickGate)', () => {
  const mk = (shell: { time: number; playing: boolean; scrubbing: boolean } | undefined) => {
    const sent: unknown[] = []
    const g = tickGate((e) => sent.push(e), () => shell)
    return { sent, g }
  }
  it('沒在拖:事件照送', () => {
    const { sent, g } = mk({ time: 0, playing: true, scrubbing: false })
    g.push({ type: 'tick', t: 100, playing: true }, false)
    expect(sent).toEqual([{ type: 'tick', t: 100, playing: true }])
  })
  it('拖曳中:全部扣住,一個都不送', () => {
    const { sent, g } = mk({ time: 0, playing: true, scrubbing: true })
    g.push({ type: 'tick', t: 100, playing: true }, true)
    g.push({ type: 'tick', t: 5000, playing: true }, true)
    expect(sent).toEqual([])
  })
  it('放開:用播放器最後的位置只送一次', () => {
    const shell = { time: 42_000, playing: false, scrubbing: true }
    const { sent, g } = mk(shell)
    g.push({ type: 'tick', t: 100, playing: true }, true)
    shell.scrubbing = false
    g.release()
    g.release()
    expect(sent).toEqual([{ type: 'tick', t: 42_000, playing: false }])
  })
  it('還在拖就放開(事件先到):不送,等真的放開', () => {
    const shell = { time: 1, playing: true, scrubbing: true }
    const { sent, g } = mk(shell)
    g.push({ type: 'tick', t: 1, playing: true }, true)
    g.release()
    expect(sent).toEqual([])
    shell.scrubbing = false
    g.release()
    expect(sent).toHaveLength(1)
  })
  it('沒拖過就放開:什麼都不送;沒有播放器也不丟錯', () => {
    const a = mk({ time: 9, playing: true, scrubbing: false })
    a.g.release()
    expect(a.sent).toEqual([])
    const b = mk(undefined)
    b.g.push({ type: 'tick', t: 1, playing: true }, true)
    b.g.release()
    expect(b.sent).toEqual([])
  })
})

describe('重播場景', () => {
  const inArea = () => run([{ type: 'load', mode: 'interact' }, tick(9_950)])
  it('段尾按重播:回到區間開頭、舞台重畫成開場、語音重新播放,仍在互動中', () => {
    const base = inArea()
    const atEnd = run([...walk(9_950, 29_950)], base.s).s
    expect(atEnd.playing).toBe(false)
    const r = run([{ type: 'replayArea' }], atEnd)
    expect(r.s.phase).toBe('interacting')
    expect(r.s.t).toBe(10_000)
    expect(r.s.playing).toBe(true)
    expect(isFrozen(r.s)).toBe(true)
    expect(r.fx).toEqual([{ type: 'seek', t: 10_000 }, { type: 'snapStage', t: 10_000 }, { type: 'play' }])
  })
  it('重播後走到區間結尾照樣停(不跨進下一個區間)', () => {
    const atEnd = run([...walk(9_950, 29_950)], inArea().s).s
    const again = run([{ type: 'replayArea' }, ...walk(10_000, 29_950)], atEnd)
    expect(types(again.fx).at(-1)).toBe('pause')
    expect(again.s.phase).toBe('interacting')
  })
  it('不在互動中:不處理', () => {
    const w = run([{ type: 'load', mode: 'interact' }, tick(2_000)]).s
    expect(run([{ type: 'replayArea' }], w).fx).toEqual([])
  })
})

describe('snapMoved:相連區間凍結不中斷時要重畫舞台', () => {
  it('停的區間換了才重畫;第一格凍結、接手(null)、同一個區間都不算', () => {
    expect(snapMoved(true, true, 30_000, 10_000)).toBe(true)
    expect(snapMoved(true, true, 10_000, 10_000)).toBe(false)
    expect(snapMoved(true, true, null, 10_000)).toBe(false)
    expect(snapMoved(true, false, 30_000, null)).toBe(false)
    expect(snapMoved(false, true, 30_000, 10_000)).toBe(false)
  })
  it('下一段接到相接的區間:snapAt 換成下一個區間開頭並要求畫一次舞台', () => {
    const { s, fx } = run([...walk(0, 29_900), { type: 'pressContinue' }])
    expect(s.phase).toBe('interacting')
    expect(s.snapAt).toBe(30_000)
    expect(fx).toContainEqual({ type: 'snapStage', t: 30_000 })
  })
})
