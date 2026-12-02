// 練習面板的模擬終端機:把打進去的一行指令解析成「要印的輸出」與「要送給練習面板的動作」。
// 純函式,不依賴 DOM。輸出照真的 git 的英文格式(課程教的就是真的 git,學員之後看到的一樣);說明與錯誤提示用繁體中文。
// 動作是面板的 data-t 名稱(git:add:檔名 等,見 live/actors/fc2-git/actor.ts 的 playStep),由面板走和點按鈕同一條路送出。

type Status = 'M' | 'U' | 'D'
export interface TermState {
  work: { name: string; st: Status }[]
  stage: { name: string; st: Status }[]
  ignored: string[]
  rules: string[]
  tracked: string[]
  commits: { id: string; msg: string; parents: string[] }[]
  branches: Record<string, string | null>
  head: string
}
export type Tone = 'green' | 'red' | 'yellow' | 'dim' | 'err' | 'ai'
export interface Line {
  text: string
  tone?: Tone
}
export interface TermResult {
  lines: Line[]
  /** 要送給面板的操作(data-t),依序送 */
  presses: string[]
  clear?: boolean
}

export const SUPPORTED = ['git status', 'git add <檔>', 'git add .', 'git commit -m "訊息"', 'git restore --staged <檔>', 'git log [--oneline]', 'git check-ignore <檔>', 'echo <規則> >> .gitignore', 'cat .gitignore', 'ls', 'clear', 'help']

const HELP: Line[] = [
  { text: '可以用的指令:' },
  { text: '  git status                    看現在的狀態' },
  { text: '  git add <檔> / git add .      放進暫存區' },
  { text: '  git commit -m "訊息"          存成一次紀錄' },
  { text: '  git restore --staged <檔>     從暫存區拿回' },
  { text: '  git log [--oneline]           看存過的紀錄' },
  { text: '  git check-ignore <檔>         檢查檔案有沒有被忽略' },
  { text: '  echo <規則> >> .gitignore     加一條忽略規則' },
  { text: '  cat .gitignore / ls / clear' },
  { text: '↑ ↓ 可以翻之前打過的指令。', tone: 'dim' },
]

export const WELCOME: Line[] = [
  { text: '模擬的終端機:和「畫面」共用同一份檔案狀態。', tone: 'dim' },
  { text: '輸入 help 看可以用的指令。', tone: 'dim' },
]

// 和 actor.ts 的 matches 一樣的規則寫法:完整檔名、以 / 結尾的資料夾、*.副檔名
const matchRule = (rule: string, name: string): boolean => {
  if (rule.endsWith('/')) return name.startsWith(rule) || name === rule.slice(0, -1)
  if (rule.startsWith('*.')) return name.endsWith(rule.slice(1))
  return name === rule || name.endsWith(`/${rule}`)
}
const isIgnored = (st: TermState, name: string): boolean => st.ignored.includes(name) || st.rules.some((r) => matchRule(r, name))

