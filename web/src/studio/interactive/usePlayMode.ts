import { useCallback, useEffect, useRef, useState } from 'react'
import { initialState, readSavedMode, reduce, tickGate, writeSavedMode, type Area, type PlayCtx, type PlayEffect, type PlayEvent, type PlayState } from './playMode'

type ShellLike = { play(): void; pause(): void; seek(ms: number): void; time: number; playing: boolean; scrubbing?: boolean }

/** 把純函式狀態機(playMode.ts)接到播放器:頁面只送事件、這裡執行 effects。其他子系統讀回傳的 state,不要自己猜。 */
export function usePlayMode(opts: {
  /** 不是互動模式的課(沒有互動/一般 cue 課)為 false:狀態機不動 */
  enabled: boolean
  loaded: boolean
  areas: readonly Area[]
  now: { t: number; playing: boolean; ended: boolean }
  shell: () => ShellLike | undefined
  /** 舞台要畫在這個時間(只畫一次) */
  snapStage: (ms: number) => void
}): { state: PlayState; send: (e: PlayEvent) => void; stateRef: { readonly current: PlayState } } {
  const [state, setState] = useState<PlayState>(() => initialState(readSavedMode()))
  const stateRef = useRef(state)
  const ctxRef = useRef<PlayCtx>({ areas: opts.areas })
  ctxRef.current = { areas: opts.areas }
  const optsRef = useRef(opts)
  optsRef.current = opts

  const send = useCallback((e: PlayEvent): void => {
    const r = reduce(stateRef.current, e, ctxRef.current)
    stateRef.current = r.state
    setState(r.state)
    const run = (fx: PlayEffect): void => {
      const s = optsRef.current.shell()
      if (fx.type === 'play') s?.play()
      else if (fx.type === 'pause') s?.pause()
      else if (fx.type === 'seek') s?.seek(fx.t)
      else if (fx.type === 'snapStage') optsRef.current.snapStage(fx.t)
      else writeSavedMode(fx.mode)
    }
    r.effects.forEach(run)
  }, [])

  const gate = useRef(tickGate((e) => send(e), () => { const s = optsRef.current.shell(); return s ? { time: s.time, playing: s.playing, scrubbing: s.scrubbing === true } : undefined }))

  // 區間資料就緒(或換了):第一次載入記住的模式,之後只重新找停點
  const areasKey = opts.areas.map((a) => `${a.from}-${a.to}`).join(',')
  const inited = useRef(false)
  useEffect(() => {
    if (!opts.enabled || !opts.loaded) return
    if (!inited.current) {
      inited.current = true
      send({ type: 'load', mode: readSavedMode() })
    } else send({ type: 'sync' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts.enabled, opts.loaded, areasKey])

  useEffect(() => {
    if (!opts.enabled || !inited.current) return
    // 拉進度條時整個狀態機暫停:拖的過程不停點、不進互動、不畫吸附,放開後才用最後的位置送一次(tickGate)
    const sc = optsRef.current.shell()?.scrubbing === true
    gate.current.push(opts.now.ended ? { type: 'ended' } : { type: 'tick', t: opts.now.t, playing: opts.now.playing }, sc)
    if (!sc) return
    const release = (): void => {
      window.removeEventListener('pointerup', release, true)
      window.removeEventListener('pointercancel', release, true)
      setTimeout(() => gate.current.release(), 50)
    }
    window.addEventListener('pointerup', release, true)
    window.addEventListener('pointercancel', release, true)
    return () => {
      window.removeEventListener('pointerup', release, true)
      window.removeEventListener('pointercancel', release, true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts.now.t, opts.now.playing, opts.now.ended])

  return { state, send, stateRef }
}
