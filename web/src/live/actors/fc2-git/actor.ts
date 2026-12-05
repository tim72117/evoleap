// 演員 fc2-git:Git 的示意圖(全環節課程單元 6–7 用)。上半部是三個區域:工作區(正在改的檔案)、暫存區(準備存進這一次的)、
// 儲存庫(存好的紀錄);下半部是 commit 的線圖:每個點是一次 commit,一條橫線是一個分支,HEAD 標出「現在在哪裡」。
// 檔案在三個區域之間移動、commit 點冒出、分支岔開再合併、標籤插上去,都是依時間算出來的(README 第 1 節)。
// 規格見 ../../README.md「演員」(2A.1)、「動作要是操作」(2A.4)、「init/apply」(2A.5)。
//
// props(登場設定,只描述起始狀態):
//   commits   一開始已經有的 commit(都在 main 上),由舊到新,例如 ["建立首頁", "加上自我介紹"];預設沒有
//   work      一開始工作區裡有變更的檔案 { 檔名: "M"(修改)| "U"(新檔)| "D"(刪除) };預設沒有
//   ignore    .gitignore 一開始就有的規則,例如 ["node_modules/", ".env", "*.log"];預設沒有
//             規則寫法:完整檔名、以 / 結尾的資料夾(資料夾裡的檔案都算)、*.副檔名
//   view      both(預設,上面三區、下面線圖)| areas(只有三區)| graph(只有線圖)
//   play      true 時,可以操作的畫面多一排練習面板:git add、commit(檔案用 work 預先放好);工作區的新檔卡片上有「忽略」鈕,點了加進 .gitignore;
//             練習面板裡被忽略的檔留在工作區原位(虛線、標「忽略」),不放到下面的忽略那一格,git add 不會帶走它
//             (學員直接操作,selfPress+press;點工作區的卡片是 add,點暫存區的卡片是拿回來)。目標多一個 slot(面板裡放按鈕的空位)
//   assistant { "title", "folder", "model", "sessions" }(要同時 terminal:true):分頁多一個「AI 助手」,裡面是 claude-desktop(card),對話用 chat 動作加
//   asks      「請 AI 幫忙」的選項,照課程寫:[{ "say": "幫我存一個存檔點", "run": "save" }];沒寫是整理 .gitignore 的三個固定選項。
//             有 AI 助手分頁時,選的話和執行過程演在那個對話裡。run:protect(先擋掉不該存的檔再存)、scan(只擋不存)、save(不該存的檔以外全部 add 再 commit,commit 訊息用 text)、changes(說還有哪些沒存)、revert(退回最新的存檔點)、tell(回 text 那句話)
//   terminal  true 時(要同時 play:true),練習面板上方多「畫面／終端機」切換:終端機是模擬的,可以打 git status、add、commit、restore --staged、log、check-ignore、
//             echo <規則> >> .gitignore、cat、ls、clear、help;打的指令轉成和點按鈕一樣的操作(走同一條路,接後端時也等後端回來才演),兩邊共用同一份狀態。
//             別處(AI 工具)做的操作也會在終端機印一行「(AI) …」。解析在 web/src/gitPractice/terminal.ts。沒寫就沒有終端機
//
// 動作(依序操作;對不上目前狀態時載入就報錯,並指出第幾步):
//   { "change": "index.html" }        改了一個已經存進版控的檔案:出現在工作區,標「修改」
//   { "create": "about.html" }        新增檔案:出現在工作區,標「新檔」;符合 .gitignore 規則的檔案直接放到「忽略」那一格
//   { "remove": "old.css" }           刪掉一個檔案:出現在工作區,標「刪除」
//   { "add": "index.html" }           git add:檔案從工作區移到暫存區;"add": "." 是全部
//   { "unstage": "index.html" }       從暫存區拿回工作區(git restore --staged)
//   { "commit": "加上自我介紹區塊" }   git commit:暫存區的檔案收成一個 commit 點,接在目前分支的最後(暫存區要有東西)
//   { "restore": "index.html" }       git restore:丟掉工作區裡這個檔案的修改,回到上次 commit 的樣子(新檔不能 restore)
//   { "ignore": ".env" }              在 .gitignore 加一條規則:工作區裡符合的檔案移到「忽略」那一格,.gitignore 本身變成有修改
//   { "unignore": "*.log" }           從 .gitignore 拿掉一條規則:沒有別的規則擋的檔案回到工作區(新檔);規則和上次 commit 的一樣時 .gitignore 就沒有變更
//   { "revert": "加上自我介紹" }       git revert:新增一個「還原」commit 抵銷那一次(寫 commit 訊息裡的一段字),原本的紀錄還在
//   { "reset": 1 }                    git reset:把目前分支最後 N 個 commit 拿掉(畫成被劃掉的虛線點),紀錄被改寫
//   { "drop": "<最新 commit 的 id>" }  撤銷最新的 commit(像 git reset --soft HEAD~1):commit 標成 gone,檔案放回暫存區、存進版控的 .gitignore 規則退回;只能撤銷目前分支最新的一個。播放面板的儲存庫分頁,最新 commit 有「撤銷」按鈕
//   { "branch": "feature/contact" }   開新分支並切過去(git switch -c),從目前的 commit 岔出去
//   { "switch": "main" }              切換到另一個分支,HEAD 移過去
//   { "pr": "加上聯絡表單" }           從目前分支對 main 開一個 Pull Request(下方出現卡片,標「開啟中」;目前分支不能是 main)
//   { "merge": "feature/contact" }    把那個分支合併進目前分支:多一個合併點;有開啟中的 Pull Request 時標成「已合併」
//   { "tag": "v0.1.0" }               在目前的 commit 插上版本標籤
//   { "view": "graph" }               切換顯示:both、areas、graph
//   { "term": "git status" }          (要 play + terminal)切到終端機分頁,打這行指令並印出輸出(照這一步演完時的狀態算,和學員自己打的同一份輸出);
//                                     只能放不改狀態的指令:git status、git log、git check-ignore、ls、cat;印在終端機最上面,學員之後打的接在後面
//   { "chat": { "user": "…" } }       (要 props.assistant)「AI 助手」分頁的對話多一段:內容是 claude-desktop 的步驟(user、say、tool),畫面就是那個演員(plain);"chat": "clear" 清空
//   { "pane": "screen" }              切到畫面分頁(也可以 "ai" 切到「AI 助手」分頁、"repo" 切到儲存庫分頁、"term" 只切過去不打指令);學員自己按分頁不受影響,只有狀態變了才會被這一步切換
//   舞台的 show / hide 也可以順便帶一個動作。
//
// 目標(腳本裡寫成「演員代號:目標」):
//   window、work、stage、repo、ignored(忽略那一格)、graph(線圖)、file:<檔名>(工作區/暫存區/忽略裡的那張卡)、
//   commit:last、commit:<N>(第 N 個,1 起算)、branch:<名稱>、tag:<名稱>、head、pr
import { kit } from '../../kit'
import { defineActor, type CommonStepFields, type ScriptStep } from '../../types'
import { historyStep, runTerminal, statusShort, WELCOME, type Line } from '../../../gitPractice/terminal'
import { mountAiDock, type AiCtl } from '../../aiDock'
import claudeDesktop, { type ClaudeKind, type ClaudeStep } from '../claude-desktop/actor'
import './actor.css'

type GitKind = 'change' | 'create' | 'remove' | 'add' | 'unstage' | 'commit' | 'restore' | 'ignore' | 'unignore' | 'revert' | 'reset' | 'drop' | 'branch' | 'switch' | 'pr' | 'merge' | 'tag' | 'view' | 'term' | 'pane' | 'chat'
const KINDS: readonly GitKind[] = ['change', 'create', 'remove', 'add', 'unstage', 'commit', 'restore', 'ignore', 'unignore', 'revert', 'reset', 'drop', 'branch', 'switch', 'pr', 'merge', 'tag', 'view', 'term', 'pane', 'chat']
type GitStep = CommonStepFields & {
  change?: string
  create?: string
  remove?: string
  add?: string
  drop?: string
  unstage?: string
  commit?: string
  restore?: string
  ignore?: string
  unignore?: string
  revert?: string
  reset?: number
  branch?: string
  switch?: string
  pr?: string
  merge?: string
  tag?: string
  view?: View
  term?: string
  pane?: Pane
  chat?: ClaudeStep | 'clear'
}
type Status = 'M' | 'U' | 'D'
type View = 'both' | 'areas' | 'graph'
type Pane = 'screen' | 'repo' | 'term' | 'ai'
const PANES: readonly string[] = ['screen', 'repo', 'term', 'ai']
/** AI 助手分頁能放的步驟 */
const chatKind = (s: ClaudeStep): ClaudeKind | undefined => (['user', 'say', 'tool'] as const).find((k) => k in s)
export type GitAsk = { say: string; run: 'save' | 'protect' | 'scan' | 'changes' | 'revert' | 'tell'; text?: string }
const ASK_RUNS: readonly string[] = ['save', 'protect', 'scan', 'changes', 'revert', 'tell']