/** 依空白切開,雙引號、單引號裡的空白保留;引號不留 */
export function tokenize(line: string): string[] {
  const out: string[] = []
  let cur = ''
  let quote = ''
  let has = false
  for (const ch of line) {
    if (quote) {
      if (ch === quote) quote = ''
      else cur += ch
    } else if (ch === '"' || ch === "'") {
      quote = ch
      has = true
    } else if (/\s/.test(ch)) {
      if (cur || has) out.push(cur)
      cur = ''
      has = false
    } else cur += ch
  }
  if (cur || has) out.push(cur)
  return out
}

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`
/** 沒存過的 .gitignore 對 git 來說是新檔(演員只標「修改」) */
const isNew = (st: TermState, f: { name: string; st: Status }): boolean => f.st === 'U' || (f.name === '.gitignore' && !st.tracked.includes(f.name))

const COMMENTS: [(rule: string) => boolean, string][] = [
  [(r) => /\.env|\.pem|\.key/.test(r), '# 密碼與金鑰：絕對不能進版控'],
  [(r) => /node_modules/.test(r), '# 套件：可以重新安裝'],
  [(r) => /^(data\/|.*\.(db|sqlite3?))/.test(r), '# 資料庫：本機資料，可能有個資'],
  [(r) => /^(dist|build)\//.test(r), '# build 產物：可以重新產生'],
  [(r) => /\.log$/.test(r), '# 執行紀錄檔'],
  [(r) => /DS_Store|Thumbs/.test(r), '# 系統自動產生的檔案'],
]
/** 目前的規則排成 .gitignore 的內容:同一類放一起,上面一行註解(課程帶著做時 cat .gitignore、check-ignore -v 的行號都照這份) */
export function gitignoreLines(rules: string[]): string[] {
  const groups = new Map<string, string[]>()
  for (const rule of rules) {
    const comment = COMMENTS.find(([is]) => is(rule))?.[1] ?? '# 其他'
    groups.set(comment, [...(groups.get(comment) ?? []), rule])
  }
  return [...groups].flatMap(([comment, list], i) => [...(i ? [''] : []), comment, ...list])
}

/** git status --short */
export function statusShort(st: TermState): string {
  const staged = st.stage.map((f) => `${f.st === 'U' ? 'A' : f.st}  ${f.name}`)
  // 沒存過的 .gitignore 是新檔(演員只標「修改」)
  const work = st.work.map((f) => `${f.st === 'U' || (f.name === '.gitignore' && !st.tracked.includes(f.name)) ? '??' : ` ${f.st}`} ${f.name}`)
  return [...staged, ...work].join('\n') || '(沒有變更)'
}

/** git check-ignore -v:被擋住的檔各一行「.gitignore:行號:規則<tab>檔名」,行號照 gitignoreLines */
export function checkIgnoreVerbose(st: TermState): string {
  const lines = gitignoreLines(st.rules)
  const out = st.ignored.flatMap((name) => {
    const rule = st.rules.find((r) => matchRule(r, name))
    return rule ? [`.gitignore:${lines.indexOf(rule) + 1}:${rule}	${name}`] : []
  })
  return out.join('\n') || '(沒有輸出:目前沒有檔案被擋住)'
}

export function statusLines(st: TermState): Line[] {
  const out: Line[] = [{ text: `On branch ${st.head}` }]
  if (!st.branches[st.head]) out.push({ text: '' }, { text: 'No commits yet' })
  const staged = st.stage
  const tracked = st.work.filter((f) => !isNew(st, f))
  const untracked = st.work.filter((f) => isNew(st, f))
  if (staged.length) {
    out.push({ text: '' }, { text: 'Changes to be committed:' }, { text: '  (use "git restore --staged <file>..." to unstage)' })
    for (const f of staged) out.push({ text: `\t${isNew(st, f) ? 'new file:  ' : f.st === 'D' ? 'deleted:   ' : 'modified:  '} ${f.name}`, tone: 'green' })
  }
  if (tracked.length) {
    out.push({ text: '' }, { text: 'Changes not staged for commit:' }, { text: '  (use "git add <file>..." to update what will be committed)' })
    for (const f of tracked) out.push({ text: `\t${f.st === 'D' ? 'deleted:   ' : 'modified:  '} ${f.name}`, tone: 'red' })
  }
  if (untracked.length) {
    out.push({ text: '' }, { text: 'Untracked files:' }, { text: '  (use "git add <file>..." to include in what will be committed)' })
    for (const f of untracked) out.push({ text: `\t${f.name}`, tone: 'red' })
  }
  if (!staged.length) {
    out.push({ text: '' })
    if (tracked.length) out.push({ text: 'no changes added to commit (use "git add" and/or "git commit -a")' })
    else if (untracked.length) out.push({ text: 'nothing added to commit but untracked files present (use "git add" to track)' })
    else out.push({ text: st.branches[st.head] ? 'nothing to commit, working tree clean' : 'nothing to commit (create/copy files and use "git add" to track)' })
  }
  return out
}

/** 目前分支由新到舊的 commit */
const chain = (st: TermState): TermState['commits'] => {
  const out: TermState['commits'] = []
  let c = st.commits.find((x) => x.id === st.branches[st.head])
  while (c && out.length < 200) {
    out.push(c)
    const pid: string | undefined = c.parents[0]
    c = pid ? st.commits.find((x) => x.id === pid) : undefined
  }
  return out
}

function logLines(st: TermState, oneline: boolean): Line[] {
  const list = chain(st)
  if (!list.length) return [{ text: `fatal: your current branch '${st.head}' does not have any commits yet`, tone: 'err' }]
  const out: Line[] = []
  list.forEach((c, i) => {
    const ref = i === 0 ? ` (HEAD -> ${st.head})` : ''
    if (oneline) out.push({ text: `${c.id}${ref} ${c.msg}` })
    else out.push({ text: `commit ${c.id}${ref}`, tone: 'yellow' }, { text: 'Author: You <you@example.com>' }, { text: '' }, { text: `    ${c.msg}` }, { text: '' })
  })
  return out
}

const err = (text: string): TermResult => ({ lines: [{ text, tone: 'err' }], presses: [] })
const say = (...lines: Line[]): TermResult => ({ lines, presses: [] })

/** 練習面板上看得到的檔案(最上層資料夾合成一項) */
function listFiles(st: TermState, all: boolean): string[] {
  const gone = new Set([...st.work, ...st.stage].filter((f) => f.st === 'D').map((f) => f.name))
  const names = new Set([...st.tracked, ...st.work.map((f) => f.name), ...st.stage.map((f) => f.name), ...st.ignored])
  if (st.rules.length) names.add('.gitignore')
  const tops = new Set<string>()
  for (const n of names) {
    if (gone.has(n)) continue
    const slash = n.indexOf('/')
    tops.add(slash < 0 ? n : n.slice(0, slash + 1))
  }
  return [...tops].filter((n) => all || !n.startsWith('.')).sort((a, b) => a.localeCompare(b))
}

function gitAdd(st: TermState, args: string[]): TermResult {
  const paths = args.filter((a) => !a.startsWith('-') || a === '-A' || a === '--all').map((a) => (a === '-A' || a === '--all' || a === '*' ? '.' : a))
  if (!paths.length) return err('Nothing specified, nothing added.(要加哪個檔?例如 git add . 或 git add index.html)')
  const presses: string[] = []
  const lines: Line[] = []
  const ignoredHit: string[] = []
  for (const raw of paths) {
    const p = raw.replace(/^\.\//, '')
    if (p === '.') {
      if (st.work.length) presses.push('git:add:.')
      continue
    }
    const dir = p.endsWith('/') ? p : `${p}/`
    const hit = st.work.filter((f) => f.name === p || f.name.startsWith(dir))
    if (hit.length) {
      presses.push(...hit.map((f) => `git:add:${f.name}`))
      continue
    }
    if (isIgnored(st, p) || st.ignored.some((n) => n.startsWith(dir))) {
      ignoredHit.push(p)
      continue
    }
    const known = st.stage.some((f) => f.name === p || f.name.startsWith(dir)) || st.tracked.includes(p) || st.tracked.some((n) => n.startsWith(dir))
    if (!known) return err(`fatal: pathspec '${raw}' did not match any files`)
  }
  if (ignoredHit.length) {
    lines.push({ text: 'The following paths are ignored by one of your .gitignore files:', tone: 'err' }, ...ignoredHit.map((n) => ({ text: n, tone: 'err' as const })), { text: 'hint: Use -f if you really want to add them.', tone: 'dim' })
  }
  return { lines, presses: [...new Set(presses)] }
}

function gitCommit(st: TermState, args: string[], hash: (n: number, msg: string) => string): TermResult {
  let msg: string | undefined
  for (let i = 0; i < args.length; i++) {
    const a = args[i]
    if (a === '-m' || a === '--message') msg = args[++i]
    else if (a.startsWith('--message=')) msg = a.slice('--message='.length)
    else if (a.startsWith('-m') && a.length > 2) msg = a.slice(2)
    else if (a === '-a' || a === '-am') return err('這個練習不支援 -a,請先 git add,再 git commit -m "訊息"')
  }
  if (msg === undefined) return err('請用 git commit -m "這次改了什麼" 寫上訊息(訊息要用引號包起來)')
  msg = msg.trim()
  if (!msg) return err('Aborting commit due to empty commit message.')
  if (!st.stage.length) {
    return say(...statusLines(st))
  }
  const root = !st.branches[st.head]
  const lines: Line[] = [
    { text: `[${st.head}${root ? ' (root-commit)' : ''} ${hash(st.commits.length, msg)}] ${msg}` },
    { text: ` ${plural(st.stage.length, 'file', 'files')} changed` },
  ]
  for (const f of st.stage) {
    if (isNew(st, f)) lines.push({ text: ` create mode 100644 ${f.name}` })
    else if (f.st === 'D') lines.push({ text: ` delete mode 100644 ${f.name}` })
  }
  return { lines, presses: [`git:commit:${msg}`] }
}

function gitRestore(st: TermState, args: string[]): TermResult {
  const staged = args.includes('--staged') || args.includes('-S')
  const paths = args.filter((a) => !a.startsWith('-'))
  if (!staged) return err('這個練習只支援 git restore --staged <檔>(從暫存區拿回)。')
  if (!paths.length) return err('fatal: you must specify path(s) to restore')
  const presses: string[] = []
  for (const raw of paths) {
    const p = raw.replace(/^\.\//, '')
    if (p === '.') presses.push(...st.stage.map((f) => `git:unstage:${f.name}`))
    else if (st.stage.some((f) => f.name === p)) presses.push(`git:unstage:${p}`)
    else if (st.stage.some((f) => f.name.startsWith(p.endsWith('/') ? p : `${p}/`))) presses.push(...st.stage.filter((f) => f.name.startsWith(p.endsWith('/') ? p : `${p}/`)).map((f) => `git:unstage:${f.name}`))
    else if (!listFiles(st, true).includes(p) && !st.work.some((f) => f.name === p)) return err(`error: pathspec '${raw}' did not match any file(s) known to git`)
  }
  return { lines: [], presses }
}

function gitCheckIgnore(st: TermState, args: string[]): TermResult {
  const paths = args.filter((a) => !a.startsWith('-'))
  if (!paths.length) return err('fatal: no path specified')
  if (args.includes('-v') || args.includes('--verbose')) {
    const rows = paths.flatMap((p) => {
      const name = p.replace(/^\.\//, '')
      const rule = isIgnored(st, name) ? st.rules.find((r) => matchRule(r, name)) : undefined
      return rule ? [`.gitignore:${gitignoreLines(st.rules).indexOf(rule) + 1}:${rule}	${name}`] : []
    })
    return say(...rows.map((text) => ({ text })))
  }
  return say(...paths.filter((p) => isIgnored(st, p.replace(/^\.\//, ''))).map((p) => ({ text: p })))
}

function echo(st: TermState, line: string): TermResult {
  const m = /^echo\s*(.*?)\s*(>>?)\s*(\S+)\s*$/.exec(line)
  if (!m) return say({ text: tokenize(line).slice(1).join(' ') })
  const [, body, op, target] = m
  if (target !== '.gitignore') return err('練習場裡只能寫進 .gitignore,例如 echo .env >> .gitignore')
  if (op === '>') return err('> 會把 .gitignore 整個蓋掉;請用 >> 在最後加一行,例如 echo .env >> .gitignore')
  const rule = tokenize(body).join(' ').trim()
  if (!rule) return err('要加哪一條規則?例如 echo .env >> .gitignore')
  if (st.rules.includes(rule)) return say({ text: `.gitignore 已經有「${rule}」了,不重複加。`, tone: 'dim' })
  return { lines: [], presses: [`git:ignore:${rule}`] }
}

/** 一行指令 → 輸出與要送給面板的動作。hash 用來預先算出 commit 的短雜湊(要和面板一致) */
export function runTerminal(input: string, st: TermState, hash: (n: number, msg: string) => string = () => '0000000'): TermResult {
  const line = input.trim()
  if (!line) return say()
  const words = tokenize(line)
  const cmd = words[0]
  if (cmd === 'clear') return { lines: [], presses: [], clear: true }
  if (cmd === 'help' || cmd === '--help' || cmd === '?') return say(...HELP)
  if (cmd === 'ls') {
    const flags = words.slice(1).filter((w) => w.startsWith('-')).join('')
    const files = listFiles(st, flags.includes('a'))
    if (!files.length) return say()
    return flags.includes('l') ? say(...files.map((text) => ({ text }))) : say({ text: files.join('  ') })
  }
  if (cmd === 'cat') {
    const name = words[1]
    if (!name) return err('cat: 要看哪個檔?例如 cat .gitignore')
    if (name === '.gitignore') return st.rules.length ? say(...st.rules.map((text) => ({ text }))) : err('cat: .gitignore: No such file or directory')
    return listFiles(st, true).includes(name) || st.work.some((f) => f.name === name && f.st !== 'D') ? say({ text: '(這是練習用的檔案,沒有內容可看)', tone: 'dim' }) : err(`cat: ${name}: No such file or directory`)
  }
  if (cmd === 'echo') return echo(st, line)
  if (cmd === 'git') {
    const sub = words[1]
    const rest = words.slice(2)
    if (sub === 'status') return rest.some((a) => a === '-s' || a === '--short') ? say(...statusShort(st).split('\n').map((text) => ({ text }))) : say(...statusLines(st))
    if (sub === 'add') return gitAdd(st, rest)
    if (sub === 'commit') return gitCommit(st, rest, hash)
    if (sub === 'restore') return gitRestore(st, rest)
    if (sub === 'log') {
      // git log [--all] [--oneline] -- <檔>:這個練習不記每次 commit 有哪些檔,只知道「存進版控過的檔」(tracked);查的檔從來沒存過就沒有輸出
      const dash = rest.indexOf('--')
      const paths = dash >= 0 ? rest.slice(dash + 1) : []
      if (paths.length && !paths.some((p) => st.tracked.includes(p.replace(/^\.\//, '')))) return say()
      return say(...logLines(st, rest.includes('--oneline')))
    }
    if (sub === 'check-ignore') return gitCheckIgnore(st, rest)
    return err(`${sub ? `git ${sub}` : 'git'} 在這個練習裡還不能用。目前支援:${SUPPORTED.join('、')}`)
  }
  return err(`${cmd}: command not found。目前支援:${SUPPORTED.join('、')}`)
}

/** 上下鍵翻歷史:index 是目前翻到第幾筆(history.length 表示在最新、空白那一行);回傳新的位置與要顯示的字 */
export function historyStep(history: string[], index: number, dir: -1 | 1): { index: number; text: string } {
  const next = Math.min(history.length, Math.max(0, index + dir))
  return { index: next, text: history[next] ?? '' }
}
