// 播放模式狀態機(互動模式 / 自動播放):純函式,不依賴 React 與 DOM。
//
// 一個地方決定「現在是什麼狀態」:
//   mode   學員選的播放方式('auto' 自動播放 / 'interact' 互動模式),會記在這台裝置
//   phase  現在的階段
//            auto         照腳本播放(自動播放,或互動模式但後面沒有互動區間)
//            waiting      互動模式、影片照常播,等走到下一個互動區間的開頭(stopAt)
//            interacting  停在互動區間裡:舞台凍結在區間開頭的狀態(snapAt),旁白與進度條可以照走,走到區間結尾(stopAt)停
// 互動模式(mode === 'interact')是最高層:mode 不是 interact 時,任何事件(tick、seek、takeover…)都不會進入互動;
// 進不進入互動只看「位置與事件」,不看播放中或暫停(播放狀態只決定進入後要不要 pause)。
// 其他子系統(舞台、自由操作、靜態演員、提示、進度條標示)只讀 phase / frozen / snapAt,不要自己看播放狀態或時間去猜。
//
// 互動區間來自腳本的場景(areasFromPlans):scenes 裡 interact: true 的場景;沒寫場景的課用大段(segment)當區間。
// 輸入全部是事件(tick、seek、按鈕…),輸出是新狀態與要執行的動作(effects),所以不用播放器就能測。

export type Area = { from: number; to: number; /** 這個區間裡觸發互動的按鈕選擇器(沒寫 = 任何互動按鈕都算;空陣列 = 沒有按鈕會觸發) */ trigger?: readonly string[]; /** 場景代號與進場目標(entry.target;legacy = 舊腳本 trigger 遷移) */ id?: string; entry?: { target: readonly string[]; legacy: boolean } }
export type Mode = 'auto' | 'interact'
export type Phase = 'auto' | 'waiting' | 'interacting'

export type Tuning = {
  /** 區間開頭前多久就算「在區間裡」(毫秒) */
  enter: number
  /** 離區間結尾這麼近就停(毫秒) */
  stop: number
  /** 兩次 tick 的位置差超過這個就當成拉了進度(毫秒) */
  jump: number
}
export const DEFAULT_TUNING: Tuning = { enter: 300, stop: 100, jump: 1500 }

export type PlayState = {
  mode: Mode
  phase: Phase
  /** 目前的位置(毫秒) */
  t: number
  /** 旁白/進度條有沒有在走 */
  playing: boolean
  ended: boolean
  /** waiting:要停的位置(下一個區間開頭);interacting:旁白播到這裡停(區間結尾),沒有就是 null */
  stopAt: number | null
  /** interacting:舞台凍結在哪個時間(區間開頭);null 是學員自己動手接手的,舞台不重畫 */
  snapAt: number | null
  /** 剛送出 seek,還在等播放器的位置追上來(這之前的 tick 位置是舊的,不能當成拉進度) */
  pendingSeek: number | null
}

export type PlayEvent =
  | { type: 'load'; mode: Mode }
  /** 區間資料變了(腳本載好、換課):重新找停點 */
  | { type: 'sync' }
  | { type: 'tick'; t: number; playing: boolean }
  | { type: 'seek'; t: number }
  | { type: 'ended' }
  /** 按「互動模式」:開啟;已經開著再按就關掉(回自動播放) */
  | { type: 'pressInteractMode' }
  /** 按「繼續播放」:離開這個區間,從區間結尾接著播,並排好下一個區間 */
  | { type: 'pressContinue' }
  /** 播放/暫停鍵:只管旁白與進度條,不改模式 */
  | { type: 'pressPlayPause' }
  /** 重播場景:回到這個互動區間的開頭,舞台重畫成開場,語音重新播放(仍在互動中) */
  | { type: 'replayArea' }
  /** 互動中學員點了舞台上的互動按鈕:旁白接著播(舞台仍凍結) */
  | { type: 'operate' }
  /** 學員自己接手了舞台(例如播放中直接點開 AI):進入互動,舞台維持現狀 */
  | { type: 'takeover' }