/** 「現在還有什麼沒存」的回答 */
export function changesNote(st: { work: { name: string }[]; stage: { name: string }[]; commits: { msg: string; gone: boolean }[] }): string {
  const names = (list: { name: string }[]) => list.map((f) => f.name).join('、')
  const parts = [st.work.length ? `還沒存的:${names(st.work)}` : '', st.stage.length ? `在暫存區、還沒 commit:${names(st.stage)}` : ''].filter(Boolean)
  if (parts.length) return `${parts.join(';')}。`
  const tip = st.commits.filter((c) => !c.gone).at(-1)
  return tip ? `沒有還沒存的修改,最新的存檔點是「${tip.msg}」。` : '目前沒有任何修改,也還沒有存檔點。'
}

export type AskTurn = { chat: { user?: string; say?: string; tool?: string; arg?: string; result?: string; out?: string }; press?: string[] }[]

/** 選了課程的一個 AI 選項之後,對話裡依序發生什麼:每一段對話,和接著要做的操作。最後一段一定是 AI 的回覆 */
export function askTurn(ask: GitAsk, st: GitState): AskTurn {
  const turn: AskTurn = [{ chat: { user: ask.say } }]
  const run = (arg: string, press?: string[], out?: string) => turn.push({ chat: { tool: 'Bash', arg, result: '完成', ...(out ? { out } : {}) }, press })
  const status = () => run('git status --short', undefined, statusShort(st))
  const say = (text: string): AskTurn => [...turn, { chat: { say: text } }]
  if (ask.run === 'tell') {
    status()
    return say(ask.text!)
  }
  if (ask.run === 'changes') {
    status()
    return say(changesNote(st))
  }
  if (ask.run === 'revert') {
    const tip = st.commits.filter((c) => !c.gone).at(-1)
    if (!tip) return say('還沒有存檔點,沒有東西可以退回。')
    run('git revert --no-edit HEAD', [`git:revert:${tip.msg}`])
    return say(`退回「${tip.msg}」了:多了一個抵銷它的存檔點,原本的紀錄還在。`)
  }
  const safe = (f: { name: string }) => !riskOf(f.name) || f.name === '.gitignore'
  if (ask.run === 'protect' || ask.run === 'scan') {
    // 不該存的:已經在暫存區的拿回來,再用 .gitignore 擋掉
    const staged = st.stage.filter((f) => !safe(f)).map((f) => f.name)
    const risky = [...staged, ...st.work.filter((f) => !safe(f)).map((f) => f.name)]
    const rules = [...new Set(risky.map(ruleFor))]
    status()
    if (staged.length) run(`git restore --staged ${staged.join(' ')}`, staged.map((f) => `git:unstage:${f}`))
    if (rules.length) run(`.gitignore 加上 ${rules.join(' ')}`, rules.map((r) => `git:ignore:${r}`))
    const found = risky.length ? `擋掉了 ${risky.length} 個不該存的檔。` : '沒有發現不該存的檔。'
    if (ask.run === 'scan') return say(`${found}還沒 commit。`)
    const keep = [...st.work, ...st.stage].filter(safe).map((f) => f.name)
    if (rules.length && !keep.includes('.gitignore')) keep.push('.gitignore')
    if (!keep.length) return say(`${found}目前沒有新的修改,不用存。`)
    const add = keep.filter((n) => !st.stage.some((f) => f.name === n))
    if (add.length) run(`git add ${add.join(' ')}`, add.map((f) => `git:add:${f}`))
    const note = ask.text ?? '補齊 .gitignore'
    run(`git commit -m "${note}"`, [`git:commit:${note}`])
    return say(`${found}其他的一個一個點名 add,存檔點是「${note}」。`)
  }
  const files = st.work.filter(safe).map((f) => f.name)
  if (!files.length && !st.stage.length) {
    status()
    return say('目前沒有新的修改,不用存。')
  }
  const msg = ask.text ?? 'AI 幫忙存檔'
  status()
  if (files.length) run(`git add ${files.join(' ')}`, files.map((f) => `git:add:${f}`))
  run(`git commit -m "${msg}"`, [`git:commit:${msg}`])
  return say(`存好了,存檔點是「${msg}」。`)
}

interface GitProps {
  asks?: GitAsk[]
  assistant?: { title?: string; folder?: string; model?: string; sessions?: string[] }
  commits?: string[]
  work?: Record<string, Status>
  ignore?: string[]
  view?: View
  play?: boolean
  terminal?: boolean
}
interface FileChip {
  name: string
  st: Status
}
interface Commit {
  id: string
  msg: string
  branch: string
  parents: string[]
  gone: boolean
  kind: 'normal' | 'merge' | 'revert'
  files?: { name: string; st: Status }[] // commit 時暫存區的檔案(刪除 commit 時放回暫存區)
  prevRules?: string[] // commit 前已存進版控的 .gitignore 規則(撤銷時退回)
}
interface Pr {
  title: string
  from: string
  to: string
  state: 'open' | 'merged'
}
interface GitState {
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
  view: View
  /** 存進版控過的檔名:練習面板再「新增」它時當成修改 */
  tracked: string[]
  /** 現在在哪個分頁(練習面板有終端機時):腳本的 term、pane 動作會改它 */
  pane: Pane
  /** AI 助手分頁的對話(chat 動作依序加) */
  chat: ClaudeStep[]
  /** term、pane 動作的次數:學員手動點過分頁後,腳本再指定同一個分頁也要切回去 */
  paneSeq: number
  /** 有沒有 AI 助手分頁(沒有時 chat、pane "ai" 載入就報錯) */
  assistant: boolean
  /** 腳本在終端機打過的指令與當時的輸出(依序;學員自己打的不在這裡) */
  script: { cmd: string; lines: Line[] }[]
}
type GitTarget = 'window' | 'work' | 'stage' | 'repo' | 'ignored' | 'graph' | 'head' | 'pr' | `file:${string}` | `commit:${string}` | `branch:${string}` | `tag:${string}`

const ST_LABEL: Record<Status, string> = { M: '修改', U: '新檔', D: '刪除' }
const DUR: Record<GitKind, number> = {
  change: 900, create: 900, remove: 900, add: 1100, unstage: 1000, commit: 1500, restore: 1200, ignore: 1300, unignore: 1200,
  revert: 1500, reset: 1600, drop: 1100, branch: 1200, switch: 1100, pr: 1300, merge: 1600, tag: 1100, view: 700, term: 2400, pane: 400, chat: 0,
}

/** 依序號產生固定的短雜湊(不用亂數) */
const hashOf = (i: number, msg: string): string => {
  let h = 2166136261 ^ (i * 7919)
  for (const ch of msg) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return (h >>> 0).toString(16).padStart(8, '0').slice(0, 7)
}
const matches = (rule: string, name: string): boolean => {
  if (rule.endsWith('/')) return name.startsWith(rule) || name === rule.slice(0, -1)
  if (rule.startsWith('*.')) return name.endsWith(rule.slice(1))
  return name === rule || name.endsWith(`/${rule}`)
}
const ignoredBy = (rules: string[], name: string): boolean => rules.some((r) => matches(r, name))
const tipOf = (st: GitState, b: string): Commit | null => {
  const id = st.branches[b]
  return id ? st.commits.find((c) => c.id === id) ?? null : null
}
const newCommit = (st: GitState, msg: string, kind: Commit['kind'], extraParent?: string): Commit => {
  const parent = st.branches[st.head]
  const parents = [parent, extraParent].filter((x): x is string => !!x)
  return { id: hashOf(st.commits.length, msg), msg, branch: st.head, parents, gone: false, kind }
}
const addCommit = (st: GitState, c: Commit): GitState => ({ ...st, commits: [...st.commits, c], branches: { ...st.branches, [st.head]: c.id } })
const putWork = (st: GitState, name: string, s: Status): GitState => {
  if (ignoredBy(st.rules, name)) return st.ignored.includes(name) ? st : { ...st, ignored: [...st.ignored, name] }
  const work = st.work.some((f) => f.name === name) ? st.work.map((f) => (f.name === name ? { name, st: f.st === 'U' ? 'U' : s } : f)) : [...st.work, { name, st: s }]
  return { ...st, work }
}

