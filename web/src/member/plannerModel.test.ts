import { describe, expect, it } from 'vitest'
import { dayIndex, endTime, loadSlots, mondayOf, monthGrid, saveSlots, slotProblem, storageKey, type PlanSlot } from './plannerModel'

const slot = (o: Partial<PlanSlot> = {}): PlanSlot => ({ id: 'a', day: 0, time: '19:00', minutes: 60, course: '', note: '', ...o })

describe('plannerModel', () => {
  it('週一為一週的開頭', () => {
    expect(dayIndex(new Date(2026, 11, 28))).toBe(0) // 2026-12-28 週一
    expect(dayIndex(new Date(2026, 11, 27))).toBe(6)
    expect(mondayOf(new Date(2026, 11, 31)).getDate()).toBe(28)
  })

  it('月曆畫滿完整的週', () => {
    const g = monthGrid(2026, 11)
    expect(g.length % 7).toBe(0)
    expect(dayIndex(g[0])).toBe(0)
    expect(g.some((d) => d.getMonth() === 11 && d.getDate() === 31)).toBe(true)
  })

  it('檢查時段:格式、長度、跨日、重疊', () => {
    const a = slot()
    expect(slotProblem({ ...a, time: '7pm' }, [])).toBe('time')
    expect(slotProblem({ ...a, minutes: 5 }, [])).toBe('minutes')
    expect(slotProblem({ ...a, time: '23:30' }, [])).toBe('overflow')
    expect(slotProblem({ ...a, time: '19:30' }, [a])).toBe('overlap')
    expect(slotProblem({ ...a, time: '20:00' }, [a])).toBeNull()
    expect(slotProblem({ ...a, day: 1 }, [a])).toBeNull()
    // 編輯自己時不跟自己比
    expect(slotProblem({ ...a, time: '19:30' }, [a], 'a')).toBeNull()
  })

  it('結束時間與讀取壞資料', () => {
    expect(endTime(slot({ time: '19:30', minutes: 90 }))).toBe('21:00')
    const bad = { getItem: () => '[{"id":"x"},{"id":"y","day":2,"time":"08:00","minutes":30,"course":"c","note":""}]' }
    expect(loadSlots('u1', bad).map((s) => s.id)).toEqual(['y'])
    expect(loadSlots('u1', { getItem: () => '{oops' })).toEqual([])
  })

  it('每位會員各存各的', () => {
    const mem = new Map<string, string>()
    const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) }
    saveSlots([slot({ id: 'mine' })], 'u1', storage)
    expect(loadSlots('u1', storage).map((s) => s.id)).toEqual(['mine'])
    expect(loadSlots('u2', storage)).toEqual([])
    expect(storageKey('u1')).not.toBe(storageKey('u2'))
  })
})
