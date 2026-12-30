import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { useAuth } from '../auth/AuthContext'
import { useT } from '../i18n/I18nProvider'
import {
  addDays, dayIndex, DAY_END_HOUR, DAY_START_HOUR, endTime, loadSlots, MAX_MINUTES, MIN_MINUTES, mondayOf, monthGrid,
  newSlotId, sameDay, saveSlots, slotProblem, sortSlots, storageKey, toMinutes, toTime, type PlanSlot,
} from './plannerModel'
import styles from './member.module.css'
import own from './PlannerSection.module.css'

// 會員空間「學習計畫」:左邊月曆(每個日期顯示當天星期的時段數,點日期切換那一週),右邊是一週的時間表。
// 時間表直接用拖曳操作:在空白處拖曳 = 新增、拖時段 = 移動(可跨天)、拖時段下緣 = 調整長度、點時段 = 浮出小卡改名稱與備註。
// 時段是每週固定的,目前存在這台瀏覽器。

const HOUR_PX = 44
const SNAP = 15
const GRID_HOURS = DAY_END_HOUR - DAY_START_HOUR
const GRID_START = DAY_START_HOUR * 60
const GRID_END = DAY_END_HOUR * 60
const MOVE_THRESHOLD = 4
const POP_W = 340
const POP_H = 340

type Drag = {
  mode: 'create' | 'move' | 'resize'
  id: string
  day: number
  start: number
  end: number
  /** create:按下去的那一刻;move:指標離時段開頭多少分鐘 */
  anchor: number
  x0: number
  y0: number
  moved: boolean
}

type Edit = { day: number; course: string; note: string; start: string; end: string }
type Pop = { id: string; x: number; y: number }

function dateText(d: Date): string {
  return `${d.getMonth() + 1}/${d.getDate()}`
}

const snap = (m: number) => Math.round(m / SNAP) * SNAP
const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), hi)