/** 練習面板的操作(data-t 是 git:<動作>:<參數>)→ 要演的步驟;做不到的丟出 apply 的中文說明 */
export function playStep(st: GitState, name: string): ScriptStep {
  const [, what, ...rest] = name.split(':')
  const arg = rest.join(':').trim()
  if (what === 'unignore') return playUnignore(st, arg)[0]
  // AI 助手分頁:切過去、對話加一段(chat 的內容是 JSON)
  if (what === 'pane' || what === 'chat') {
    const step = { [what]: what === 'chat' ? JSON.parse(arg) : arg } as GitStep
    actor.apply!(st, what, step)
    return step as ScriptStep
  }
  if (!['add', 'unstage', 'commit', 'ignore', 'drop', 'revert'].includes(what)) throw new Error('不認得的操作')
  if (!arg) throw new Error('先寫一句這次改了什麼')
  if (what === 'add' && st.ignored.includes(arg)) throw new Error(`${arg} 被 .gitignore 擋住,不會加入`)
  const kind = what as GitKind
  const step = { [kind]: arg } as GitStep
  actor.apply!(st, kind, step)
  return step as ScriptStep
}

/** 這個操作現在做不了的原因;做得了回空字串 */
export function refusal(st: GitState, name: string): string {
  try {
    playStep(st, name)
    return ''
  } catch (e) {
    return e instanceof Error ? e.message : String(e)
  }
}

/** 「取消忽略」一個檔:移除所有擋住它的規則(同一條規則擋的其他檔案一起恢復) */
export function playUnignore(st: GitState, file: string): ScriptStep[] {
  const rules = st.rules.filter((r) => matches(r, file))
  if (!st.ignored.includes(file) || !rules.length) throw new Error(`${file} 沒有被忽略`)
  return rules.map((r) => ({ unignore: r }) as GitStep as ScriptStep)
}

/** 取消忽略後提示列要說的話 */
export function unignoreNote(st: GitState, steps: ScriptStep[]): string {
  const rules = steps.map((s) => (s as GitStep).unignore!)
  const left = st.rules.filter((r) => !rules.includes(r))
  const back = st.ignored.filter((n) => !ignoredBy(left, n))
  return `移除 ${rules.join('、')},${back.length} 個檔恢復:${back.join('、')}`
}

/** 練習面板的工作區:有變更的和被忽略的檔一起列,照一開始的順序(之後才出現的排後面),忽略的不換位置 */
export function playWork(order: string[], st: { work: { name: string; st: Status }[]; ignored: string[] }): { name: string; st: Status | 'I' }[] {
  const at = (name: string): number => (order.includes(name) ? order.indexOf(name) : order.length)
  return [...st.work, ...st.ignored.map((name) => ({ name, st: 'I' as const }))].sort((a, b) => at(a.name) - at(b.name))
}

/** 練習面板只有一個檔案清單:已暫存的檔留在原位、改成綠色(真實的 git status 也是綠色),點它取消暫存 */
export function playFiles(order: string[], st: { work: { name: string; st: Status }[]; stage: { name: string; st: Status }[]; ignored: string[] }): { name: string; st: Status | 'I'; staged?: true }[] {
  const at = (name: string): number => (order.includes(name) ? order.indexOf(name) : order.length)
  return [...st.work, ...st.stage.map((f) => ({ ...f, staged: true as const })), ...st.ignored.map((name) => ({ name, st: 'I' as const }))].sort((a, b) => at(a.name) - at(b.name))
}

