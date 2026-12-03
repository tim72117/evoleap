import { describe, expect, it } from 'vitest'
import actor, { playStep, playUnignore, playWork, ruleFor, stateAfter, unignoreNote } from './actor'

describe('fc2-git 練習面板', () => {
  it('add、commit、忽略;做不到的說明原因', () => {
    let st = actor.init!({ work: { 'index.html': 'U', '.env': 'U' } })
    const run = (name: string) => {
      const step = playStep(st, name) as Record<string, unknown>
      st = actor.apply!(st, Object.keys(step)[0] as never, step as never)
    }
    expect(() => playStep(st, 'git:commit:第一次')).toThrow('暫存區是空的')
    expect(() => playStep(st, 'git:commit:  ')).toThrow('先寫一句')
    expect(() => playStep(st, 'git:create:a.txt')).toThrow('不認得的操作')
    run('git:ignore:.env')
    expect(st.ignored).toEqual(['.env'])
    expect(playWork(['index.html', '.env'], st).map((f) => [f.name, f.st])).toEqual([['index.html', 'U'], ['.env', 'I'], ['.gitignore', expect.any(String)]])
    expect(() => playStep(st, 'git:add:.env')).toThrow('被 .gitignore 擋住')
    run('git:add:.')
    run('git:commit:建立首頁')
    expect(st.work).toEqual([])
  })
})

describe('fc2-git 不該存的檔', () => {
  it('點「忽略」加的規則:資料夾、同類副檔名、完整檔名', () => {
    expect(['node_modules/react/index.js', 'dist/bundle.js', 'bin/app', 'data/app.db', 'debug.log', 'secret-key.pem', '.env'].map(ruleFor)).toEqual(['node_modules/', 'dist/', 'bin/', 'data/', '*.log', '*.pem', '.env'])
  })

  it('金鑰、套件、產物認得出來;一般檔案不提醒', async () => {
    const { riskOf } = await import('./actor')
    expect(['.env', 'a.pem', 'data/app.db', 'node_modules/x/i.js', 'dist/a.js', 'x.log', '.DS_Store'].map(riskOf).every(Boolean)).toBe(true)
    expect(['index.html', 'README.md', 'package.json', '.env.example', '.gitignore'].map(riskOf).some(Boolean)).toBe(false)
  })
})

describe('fc2-git 取消忽略', () => {
  const props = { work: { 'index.html': 'U', 'a.log': 'U', 'b.log': 'U' } }

  it('移除擋住它的規則,同一規則的檔一起恢復;沒有規則了 .gitignore 就沒有變更', () => {
    const st = stateAfter(props, [{ ignore: '*.log' }])
    const steps = playUnignore(st, 'a.log')
    expect(steps).toEqual([{ unignore: '*.log' }])
    expect(unignoreNote(st, steps)).toBe('移除 *.log,2 個檔恢復:a.log、b.log')
    const after = stateAfter(props, [{ ignore: '*.log' }, ...steps])
    expect([after.ignored, after.rules, after.work.map((f) => f.name)]).toEqual([[], [], ['index.html', 'a.log', 'b.log']])
    expect(() => playUnignore(after, 'a.log')).toThrow('沒有被忽略')
  })

  it('.gitignore 存過之後再拿掉規則是修改;加回原狀就沒有變更', () => {
    const saved = [{ ignore: '*.log' }, { add: '.gitignore' }, { commit: 'x' }]
    expect(stateAfter(props, [...saved, { unignore: '*.log' }]).work.find((f) => f.name === '.gitignore')?.st).toBe('M')
    expect(stateAfter(props, [...saved, { ignore: 'index.html' }, { unignore: 'index.html' }]).work.map((f) => f.name)).toEqual(['index.html'])
  })
})

describe('fc2-git 腳本在終端機打指令(term、pane)', () => {
  const props = { play: true, terminal: true, commits: ['建立專案'], work: { 'index.html': 'U', '.env': 'U' } }

  it('term 切到終端機並記下指令與輸出;輸出照打指令當下的狀態', () => {
    const st = stateAfter(props, [{ term: 'git status' }, { ignore: '.env' }, { term: 'git status' }])
    expect(st.pane).toBe('term')
    expect(st.script.map((r) => r.cmd)).toEqual(['git status', 'git status'])
    const text = (i: number) => st.script[i].lines.map((l) => l.text).join('\n')
    expect(text(0)).toContain('\t.env')
    expect(text(1)).not.toContain('\t.env')
    expect(text(1)).toContain('\tindex.html')
  })

  it('pane 切回畫面;只認 screen、repo、term', () => {
    const st = stateAfter(props, [{ term: 'git log --oneline' }, { pane: 'screen' }])
    expect([st.pane, st.script.length]).toEqual(['screen', 1])
    expect(() => stateAfter(props, [{ pane: 'graph' }])).toThrow('pane 只能是 screen、repo 或 term')
  })

  it('會改狀態、會出錯的指令在載入時就報錯,指出原因', () => {
    expect(() => stateAfter(props, [{ term: 'git add .' }])).toThrow('會改變狀態')
    expect(() => stateAfter({ ...props, commits: [] }, [{ term: 'git log' }])).toThrow('does not have any commits')
    expect(() => stateAfter(props, [{ term: 'rm -rf x' }])).toThrow('command not found')
  })
})
