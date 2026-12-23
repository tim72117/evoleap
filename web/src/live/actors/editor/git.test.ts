import { describe, expect, it } from 'vitest'
import { applyCore, emptyCore, initCore, type GitCore } from '../fc2-git/core'
import actor from './actor'
import { changeRows, graphHtml, graphRows, letterOf, scmHtml, termLogHtml, treeRows } from './git'

type St = ReturnType<NonNullable<typeof actor.init>> & { git: GitCore | null; view: string; termLog: { cmd: string; lines: { text: string }[] }[] }
const work = { 'index.html': 'U', '.env': 'U', 'secret-key.pem': 'U', 'data/app.db': 'U', 'README.md': 'M' } as const
const git = { commits: ['建立專案'], work, ignore: [] as string[] }
const init = (props: Record<string, unknown> = {}) => actor.init!({ look: 'vscode', git, ...props } as never) as unknown as St
const apply = (st: St, step: Record<string, unknown>) => actor.apply!(st as never, Object.keys(step).find((k) => (actor.kinds as readonly string[]).includes(k)) as never, step as never) as unknown as St
const steps = (st: St, list: Record<string, unknown>[]): St => list.reduce(apply, st)
const labels = { title: '原始檔控制', placeholder: '訊息', commit: '提交', staged: '已暫存的變更', changes: '變更', restore: '還原', stage: '暫存', unstage: '取消暫存', clean: '沒有變更' }

