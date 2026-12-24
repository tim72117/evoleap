import { describe, expect, it } from 'vitest'
import { drawPhoto, HEROES, SCENES, sceneAt } from './art'
import actor, { checkPick, checkScroll, scrollTopOf } from './actor'

describe('photo-album', () => {
  it('scroll / pick 的值檢查', () => {
    expect(checkScroll(0.5)).toBe(0.5)
    expect(checkScroll('tea')).toBe('tea')
    expect(() => checkScroll(1.2)).toThrow(/photo-album:scroll/)
    expect(() => checkScroll('nope')).toThrow(/主角名字/)
    expect(checkPick(['tea', 'tea', 'street'])).toEqual(['tea', 'street'])
    expect(checkPick([])).toEqual([])
    expect(() => checkPick(['x'])).toThrow(/pick 只認主角名字/)
    expect(() => checkPick('tea')).toThrow(/陣列/)
  })
  it('捲動位置:比例、top、bottom、主角置中(不超出範圍)', () => {
    const heroTop = (h: string) => ({ street: 100, teahouse: 900, tea: -50 })[h as 'street']
    expect(scrollTopOf('top', 800, heroTop)).toBe(0)
    expect(scrollTopOf('bottom', 800, heroTop)).toBe(800)
    expect(scrollTopOf(0.25, 800, heroTop)).toBe(200)
    expect(scrollTopOf('street', 800, heroTop)).toBe(100)
    expect(scrollTopOf('teahouse', 800, heroTop)).toBe(800)
    expect(scrollTopOf('tea', 800, heroTop)).toBe(0)
  })
  it('init / apply / duration', () => {
    const st = actor.init!({})
    expect(st).toEqual({ scroll: 'top', picked: [], upload: 'off' })
    expect(actor.apply!(st, 'scroll', { scroll: 'tea' } as never)).toEqual({ scroll: 'tea', picked: [], upload: 'off' })
    expect(actor.apply!(st, 'pick', { pick: ['tea'] } as never).picked).toEqual(['tea'])
    expect(actor.duration('scroll', { scroll: 1 } as never, {} as never, st)).toBe(1600)
    expect(actor.duration('scroll', { scroll: 1, ms: 6000 } as never, {} as never, st)).toBe(6000)
    expect(() => actor.init!({ count: 5 })).toThrow(/count/)
    expect(() => actor.init!({ heroAt: { street: 99 } })).toThrow(/heroAt/)
    expect(() => actor.init!({ heroAt: { street: 3, teahouse: 3 } })).toThrow(/重複/)
  })
  it('照片:同一組(場景, 種子)畫出同一張;相鄰的格子場景不重複;主角固定在指定位置', () => {
    for (const s of SCENES) expect(drawPhoto(s, 5, 'x')).toBe(drawPhoto(s, 5, 'x'))
    const hero = { street: 7, teahouse: 20, tea: 33 }
    const seq = Array.from({ length: 48 }, (_, i) => sceneAt(i, hero))
    for (let i = 1; i < 48; i++) expect(seq[i].scene).not.toBe(seq[i - 1].scene)
    for (const h of HEROES) expect(seq[hero[h]].scene).toBe(h)
    expect(drawPhoto('street', 7, 'q')).toMatch(/^<svg /)
  })
})
