// Git 狀態的純函式(工作區、暫存區、儲存庫的資料與操作),沒有畫面。
// fc2-git(三區圖)與 editor(VS Code 風格的原始檔控制、Git 圖表)共用:兩邊的 add、commit、ignore… 走同一份邏輯。
// 動作(change、create、remove、add、unstage、commit、restore、ignore、unignore、revert、reset、drop、branch、switch、pr、merge、tag)的語意見 ./actor.ts 檔頭。
// 狀態裡 fc2-git 還有自己的畫面欄位(分頁、對話…):這裡每個操作都用 { ...st } 保留它們。

export type Status = 'M' | 'U' | 'D'
export interface FileChip {
  name: string
  st: Status
}
export interface Commit {
  id: string
  msg: string
  branch: string
  parents: string[]
  gone: boolean
  kind: 'normal' | 'merge' | 'revert'
  /** commit 時暫存區的檔案(刪除 commit 時放回暫存區) */
  files?: { name: string; st: Status }[]
  /** commit 前已存進版控的 .gitignore 規則(撤銷時退回) */
  prevRules?: string[]
  /** revert commit 還原的目標 commit id(之後同關鍵字的 revert 會略過已被還原的) */
  reverts?: string
}
export interface Pr {
  title: string
  from: string
  to: string
  state: 'open' | 'merged'
}
export interface GitCore {
  work: FileChip[]
  stage: FileChip[]
  ignored: string[]
  rules: string[]
  /** 最後一次 commit 進去的 .gitignore 規則 */
  savedRules: string[]
  commits: Commit[]
  branches: Record<string, string | null>
  order: string[]
  head: string
  tags: Record<string, string>
  pr: Pr | null
  /** 存進版控過的檔名:練習面板再「新增」它時當成修改 */
  tracked: string[]
}
/** 共用的操作名稱(動作的 key) */
export const CORE_KINDS = ['change', 'create', 'remove', 'add', 'unstage', 'commit', 'restore', 'ignore', 'unignore', 'revert', 'reset', 'drop', 'branch', 'switch', 'pr', 'merge', 'tag'] as const
export type CoreKind = (typeof CORE_KINDS)[number]
export const isCoreKind = (k: string): k is CoreKind => (CORE_KINDS as readonly string[]).includes(k)

/** 依序號產生固定的短雜湊(不用亂數) */
export const hashOf = (i: number, msg: string): string => {
  let h = 2166136261 ^ (i * 7919)
  for (const ch of msg) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return (h >>> 0).toString(16).padStart(8, '0').slice(0, 7)
}
export const matches = (rule: string, name: string): boolean => {
  if (rule.endsWith('/')) return name.startsWith(rule) || name === rule.slice(0, -1)
  if (rule.startsWith('*.')) return name.endsWith(rule.slice(1))
  return name === rule || name.endsWith(`/${rule}`)
}
export const ignoredBy = (rules: string[], name: string): boolean => rules.some((r) => matches(r, name))
export const tipOf = (st: GitCore, b: string): Commit | null => {
  const id = st.branches[b]
  return id ? st.commits.find((c) => c.id === id) ?? null : null
}
export const newCommit = (st: GitCore, msg: string, kind: Commit['kind'], extraParent?: string): Commit => {
  const parent = st.branches[st.head]
  const parents = [parent, extraParent].filter((x): x is string => !!x)
  return { id: hashOf(st.commits.length, msg), msg, branch: st.head, parents, gone: false, kind }
}
export const addCommit = <S extends GitCore>(st: S, c: Commit): S => ({ ...st, commits: [...st.commits, c], branches: { ...st.branches, [st.head]: c.id } })
export const putWork = <S extends GitCore>(st: S, name: string, s: Status): S => {
  if (ignoredBy(st.rules, name)) return st.ignored.includes(name) ? st : { ...st, ignored: [...st.ignored, name] }
  const work = st.work.some((f) => f.name === name) ? st.work.map((f) => (f.name === name ? { name, st: f.st === 'U' ? ('U' as const) : s } : f)) : [...st.work, { name, st: s }]
  return { ...st, work }
}