export type PlayEffect =
  | { type: 'play' }
  | { type: 'pause' }
  | { type: 'seek'; t: number }
  /** 把舞台畫在這個時間(只畫一次) */
  | { type: 'snapStage'; t: number }
  | { type: 'saveMode'; mode: Mode }

export type PlayCtx = { areas: readonly Area[]; tuning?: Partial<Tuning> }
export type Step = { state: PlayState; effects: PlayEffect[] }

export const initialState = (mode: Mode = 'interact'): PlayState => ({ mode, phase: 'auto', t: 0, playing: false, ended: false, stopAt: null, snapAt: null, pendingSeek: null })

/** 舞台是否凍結(不跑腳本) */
export const isFrozen = (s: PlayState): boolean => s.phase === 'interacting'

const tune = (ctx: PlayCtx): Tuning => ({ ...DEFAULT_TUNING, ...ctx.tuning })
const sorted = (areas: readonly Area[]): Area[] => [...areas].sort((a, b) => a.from - b.from)

/** 時間 t 所在的區間(開頭前 enter 毫秒起算,離結尾 stop 毫秒內不算) */
export function areaAt(areas: readonly Area[], t: number, tuning: Tuning = DEFAULT_TUNING): Area | undefined {
  return sorted(areas).find((a) => t >= a.from - tuning.enter && t < a.to - tuning.stop)
}
/** t 之後的下一個區間 */
export function nextArea(areas: readonly Area[], t: number, tuning: Tuning = DEFAULT_TUNING): Area | undefined {
  return sorted(areas).find((a) => a.from > t + tuning.enter)
}

const done = (state: PlayState, effects: PlayEffect[] = []): Step => ({ state, effects })

/** 進入這個區間:舞台凍結在區間開頭,語音/旁白不停(在播就繼續播,播到區間結尾才停) */
function enter(state: PlayState, area: Area): Step {
  return done({ ...state, phase: 'interacting', stopAt: area.to, snapAt: area.from }, [{ type: 'snapStage', t: area.from }])
}

/** 互動模式、照腳本播放時:找現在該在哪(在區間裡就進入,否則等下一個區間開頭,沒有就維持自動) */
function settle(state: PlayState, ctx: PlayCtx): Step {
  if (state.mode !== 'interact' || state.phase === 'interacting') return done(state)
  const tu = tune(ctx)
  const here = areaAt(ctx.areas, state.t, tu)
  if (here) return enter(state, here)
  const next = nextArea(ctx.areas, state.t, tu)
  if (next) return done({ ...state, phase: 'waiting', stopAt: next.from, snapAt: null })
  return done({ ...state, phase: 'auto', stopAt: null, snapAt: null })
}

/** 位置被拉動:舊的停點作廢,從新的位置重新找 */
function relocate(state: PlayState, ctx: PlayCtx): Step {
  return settle({ ...state, phase: 'auto', stopAt: null, snapAt: null }, ctx)
}

function leave(state: PlayState, ctx: PlayCtx): Step {
  const to = state.stopAt ?? state.t
  const effects: PlayEffect[] = []
  const jump = state.t < to
  if (jump) effects.push({ type: 'seek', t: to })
  const base: PlayState = { ...state, t: to, phase: 'auto', stopAt: null, snapAt: null, pendingSeek: jump ? to : state.pendingSeek, ended: false }
  const next = settle(base, ctx)
  // 下一段:不管接著是一般播放或相接的下一個區間(進入互動語音也不停),都直接播放
  if (!state.playing) {
    return done({ ...next.state, playing: true }, [...effects, ...next.effects, { type: 'play' }])
  }
  return done(next.state, [...effects, ...next.effects])
}

