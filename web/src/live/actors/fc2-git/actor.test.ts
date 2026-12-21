import { describe, expect, it } from 'vitest'
import actor, { usesAiDock, refusal, askTurn, changesNote, playStep, playUnignore, playWork, ruleFor, stateAfter, unignoreNote } from './actor'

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
    expect(() => stateAfter(props, [{ pane: 'graph' }])).toThrow('pane 只能是 screen、repo、term')
  })

  it('會改狀態、會出錯的指令在載入時就報錯,指出原因', () => {
    expect(() => stateAfter(props, [{ term: 'git add .' }])).toThrow('會改變狀態')
    expect(() => stateAfter({ ...props, commits: [] }, [{ term: 'git log' }])).toThrow('does not have any commits')
    expect(() => stateAfter(props, [{ term: 'rm -rf x' }])).toThrow('command not found')
  })
})

describe('fc2-git 的 AI 助手分頁', () => {
  it('chat 依序加到對話,只收 user、say、tool;pane 可以切到 ai', () => {
    let st = actor.init!({ play: true, terminal: true, assistant: {} })
    st = actor.apply!(st, 'chat', { chat: { user: '嗨' } })
    st = actor.apply!(st, 'chat', { chat: { say: '好' } })
    expect(st.chat).toHaveLength(2)
    expect(actor.apply!(st, 'pane', { pane: 'ai' }).pane).toBe('ai')
    expect(() => actor.apply!(st, 'chat', { chat: { mode: 'auto' } } as never)).toThrow('chat')
    expect(actor.duration('chat', { chat: { user: '嗨' } }, {}, undefined)).toBeGreaterThan(0)
  })

  it('chat "clear" 清空對話;每次 term、pane 都記一次,同一個分頁也算', () => {
    const base = { play: true, terminal: true, assistant: {} }
    const st = stateAfter(base, [{ chat: { say: '好' } }, { chat: 'clear' }, { pane: 'ai' }, { pane: 'ai' }])
    expect([st.chat.length, st.pane, st.paneSeq]).toEqual([0, 'ai', 2])
  })

  it('沒有 AI 助手分頁時,chat 和 pane "ai" 載入就報錯', () => {
    const base = { play: true, terminal: true }
    expect(() => stateAfter(base, [{ chat: { say: '好' } }])).toThrow('AI 助手分頁')
    expect(() => stateAfter(base, [{ pane: 'ai' }])).toThrow('AI 助手分頁')
  })
})

describe('fc2-git 課程自己的 AI 選項(asks)', () => {
  it('run 要認得;tell 要有 text', () => {
    expect(() => actor.init!({ asks: [{ say: '嗨', run: 'tell' }] })).toThrow('要寫 text')
    expect(() => actor.init!({ asks: [{ say: '嗨', run: 'x' as never }] })).toThrow('asks')
  })

  it('revert 是可以送出的操作', () => {
    const st = stateAfter({ commits: ['第一版'] }, [])
    expect(playStep(st, 'git:revert:第一版')).toEqual({ revert: '第一版' })
  })

  it('changes 說出還沒存的檔,沒有就說最新的存檔點', () => {
    expect(changesNote(stateAfter({ work: { 'a.html': 'U' } }, []))).toContain('a.html')
    expect(changesNote(stateAfter({ commits: ['第一版'] }, []))).toContain('第一版')
  })
})

describe('fc2-git 的 AI 選項演在對話裡', () => {
  const props = { play: true, terminal: true, assistant: {}, work: { 'a.html': 'U', '.env': 'U' } }

  it('存檔:先送出那句話,再 add(不含不該存的檔)、commit,最後回覆;照著操作做得完', () => {
    const turn = askTurn({ say: '幫我存', run: 'save' }, stateAfter(props, []))
    expect(turn[0].chat).toEqual({ user: '幫我存' })
    expect(turn.flatMap((t) => t.press ?? [])).toEqual(['git:add:a.html', 'git:commit:AI 幫忙存檔'])
    let st = stateAfter(props, [])
    for (const t of turn) {
      for (const name of [`git:chat:${JSON.stringify(t.chat)}`, ...(t.press ?? [])]) {
        const step = playStep(st, name) as Record<string, unknown>
        st = actor.apply!(st, Object.keys(step)[0] as never, step as never)
      }
    }
    expect([st.commits.length, st.work.map((f) => f.name), st.chat.length]).toEqual([1, ['.env'], 5])
    expect(turn.find((t) => t.chat.arg === 'git status --short')?.chat.out).toContain('a.html')
  })

  it('沒有存檔點時退回:只回覆,不做操作', () => {
    const turn = askTurn({ say: '退回', run: 'revert' }, stateAfter({}, []))
    expect(turn.flatMap((t) => t.press ?? [])).toEqual([])
    expect(turn.at(-1)!.chat.say).toContain('沒有東西可以退回')
  })
})

describe('fc2-git AI 示範中狀態被改掉', () => {
  it('做不了的操作說得出原因,做得了是空字串', () => {
    const st = stateAfter({ work: { 'a.html': 'U' } }, [])
    expect(refusal(st, 'git:add:a.html')).toBe('')
    expect(refusal(st, 'git:commit:x')).not.toBe('')
  })
})

describe('fc2-git AI 選項:擋掉不該存的檔再存', () => {
  const props = { play: true, terminal: true, assistant: {}, work: { 'a.html': 'U', '.env': 'U' } }
  const play = (run: 'protect' | 'scan', first: unknown[] = []) => {
    let st = stateAfter(props, first as never)
    for (const t of askTurn({ say: 'x', run }, st))
      for (const name of t.press ?? []) {
        const step = playStep(st, name) as Record<string, unknown>
        st = actor.apply!(st, Object.keys(step)[0] as never, step as never)
      }
    return st
  }

  it('protect 擋掉、存檔;已暫存的不該存的檔先拿回來', () => {
    for (const first of [[], [{ add: '.env' }]]) {
      const st = play('protect', first)
      expect([st.commits.length, st.work, st.stage, st.ignored]).toEqual([1, [], [], ['.env']])
    }
  })

  it('scan 只擋不存;存過之後再 protect 不會假裝 commit', () => {
    expect(play('scan').commits).toHaveLength(0)
    const done = [{ ignore: '.env' }, { add: 'a.html' }, { add: '.gitignore' }, { commit: 'x' }]
    expect(askTurn({ say: 'x', run: 'protect' }, stateAfter(props, done)).at(-1)!.chat.say).toContain('不用存')
  })
})

describe('fc2-git 內建 AI 膠囊(aiDock)', () => {
  it('沒寫照舊掛上,只有 false 才不掛', () => {
    expect(usesAiDock({})).toBe(true)
    expect(usesAiDock({ aiDock: true })).toBe(true)
    expect(usesAiDock({ aiDock: false })).toBe(false)
  })
})