/** 空的起始狀態(規則照 ignore 預先放好) */
export const emptyCore = (ignore: string[] = []): GitCore => ({
  work: [], stage: [], ignored: [], rules: [...ignore], savedRules: [...ignore], commits: [], branches: { main: null }, order: ['main'], head: 'main', tags: {}, pr: null, tracked: [],
})

/** 起始 props(commits、work、ignore)做出的狀態;其他欄位由呼叫的演員自己加 */
export function initCore<S extends GitCore>(st: S, props: { commits?: string[]; work?: Record<string, Status> }, who: string): S {
  let s = st
  for (const msg of props.commits ?? []) s = addCommit(s, newCommit(s, msg, 'normal'))
  for (const [name, v] of Object.entries(props.work ?? {})) {
    if (!['M', 'U', 'D'].includes(v)) throw new Error(`${who}:work 的「${name}」狀態要是 M、U 或 D`)
    s = putWork(s, name, v)
  }
  return s
}

/** 共用的操作:kind 是 CORE_KINDS 裡的一個,s 是步驟(值在 s[kind]) */
export function applyCore<S extends GitCore>(st: S, kind: CoreKind, s: Record<string, unknown>): S {
  const v = s[kind]
  const str = (): string => {
    if (typeof v !== 'string' || !v.trim()) throw new Error(`${kind} 要給文字`)
    return v
  }
  switch (kind) {
    case 'change': return putWork(st, str(), 'M')
    case 'create': return putWork(st, str(), 'U')
    case 'remove': return putWork(st, str(), 'D')
    case 'add': {
      const name = str()
      const pick = name === '.' ? st.work : st.work.filter((f) => f.name === name)
      if (!pick.length) throw new Error(name === '.' ? 'add:工作區沒有變更' : `add:工作區沒有「${name}」`)
      const stage = [...st.stage.filter((f) => !pick.some((p) => p.name === f.name)), ...pick]
      return { ...st, work: st.work.filter((f) => !pick.includes(f)), stage }
    }
    case 'unstage': {
      const name = str()
      const f = st.stage.find((x) => x.name === name)
      if (!f) throw new Error(`unstage:暫存區沒有「${name}」`)
      return { ...st, stage: st.stage.filter((x) => x !== f), work: [...st.work.filter((x) => x.name !== name), f] }
    }
    case 'commit': {
      if (!st.stage.length) throw new Error('commit:暫存區是空的,先 add')
      const savedRules = st.stage.some((f) => f.name === '.gitignore') ? st.rules : st.savedRules
      return { ...addCommit(st, { ...newCommit(st, str(), 'normal'), files: st.stage.map((f) => ({ ...f })), prevRules: st.savedRules }), stage: [], savedRules, tracked: [...new Set([...st.tracked, ...st.stage.map((f) => f.name)])] }
    }
    case 'restore': {
      const name = str()
      const f = st.work.find((x) => x.name === name)
      if (!f) throw new Error(`restore:工作區沒有「${name}」的修改`)
      if (f.st === 'U') throw new Error(`restore:「${name}」是新檔,restore 救不回(還沒存進版控)`)
      return { ...st, work: st.work.filter((x) => x !== f) }
    }
    case 'ignore': {
      const rule = str()
      if (st.rules.includes(rule)) throw new Error(`ignore:.gitignore 已經有「${rule}」`)
      const rules = [...st.rules, rule]
      const moved = st.work.filter((f) => f.st === 'U' && matches(rule, f.name)).map((f) => f.name)
      const next: S = { ...st, rules, work: st.work.filter((f) => !moved.includes(f.name)), ignored: [...st.ignored, ...moved] }
      return putWork(next, '.gitignore', 'M')
    }
    case 'unignore': {
      const rule = str()
      if (!st.rules.includes(rule)) throw new Error(`unignore:.gitignore 裡沒有「${rule}」`)
      const rules = st.rules.filter((r) => r !== rule)
      const back = st.ignored.filter((n) => !ignoredBy(rules, n))
      const next: S = { ...st, rules, ignored: st.ignored.filter((n) => !back.includes(n)), work: [...st.work, ...back.map((name) => ({ name, st: 'U' as const }))] }
      // 規則回到上次 commit 的樣子:.gitignore 沒有變更了
      const same = rules.length === st.savedRules.length && rules.every((r) => st.savedRules.includes(r))
      if (same) return { ...next, work: next.work.filter((f) => f.name !== '.gitignore'), stage: next.stage.filter((f) => f.name !== '.gitignore') }
      return putWork(next, '.gitignore', 'M')
    }
    case 'revert': {
      const key = str()
      // 候選:還在的、不是 revert 本身、還沒被某個(還在的)revert 還原過的 commit,取最新的符合者
      const reverted = new Set(st.commits.filter((c) => !c.gone && c.kind === 'revert' && c.reverts).map((c) => c.reverts))
      const target = [...st.commits].reverse().find((c) => !c.gone && c.kind !== 'revert' && !reverted.has(c.id) && c.msg.includes(key))
      if (!target) throw new Error(`revert:找不到訊息含「${key}」的 commit`)
      return addCommit(st, { ...newCommit(st, `還原「${target.msg}」`, 'revert'), reverts: target.id })
    }
    case 'drop': {
      // 刪掉最新的一個 commit,檔案放回暫存區(像 git reset --soft HEAD~1)
      const id = str()
      const tip = tipOf(st, st.head)
      if (!tip || tip.id !== id) throw new Error('drop:只能刪最新的 commit')
      const pid: string | undefined = tip.parents[0]
      const files = tip.files ?? []
      const back = files.filter((f) => !st.stage.some((x) => x.name === f.name))
      return {
        ...st,
        commits: st.commits.map((c) => (c.id === tip.id ? { ...c, gone: true } : c)),
        branches: { ...st.branches, [st.head]: pid ?? null },
        stage: [...st.stage, ...back],
        savedRules: tip.prevRules ?? st.savedRules,
        tracked: st.tracked.filter((n) => !files.some((f) => f.name === n && f.st === 'U')),
      }
    }
    case 'reset': {
      const n = typeof v === 'number' ? v : NaN
      if (!Number.isInteger(n) || n < 1) throw new Error('reset 要給 1 以上的整數(拿掉幾個 commit)')
      let tip = tipOf(st, st.head)
      const drop: string[] = []
      for (let i = 0; i < n; i++) {
        if (!tip) throw new Error(`reset:目前分支沒有 ${n} 個 commit`)
        drop.push(tip.id)
        const pid: string | undefined = tip.parents[0]
        tip = pid ? st.commits.find((c) => c.id === pid) ?? null : null
      }
      return { ...st, commits: st.commits.map((c) => (drop.includes(c.id) ? { ...c, gone: true } : c)), branches: { ...st.branches, [st.head]: tip?.id ?? null } }
    }
    case 'branch': {
      const name = str()
      if (name in st.branches) throw new Error(`branch:已經有「${name}」這個分支`)
      return { ...st, branches: { ...st.branches, [name]: st.branches[st.head] }, order: [...st.order, name], head: name }
    }
    case 'switch': {
      const name = str()
      if (!(name in st.branches)) throw new Error(`switch:沒有「${name}」這個分支`)
      if (st.work.length || st.stage.length) throw new Error('switch:工作區或暫存區還有變更,先 commit 再切換')
      return { ...st, head: name }
    }
    case 'pr': {
      if (st.head === 'main') throw new Error('pr:目前在 main,先開分支')
      if (!tipOf(st, st.head) || st.branches[st.head] === st.branches.main) throw new Error('pr:這個分支還沒有新的 commit')
      return { ...st, pr: { title: str(), from: st.head, to: 'main', state: 'open' } }
    }
    case 'merge': {
      const name = str()
      if (!(name in st.branches)) throw new Error(`merge:沒有「${name}」這個分支`)
      if (name === st.head) throw new Error('merge:不能合併自己')
      const other = st.branches[name]
      if (!other) throw new Error(`merge:「${name}」沒有 commit`)
      const merged = addCommit(st, newCommit(st, `合併 ${name}`, 'merge', other))
      const pr = st.pr && st.pr.from === name && st.pr.to === st.head ? { ...st.pr, state: 'merged' as const } : st.pr
      return { ...merged, pr }
    }
    case 'tag': {
      const name = str()
      if (name in st.tags) throw new Error(`tag:已經有「${name}」這個標籤`)
      const id = st.branches[st.head]
      if (!id) throw new Error('tag:目前分支沒有 commit')
      return { ...st, tags: { ...st.tags, [name]: id } }
    }
  }
}

