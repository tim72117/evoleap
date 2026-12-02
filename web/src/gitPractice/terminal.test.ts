import { describe, expect, it } from 'vitest'
import actor from '../live/actors/fc2-git/actor'
import { historyStep, runTerminal, tokenize } from './terminal'

const start = () => actor.init!({ commits: ['建立專案'], work: { 'index.html': 'U', '.env': 'U', 'debug.log': 'U' } })
const text = (r: { lines: { text: string }[] }) => r.lines.map((l) => l.text).join('\n')

describe('模擬終端機', () => {
  it('切字:引號包起來的算一個', () => {
    expect(tokenize('git commit -m "first commit"')).toEqual(['git', 'commit', '-m', 'first commit'])
  })

  it('status 分段、add / commit 轉成面板的動作', () => {
    let st = start()
    expect(text(runTerminal('git status', st))).toContain('Untracked files:')
    expect(runTerminal('git add .', st).presses).toEqual(['git:add:.'])
    expect(runTerminal('git add nope', st).lines[0].tone).toBe('err')
    expect(text(runTerminal('git commit -m "x"', st))).toContain('nothing added to commit')
    st = actor.apply!(st, 'add', { add: '.' } as never)
    expect(text(runTerminal('git status', st))).toContain('Changes to be committed:')
    const c = runTerminal('git commit -m "first commit"', st, () => 'abc1234')
    expect(c.presses).toEqual(['git:commit:first commit'])
    expect(c.lines[0].text).toBe('[main abc1234] first commit')
    expect(runTerminal('git restore --staged index.html', st).presses).toEqual(['git:unstage:index.html'])
  })

  it('.gitignore:echo、cat、check-ignore、被擋的 add', () => {
    let st = start()
    expect(runTerminal('echo ".env" >> .gitignore', st).presses).toEqual(['git:ignore:.env'])
    expect(runTerminal('echo .env > .gitignore', st).lines[0].tone).toBe('err')
    st = actor.apply!(st, 'ignore', { ignore: '.env' } as never)
    expect(text(runTerminal('cat .gitignore', st))).toBe('.env')
    expect(text(runTerminal('git check-ignore .env debug.log', st))).toBe('.env')
    expect(runTerminal('git add .env', st).presses).toEqual([])
    expect(text(runTerminal('git add .env', st))).toContain('ignored')
    expect(text(runTerminal('ls', st))).toContain('index.html')
  })

  it('log、不認得的指令、歷史', () => {
    const st = start()
    expect(text(runTerminal('git log --oneline', st))).toContain('建立專案')
    expect(runTerminal('rm -rf x', st).lines[0].text).toContain('目前支援')
    expect(runTerminal('clear', st).clear).toBe(true)
    expect(historyStep(['a', 'b'], 2, -1)).toEqual({ index: 1, text: 'b' })
    expect(historyStep(['a', 'b'], 1, 1)).toEqual({ index: 2, text: '' })
  })
})

describe('模擬終端機:課程帶著做用的讀取指令', () => {
  it('git status --short、git check-ignore -v 照面板的格式(行號照 .gitignore)', () => {
    const st = actor.apply!(actor.apply!(start(), 'ignore', { ignore: '.env' }), 'ignore', { ignore: '*.log' })
    expect(text(runTerminal('git status --short', st))).toBe('?? index.html\n?? .gitignore')
    const rows = text(runTerminal('git check-ignore -v .env debug.log index.html', st)).split('\n')
    expect(rows.map((r) => r.split(String.fromCharCode(9)))).toEqual([['.gitignore:2:.env', '.env'], ['.gitignore:5:*.log', 'debug.log']])
  })

  it('git log -- <檔>:從來沒存進版控過的檔沒有輸出;存過的才列 commit', () => {
    const st = start()
    expect(runTerminal('git log --all --oneline -- .env', st).lines).toEqual([])
    const saved = actor.apply!(actor.apply!(st, 'add', { add: 'index.html' }), 'commit', { commit: '加首頁' })
    expect(text(runTerminal('git log --oneline -- index.html', saved))).toContain('加首頁')
    expect(runTerminal('git log --oneline -- .env', saved).lines).toEqual([])
  })
})