export function reduce(state: PlayState, event: PlayEvent, ctx: PlayCtx): Step {
  const tu = tune(ctx)
  switch (event.type) {
    case 'load':
      return settle({ ...initialState(event.mode), t: state.t, playing: state.playing }, ctx)

    case 'sync':
      return state.phase === 'interacting' ? done(state) : relocate(state, ctx)

    case 'tick': {
      let s: PlayState = { ...state, playing: event.playing, ended: false }
      if (s.pendingSeek !== null) {
        // 剛送出 seek:位置還沒追上來的 tick 是舊的,不採用;追上了才恢復正常
        if (Math.abs(event.t - s.pendingSeek) >= tu.jump) return done(s)
        s = { ...s, t: event.t, pendingSeek: null }
      } else if (Math.abs(event.t - state.t) > tu.jump) {
        // 拉進度優先處理,不能當成「走到」停點
        return relocate({ ...s, t: event.t }, ctx)
      } else {
        s = { ...s, t: event.t }
      }
      if (s.mode === 'interact' && s.phase === 'waiting' && s.stopAt !== null && s.t >= s.stopAt - tu.stop) {
        const target = sorted(ctx.areas).find((a) => a.from === s.stopAt)
        if (target) return enter(s, target)
        return relocate(s, ctx)
      }
      if (s.phase === 'interacting' && s.playing && s.stopAt !== null && s.t >= s.stopAt - tu.stop) {
        return done({ ...s, playing: false }, [{ type: 'pause' }])
      }
      if (s.mode === 'interact' && s.phase === 'auto') return settle(s, ctx)
      return done(s)
    }

    case 'seek': {
      const s: PlayState = { ...state, t: event.t, pendingSeek: null, ended: false }
      return state.mode === 'interact' ? relocate(s, ctx) : done({ ...s, phase: 'auto', stopAt: null, snapAt: null })
    }

    case 'ended':
      return done({ ...state, playing: false, ended: true, ...(state.phase === 'waiting' ? { phase: 'auto' as const, stopAt: null } : {}) })

    case 'pressInteractMode': {
      if (state.mode === 'interact') {
        return done({ ...state, mode: 'auto', phase: 'auto', stopAt: null, snapAt: null }, [{ type: 'saveMode', mode: 'auto' }])
      }
      const next = relocate({ ...state, mode: 'interact' }, ctx)
      return done(next.state, [{ type: 'saveMode', mode: 'interact' }, ...next.effects])
    }

    case 'pressContinue':
      return state.phase === 'interacting' ? leave(state, ctx) : done(state)

    case 'pressPlayPause': {
      if (state.playing) return done({ ...state, playing: false }, [{ type: 'pause' }])
      // 停在區間結尾再按播放:等於繼續播放(不然一播就又被停點停住)
      if (state.phase === 'interacting' && state.stopAt !== null && state.t >= state.stopAt - tu.stop) return leave(state, ctx)
      return done({ ...state, playing: true }, [{ type: 'play' }])
    }

    case 'replayArea': {
      if (state.phase !== 'interacting' || state.snapAt === null) return done(state)
      const t = state.snapAt
      return done({ ...state, t, pendingSeek: t, playing: true, ended: false }, [{ type: 'seek', t }, { type: 'snapStage', t }, { type: 'play' }])
    }

    case 'operate': {
      if (state.phase !== 'interacting' || state.playing) return done(state)
      if (state.stopAt !== null && state.t >= state.stopAt - tu.stop) return done(state)
      return done({ ...state, playing: true }, [{ type: 'play' }])
    }

    case 'takeover': {
      // 互動模式是最高層:mode 不是 interact 時任何事件都不會進入互動;進不進入看位置與事件,不看播放狀態
      if (state.mode !== 'interact' || state.phase === 'interacting') return done(state)
      // 只有在互動場景裡動手才進入互動;區間外(非互動區間)點浮動面板等,元素自己照常動作,不進互動、不動播放
      const here = areaAt(ctx.areas, state.t, tu)
      if (!here) return done(state)
      return done({ ...state, phase: 'interacting', stopAt: here.to, snapAt: null })
    }
  }
}

/**
 * 凍結中(互動)舞台要不要重畫成區間開場:停的區間(snapAt)換了就要(按「下一段」直接接到相連的下一個區間,凍結沒中斷、時間也沒跳)。
 * snapNow = 目前停在哪個區間開頭(學員接手或沒在互動是 null);drawn = 上一次畫舞台時停的區間。
 */
export function snapMoved(frozen: boolean, wasFrozen: boolean, snapNow: number | null, drawn: number | null): boolean {
  return frozen && wasFrozen && snapNow !== null && snapNow !== drawn
}