/** 通常不該存進版控的檔:回傳原因;可以存的回傳 null */
export function riskOf(name: string): string | null {
  if (/(^|\/)\.env(\..*)?$/.test(name) && !name.endsWith('.env.example')) return '裡面常放密碼和金鑰'
  if (/\.(pem|key|p12)$/.test(name)) return '這是金鑰檔'
  if (/\.(db|sqlite3?)$/.test(name)) return '本機資料庫,可能有個資'
  if (/(^|\/)node_modules\//.test(name)) return '套件可以重新安裝,不用存'
  if (/(^|\/)(dist|build)\//.test(name)) return 'build 產物,可以重新產生'
  if (/(^|\/)(bin|obj)\//.test(name) || /\.(exe|o|dll|so|dylib)$/.test(name)) return '編譯出來的執行檔,可以重新編譯'
  if (/\.log$/.test(name)) return '執行紀錄檔,不用存'
  if (/(^|\/)(\.DS_Store|Thumbs\.db)$/.test(name)) return '系統自動產生的檔'
  return null
}

/** 點「忽略」時加的規則:資料夾裡的檔忽略整個(最外層)資料夾,.log、.pem 忽略同一類,其他用完整檔名 */
export function ruleFor(name: string): string {
  if (name.includes('/')) return `${name.slice(0, name.indexOf('/'))}/`
  const ext = /\.(log|pem)$/.exec(name)?.[1]
  return ext ? `*.${ext}` : name
}

export const riskNote = (names: string[]): string | null => {
  const risky = names.filter((n) => riskOf(n))
  return risky.length ? `注意:${risky[0]} ${riskOf(risky[0])}${risky.length > 1 ? `(還有 ${risky.length - 1} 個也不該存)` : ''}。點暫存區的檔案可以拿回來。` : null
}
export const neededNote = (names: string[]): string | null => {
  const needed = names.find((n) => !riskOf(n))
  return needed ? `注意:${needed} 這個通常要存。` : null
}

/** 「現在還有什麼沒存」的回答 */
export function changesNote(st: { work: { name: string }[]; stage: { name: string }[]; commits: { msg: string; gone: boolean }[] }): string {
  const names = (list: { name: string }[]) => list.map((f) => f.name).join('、')
  const parts = [st.work.length ? `還沒存的:${names(st.work)}` : '', st.stage.length ? `在暫存區、還沒 commit:${names(st.stage)}` : ''].filter(Boolean)
  if (parts.length) return `${parts.join(';')}。`
  const tip = st.commits.filter((c) => !c.gone).at(-1)
  return tip ? `沒有還沒存的修改,最新的存檔點是「${tip.msg}」。` : '目前沒有任何修改,也還沒有存檔點。'
}
