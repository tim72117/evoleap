import { describe, expect, it } from 'vitest'
import { stateAfter } from '../live/actors/fc2-git/actor'
import { checkIgnore, gitignoreLines, logOf, statusShort, taskDone } from './courseGuide'

const props = { commits: ['建立專案'], work: { 'index.html': 'U', '.env': 'U', 'debug.log': 'U' } }

describe('帶著做的 git 課', () => {
  it('小任務照目前狀態判斷', () => {
    const st = (steps: unknown[]) => stateAfter(props, steps)
    expect(taskDone('ignored-one', props, st([{ ignore: '.env' }]))).toBe(true)
    expect(taskDone('ignored-all', props, st([{ ignore: '.env' }]))).toBe(false)
    expect(taskDone('ignored-all', props, st([{ ignore: '.env' }, { ignore: '*.log' }]))).toBe(true)
    expect(taskDone('committed', props, st([{ add: 'index.html' }]))).toBe(false)
    expect(taskDone('committed', props, st([{ add: 'index.html' }, { commit: 'x' }]))).toBe(true)
  })

  it('指令輸出照狀態算:行號對得上 .gitignore,存過的 .env 查得到', () => {
    const st = stateAfter(props, [{ ignore: '.env' }, { ignore: '*.log' }])
    expect(gitignoreLines(st.rules)).toEqual(['# 密碼與金鑰：絕對不能進版控', '.env', '', '# 執行紀錄檔', '*.log'])
    expect(checkIgnore(st)).toBe('.gitignore:2:.env\t.env\n.gitignore:5:*.log\tdebug.log')
    expect(statusShort(st)).toBe('?? index.html\n?? .gitignore')
    expect(logOf(props, [{ add: 'index.html' }, { commit: 'a' }], '.env')).toEqual([])
    expect(logOf(props, [{ add: '.env' }, { commit: '放金鑰' }], '.env')[0]).toMatch(/^[0-9a-f]{7} 放金鑰$/)
  })
})
