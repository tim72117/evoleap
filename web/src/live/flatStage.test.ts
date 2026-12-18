import { describe, expect, it, vi } from 'vitest'
import { checkFlatSpec, flatVars, isAllCard, toolsReserved, usesFlatStage } from './flatStage'
import type { StageScript } from './types'

const script = (extra: Partial<StageScript>): StageScript => ({ title: 't', cast: { a: { actor: 'x' } }, steps: [], ...extra })

describe('usesFlatStage', () => {
  it('明寫優先;沒寫時只有展示操作畫面的互動腳本走 flat', () => {
    expect(usesFlatStage(script({ stage: 'flat' }))).toBe(true)
    expect(usesFlatStage(script({ stage: 'scaled', steps: [{ checkpoint: 'c', live: true } as never] }))).toBe(false)
    expect(usesFlatStage(script({}))).toBe(false)
    expect(usesFlatStage(script({ steps: [{ checkpoint: 'c', live: true } as never] }))).toBe(true)
    expect(usesFlatStage(script({ steps: [{ checkpoint: 'c', demo: [] } as never] }))).toBe(true)
    expect(usesFlatStage(script({ steps: [{ checkpoint: 'c' } as never] }))).toBe(false)
    expect(usesFlatStage(null)).toBe(false)
    // 浮動 AI 一律 flat(除非明寫 scaled)
    expect(usesFlatStage(script({ cast: { ws: { actor: 'ai-float' } } }))).toBe(true)
    expect(usesFlatStage(script({ stage: 'scaled', cast: { ws: { actor: 'ai-float' } } }))).toBe(false)
  })
  it('整課都是 look: card 才算(沒有演員時不算)', () => {
    expect(isAllCard(script({ cast: { a: { actor: 'x', props: { look: 'card' } } } }))).toBe(true)
    expect(isAllCard(script({ cast: { a: { actor: 'x', props: { look: 'card' } }, b: { actor: 'y' } } }))).toBe(false)
  })
})

describe('checkFlatSpec', () => {
  it('沒寫與合法的寫法不丟錯', () => {
    expect(() => checkFlatSpec(script({}))).not.toThrow()
    expect(() => checkFlatSpec(script({ stage: 'flat' }))).not.toThrow()
    expect(() => checkFlatSpec(script({ stage: 'flat', safeArea: { maxWidth: 1100, inset: { top: 8 } } }))).not.toThrow()
    expect(() => checkFlatSpec(script({ stage: 'flat', safeArea: { maxWidth: 'none' } }))).not.toThrow()
  })
  it('寫錯就丟錯', () => {
    expect(() => checkFlatSpec(script({ stage: 'wide' as never }))).toThrow(/stage/)
    expect(() => checkFlatSpec(script({ safeArea: { maxWidth: 1000 } }))).toThrow(/flat/)
    expect(() => checkFlatSpec(script({ stage: 'flat', safeArea: { maxWidth: -1 } }))).toThrow(/maxWidth/)
    expect(() => checkFlatSpec(script({ stage: 'flat', safeArea: { inset: { middle: 1 } as never } }))).toThrow(/middle/)
    expect(() => checkFlatSpec(script({ stage: 'flat', safeArea: { reserve: 1 } as never }))).toThrow(/reserve/)
    expect(() => checkFlatSpec(script({ stage: 'flat', safeArea: { reserve: { tools: 'left' } as never } }))).toThrow(/tools/)
    expect(() => checkFlatSpec(script({ stage: 'flat', safeArea: { reserve: { left: 'none' } as never } }))).toThrow(/left/)
  })
  it('reserve.tools 合法值', () => {
    expect(() => checkFlatSpec(script({ stage: 'flat', safeArea: { reserve: { tools: 'none' } } }))).not.toThrow()
    expect(() => checkFlatSpec(script({ stage: 'flat', safeArea: { reserve: { tools: 'auto' } } }))).not.toThrow()
    expect(() => checkFlatSpec(script({ stage: 'flat', safeArea: { reserve: {} } }))).not.toThrow()
  })
})

describe('flatVars', () => {
  it('沒寫就沒有變數(用 CSS 預設)', () => {
    expect(flatVars(undefined)).toEqual({})
  })
  it('寫了才輸出', () => {
    expect(flatVars({ maxWidth: 900, inset: { top: 6, left: 4 } })).toEqual({ '--fs-max-w': '900px', '--fs-inset-top': '6px', '--fs-inset-left': '4px' })
    expect(flatVars({ maxWidth: 'none' })['--fs-max-w']).toBe('100000px')
  })
  it('reserve.tools: "none" 才輸出 --fs-tools-on;auto 用預設', () => {
    expect(flatVars({ reserve: { tools: 'none' } })).toEqual({ '--fs-tools-on': '0' })
    expect(flatVars({ reserve: { tools: 'auto' } })).toEqual({})
  })
})

describe('toolsReserved', () => {
  it('預設保留;頁面根節點寫 --fs-tools-on: 0 就不保留', () => {
    const vars: Record<string, string> = {}
    vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: (k: string) => vars[k] ?? '' }))
    expect(toolsReserved({} as Element)).toBe(true)
    vars['--fs-tools-on'] = ' 0'
    expect(toolsReserved({} as Element)).toBe(false)
    vi.unstubAllGlobals()
  })
})