describe('editor 的 Git 畫面', () => {
  it('起始:commits、work、ignore 照 fc2-git 的寫法;.gitignore 是目前開著的分頁、視圖預設原始檔控制', () => {
    const st = init()
    expect([st.active, st.tabs, st.view]).toEqual(['.gitignore', ['.gitignore'], 'scm'])
    expect(st.git!.commits).toHaveLength(1)
    expect(st.git!.work.map((f) => f.name)).toEqual(Object.keys(work))
    expect(init({ git: { ...git, ignore: ['*.log'], view: 'graph' } }).view).toBe('graph')
  })

  it('add、unstage、ignore、commit 走共用的邏輯(和 fc2-git 同一份結果)', () => {
    let st = steps(init(), [{ add: 'index.html' }, { ignore: '.env' }, { ignore: '*.pem' }, { ignore: 'data/' }])
    expect(st.git!.stage.map((f) => f.name)).toEqual(['index.html'])
    expect(st.git!.ignored).toEqual(['.env', 'secret-key.pem', 'data/app.db'])
    expect(st.git!.work.map((f) => f.name)).toEqual(['README.md', '.gitignore'])
    st = steps(st, [{ unstage: 'index.html' }, { add: '.' }, { commit: '補齊 .gitignore' }])
    expect(st.git!.stage).toEqual([])
    expect(st.git!.commits.at(-1)).toMatchObject({ msg: '補齊 .gitignore' })
    expect(st.git!.tracked).toContain('.gitignore')
    expect(() => apply(st, { commit: '空的' })).toThrow('暫存區是空的')
    expect(() => apply(st, { add: 'nope' })).toThrow('沒有「nope」')
  })

  it('.gitignore 的分頁內容是規則(畫面用)、還沒存過的 .gitignore 標 U、存過的標 M', () => {
    let st = apply(init(), { ignore: '.env' })
    const ign = changeRows(st.git!).changes.find((f) => f.name === '.gitignore')
    expect(ign?.st).toBe('U')
    st = steps(st, [{ add: '.gitignore' }, { commit: 'x' }, { ignore: '*.pem' }])
    expect(changeRows(st.git!).changes.find((f) => f.name === '.gitignore')?.st).toBe('M')
    expect(letterOf(st.git!, { name: 'README.md', st: 'M' })).toBe('M')
  })

  it('view 換視圖;term 在終端機打讀取的指令、會改狀態的指令丟錯', () => {
    let st = apply(init(), { view: 'graph' })
    expect(st.view).toBe('graph')
    expect(() => apply(st, { view: 'nope' })).toThrow('view')
    st = apply(st, { term: 'git status' })
    expect(st.termLog.map((t) => t.cmd)).toEqual(['git status'])
    expect(st.termLog[0].lines.map((l) => l.text).join('\n')).toContain('Untracked files')
    expect(() => apply(st, { term: 'git add .' })).toThrow('會改變狀態')
    expect(() => apply(st, { term: 'rm -rf x' })).toThrow('command not found')
  })

  it('term 打過的輸出:之後有 git 狀態動作就標 stale(畫面淡掉);之後再打的指令不是 stale', () => {
    let st = apply(init(), { term: 'git status' })
    expect(st.termLog[0]).not.toHaveProperty('stale')
    st = apply(st, { add: 'index.html' })
    expect(st.termLog.map((t) => (t as { stale?: boolean }).stale)).toEqual([true])
    st = apply(st, { term: 'git status' })
    expect(st.termLog.map((t) => (t as { stale?: boolean }).stale)).toEqual([true, undefined])
    expect(termLogHtml(st.termLog as never, '$')).toContain('data-stale="1"')
    expect(termLogHtml([{ cmd: 'ls', lines: [] }], '$')).not.toContain('data-stale')
  })

  it('虛擬滑鼠:列與按鈕是 pointer、訊息框與終端機是 text;ignore 指到右邊 .gitignore 編輯區(text)', () => {
    const st = init()
    const c = (k: string, step: Record<string, unknown>) => actor.cursor!(k as never, step as never, st as never)
    expect(c('add', { add: 'index.html' })?.moves[0]).toEqual({ at: 0, target: 'file:index.html', shape: 'pointer' })
    expect(c('ignore', { ignore: '*.pem' })?.moves[0]).toMatchObject({ target: 'code', shape: 'text' })
    expect(c('commit', { commit: 'x' })?.moves.map((m) => [m.target, m.shape])).toEqual([['msg', 'text'], ['submit', 'pointer']])
    expect(c('term', { term: 'git status' })?.moves[0].shape).toBe('text')
    expect(c('view', { view: 'graph' })?.moves[0]).toMatchObject({ target: 'view:graph', shape: 'pointer' })
    expect(c('add', { add: '.' })).toBeNull()
    expect(c('open', { open: 'a' })).toBeNull()
  })

  it('設定或操作不對就丟錯', () => {
    expect(() => actor.init!({ git } as never)).toThrow('look: "vscode"')
    expect(() => actor.init!({ look: 'vscode', git: { ...git, view: 'x' } } as never)).toThrow('view')
    expect(() => actor.init!({ look: 'vscode', git, draft: { file: 'a', lines: ['x'] } } as never)).toThrow('draft')
    expect(() => actor.init!({ look: 'vscode', git: { work: { 'a': 'Z' } } } as never)).toThrow('M、U 或 D')
    expect(() => actor.apply!(actor.init!({ look: 'vscode' } as never), 'add' as never, { add: 'x' } as never)).toThrow('props 要寫 git')
    expect(actor.duration('commit', { commit: 'x' } as never, { git } as never, undefined as never)).toBeGreaterThan(0)
  })

  it('原始檔控制:已暫存的變更與變更兩組,列上只有＋、－、還原(M),沒有忽略鈕;不該存的檔標出來', () => {
    const st = steps(init(), [{ add: 'index.html' }])
    const html = scmHtml(st.git!, labels)
    expect(html).toContain('data-grp="staged"><b><i class="ed-chev">▾</i>已暫存的變更</b><em>1</em>')
    expect(html).toContain('data-grp="changes"><b><i class="ed-chev">▾</i>變更</b><em>4</em>')
    expect(html).toContain('data-t="git:unstage:index.html"')
    expect(html).toContain('data-t="git:add:.env"')
    expect(html).not.toContain('git:ignore')
    expect(html).toContain('data-t="git:restore:README.md"')
    expect(html).not.toContain('git:restore:.env')
    expect(html).toContain('ed-fi-key')
    expect(html).toMatch(/data-file="\.env" data-s="U" data-risk="1"/)
    expect(html).not.toMatch(/data-file="index.html"[^>]*data-risk/)
  })

  it('檔案總管:資料夾在前、被擋掉的檔標 ignored', () => {
    const st = apply(init(), { ignore: 'data/' })
    const rows = treeRows(st.git!)
    expect(rows.map((r) => r.path)).toEqual(['data', 'data/app.db', '.env', '.gitignore', 'README.md', 'index.html', 'secret-key.pem'])
    expect(rows.find((r) => r.path === 'data')?.ignored).toBe(true)
    expect(rows.find((r) => r.path === 'data/app.db')?.ignored).toBe(true)
    expect(rows.find((r) => r.path === '.env')?.ignored).toBe(false)
    expect(rows.find((r) => r.path === 'README.md')).toMatchObject({ letter: 'M', staged: false })
  })

  it('Git 圖表:最新的在最上面、分支各一條線、分支與標籤標在它的 commit 上、有變更時最上面多一列未提交', () => {
    let g: GitCore = initCore(emptyCore(), { commits: ['建立專案', '加首頁'] }, 'test')
    g = applyCore(g, 'tag', { tag: 'v0.1.0' })
    g = applyCore(g, 'branch', { branch: 'feature' })
    g = applyCore(g, 'create', { create: 'a.txt' })
    g = applyCore(g, 'add', { add: 'a.txt' })
    g = applyCore(g, 'commit', { commit: '分支上的修改' })
    g = applyCore(g, 'switch', { switch: 'main' })
    g = applyCore(g, 'create', { create: 'b.txt' })
    const { rows, lanes } = graphRows(g)
    expect(lanes).toBe(2)
    expect(rows.map((r) => [r.msg, r.lane, r.y])).toEqual([['1', 0, 0], ['分支上的修改', 1, 1], ['加首頁', 0, 2], ['建立專案', 0, 3]])
    expect(rows[0].uncommitted).toBe(true)
    expect(rows[2]).toMatchObject({ branches: ['main'], tags: ['v0.1.0'], head: true })
    expect(rows[1].branches).toEqual(['feature'])
    const html = graphHtml(g, { empty: '空', uncommitted: '未提交的變更', hash: '提交', desc: '說明' })
    expect(html).toContain('data-branch="main"')
    expect(html).toContain('data-tag="v0.1.0"')
    expect(html).toContain('未提交的變更 (1)')
    expect(html).toContain('<path')
    expect(graphHtml(emptyCore(), { empty: '空', uncommitted: '', hash: '', desc: '' })).toContain('空')
  })

  it('revert:新增一個「還原」commit(原本的還在),圖上標成橘色的 revert 存檔點;找不到訊息 → 丟錯', () => {
    let st = steps(init(), [{ add: 'index.html' }, { commit: '加首頁' }])
    st = apply(st, { revert: '加首頁' })
    expect(st.git!.commits.map((c) => c.msg)).toEqual(['建立專案', '加首頁', '還原「加首頁」'])
    expect(st.git!.commits.at(-1)).toMatchObject({ kind: 'revert' })
    expect(() => apply(st, { revert: '不存在' })).toThrow('找不到')
    expect(actor.duration!('revert' as never, { revert: '加首頁' } as never, {} as never, undefined as never)).toBe(800)
    const rows = graphRows(st.git!).rows
    expect(rows.filter((r) => r.revert).map((r) => r.msg)).toEqual(['還原「加首頁」'])
    const html = graphHtml(st.git!, { empty: '空', uncommitted: '未提交的變更', hash: '提交', desc: '說明' })
    expect(html).toContain('data-revert')
    expect(html).toContain('#ea8a1a')
  })
})
