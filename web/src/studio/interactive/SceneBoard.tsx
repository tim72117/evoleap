import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { buildBoard, rulerTicks } from './boardData'
import type { DemoPlan } from './demoEngine'
import styles from './SceneBoard.module.css'

const clock = (ms: number): string => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`

type Props = {
  plans: Record<string, DemoPlan> | undefined
  momentAt: Record<string, number>
  durations?: Record<string, number>
  owners?: Record<string, string | undefined>
  kinds?: Record<string, string | undefined>
  duration: number
  /** 目前時間(毫秒) */
  time: number
  onSeek: (ms: number) => void
  /** 取播放條的軌道元素:軌道的橫向位置與長度要跟它一模一樣 */
  track: () => HTMLElement | null
  onHeight?: (px: number) => void
}

/** 管理用場景控制條(唯讀):像剪輯軟體的多軌時間軸,場景/章節/項目/音訊/各演員動作,全部對齊播放條,方便對話「哪個場景、哪個演員在幾秒做什麼」 */
const BOARD_KEY = 'evoleap:scene-board'
function readBoard(): { open: boolean; mini: boolean; folded: string[] } {
  try {
    const v = JSON.parse(localStorage.getItem(BOARD_KEY) ?? '{}') as { open?: unknown; mini?: unknown; folded?: unknown }
    return { open: v.open !== false, mini: v.mini === true, folded: Array.isArray(v.folded) ? v.folded.filter((x): x is string => typeof x === 'string') : [] }
  } catch {
    return { open: true, mini: false, folded: [] }
  }
}

export function SceneBoard({ plans, momentAt, durations, owners, kinds, duration, time, onSeek, track, onHeight }: Props) {
  const board = useMemo(() => buildBoard(plans, momentAt, { durations, owners, kinds }), [plans, momentAt, durations, owners, kinds])
  // 控制條的狀態(整個收合、哪些軌收合)記在 localStorage,重整後保持
  const [open, setOpen] = useState<boolean>(() => readBoard().open)
  // 比收合更小:只留一顆小圖示(收合狀態下按中間的縮小鈕進入,按圖示回到收合的控制條)
  const [mini, setMini] = useState<boolean>(() => readBoard().mini)
  const [folded, setFolded] = useState<Set<string>>(() => new Set(readBoard().folded))
  useEffect(() => {
    try { localStorage.setItem(BOARD_KEY, JSON.stringify({ open, mini, folded: [...folded] })) } catch { /* 私密瀏覽等:不記就是了 */ }
  }, [open, mini, folded])
  const [box, setBox] = useState<{ left: number; width: number } | null>(null)
  const [panel, setPanel] = useState<HTMLElement | null>(null)
  useEffect(() => {
    const measure = () => {
      const r = track()?.getBoundingClientRect()
      if (r && r.width > 0) setBox((b) => (b && Math.abs(b.left - r.left) < 0.5 && Math.abs(b.width - r.width) < 0.5 ? b : { left: r.left, width: r.width }))
    }
    measure()
    const id = window.setInterval(measure, 500)
    window.addEventListener('resize', measure)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('resize', measure)
    }
  }, [track])
  useEffect(() => {
    if (!onHeight) return
    onHeight(panel && board && !mini ? Math.ceil(panel.getBoundingClientRect().height) : 0)
    return () => onHeight(0)
  }, [panel, board, open, mini, folded, onHeight])

  if (!board || !duration) return null
  const pct = (ms: number) => `${(ms / duration) * 100}%`
  const at = (e: { clientX: number; currentTarget: HTMLElement }) => {
    const r = e.currentTarget.getBoundingClientRect()
    return Math.max(0, Math.min(duration, ((e.clientX - r.left) / r.width) * duration))
  }
  const current = board.scenes.find((s) => time >= s.from && time < s.to)
  const lane = box ? { marginLeft: box.left, width: box.width } : { marginLeft: 24, width: 'calc(100% - 48px)' }
  const fold = (key: string) => setFolded((f) => { const n = new Set(f); if (n.has(key)) n.delete(key); else n.add(key); return n })

  /** 一軌:左上角固定標籤(點一下收合),內容是各區塊 */
  const row = (key: string, label: string, content: ReactNode, cls = '') => {
    const off = folded.has(key)
    return (
      <div key={key} className={`${styles.lane} ${cls} ${off ? styles.folded : ''}`} onClick={(e) => onSeek(at(e))}>
        <button type="button" className={styles.label} onClick={(e) => { e.stopPropagation(); fold(key) }} title={off ? '展開這一軌' : '收合這一軌'}>
          {off ? '▸' : '▾'} {label}
        </button>
        {!off && content}
      </div>
    )
  }

  if (mini) {
    return (
      <button ref={setPanel as (el: HTMLButtonElement | null) => void} type="button" className={styles.mini} data-scene-board onClick={() => setMini(false)} aria-label="展開場景控制條" title="場景控制條">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h10" /></svg>
      </button>
    )
  }

  return (
    <div ref={setPanel} className={styles.board} data-scene-board data-open={open || undefined}>
      <div className={styles.head}>
        <button type="button" className={styles.toggle} onClick={() => setOpen(!open)} aria-expanded={open}>
          場景控制條 {open ? '▾' : '▴'}
        </button>
        {!open && (
          <button type="button" className={styles.shrink} onClick={() => setMini(true)} aria-label="縮到最小" title="縮到最小">
            <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 9l6 6 6-6" /></svg>
          </button>
        )}
        <span className={styles.now}>
          {clock(time)} · {current ? `${current.id}${current.title ? `「${current.title}」` : ''}${current.interact ? ' · 互動' : ' · 分段'}` : '場景外'}
          {!board.fromScenes && ' · 沒寫 scenes,以大段(segment)分段'}
        </span>
        <span className={styles.legend}>
          <i className={styles.lgI} />互動場景<i className={styles.lgS} />分段場景<i className={styles.lgA} />語音<i className={styles.lgE} />估算<i className={styles.lgD} />動作
        </span>
      </div>
      {open && (
        <div className={styles.lanes} style={lane}>
          <div className={`${styles.lane} ${styles.ruler}`} onClick={(e) => onSeek(at(e))}>
            {rulerTicks(duration).map((t) => (
              <span key={t} className={styles.tick} style={{ left: pct(t) }}>
                {clock(t)}
              </span>
            ))}
            <span className={styles.tickEnd}>{clock(duration)}</span>
          </div>
          {row('scenes', '場景', board.scenes.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`${styles.scene} ${s.interact ? styles.interact : styles.plain} ${current === s ? styles.cur : ''}`}
              style={{ left: pct(s.from), width: pct(s.to - s.from) }}
              title={`${s.id}${s.title ? `「${s.title}」` : ''} ${clock(s.from)}–${clock(s.to)}${s.interact ? ' 互動' : ' 分段'}${s.legacy ? '' : s.hasInitial ? ` · 開場 ${s.initialSteps} 個動作` : ' · 沒有定義開場(initial)'}${s.interact && !s.legacy ? (s.trigger ? (s.trigger.length ? ` · 觸發按鈕 ${s.trigger.join(' / ')}` : ' · 沒有按鈕會觸發旁白') : ' · 沒寫 trigger(任何互動按鈕都會讓旁白接著播)') : ''}`}
              onClick={(e) => { e.stopPropagation(); onSeek(s.from) }}
            >
              {!s.legacy && (s.hasInitial ? <b className={styles.init}>◆</b> : <b className={styles.noInit} aria-label="沒有定義開場">○</b>)}
              {s.interact && !s.legacy && (s.trigger ? <b className={styles.trig}>⚡</b> : <b className={styles.noTrig} aria-label="沒寫觸發按鈕">⚡</b>)}
              {s.id}{s.title ? ` ${s.title}` : ''}
            </button>
          )), styles.scenes)}
          {row('chapters', '章節', board.chapters.map((c) => (
            <span key={c.from} className={styles.chapter} style={{ left: pct(c.from), width: pct(c.to - c.from) }} title={`${c.name} ${clock(c.from)}–${clock(c.to)}`}>⚑ {c.name}</span>
          )), styles.chapters)}
          {row('items', '項目', board.items.map((it) => (
            <span key={it.id} className={styles.item} style={{ left: pct(it.from), width: pct(it.to - it.from) }} title={`${it.id} ${clock(it.from)}–${clock(it.to)} ${it.say}`}>
              {it.id} {it.say.slice(0, 8)}
            </span>
          )), styles.items)}
          {row('audio', '音訊', board.audio.map((a) => (
            <span key={a.item} className={`${styles.audio} ${a.estimate ? styles.estimate : ''}`} style={{ left: pct(a.from), width: pct(a.to - a.from) }} title={`${a.item} ${clock(a.from)}–${clock(a.to)} ${a.estimate ? '(估算長度,沒有語音檔)' : '(語音檔實際長度)'}\n${a.text}`}>
              {a.text.slice(0, 12)}
            </span>
          )), styles.audioLane)}
          {board.actors.map((tr) =>
            row(`act:${tr.key}`, tr.label, tr.actions.map((a, i) => (
              <span key={i} className={styles.act} style={{ left: pct(a.at) }} title={`${a.item} ${clock(a.at)} ${a.detail}`}>
                <i />
                <em>{a.label}</em>
              </span>
            )), styles.acts),
          )}
          <span className={styles.playhead} style={{ left: pct(Math.min(time, duration)) }} />
        </div>
      )}
    </div>
  )
}
