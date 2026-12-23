import { describe, expect, it } from 'vitest'
import { applyCore, emptyCore, initCore } from './core'

const start = (commits: string[]) => initCore(emptyCore(), { commits }, 'test')
const revert = (st: ReturnType<typeof start>, key: string) => applyCore(st, 'revert', { revert: key })

describe('core revert 選擇規則', () => {
  it('單次 revert:新增「還原」commit,原本的還在,記下還原的目標', () => {
    const st = revert(start(['建立專案', '加首頁']), '加首頁')
    expect(st.commits.map((c) => c.msg)).toEqual(['建立專案', '加首頁', '還原「加首頁」'])
    expect(st.commits.at(-1)).toMatchObject({ kind: 'revert', reverts: st.commits[1].id })
    expect(() => revert(st, '不存在')).toThrow('revert:找不到訊息含「不存在」的 commit')
  })

  it('同關鍵字只有一個 commit:第二次 revert 不會去還原「還原」commit,丟找不到', () => {
    const st = revert(start(['建立專案', '加首頁']), '加首頁')
    expect(() => revert(st, '加首頁')).toThrow('找不到')
    expect(() => revert(st, '還原')).toThrow('找不到')
  })

  it('兩個 commit 含同關鍵字:第一次選最新的,第二次選較舊的未被還原者,第三次找不到', () => {
    let st = start(['加首頁 v1', '加首頁 v2'])
    st = revert(st, '加首頁')
    expect(st.commits.at(-1)!.msg).toBe('還原「加首頁 v2」')
    st = revert(st, '加首頁')
    expect(st.commits.at(-1)!.msg).toBe('還原「加首頁 v1」')
    expect(() => revert(st, '加首頁')).toThrow('找不到')
  })

  it('還原 commit 被 reset 拿掉後,原 commit 又可以被還原', () => {
    let st = revert(start(['加首頁']), '加首頁')
    st = applyCore(st, 'reset', { reset: 1 })
    expect(revert(st, '加首頁').commits.at(-1)!.msg).toBe('還原「加首頁」')
  })
})
