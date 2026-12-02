import { describe, expect, it } from 'vitest'
import { remoteNote, stateAfter } from '../live/actors/fc2-git/actor'
import { sameStart, stepsToPlay } from './courseSandbox'

describe('課程的 git 練習場', () => {
  it('只接著演新增的步驟;重置或對不上就從頭', () => {
    const first = stepsToPlay(null, { run: 0, steps: [{ add: '.' }] })
    expect([first.reset, first.steps.length]).toEqual([true, 1])
    const more = stepsToPlay({ run: 0, keys: first.keys }, { run: 0, steps: [{ add: '.' }, { commit: 'x' }] })
    expect([more.reset, more.steps]).toEqual([false, [{ commit: 'x' }]])
    expect(stepsToPlay({ run: 0, keys: more.keys }, { run: 1, steps: [] }).reset).toBe(true)
    expect(stepsToPlay({ run: 0, keys: more.keys }, { run: 0, steps: [{ add: 'a' }] }).reset).toBe(true)
  })

  it('起始狀態要和腳本一樣(欄位順序不管)', () => {
    const script = { play: true, commits: ['建立專案'], ignore: [], work: { b: 'U', a: 'U' } }
    expect(sameStart({ commits: ['建立專案'], work: { a: 'U', b: 'U' }, ignore: [] }, script)).toBe(true)
    expect(sameStart({ commits: ['建立專案'], work: { a: 'U' }, ignore: [] }, script)).toBe(false)
  })

  it('別處加了不該存的檔,面板照樣提醒', () => {
    const props = { work: { 'index.html': 'U', '.env': 'U' } }
    const before = stateAfter(props, [])
    expect(remoteNote(before, stateAfter(props, [{ add: '.' }]), 'git add .').bad).toBe(true)
    expect(remoteNote(before, stateAfter(props, [{ add: 'index.html' }]), 'git add index.html')).toEqual({ text: '收到操作:git add index.html', bad: false })
  })
})