// ---------- 腳本 → 區間 ----------

export type PlanLike = { scenes?: readonly { id?: string; from: number; to: number; interact: boolean; trigger?: readonly string[]; entry?: { target: readonly string[]; legacy: boolean } }[]; starts: readonly number[]; lengths: readonly number[]; segment: readonly string[]; total: number }

/**
 * 一個互動環節的區間(絕對時間 = base + 示範內的時間)。
 * 腳本寫了場景(scenes):只有 interact: true 的場景是區間,其他場景只是分段、不停;沒寫場景的課退回用大段(segment,舊章節欄位)當區間
 */
export function areasFromPlan(plan: PlanLike, base: number): Area[] {
  if (plan.scenes?.length) return plan.scenes.filter((x) => x.interact).map((x) => ({ from: base + x.from, to: base + x.to, ...(x.trigger ? { trigger: x.trigger } : {}), ...(x.id ? { id: x.id } : {}), ...(x.entry ? { entry: x.entry } : {}) }))
  const out: Area[] = []
  plan.starts.forEach((start, i) => {
    const end = base + start + plan.lengths[i]
    if (i === 0 || plan.segment[i] !== plan.segment[i - 1]) out.push({ from: base + start, to: end })
    else out[out.length - 1].to = end
  })
  return out
}

/** 全部互動環節的區間,依時間排序 */
export function areasFromPlans(plans: Record<string, PlanLike> | undefined, bases: Record<string, number>): Area[] {
  return Object.entries(plans ?? {})
    .flatMap(([id, plan]) => (bases[id] == null ? [] : areasFromPlan(plan, bases[id])))
    .sort((a, b) => a.from - b.from)
}

// ---------- 觸發互動的按鈕 ----------

/** 互動中:現在停的這個區間(狀態機的 stopAt 就是區間結尾) */
export function activeArea(areas: readonly Area[], state: PlayState): Area | undefined {
  return state.phase === 'interacting' ? areas.find((a) => a.to === state.stopAt) : undefined
}

/**
 * 這一下點擊算不算「觸發互動」:區間沒寫 trigger → 任何互動元素都算(相容舊課);寫了 → 點擊路徑上(含 shadow root 裡)任一個元素符合任一選擇器才算,
 * 空陣列 = 沒有按鈕會觸發。path 是 event.composedPath() 裡的元素。
 */
export function isTrigger(path: readonly { matches?(sel: string): boolean }[], trigger: readonly string[] | undefined): boolean {
  if (!trigger) return true
  return path.some((el) => typeof el.matches === 'function' && trigger.some((sel) => { try { return el.matches!(sel) } catch { return false } }))
}

// ---------- 模式記憶 ----------

export const MODE_KEY = 'evoleap:play-mode'
type StorageLike = Pick<Storage, 'getItem' | 'setItem'>

/** 讀學員上次選的播放方式;沒選過(或讀不到)預設互動模式 */
export function readSavedMode(storage?: StorageLike): Mode {
  try {
    return (storage ?? localStorage).getItem(MODE_KEY) === 'auto' ? 'auto' : 'interact'
  } catch {
    return 'interact'
  }
}
export function writeSavedMode(mode: Mode, storage?: StorageLike): void {
  try {
    ;(storage ?? localStorage).setItem(MODE_KEY, mode)
  } catch {
    /* 私密瀏覽等寫不進去就算了 */
  }
}

/** 拉進度條時的閘門:拖曳中位置事件全部扣住(不停點、不進互動、不畫吸附),放開後才用最後的位置送一次 */
export function tickGate(send: (e: PlayEvent) => void, read: () => { time: number; playing: boolean; scrubbing: boolean } | undefined): {
  push(e: PlayEvent, scrubbing: boolean): void
  release(): void
} {
  let held = false
  return {
    push(e, scrubbing) {
      if (scrubbing) {
        held = true
        return
      }
      held = false
      send(e)
    },
    release() {
      if (!held) return
      const s = read()
      if (!s || s.scrubbing) return
      held = false
      send({ type: 'tick', t: s.time, playing: s.playing })
    },
  }
}