/** 點「忽略」時加的規則:資料夾裡的檔忽略整個(最外層)資料夾,.log、.pem 忽略同一類,其他用完整檔名 */
export function ruleFor(name: string): string {
  if (name.includes('/')) return `${name.slice(0, name.indexOf('/'))}/`
  const ext = /\.(log|pem)$/.exec(name)?.[1]
  return ext ? `*.${ext}` : name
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

const riskNote = (names: string[]): string | null => {
  const risky = names.filter((n) => riskOf(n))
  return risky.length ? `注意:${risky[0]} ${riskOf(risky[0])}${risky.length > 1 ? `(還有 ${risky.length - 1} 個也不該存)` : ''}。點暫存區的檔案可以拿回來。` : null
}
const neededNote = (names: string[]): string | null => {
  const needed = names.find((n) => !riskOf(n))
  return needed ? `注意:${needed} 這個通常要存。` : null
}

/** 起始 props 接著演過這些步驟後的狀態 */
export function stateAfter(props: Record<string, unknown>, steps: unknown[]): GitState {
  return (steps as GitStep[]).reduce((st, s) => actor.apply!(st, KINDS.find((k) => k in s)!, s), actor.init!(props as GitProps))
}

/** 操作是別處做的(AI 工具、另一個分頁):面板上要說的話,不該存的檔照樣提醒 */
export function remoteNote(before: GitState, after: GitState, command: string): { text: string; bad: boolean } {
  const warn =
    riskNote(after.stage.filter((f) => !before.stage.some((x) => x.name === f.name)).map((f) => f.name)) ??
    neededNote(after.ignored.filter((n) => !before.ignored.includes(n)))
  return { text: `收到操作:${command}${warn ? `。${warn}` : ''}`, bad: !!warn }
}

// ---------- 練習面板的外觀(只有 props.play、可以操作時用) ----------
const icon = (d: string, cls = 'gt-ico'): string => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`
const ICONS = {
  spark: 'M12 3l1.9 5.6L19.500 10.500l-5.600 1.900L12 18l-1.900-5.600L4.500 10.500l5.600-1.900zM19 3v4M17 5h4',
  doc: 'M7 3h7l5 5v13H7zM14 3v5h5',
  key: 'M14.5 4a5.5 5.5 0 0 0-5.3 7L4 16.2V20h4v-2h2v-2h2l1-1a5.5 5.5 0 1 0 1.5-11zM16 8h.01',
  db: 'M5 6c0-1.7 3.1-3 7-3s7 1.3 7 3-3.1 3-7 3-7-1.3-7-3zm0 0v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3',
  box: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',
  log: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h4',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm0-6v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.600 8.600 2.1 2.1m0-12.800-2.1 2.1m-8.600 8.600-2.1 2.1',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  eyeOff: 'M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c6 0 9 6 9 6a16 16 0 0 1-2.4 3.200M6.5 7.5C4.2 9.2 3 12 3 12s3 6 9 6a9 9 0 0 0 4-.9M9.9 9.9a3 3 0 0 0 4.2 4.2',
  eye: 'M3 12s3-6 9-6 9 6 9 6-3 6-9 6-9-6-9-6zm9-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  check: 'M5 12.500 10 17.500 19 7',
  tray: 'M4 13l2.500-8h11L20 13v6H4zm0 0h5a3 3 0 0 0 6 0h5',
}
const fileIcon = (name: string): string =>
  /\.(env|pem|key|p12)($|\.)/.test(name) ? ICONS.key
  : /\.(db|sqlite3?)$/.test(name) ? ICONS.db
  : /(^|\/)(node_modules|dist|build|bin|obj)\//.test(name) ? ICONS.box
  : /\.log$/.test(name) ? ICONS.log
  : /(^|\/)\.(DS_Store|gitignore)$/.test(name) ? ICONS.gear
  : ICONS.doc
/** 太長的檔名中段省略(完整名稱在 title) */
export const shortName = (name: string, max = 24): string => (name.length <= max ? name : `${name.slice(0, Math.ceil(max / 2) - 1)}…${name.slice(-Math.floor(max / 2))}`)

const actor = defineActor<GitKind, GitStep, GitProps, GitState, GitTarget>({
  name: 'fc2-git',
  kinds: KINDS,
  page: true,
  selfPress: true,

  init(props) {
    const st: GitState = {
      work: [], stage: [], ignored: [], rules: [...(props.ignore ?? [])], savedRules: [...(props.ignore ?? [])], commits: [],
      branches: { main: null }, order: ['main'], head: 'main', tags: {}, pr: null, view: props.view ?? 'both', tracked: [], pane: 'screen', script: [], chat: [], paneSeq: 0, assistant: !!(props.assistant && props.play && props.terminal),
    }
    if (!['both', 'areas', 'graph'].includes(st.view)) throw new Error(`fc2-git:view 只能是 both、areas、graph`)
    for (const ask of props.asks ?? []) {
      if (!ask.say || !ASK_RUNS.includes(ask.run)) throw new Error(`fc2-git:asks 每一項要有 say,run 是 ${ASK_RUNS.join('、')}`)
      if (ask.run === 'tell' && !ask.text) throw new Error(`fc2-git:asks「${ask.say}」的 run 是 tell,要寫 text`)
    }
    let s = st
    for (const msg of props.commits ?? []) s = addCommit(s, newCommit(s, msg, 'normal'))
    for (const [name, v] of Object.entries(props.work ?? {})) {
      if (!['M', 'U', 'D'].includes(v)) throw new Error(`fc2-git:work 的「${name}」狀態要是 M、U 或 D`)
      s = putWork(s, name, v)
    }
    return s
  },

  apply(st, kind, s) {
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
        const next: GitState = { ...st, rules, work: st.work.filter((f) => !moved.includes(f.name)), ignored: [...st.ignored, ...moved] }
        return putWork(next, '.gitignore', 'M')
      }
      case 'unignore': {
        const rule = str()
        if (!st.rules.includes(rule)) throw new Error(`unignore:.gitignore 裡沒有「${rule}」`)
        const rules = st.rules.filter((r) => r !== rule)
        const back = st.ignored.filter((n) => !ignoredBy(rules, n))
        const next: GitState = { ...st, rules, ignored: st.ignored.filter((n) => !back.includes(n)), work: [...st.work, ...back.map((name) => ({ name, st: 'U' as const }))] }
        // 規則回到上次 commit 的樣子:.gitignore 沒有變更了
        const same = rules.length === st.savedRules.length && rules.every((r) => st.savedRules.includes(r))
        if (same) return { ...next, work: next.work.filter((f) => f.name !== '.gitignore'), stage: next.stage.filter((f) => f.name !== '.gitignore') }
        return putWork(next, '.gitignore', 'M')
      }
      case 'revert': {
        const key = str()
        const target = [...st.commits].reverse().find((c) => !c.gone && c.msg.includes(key))
        if (!target) throw new Error(`revert:找不到訊息含「${key}」的 commit`)
        return addCommit(st, newCommit(st, `還原「${target.msg}」`, 'revert'))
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
      case 'view': {
        if (!['both', 'areas', 'graph'].includes(String(v))) throw new Error('view 只能是 both、areas、graph')
        return { ...st, view: v as View }
      }
      case 'term': {
        // 照這一步演到這裡的狀態算輸出;只能放讀取的指令(會改狀態的要用上面的動作演)
        const cmd = str()
        const r = runTerminal(cmd, st, hashOf)
        if (r.presses.length) throw new Error(`term:「${cmd}」會改變狀態,終端機這一步只能放 git status、git log、git check-ignore、ls、cat;要改請用 add、commit、ignore 這些動作`)
        const bad = r.lines.find((l) => l.tone === 'err')
        if (bad) throw new Error(`term:「${cmd}」${bad.text}`)
        return { ...st, pane: 'term', paneSeq: st.paneSeq + 1, script: r.clear ? [] : [...st.script, { cmd, lines: r.lines }] }
      }
      case 'chat': {
        if (!st.assistant) throw new Error('chat 要有 AI 助手分頁:props 要寫 play、terminal、assistant')
        // 清空對話:往回拖時照播放位置重演用
        if (v === 'clear') return { ...st, chat: [] }
        if (!v || typeof v !== 'object' || !chatKind(v as ClaudeStep)) throw new Error('chat 要給一個 claude-desktop 的步驟:user、say 或 tool')
        return { ...st, chat: [...st.chat, v as ClaudeStep] }
      }
      case 'pane': {
        if (!PANES.includes(String(v))) throw new Error('pane 只能是 screen、repo、term 或 ai')
        if (v === 'ai' && !st.assistant) throw new Error('pane "ai" 要有 AI 助手分頁:props 要寫 play、terminal、assistant')
        return { ...st, pane: v as Pane, paneSeq: st.paneSeq + 1 }
      }
    }
    return st
  },

  duration(kind, step) {
    if (kind !== 'chat' || step.chat === ('clear' as unknown)) return DUR[kind]
    const chat = step.chat as ClaudeStep
    return claudeDesktop.duration(chatKind(chat)!, chat, {}, undefined)
  },

  autoFocus() {
    return false
  },

  mount(root, props) {
    root.classList.add('A-fc2-git')
    // 練習面板:只在可以操作的畫面出現
    const playing = !!props.play && !!root.closest('[data-pressable]')
    root.classList.toggle('is-play', playing)
    const terminalOn = playing && !!props.terminal
    const count = playing ? '<em class="gt-count"></em>' : ''
    const arrow = (cmd: string): string => (playing ? `<div class="gt-arrow">${icon(ICONS.arrow)}<span>${cmd}</span></div>` : `<div class="gt-arrow">${cmd} →</div>`)
    const assistant = terminalOn ? props.assistant : undefined
    const tabs = terminalOn
      ? `<div class="gt-tabs" role="tablist" aria-label="切換畫面、儲存庫或終端機">${assistant ? '<button type="button" role="tab" data-tab="ai" aria-selected="false">AI 助手</button>' : ''}<button type="button" role="tab" data-tab="screen" aria-selected="true">畫面</button><button type="button" role="tab" data-tab="repo" aria-selected="false">儲存庫 <em class="gt-tabcount"></em></button><button type="button" role="tab" data-tab="term" aria-selected="false">終端機</button></div>`
      : ''
    const termBox = terminalOn
      ? `<div class="gt-term" role="tabpanel" aria-label="終端機"><div class="gt-out" role="log" aria-live="polite"></div><label class="gt-cmdline"><span class="gt-ps"></span><input class="gt-cmd" type="text" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="send" aria-label="終端機指令"></label></div>`
      : ''
    root.innerHTML = `
      <div class="gt-frame" data-pane="screen">
        ${tabs}
        <div class="gt-areas">
          <div class="gt-box gt-work" data-box="work"><div class="gt-h"><b>工作區</b><span>正在改的檔案</span>${count}</div><div class="gt-list"></div>
            <div class="gt-ign"><div class="gt-ign-h">被 .gitignore 忽略</div><div class="gt-ign-list"></div></div></div>
          ${arrow('git add').replace('class="gt-arrow"', 'class="gt-arrow gt-arrow-add"')}
          <div class="gt-box gt-stage" data-box="stage"><div class="gt-h"><b>暫存區</b><span>這次要存的</span>${count}</div><div class="gt-list"></div></div>
          ${arrow('git commit').replace('class="gt-arrow"', 'class="gt-arrow gt-arrow-commit"')}
          <div class="gt-box gt-repo" data-box="repo"><div class="gt-h"><b>儲存庫</b><span>存好的紀錄</span>${count}</div><div class="gt-list"></div></div>
        </div>
        <div class="gt-graph">
          <div class="gt-lanes"><svg class="gt-lines" viewBox="0 0 100 100" preserveAspectRatio="none"></svg><div class="gt-nodes"></div></div>
          <div class="gt-pr"></div>
        </div>
        ${termBox}
        ${assistant ? '<div class="gt-ai" role="tabpanel" aria-label="AI 助手"><div class="gt-ai-host"></div></div>' : ''}
        ${
          playing
            ? `<div class="gt-play">
          <div class="gt-row"><button type="button" data-t="git:add:.">git add .</button><input class="gt-in" data-in="commit" placeholder="這次改了什麼" aria-label="commit 訊息"><button type="button" class="gt-primary" data-go="commit">git commit</button><div class="gt-slot"></div></div>
          <p class="gt-say" role="status">點工作區的檔案是 git add,按「忽略」是加進 .gitignore,點綠色的已暫存檔案是取消暫存。</p>
          <i class="gt-send" hidden></i>
        </div>`
            : ''
        }
      </div>`
    const frame = root.querySelector<HTMLElement>('.gt-frame')!
    const areas = root.querySelector<HTMLElement>('.gt-areas')!
    const graph = root.querySelector<HTMLElement>('.gt-graph')!
    const workList = root.querySelector<HTMLElement>('.gt-work .gt-list')!
    const stageList = root.querySelector<HTMLElement>('.gt-stage .gt-list')!
    const repoList = root.querySelector<HTMLElement>('.gt-repo .gt-list')!
    const ign = root.querySelector<HTMLElement>('.gt-ign')!
    const ignList = root.querySelector<HTMLElement>('.gt-ign-list')!
    const lines = root.querySelector<SVGElement>('.gt-lines')!
    const nodes = root.querySelector<HTMLElement>('.gt-nodes')!
    const prBox = root.querySelector<HTMLElement>('.gt-pr')!

    let latest: GitState | null = null
    if (playing) {
      const send = root.querySelector<HTMLElement>('.gt-send')!
      const inputOf = (what: string) => root.querySelector<HTMLInputElement>(`[data-in="${what}"]`)!
      // 打的字寫在代理元素的 data-t 上送出 click,走和按鈕一樣的點擊流程
      const submit = (what: string) => {
        const input = inputOf(what)
        send.dataset.t = `git:${what}:${input.value}`
        send.click()
        delete send.dataset.t
        input.value = ''
      }
      // AI 對話框用共通的(live/aiDock.ts):這裡只給選項,與選了之後 AI 怎麼處理(固定流程,不是真的 AI)
      const AI_ASK = [
        { id: 'check', say: 'commit 之前，請檢查 .gitignore，只存該存的檔' },
        { id: 'scan', say: '先幫我找出不該存的檔案，先不要 commit' },
        { id: 'all', say: '幫我把所有檔案都存起來' },
      ] as const
      const pressAs = (name: string): void => {
        send.dataset.t = name
        send.click()
        delete send.dataset.t
      }
      // 腳本寫了 asks:選項照課程的內容;沒寫就是上面整理 .gitignore 的三個
      const own = props.asks?.map((a, i) => ({ id: `own${i}`, ...a }))
      // 有 AI 助手分頁:選的那句話送進對話,指令一步一步執行,回覆也在對話裡;沒有就只在對話框回一句
      const runOwn = (ask: GitAsk, ctl: AiCtl): void => {
        const turn = askTurn(ask, latest!)
        if (!props.assistant || !terminalOn) {
          turn.forEach((t) => t.press?.forEach(pressAs))
          return ctl.reply(turn.at(-1)!.chat.say!)
        }
        ctl.close()
        pressAs('git:pane:ai')
        let at = 100
        let failed = false
        const talk = (chat: object): void => pressAs(`git:chat:${JSON.stringify(chat)}`)
        turn.forEach((t) => {
          const chat = t.chat as ClaudeStep
          ctl.later(at, () => {
            if (!failed) talk(chat)
          })
          at += claudeDesktop.duration(chatKind(chat)!, chat, {}, undefined) + 150
          // 指令那一行出現之後才動檔案:每個操作各留一段動畫時間
          for (const name of t.press ?? []) {
            ctl.later(at, () => {
              if (failed) return
              // 示範中檔案狀態可能被別的操作改掉:做不了就照實說,後面的步驟停下來
              const why = refusal(latest!, name)
              if (!why) return pressAs(name)
              failed = true
              talk({ say: `這一步沒做成:${why}。檔案狀態和剛才不一樣了,我先停在這裡。` })
            })
            at += DUR[name.split(':')[1] as GitKind] + 100
          }
        })
        ctl.later(at, ctl.done)
      }
      mountAiDock(frame, {
        icon: icon(ICONS.spark, 'ai-ico'),
        ask: own ?? AI_ASK,
        onAsk: (ask, { reply, later, close, done }) => {
          if (!latest) return reply('我還沒看到檔案，等一下再試。')
          const mine = own?.find((a) => a.id === ask.id)
          if (mine) return runOwn(mine, { reply, later, close, done })
          const risky = latest.work.filter((f) => riskOf(f.name) && f.name !== '.gitignore').map((f) => f.name)
          const rules = [...new Set(risky.map(ruleFor))]
          if (ask.id === 'all') {
            // 不分好壞全部 add(像 git add .):不該存的也進了暫存區
            for (const f of latest.work) pressAs(`git:add:${f.name}`)
            later(600, () =>
              reply(risky.length ? `全部加進暫存區了。不過 ${risky.slice(0, 2).join('、')} 這些通常不該存，點綠色的檔案可以拿回來，或請我用 .gitignore 擋掉。` : '全部加進暫存區了。'),
            )
            return
          }
          // 第一步:不該存的檔(金鑰、資料庫、套件、產物…)用規則擋掉
          for (const rule of rules) pressAs(`git:ignore:${rule}`)
          if (ask.id === 'scan') {
            later(800 + rules.length * 250, () => reply(`找到 ${risky.length} 個不該存的檔，已經用 .gitignore 擋掉，還沒 commit。`))
            return
          }
          // 第二步:擋完之後,剩下的檔案一個一個點名 add(不用 git add .),最後 commit
          later(rules.length ? 1100 + rules.length * 250 : 200, () => {
            const now = latest
            if (now) for (const f of now.work) if (!riskOf(f.name) || f.name === '.gitignore') pressAs(`git:add:${f.name}`)
            later(900, () => {
              if (refusal(latest!, 'git:commit:補齊 .gitignore 並加上註解')) return reply('目前沒有新的修改,不用 commit。')
              pressAs('git:commit:補齊 .gitignore 並加上註解')
              reply(risky.length ? `好，我先擋掉 ${risky.length} 個不該存的檔，再一個一個 add，最後 commit 了。` : '好，該存的檔一個一個 add，commit 了。')
            })
          })
        },
      })
      for (const button of root.querySelectorAll<HTMLElement>('[data-go]'))
        button.addEventListener('click', (e) => {
          e.stopPropagation()
          submit(button.dataset.go!)
        })
      for (const input of root.querySelectorAll<HTMLInputElement>('.gt-in')) {
        input.addEventListener('click', (e) => e.stopPropagation())
        input.addEventListener('keydown', (e) => {
          e.stopPropagation()
          if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) submit(input.dataset.in!)
        })
      }
    }

    // AI 助手分頁:畫面就是 claude-desktop(同一個元件),對話照 chat 動作的狀態畫
    let chatView: ReturnType<typeof claudeDesktop.mount> | null = null
    if (assistant) {
      const host = root.querySelector<HTMLElement>('.gt-ai-host')!
      host.style.fontSize = '16px'
      chatView = claudeDesktop.mount(host, { look: 'card', title: assistant.title ?? 'AI 助手', folder: assistant.folder ?? '~/projects', model: assistant.model ?? 'AI 模型', branch: 'main', mode: 'ask', sessions: assistant.sessions ?? [], plain: true,
        ...(props.asks ? { labels: { placeholder: '點這裡，選要對 AI 說的話' } } : {}) })
      // 有課程的 AI 選項時,點對話的輸入框就是打開那份選單(和播放列的 AI 圖示同一個)
      const input = host.querySelector<HTMLElement>('.cd-input')
      if (props.asks && playing && input) {
        input.classList.add('gt-ask-input')
        input.setAttribute('role', 'button')
        input.setAttribute('tabindex', '0')
        input.setAttribute('aria-label', '選要對 AI 說的話')
        input.setAttribute('aria-haspopup', 'menu')
        input.setAttribute('aria-expanded', 'false')
        const state = (e: Event): void => {
          if (!input.isConnected) return window.removeEventListener('course-ai-state', state)
          input.setAttribute('aria-expanded', String((e as CustomEvent).detail === true))
        }
        window.addEventListener('course-ai-state', state)
        const open = (e: Event): void => {
          e.preventDefault()
          e.stopPropagation()
          window.dispatchEvent(new CustomEvent('course-ai-toggle'))
          // 鍵盤打開的:焦點移進選單(Esc 由對話框收)
          if (e.type === 'keydown') frame.querySelector<HTMLElement>('.ai-dock [role="menuitem"]')?.focus()
        }
        input.addEventListener('click', open)
        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') open(e)
          else if (e.key === 'Escape' && input.getAttribute('aria-expanded') === 'true') open(e)
        })
      }
    }

    // ---------- 模擬終端機(props.terminal) ----------
    let tab: Pane = 'screen'
    let ps: HTMLElement | null = null
    let setPane: ((next: Pane) => void) | null = null
    // 工作區的檔案有異動時,清單捲到那一個檔(上一格的各檔狀態,用來找出哪個檔變了)
    let lastWork = new Map<string, string>()
    let scriptEl: HTMLElement | null = null
    let lastPane: Pane = 'screen'
    let lastSeq = 0
    if (terminalOn) {
      const out = root.querySelector<HTMLElement>('.gt-out')!
      const cmd = root.querySelector<HTMLInputElement>('.gt-cmd')!
      const send = root.querySelector<HTMLElement>('.gt-send')!
      const say = root.querySelector<HTMLElement>('.gt-say')!
      ps = root.querySelector<HTMLElement>('.gt-ps')!
      const history: string[] = []
      let at = 0
      const print = (lines: Line[]): void => {
        for (const l of lines) {
          const div = document.createElement('div')
          div.className = 'gt-ln'
          if (l.tone) div.dataset.tone = l.tone
          div.textContent = l.text || ' '
          out.append(div)
        }
        out.scrollTop = out.scrollHeight
      }
      // clear 只清學員打的,腳本印的那段留著(它跟著狀態重畫)
      const clearOut = (): void => {
        for (const n of [...out.children]) if (n !== scriptEl) n.remove()
      }
      print(WELCOME)
      // 腳本在終端機打的指令與輸出放這裡(接在歡迎詞後面、學員打的前面);由 render 依狀態重畫
      scriptEl = document.createElement('div')
      out.append(scriptEl)
      const setTab = (next: Pane, focus = true): void => {
        tab = next
        frame.dataset.pane = next
        for (const b of root.querySelectorAll<HTMLElement>('[data-tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === next))
        if (next === 'term') {
          out.scrollTop = out.scrollHeight
          if (focus) cmd.focus()
        }
      }
      // 腳本切分頁不搶輸入框的焦點(手機上會跳出鍵盤)
      setPane = (next) => setTab(next, false)
      for (const b of root.querySelectorAll<HTMLElement>('[data-tab]'))
        b.addEventListener('click', (e) => {
          e.stopPropagation()
          setTab(b.dataset.tab as Pane)
        })
      root.querySelector<HTMLElement>('.gt-term')!.addEventListener('click', (e) => {
        e.stopPropagation()
        if (!window.getSelection()?.toString()) cmd.focus()
      })
      const run = (line: string): void => {
        const echo = document.createElement('div')
        echo.className = 'gt-ln gt-echo'
        const mark = document.createElement('span')
        mark.className = 'gt-ps'
        mark.textContent = ps!.textContent
        echo.append(mark, ` ${line}`)
        out.append(echo)
        if (!line.trim() || !latest) return print([])
        if (history[history.length - 1] !== line) history.push(line)
        at = history.length
        const result = runTerminal(line, latest, hashOf)
        if (result.clear) clearOut()
        print(result.lines)
        // 和點按鈕走同一條路:寫在代理元素的 data-t 上送出 click
        for (const name of result.presses) {
          send.dataset.t = name
          send.click()
          delete send.dataset.t
        }
      }
      cmd.addEventListener('keydown', (e) => {
        e.stopPropagation()
        if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) {
          const line = cmd.value
          cmd.value = ''
          run(line)
        } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault()
          const step = historyStep(history, at, e.key === 'ArrowUp' ? -1 : 1)
          at = step.index
          cmd.value = step.text
        } else if (e.key === 'l' && e.ctrlKey) {
          e.preventDefault()
          clearOut()
        }
      })
      cmd.addEventListener('keyup', (e) => e.stopPropagation())
      // 面板上那一行說明:自己打的指令已經印在終端機,不重複;錯誤、提醒、別處(AI 工具)的操作、後端回來的訊息印出來
      new MutationObserver(() => {
        const text = say.textContent ?? ''
        const bad = say.classList.contains('is-bad')
        if (!text || (!bad && (text.startsWith('$ git') || text.startsWith('已加進 .gitignore')))) return
        if (text.startsWith('收到操作:')) print([{ text: `(AI) ${text.slice('收到操作:'.length)}`, tone: bad ? 'yellow' : 'ai' }])
        else if (bad) print([{ text, tone: text.includes('注意:') ? 'yellow' : 'err' }])
        else print([{ text: `# ${text}`, tone: 'dim' }])
      }).observe(say, { childList: true, characterData: true, subtree: true })
      ps.textContent = 'my-site (main) $'
    }
    const termTab = (): boolean => tab === 'term'

    if (playing)
      root.addEventListener('keydown', (e) => {
        const el = e.target as HTMLElement
        if ((e.key !== 'Enter' && e.key !== ' ') || !el.classList.contains('gt-chip')) return
        e.preventDefault()
        e.stopPropagation()
        el.click()
      })

    type Row = { name: string; st: Status | 'I'; mode: 'in' | 'out' | 'stay'; staged?: boolean }
    const union = (a: { name: string; st: Status }[], b: { name: string; st: Status }[]): Row[] => {
      const rows: Row[] = a.map((f) => ({ name: f.name, st: b.find((x) => x.name === f.name)?.st ?? f.st, mode: b.some((x) => x.name === f.name) ? 'stay' : 'out' }))
      for (const f of b) if (!a.some((x) => x.name === f.name)) rows.push({ name: f.name, st: f.st, mode: 'in' })
      return rows
    }
    const chip = (r: Row, op = ''): string => (playing ? playChip(r, op) : plainChip(r))
    const plainChip = (r: Row): string =>
      `<div class="gt-chip st-${r.st}" data-file="${kit.esc(r.name)}" data-mode="${r.mode}"><span class="gt-name">${kit.esc(r.name)}</span><span class="gt-st">${r.st === 'I' ? '忽略' : ST_LABEL[r.st]}</span></div>`
    // 練習面板的檔案列:類型圖示、檔名、狀態、忽略/取消忽略
    const playChip = (r: Row, op: string): string => {
      const name = kit.esc(r.name)
      const live = r.mode !== 'out'
      const side =
        op === 'add' && live && r.st === 'I'
          ? `<button type="button" class="gt-ig" data-t="git:unignore:${name}" aria-label="取消忽略 ${name}">${icon(ICONS.eye)}取消忽略</button>`
          : op === 'add' && live && r.st === 'U' && r.name !== '.gitignore'
            ? `<button type="button" class="gt-ig" data-t="git:ignore:${kit.esc(ruleFor(r.name))}" aria-label="忽略 ${name}">${icon(ICONS.eyeOff)}忽略</button>`
            : r.staged
              ? `<span class="gt-ig gt-staged">已暫存</span>` // 已暫存的標記放在按鈕的位置(靠右),列高也和其他列一樣(不然暫存時清單會閃動)
              : ''
      const press = op && live ? ` data-t="git:${op}:${name}" role="button" tabindex="0" aria-label="${op === 'add' ? 'git add' : '取消暫存'} ${name}"` : ''
      return `<div class="gt-chip st-${r.st}${r.staged ? ' is-staged' : ''}"${press} data-file="${name}" data-mode="${r.mode}" title="${name}">${icon(fileIcon(r.name))}<span class="gt-name">${kit.esc(shortName(r.name))}</span>${(r.st === 'U' && !r.staged) || r.st === 'I' || r.staged ? '' : `<span class="gt-st">${ST_LABEL[r.st]}</span>`}${side}</div>`
    }

    // 線圖的座標(百分比)
    const layout = (st: GitState) => {
      const rowOf: Record<string, number> = {}
      st.order.forEach((b, i) => (rowOf[b] = i))
      const rows = Math.max(1, st.order.length)
      const cols = Math.max(8, st.commits.length)
      const pos: Record<string, { x: number; y: number }> = {}
      const ys = rows === 1 ? [42] : rows === 2 ? [28, 66] : st.order.map((_, i) => 20 + (i * 56) / (rows - 1))
      st.commits.forEach((c, i) => (pos[c.id] = { x: ((i + 0.5) / cols) * 100, y: ys[rowOf[c.branch]] ?? 42 }))
      const branchAt = (b: string): { x: number; y: number } => {
        const id = st.branches[b]
        if (id && pos[id]) return pos[id]
        return { x: 3, y: ys[rowOf[b]] ?? 42 }
      }
      return { pos, branchAt, ys, rowOf }
    }

    return {
      render(fr, ms) {
        const view = fr.view
        if (!view) return
        const ev = view.ev && (KINDS as readonly string[]).includes(view.ev.kind) ? view.ev : null
        const kind = ev?.kind as GitKind | undefined
        const p = ev ? ev.p : 1
        const st = view.ev?.kind === 'hide' ? view.prev : view.state
        const pv = ev ? view.prev : st

        latest = st
        if (ps) kit.setIf(ps, 'text', `my-site (${st.head}) $`)
        // 腳本的 term / pane 動作切分頁:同一格畫面不會重切,學員自己按分頁不會被蓋回去
        // 腳本每指定一次分頁(paneSeq 變了)也切:學員手動點過分頁後,狀態裡的分頁沒變,腳本仍要把畫面帶過去
        if (setPane && (st.pane !== lastPane || st.paneSeq !== lastSeq)) {
          lastPane = st.pane
          setPane(st.pane)
        }
        lastSeq = st.paneSeq
        if (chatView) {
          const events = st.chat.map((step, i) => {
            const k = chatKind(step)!
            const dur = claudeDesktop.duration(k, step, {}, undefined)
            // 最新一段正在演:照這一步的進度;其他的已經演完
            const q = i === st.chat.length - 1 && kind === 'chat' ? p : 1
            return { kind: k, step, start: 0, dur, local: q * dur, p: q }
          })
          chatView.render({ events, view: null } as unknown as Parameters<NonNullable<typeof chatView>['render']>[0], ms)
        }
        if (scriptEl) {
          // 最新一次的指令邊演邊打字(前 45%),打完才印輸出;其他次直接全部印出
          const lastRun = st.script.length - 1
          const prompt = `my-site (${st.head}) $`
          const html = st.script
            .map((r, i) => {
              const t = i === lastRun && kind === 'term' ? p : 1
              const typed = r.cmd.slice(0, Math.ceil(r.cmd.length * kit.clamp(t / 0.45)))
              const body = t < 0.45 ? '' : r.lines.map((l) => `<div class="gt-ln"${l.tone ? ` data-tone="${l.tone}"` : ''}>${kit.esc(l.text) || ' '}</div>`).join('')
              return `<div class="gt-ln gt-echo"><span class="gt-ps">${kit.esc(prompt)}</span> ${kit.esc(typed)}</div>${body}`
            })
            .join('')
          kit.setIf(scriptEl, 'html', html)
        }
        // ---------- 版面 ----------
        frame.dataset.view = st.view
        if (kind === 'view') {
          const a = kit.ease.inOutCubic(p)
          const showA = (vw: View) => (vw === 'graph' ? 0 : 1)
          const showG = (vw: View) => (vw === 'areas' ? 0 : 1)
          kit.css(areas, { opacity: kit.lerp(showA(pv.view), showA(st.view), a).toFixed(3) })
          kit.css(graph, { opacity: kit.lerp(showG(pv.view), showG(st.view), a).toFixed(3) })
        } else {
          kit.css(areas, { opacity: '1' })
          kit.css(graph, { opacity: '1' })
        }

        // ---------- 三個區域 ----------
        // 練習面板:忽略的檔留在工作區原位
        const order = Object.keys(props.work ?? {})
        const workRows: Row[] = playing
          ? playFiles(order, st).map((r) => ({ ...r, mode: r.st === 'I' || r.staged || pv.work.some((f) => f.name === r.name) || pv.stage.some((f) => f.name === r.name) || pv.ignored.includes(r.name) ? 'stay' : 'in' }))
          : union(pv.work, st.work)
        const stageRows = union(pv.stage, st.stage)
        const ignRows: Row[] = [...pv.ignored.map((n) => ({ name: n, st: 'I' as const, mode: 'stay' as const })), ...st.ignored.filter((n) => !pv.ignored.includes(n)).map((n) => ({ name: n, st: 'I' as const, mode: 'in' as const }))]
        const empty = (plain: string, d: string, text: string): string => (playing ? `<div class="gt-empty">${icon(d)}<span>${text}</span></div>` : `<div class="gt-empty">${plain}</div>`)
        // 清單重畫後保留捲動位置(點下面的檔案時,不要跳回最上面)
        const keepScroll = workList.scrollTop
        kit.setIf(workList, 'html', workRows.map((r) => chip(r, r.staged ? 'unstage' : 'add')).join('') || empty('沒有變更', ICONS.check, '都存好了,沒有變更'))
        if (workList.scrollTop !== keepScroll) workList.scrollTop = keepScroll
        const nowWork = new Map(workRows.map((r) => [r.name, `${r.st}|${r.staged ? 1 : 0}`]))
        if (playing && lastWork.size) {
          const changed = [...nowWork].find(([n, sg]) => lastWork.get(n) !== sg)?.[0]
          const row = changed === undefined ? null : [...workList.querySelectorAll<HTMLElement>('.gt-chip')].find((el) => el.dataset.file === changed)
          if (row) {
            const top = row.offsetTop - workList.offsetTop
            if (top < workList.scrollTop) workList.scrollTop = top
            else if (top + row.offsetHeight > workList.scrollTop + workList.clientHeight) workList.scrollTop = top + row.offsetHeight - workList.clientHeight
          }
        }
        lastWork = nowWork
        kit.setIf(stageList, 'html', stageRows.map((r) => chip(r, 'unstage')).join('') || empty('空的', ICONS.tray, '點工作區的檔案放進來'))
        if (playing) {
          const counts = [workRows.filter((r) => r.st !== 'I' && r.mode !== 'out').length, st.stage.length, st.commits.filter((c) => !c.gone).length]
          root.querySelectorAll<HTMLElement>('.gt-count').forEach((el, i) => kit.setIf(el, 'text', String(counts[i])))
          root.querySelectorAll<HTMLElement>('.gt-tabcount').forEach((el) => kit.setIf(el, 'text', String(counts[2])))
        }
        kit.setIf(ignList, 'html', playing ? '' : ignRows.map((r) => chip(r)).join(''))
        kit.css(ign, { display: ignRows.length && !playing ? 'block' : 'none' })
        const live = (s: GitState): Commit[] => {
          const out: Commit[] = []
          let c = tipOf(s, s.head)
          while (c && out.length < 4) {
            out.push(c)
            const pid: string | undefined = c.parents[0]
            c = pid ? s.commits.find((x) => x.id === pid) ?? null : null
          }
          return out
        }
        const repoNow = live(st)
        const repoPrev = live(pv)
        kit.setIf(repoList, 'html', repoNow.length ? repoNow.map((c, i) => `<div class="gt-rc k-${c.kind}" data-id="${c.id}" data-new="${repoPrev.some((x) => x.id === c.id) ? 0 : 1}"><code>${c.id}</code><span>${kit.esc(c.msg)}</span>${playing && i === 0 && c.kind === 'normal' ? `<button type="button" class="gt-ig gt-del" data-t="git:drop:${c.id}" aria-label="撤銷 commit ${kit.esc(c.msg)}">${icon(ICONS.undo)}撤銷</button>` : ''}</div>`).join('') : '<div class="gt-empty">還沒有 commit</div>')

        const animChips = (list: HTMLElement, dx: number) => {
          for (const el of list.querySelectorAll<HTMLElement>('.gt-chip')) {
            const m = el.dataset.mode
            if (m === 'in') {
              const q = kit.ease.outCubic(kit.progress(p, 0.25, 0.75))
              kit.css(el, { opacity: q.toFixed(3), transform: `translateX(${((1 - q) * dx).toFixed(2)}em) scale(${kit.lerp(0.85, 1, q).toFixed(3)})` })
            } else if (m === 'out') {
              const q = kit.ease.inCubic(kit.progress(p, 0, 0.6))
              const restoring = kind === 'restore'
              kit.css(el, { opacity: (1 - q).toFixed(3), transform: restoring ? `rotate(${(-q * 8).toFixed(1)}deg) scale(${(1 - q * 0.3).toFixed(3)})` : `translateX(${(q * 3).toFixed(2)}em)` })
            } else kit.css(el, { opacity: '1', transform: 'none' })
          }
        }
        animChips(workList, kind === 'unstage' ? 3 : -2)
        animChips(stageList, -3)
        animChips(ignList, -2)
        if (kind === 'commit') {
          // 暫存區的卡片收進儲存庫
          for (const el of stageList.querySelectorAll<HTMLElement>('.gt-chip')) {
            const q = kit.ease.inCubic(kit.progress(p, 0, 0.55))
            kit.css(el, { opacity: (1 - q).toFixed(3), transform: `translateX(${(q * 6).toFixed(2)}em) scale(${(1 - q * 0.5).toFixed(3)})` })
          }
        }
        for (const el of repoList.querySelectorAll<HTMLElement>('.gt-rc')) {
          const q = el.dataset.new === '1' && ev ? kit.ease.outBack(kit.progress(p, 0.4, 0.6)) : 1
          kit.css(el, { opacity: kit.clamp(q).toFixed(3), transform: `scale(${kit.lerp(0.7, 1, q).toFixed(3)})` })
        }
        for (const [box, on] of [
          ['work', kind === 'change' || kind === 'create' || kind === 'remove' || kind === 'restore' || kind === 'ignore' || kind === 'unignore' || kind === 'unstage'],
          ['stage', kind === 'add'],
          ['repo', kind === 'commit' || kind === 'revert' || kind === 'reset' || kind === 'drop'],
        ] as const) {
          const el = root.querySelector<HTMLElement>(`[data-box="${box}"]`)!
          // 互動練習不畫外框的藍色脈動(影片播放時才畫)
          kit.css(el, { boxShadow: on && !playing ? `0 0 0 ${(Math.sin(Math.PI * p) * 6).toFixed(2)}px rgba(59,130,246,0.35)` : 'none' })
        }

        // ---------- 線圖 ----------
        const L = layout(st)
        const Lp = layout(pv)
        const lerpPos = (a: { x: number; y: number }, b: { x: number; y: number }, q: number) => ({ x: kit.lerp(a.x, b.x, q), y: kit.lerp(a.y, b.y, q) })
        const move = kit.ease.inOutCubic(kit.progress(p, 0.2, 0.8))
        const isNew = (c: Commit) => !!ev && !pv.commits.some((x) => x.id === c.id)
        const newGone = (c: Commit) => !!ev && c.gone && !pv.commits.find((x) => x.id === c.id)?.gone
        const grow = kit.ease.outBack(kit.progress(p, 0.35, 0.65))

        // 線
        let svg = ''
        for (const c of st.commits) {
          const b = L.pos[c.id]
          c.parents.forEach((pid) => {
            const a = L.pos[pid]
            if (!a) return
            const q = isNew(c) ? kit.progress(p, 0.2, 0.5) : 1
            const end = lerpPos(a, b, q)
            const d = a.y === b.y ? `M${a.x},${a.y} L${end.x},${end.y}` : `M${a.x},${a.y} C${(a.x + end.x) / 2},${a.y} ${(a.x + end.x) / 2},${end.y} ${end.x},${end.y}`
            svg += `<path class="gt-ln${c.gone ? ' gone' : ''}${c.kind === 'merge' && pid !== c.parents[0] ? ' mg' : ''}" d="${d}"/>`
          })
        }
        // 分支的起點線(還沒有 commit 的 main)
        kit.setIf(lines, 'html', svg)

        // 點與標籤
        let html = ''
        st.commits.forEach((c, i) => {
          const o = L.pos[c.id]
          const q = isNew(c) ? grow : 1
          const g = newGone(c) ? kit.progress(p, 0, 0.6) : c.gone ? 1 : 0
          html += `<div class="gt-dot k-${c.kind}${g > 0.5 ? ' gone' : ''}" data-i="${i + 1}" data-id="${c.id}" style="left:${o.x}%;top:${o.y}%;transform:translate(-50%,-50%) scale(${kit.clamp(q, 0, 1.3).toFixed(3)});opacity:${kit.clamp(q).toFixed(3)}"></div>`
          html += `<div class="gt-msg${g > 0.5 ? ' gone' : ''}" style="left:${o.x}%;top:${o.y}%;opacity:${kit.clamp(q).toFixed(3)}"><span>${kit.esc(c.msg)}</span><code>${c.id}</code></div>`
          if (g > 0 && g < 1) html += `<div class="gt-strike" style="left:${o.x}%;top:${o.y}%;width:${(g * 5).toFixed(2)}em"></div>`
        })
        // 分支名稱(疊在 tip 上方),HEAD 標在目前分支
        const stackAt: Record<string, number> = {}
        for (const b of st.order) {
          const now = L.branchAt(b)
          const before = b in pv.branches ? Lp.branchAt(b) : now
          const o = lerpPos(before, now, move)
          const key = `${Math.round(now.x)}:${Math.round(now.y)}`
          const k = (stackAt[key] = (stackAt[key] ?? 0) + 1) - 1
          const born = ev && !(b in pv.branches) ? kit.ease.outBack(kit.progress(p, 0, 0.6)) : 1
          const headHere = st.head === b
          html += `<div class="gt-br${headHere ? ' head' : ''}${b === 'main' ? ' main' : ''}" data-branch="${kit.esc(b)}" style="left:${o.x}%;top:${o.y}%;transform:translate(-50%, calc(-100% - ${(1.1 + k * 1.6).toFixed(2)}em)) scale(${kit.clamp(born, 0, 1.2).toFixed(3)})">${headHere ? '<i>HEAD →</i>' : ''}${kit.esc(b)}</div>`
        }
        // 標籤
        for (const [t, id] of Object.entries(st.tags)) {
          const o = L.pos[id]
          if (!o) continue
          const born = ev && !(t in pv.tags) ? kit.ease.outBack(kit.progress(p, 0.1, 0.6)) : 1
          html += `<div class="gt-tag" data-tag="${kit.esc(t)}" style="left:${o.x}%;top:${o.y}%;transform:translate(-50%, 4.6em) rotate(${((1 - kit.clamp(born)) * -20).toFixed(1)}deg) scale(${kit.clamp(born, 0, 1.2).toFixed(3)})">標籤 ${kit.esc(t)}</div>`
        }
        kit.setIf(nodes, 'html', html)

        // Pull Request 卡片
        const pr = st.pr
        if (pr) {
          const born = ev && !pv.pr ? kit.ease.outCubic(kit.progress(p, 0, 0.7)) : 1
          const mergedNow = pr.state === 'merged' && pv.pr?.state !== 'merged' && !!ev
          const label = pr.state === 'merged' && (!mergedNow || p > 0.6) ? '已合併' : '開啟中'
          kit.setIf(prBox, 'html', `<div class="gt-pr-card s-${label === '已合併' ? 'merged' : 'open'}"><span class="gt-pr-k">Pull Request</span><b>${kit.esc(pr.title)}</b><span class="gt-pr-flow">${kit.esc(pr.from)} → ${kit.esc(pr.to)}</span><span class="gt-pr-s">${label}</span></div>`)
          kit.css(prBox, { display: 'block', opacity: born.toFixed(3), transform: `translateY(${((1 - born) * 1.5).toFixed(2)}em)` })
        } else {
          kit.setIf(prBox, 'html', '')
          kit.css(prBox, { display: 'none' })
        }
      },

      press(name) {
        if (!playing || !latest || !name.startsWith('git:')) return null
        const say = root.querySelector<HTMLElement>('.gt-say')!
        try {
          if (name.startsWith('git:unignore:')) {
            const steps = playUnignore(latest, name.slice('git:unignore:'.length))
            say.textContent = unignoreNote(latest, steps)
            say.classList.remove('is-bad')
            return steps
          }
          const step = playStep(latest, name)
          // 切分頁、AI 對話:畫面的事,提示列不用說
          if (/^git:(pane|chat):/.test(name)) return [step]
          say.textContent = name.startsWith('git:revert:') ? '$ git revert HEAD' : name.startsWith('git:drop:') ? '$ git reset --soft HEAD~1(檔案放回暫存區)' : `$ git ${name.split(':')[1]} ${name.split(':').slice(2).join(':')}`
          say.classList.remove('is-bad')
          // add 到不該存的檔:照做(真的 git 也不會擋),但提醒
          const [, what, ...rest] = name.split(':')
          const picked = what === 'add' ? (rest.join(':') === '.' ? latest.work.map((f) => f.name) : [rest.join(':')]) : []
          const risk = riskNote(picked)
          if (risk) {
            say.textContent = risk
            say.classList.add('is-bad')
          }
          if (what === 'ignore') {
            const rule = rest.join(':')
            say.textContent = `已加進 .gitignore:${rule}`
            const needed = neededNote(latest.work.map((f) => f.name).filter((n) => ignoredBy([rule], n)))
            if (needed) {
              say.textContent += `。${needed}`
              say.classList.add('is-bad')
            }
          }
          return [step]
        } catch (e) {
          say.textContent = e instanceof Error ? e.message : String(e)
          say.classList.add('is-bad')
          return null
        }
      },

      target(name) {
        // 在終端機分頁時,畫面上的目標(檔案、三個區域…)是藏起來的
        if (termTab() && name !== 'window') return null
        if (name === 'slot') return root.querySelector<HTMLElement>('.gt-slot')
        if (name === 'window') return frame
        if (name === 'work' || name === 'stage' || name === 'repo') return root.querySelector<HTMLElement>(`[data-box="${name}"]`)
        if (name === 'ignored') return ign
        if (name === 'graph') return graph
        if (name === 'pr') return prBox.querySelector<HTMLElement>('.gt-pr-card')
        if (name === 'head') return nodes.querySelector<HTMLElement>('.gt-br.head')
        const m = /^(file|commit|branch|tag):(.+)$/.exec(name)
        if (!m) return null
        const v = m[2]
        if (m[1] === 'file') return [...root.querySelectorAll<HTMLElement>('.gt-chip')].find((el) => el.dataset.file === v && el.dataset.mode !== 'out') ?? null
        if (m[1] === 'branch') return [...nodes.querySelectorAll<HTMLElement>('.gt-br')].find((el) => el.dataset.branch === v) ?? null
        if (m[1] === 'tag') return [...nodes.querySelectorAll<HTMLElement>('.gt-tag')].find((el) => el.dataset.tag === v) ?? null
        const dots = [...nodes.querySelectorAll<HTMLElement>('.gt-dot')]
        return (v === 'last' ? dots[dots.length - 1] : dots[Number(v) - 1]) ?? null
      },
    }
  },
})

export default actor

// 開發時引擎的程式一改就整頁重新載入(見 ../index.ts 的說明)。
if (import.meta.hot) import.meta.hot.accept(() => location.reload())