export function PlannerSection() {
  const t = useT().member.planner
  const userId = useAuth().real.user?.id ?? ''
  // 現在時間每分鐘更新一次:紅色時間線與「今天」標示跟著走,跨過午夜也會換天
  const [today, setToday] = useState(() => new Date())
  const [slots, setSlots] = useState<PlanSlot[]>(() => loadSlots(userId))
  const coarse = useMemo(() => typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches, [])
  const [weekStart, setWeekStart] = useState(() => mondayOf(today))
  const [month, setMonth] = useState({ year: today.getFullYear(), month: today.getMonth() })
  const [drag, setDragState] = useState<Drag | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [pop, setPop] = useState<Pop | null>(null)
  const [edit, setEdit] = useState<Edit>({ day: 0, course: '', note: '', start: '', end: '' })
  const [editProblem, setEditProblem] = useState<string | null>(null)
  const dragRef = useRef<Drag | null>(null)
  const slotsRef = useRef(slots)
  const colRefs = useRef<(HTMLDivElement | null)[]>([])
  const popRef = useRef<HTMLFormElement>(null)

  slotsRef.current = slots
  const setDrag = (d: Drag | null) => {
    dragRef.current = d
    setDragState(d)
  }

  useEffect(() => saveSlots(slots, userId), [slots, userId])
  useEffect(() => {
    const id = window.setInterval(() => setToday(new Date()), 60_000)
    return () => window.clearInterval(id)
  }, [])
  // 另一個分頁改了計畫:跟著更新,免得之後存檔時把對方的改動蓋掉
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === storageKey(userId)) setSlots(loadSlots(userId))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [userId])
  useEffect(() => {
    if (!notice) return
    const id = window.setTimeout(() => setNotice(null), 3500)
    return () => window.clearTimeout(id)
  }, [notice])

  const perDay = useMemo(() => {
    const out = [0, 0, 0, 0, 0, 0, 0]
    for (const s of slots) out[s.day] += 1
    return out
  }, [slots])
  const weekDates = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart])
  const totalMinutes = slots.reduce((n, s) => n + s.minutes, 0)
  const cells = useMemo(() => monthGrid(month.year, month.month), [month])

  const goMonth = (delta: number) => {
    const d = new Date(month.year, month.month + delta, 1)
    setMonth({ year: d.getFullYear(), month: d.getMonth() })
  }
  const pickDate = (d: Date) => {
    setWeekStart(mondayOf(d))
    setMonth({ year: d.getFullYear(), month: d.getMonth() })
  }

  // ---------- 拖曳 ----------
  const minuteAt = (clientY: number): number => {
    const top = colRefs.current[0]?.getBoundingClientRect().top ?? 0
    return GRID_START + ((clientY - top) / HOUR_PX) * 60
  }
  const dayAt = (clientX: number): number => {
    for (let i = 0; i < 7; i++) {
      const r = colRefs.current[i]?.getBoundingClientRect()
      if (r && clientX < r.right) return i
    }
    return 6
  }

  const place = useCallback((d: Drag, e: { clientX: number; clientY: number }): Drag => {
    const cur = minuteAt(e.clientY)
    if (d.mode === 'create') {
      const a = clamp(Math.floor(d.anchor / SNAP) * SNAP, GRID_START, GRID_END - SNAP)
      let start = a
      let end = a + SNAP
      if (cur >= a) end = clamp(Math.max(snap(cur), a + SNAP), a + SNAP, Math.min(GRID_END, a + MAX_MINUTES))
      else start = clamp(snap(cur), Math.max(GRID_START, a + SNAP - MAX_MINUTES), a)
      return { ...d, start, end }
    }
    if (d.mode === 'move') {
      const len = d.end - d.start
      const start = clamp(snap(cur - d.anchor), GRID_START, GRID_END - len)
      return { ...d, day: dayAt(e.clientX), start, end: start + len }
    }
    return { ...d, end: clamp(snap(cur), d.start + MIN_MINUTES, Math.min(GRID_END, d.start + MAX_MINUTES)) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const dragging = drag !== null
  useEffect(() => {
    if (!dragging) return
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current
      if (!d) return
      const moved = d.moved || Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > MOVE_THRESHOLD
      setDrag({ ...place(d, e), moved })
    }
    const onUp = (e: PointerEvent) => {
      const d0 = dragRef.current
      setDrag(null)
      if (!d0) return
      const d = d0.moved ? place(d0, e) : d0
      finish({ ...d, moved: d0.moved })
    }
    const onCancel = () => setDrag(null)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
    }
  }, [dragging]) // eslint-disable-line react-hooks/exhaustive-deps

  const finish = (d: Drag) => {
    const all = slotsRef.current
    if (d.mode !== 'create' && !d.moved) {
      setPop({ id: d.id, x: 0, y: 0 })
      return
    }
    let { start, end } = d
    if (d.mode === 'create' && !d.moved) {
      // 只點一下:預設一小時
      start = clamp(Math.floor(d.anchor / SNAP) * SNAP, GRID_START, GRID_END - 60)
      end = start + 60
    }
    const next = { day: d.day, time: toTime(start), minutes: end - start, course: '', note: '' }
    if (d.mode === 'create') {
      const p = slotProblem(next, all)
      if (p) return setNotice(t.problems[p])
      setSlots(sortSlots([...all, { id: d.id, ...next }]))
      setPop({ id: d.id, x: 0, y: 0 })
      return
    }
    const old = all.find((s) => s.id === d.id)
    if (!old) return
    const merged = { ...next, course: old.course, note: old.note }
    const p = slotProblem(merged, all, d.id)
    if (p) return setNotice(t.problems[p])
    setSlots(sortSlots(all.map((s) => (s.id === d.id ? { ...s, ...merged } : s))))
  }

  const startCreate = (e: ReactPointerEvent<HTMLDivElement>, day: number) => {
    if (e.target !== e.currentTarget || e.button !== 0) return
    setPop(null)
    const m = minuteAt(e.clientY)
    setDrag({ mode: 'create', id: newSlotId(), day, start: Math.floor(m / SNAP) * SNAP, end: Math.floor(m / SNAP) * SNAP + SNAP, anchor: m, x0: e.clientX, y0: e.clientY, moved: false })
  }
  const startMove = (e: ReactPointerEvent<HTMLElement>, s: PlanSlot, mode: 'move' | 'resize') => {
    if (e.button !== 0) return
    e.stopPropagation()
    setPop(null)
    const start = toMinutes(s.time)
    setDrag({ mode, id: s.id, day: s.day, start, end: start + s.minutes, anchor: minuteAt(e.clientY) - start, x0: e.clientX, y0: e.clientY, moved: false })
  }
  const blockKey = (e: KeyboardEvent<HTMLElement>, s: PlanSlot) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      setPop({ id: s.id, x: 0, y: 0 })
    }
  }

  // ---------- 浮出小卡 ----------
  const popSlot = pop ? slots.find((s) => s.id === pop.id) : undefined
  const popId = popSlot?.id
  useEffect(() => {
    if (!popSlot) return
    setEdit({ day: popSlot.day, course: popSlot.course, note: popSlot.note, start: popSlot.time, end: endTime(popSlot) })
    setEditProblem(null)
  }, [popId]) // eslint-disable-line react-hooks/exhaustive-deps

  const placePop = useCallback(() => {
    if (!popId) return
    const el = document.querySelector<HTMLElement>(`[data-slot-id="${popId}"]`)
    if (!el) return
    const r = el.getBoundingClientRect()
    const vw = window.innerWidth
    const vh = window.innerHeight
    const x = r.right + 8 + POP_W <= vw - 8 ? r.right + 8 : Math.max(8, r.left - POP_W - 8)
    const y = clamp(r.top, 8, Math.max(8, vh - POP_H - 8))
    setPop((p) => (p && p.id === popId && (p.x !== x || p.y !== y) ? { ...p, x, y } : p))
  }, [popId])
  useEffect(() => {
    placePop()
    if (!popId) return
    window.addEventListener('scroll', placePop, true)
    window.addEventListener('resize', placePop)
    return () => {
      window.removeEventListener('scroll', placePop, true)
      window.removeEventListener('resize', placePop)
    }
  }, [popId, placePop, slots])
  useEffect(() => {
    if (!popId) return
    const onDown = (e: PointerEvent) => {
      const target = e.target as Element | null
      if (popRef.current?.contains(target) || target?.closest('[data-slot-id]')) return
      setPop(null)
    }
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') setPop(null)
    }
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [popId])

  const submitEdit = (e: FormEvent) => {
    e.preventDefault()
    if (!popSlot) return
    const start = toMinutes(edit.start)
    const end = toMinutes(edit.end)
    const next = { day: edit.day, time: edit.start, minutes: end - start, course: edit.course.trim(), note: edit.note.trim() }
    const p = start < 0 || end < 0 ? 'time' : end <= start ? 'range' : slotProblem(next, slots, popSlot.id)
    if (p) return setEditProblem(t.problems[p])
    setSlots((all) => sortSlots(all.map((s) => (s.id === popSlot.id ? { ...s, ...next } : s))))
    setPop(null)
  }
  const removeSlot = () => {
    if (!popSlot) return
    setSlots((all) => all.filter((s) => s.id !== popSlot.id))
    setPop(null)
  }

  // ---------- 畫面 ----------
  const hours = Array.from({ length: GRID_HOURS }, (_, i) => DAY_START_HOUR + i)
  const nowMinute = today.getHours() * 60 + today.getMinutes()
  const shown = (s: PlanSlot): { day: number; start: number; end: number } => {
    if (drag && drag.mode !== 'create' && drag.id === s.id) return { day: drag.day, start: drag.start, end: drag.end }
    const start = toMinutes(s.time)
    return { day: s.day, start, end: start + s.minutes }
  }
  const ghostBad = drag
    ? slotProblem({ day: drag.day, time: toTime(drag.start), minutes: drag.end - drag.start, course: '', note: '' }, slots, drag.mode === 'create' ? undefined : drag.id) !== null
    : false
  const px = (min: number) => ((min - GRID_START) / 60) * HOUR_PX

  return (
    <section className={styles.panel} aria-labelledby="member-planner-title">
      <h2 id="member-planner-title" className={styles.panelTitle}>{t.title}</h2>
      <p className={styles.muted}>{t.intro}</p>

      <div className={own.layout}>
        <div className={own.calendar} role="group" aria-label={t.calendarLabel}>
          <div className={own.monthBar}>
            <button type="button" className={own.navBtn} onClick={() => goMonth(-1)} aria-label={t.prevMonth}>‹</button>
            <strong className={own.monthTitle}>{t.monthTitle(month.year, month.month + 1)}</strong>
            <button type="button" className={own.navBtn} onClick={() => goMonth(1)} aria-label={t.nextMonth}>›</button>
          </div>
          <div className={own.monthGrid}>
            {t.weekdays.map((w) => (
              <span key={w} className={own.weekHead}>{w}</span>
            ))}
            {cells.map((d) => {
              const n = perDay[dayIndex(d)]
              const inWeek = sameDay(mondayOf(d), weekStart)
              const cls = [own.cell, d.getMonth() !== month.month ? own.outside : '', inWeek ? own.inWeek : '', sameDay(d, today) ? own.isToday : ''].join(' ')
              return (
                <button key={d.getTime()} type="button" className={cls} onClick={() => pickDate(d)} aria-label={`${dateText(d)} ${n > 0 ? t.dayCount(n) : ''}`} aria-pressed={inWeek}>
                  <span className={own.cellNum}>{d.getDate()}</span>
                  <span className={own.dots} aria-hidden="true">
                    {Array.from({ length: Math.min(n, 3) }, (_, i) => <i key={i} />)}
                  </span>
                </button>
              )
            })}
          </div>
          <button type="button" className={styles.secondary} onClick={() => pickDate(new Date())}>{t.today}</button>
        </div>

        <div className={own.weekArea}>
          <div className={own.weekBar}>
            <strong>{t.weekLabel(dateText(weekDates[0]), dateText(weekDates[6]))}</strong>
            <span className={own.weekSum}>{t.weekTotal(slots.length, (totalMinutes / 60).toFixed(1).replace(/\.0$/, ''))}</span>
          </div>
          <p className={own.hint}>{slots.length === 0 ? t.emptyWeek : coarse ? t.hintTouch : t.hint}</p>
          {notice ? <p className={own.notice} role="alert">{notice}</p> : null}

          <div className={own.gridScroll}>
            <div className={`${own.grid} ${drag ? own.dragging : ''}`} role="group" aria-label={t.gridLabel} style={{ ['--hour-px' as string]: `${HOUR_PX}px` }}>
              <div />
              {weekDates.map((d, i) => (
                <div key={i} className={`${own.dayHead} ${sameDay(d, today) ? own.dayHeadToday : ''}`}>
                  <span>{t.weekdays[i]}</span>
                  <small>{dateText(d)}</small>
                </div>
              ))}
              <div className={own.hourCol} style={{ height: GRID_HOURS * HOUR_PX }}>
                {hours.map((h) => (
                  <span key={h} className={own.hourLabel} style={{ top: (h - DAY_START_HOUR) * HOUR_PX }}>{`${String(h).padStart(2, '0')}:00`}</span>
                ))}
              </div>
              {weekDates.map((_, day) => (
                <div
                  key={day}
                  ref={(el) => { colRefs.current[day] = el }}
                  className={own.dayCol}
                  style={{ height: GRID_HOURS * HOUR_PX }}
                  onPointerDown={(e) => startCreate(e, day)}
                >
                  {slots.map((s) => {
                    const v = shown(s)
                    if (v.day !== day) return null
                    const active = drag?.id === s.id
                    return (
                      <div
                        key={s.id}
                        role="button"
                        tabIndex={0}
                        data-slot-id={s.id}
                        className={`${own.block} ${active ? own.blockDrag : ''} ${active && ghostBad ? own.bad : ''} ${pop?.id === s.id ? own.blockActive : ''}`}
                        style={{ top: px(v.start), height: Math.max(px(v.end) - px(v.start) - 2, 18) }}
                        onPointerDown={(e) => startMove(e, s, 'move')}
                        onKeyDown={(e) => blockKey(e, s)}
                      >
                        <strong>{s.course || t.untitled}</strong>
                        <span>{toTime(v.start)}–{toTime(v.end)}</span>
                        <i className={own.handle} onPointerDown={(e) => startMove(e, s, 'resize')} aria-hidden="true" />
                      </div>
                    )
                  })}
                  {drag?.mode === 'create' && drag.day === day ? (
                    <div className={`${own.block} ${own.ghost} ${ghostBad ? own.bad : ''}`} style={{ top: px(drag.start), height: Math.max(px(drag.end) - px(drag.start) - 2, 18) }}>
                      <span>{toTime(drag.start)}–{toTime(drag.end)}</span>
                    </div>
                  ) : null}
                  {sameDay(weekDates[day], today) && nowMinute >= GRID_START && nowMinute < GRID_END ? (
                    <i className={own.nowLine} style={{ top: px(nowMinute) }} aria-hidden="true" />
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {popSlot && pop && (pop.x > 0 || pop.y > 0) ? (
        <form ref={popRef} className={own.pop} style={{ left: pop.x, top: pop.y, width: POP_W }} onSubmit={submitEdit} aria-label={t.untitled}>
          <input
            className={own.popTitle}
            type="text"
            maxLength={80}
            autoFocus
            placeholder={t.coursePlaceholder}
            aria-label={t.course}
            value={edit.course}
            onChange={(e) => setEdit({ ...edit, course: e.target.value })}
          />
          <label className={own.popDay}>
            <span>{t.day}</span>
            <select value={edit.day} onChange={(e) => setEdit({ ...edit, day: Number(e.target.value) })}>
              {t.weekdays.map((w, i) => <option key={w} value={i}>{w}</option>)}
            </select>
          </label>
          <div className={own.popTimes}>
            <label>
              <span>{t.start}</span>
              <input type="time" required step={900} value={edit.start} onChange={(e) => setEdit({ ...edit, start: e.target.value })} />
            </label>
            <label>
              <span>{t.end}</span>
              <input type="time" required step={900} value={edit.end} onChange={(e) => setEdit({ ...edit, end: e.target.value })} />
            </label>
          </div>
          <input type="text" maxLength={200} placeholder={t.note} aria-label={t.note} value={edit.note} onChange={(e) => setEdit({ ...edit, note: e.target.value })} />
          {editProblem ? <p className={own.error} role="alert">{editProblem}</p> : null}
          <div className={own.formActions}>
            <button type="submit" className={styles.primary}>{t.done}</button>
            <button type="button" className={own.danger} onClick={removeSlot}>{t.remove}</button>
          </div>
        </form>
      ) : null}
    </section>
  )
}
