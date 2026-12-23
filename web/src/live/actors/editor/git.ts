// editor 的 Git 畫面(look: "vscode" 加 props.git):原始檔控制、檔案總管、Git 圖表、終端機輸出的純函式。
// 狀態來自 ../fc2-git/core.ts(和 fc2-git 同一份邏輯);這裡只把狀態算成列、算成圖、組成 HTML,不碰 DOM。
import { kit } from '../../kit'
import type { Line } from '../../../gitPractice/terminal'
import { ignoredBy, riskOf, type Commit, type GitCore, type Status } from '../fc2-git/core'

export type GitView = 'files' | 'scm' | 'graph'
export const GIT_VIEWS: readonly GitView[] = ['files', 'scm', 'graph']
/** 終端機裡腳本打過的一行指令與輸出 */
export interface TermEntry {
  cmd: string
  lines: Line[]
  /** 打完這行之後 git 狀態又被別的動作(add、commit…)改過:輸出已經不是現況,畫面上淡掉 */
  stale?: boolean
}

const e = kit.esc

/** 狀態字母:沒存進版控過的檔(包括新建的 .gitignore)對 git 來說是 U(未追蹤),不是 M */
export const letterOf = (st: GitCore, f: { name: string; st: Status }): Status => (f.st === 'M' && !st.tracked.includes(f.name) ? 'U' : f.st)
const LETTER_TIP: Record<Status, string> = { M: '已修改', U: '未追蹤', D: '已刪除' }
const byName = <T extends { name: string }>(a: T, b: T): number => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)
const baseName = (name: string): string => name.slice(name.lastIndexOf('/') + 1)
const dirName = (name: string): string => (name.includes('/') ? name.slice(0, name.lastIndexOf('/')) : '')

/** 原始檔控制的兩組:已暫存的變更、變更(各依檔名排) */
export function changeRows(st: GitCore): { staged: { name: string; st: Status }[]; changes: { name: string; st: Status }[] } {
  const rows = (list: { name: string; st: Status }[]): { name: string; st: Status }[] => list.map((f) => ({ name: f.name, st: letterOf(st, f) })).sort(byName)
  return { staged: rows(st.stage), changes: rows(st.work) }
}

/** 檔案總管的一列(資料夾排在檔案前面、依名稱排;被 .gitignore 擋掉的標 ignored) */
export interface TreeRow {
  depth: number
  name: string
  path: string
  dir: boolean
  ignored: boolean
  letter?: Status
  staged?: boolean
}
export function treeRows(st: GitCore): TreeRow[] {
  const files = new Set<string>([...st.work.map((f) => f.name), ...st.stage.map((f) => f.name), ...st.ignored, ...st.tracked])
  if (st.rules.length) files.add('.gitignore')
  const letters = new Map<string, { letter: Status; staged: boolean }>()
  for (const f of st.work) letters.set(f.name, { letter: letterOf(st, f), staged: false })
  for (const f of st.stage) letters.set(f.name, { letter: letterOf(st, f), staged: true })
  type Node = { dirs: Map<string, Node>; files: string[] }
  const root: Node = { dirs: new Map(), files: [] }
  for (const path of files) {
    const parts = path.split('/')
    let at = root
    for (const d of parts.slice(0, -1)) {
      if (!at.dirs.has(d)) at.dirs.set(d, { dirs: new Map(), files: [] })
      at = at.dirs.get(d)!
    }
    at.files.push(path)
  }
  const out: TreeRow[] = []
  const walk = (n: Node, depth: number, prefix: string): void => {
    for (const d of [...n.dirs.keys()].sort()) {
      const path = `${prefix}${d}`
      out.push({ depth, name: d, path, dir: true, ignored: ignoredBy(st.rules, `${path}/`) })
      walk(n.dirs.get(d)!, depth + 1, `${path}/`)
    }
    for (const path of n.files.sort()) {
      const l = letters.get(path)
      out.push({ depth, name: baseName(path), path, dir: false, ignored: st.ignored.includes(path) || (ignoredBy(st.rules, path) && !l), ...(l ?? {}) })
    }
  }
  walk(root, 0, '')
  return out
}

// ---------- Git 圖表 ----------
export const LANE_COLORS = ['#4fa3ff', '#4ec275', '#e2c08d', '#c586c0', '#f2655a', '#4ec9b0']
/** 圖表的一列:lane 是第幾條線(依分支出現的順序),y 是第幾列(最新的在最上面) */
export interface GraphRow {
  id: string
  msg: string
  lane: number
  y: number
  parents: string[]
  branches: string[]
  tags: string[]
  head: boolean
  uncommitted: boolean
  merge: boolean
  revert: boolean
}
export function graphRows(st: GitCore): { rows: GraphRow[]; lanes: number } {
  const live = st.commits.filter((c) => !c.gone)
  const laneOf = (c: Commit): number => Math.max(0, st.order.indexOf(c.branch))
  const tipOf = (b: string): string | null => st.branches[b] ?? null
  const dirty = st.work.length + st.stage.length > 0
  const rows: GraphRow[] = []
  const headTip = tipOf(st.head)
  if (dirty) rows.push({ id: '*', msg: `${st.work.length + st.stage.length}`, lane: Math.max(0, st.order.indexOf(st.head)), y: 0, parents: headTip ? [headTip] : [], branches: [], tags: [], head: false, uncommitted: true, merge: false, revert: false })
  for (const c of [...live].reverse()) {
    rows.push({
      id: c.id, msg: c.msg, lane: laneOf(c), y: rows.length, parents: c.parents.filter((p) => live.some((x) => x.id === p)),
      branches: st.order.filter((b) => tipOf(b) === c.id), tags: Object.keys(st.tags).filter((t) => st.tags[t] === c.id), head: tipOf(st.head) === c.id, uncommitted: false, merge: c.kind === 'merge', revert: c.kind === 'revert',
    })
  }
  const lanes = Math.max(1, ...rows.map((r) => r.lane + 1))
  return { rows, lanes }
}

/** revert 的存檔點用橘色(同 fc2-git 的 .gt-dot.k-revert) */
const REVERT_COLOR = '#ea8a1a'
const LANE_W = 18
const ROW_H = 34
/** 圖表(Git Graph 的樣子):左邊是線與點,右邊是訊息、分支與標籤、短雜湊;最新的 commit 在最上面 */
export function graphHtml(st: GitCore, labels: { empty: string; uncommitted: string; hash: string; desc: string }): string {
  const { rows, lanes } = graphRows(st)
  if (!rows.length) return `<div class="ed-gempty">${e(labels.empty)}</div>`
  const w = lanes * LANE_W + 8
  const h = rows.length * ROW_H
  const x = (lane: number): number => 12 + lane * LANE_W
  const y = (row: number): number => row * ROW_H + ROW_H / 2
  const at = new Map(rows.map((r) => [r.id, r]))
  const color = (lane: number): string => LANE_COLORS[lane % LANE_COLORS.length]
  let paths = ''
  for (const r of rows) {
    for (const pid of r.parents) {
      const p = at.get(pid)
      if (!p) continue
      const [x1, y1, x2, y2] = [x(r.lane), y(r.y), x(p.lane), y(p.y)]
      const mid = (y2 - y1) / 2
      const d = x1 === x2 ? `M${x1} ${y1}V${y2}` : `M${x1} ${y1}C${x1} ${y1 + mid} ${x2} ${y2 - mid} ${x2} ${y2}`
      paths += `<path d="${d}" stroke="${color(Math.max(r.lane, p.lane))}" stroke-width="2" fill="none"${r.uncommitted ? ' stroke-dasharray="3 3"' : ''}/>`
    }
  }
  const dots = rows
    .map((r) =>
      r.uncommitted
        ? `<circle cx="${x(r.lane)}" cy="${y(r.y)}" r="5" fill="none" stroke="${color(r.lane)}" stroke-width="2" stroke-dasharray="2 2"/>`
        : `<circle cx="${x(r.lane)}" cy="${y(r.y)}" r="${r.head ? 6 : 5}" fill="${r.revert ? REVERT_COLOR : color(r.lane)}"${r.head ? ' stroke="#fff" stroke-width="2"' : r.revert ? ` stroke="${REVERT_COLOR}" stroke-width="2" stroke-opacity="0.45"` : ''}/>`,
    )
    .join('')
  const list = rows
    .map((r) => {
      if (r.uncommitted) return `<div class="ed-gr" data-uncommitted><span class="ed-gm">${e(labels.uncommitted)} (${e(r.msg)})</span></div>`
      const chips = r.branches.map((b) => `<span class="ed-chip${b === st.head ? ' head' : ''}" data-branch="${e(b)}">${e(b)}</span>`).join('') + r.tags.map((t) => `<span class="ed-chip tag" data-tag="${e(t)}">${e(t)}</span>`).join('')
      return `<div class="ed-gr" data-commit="${e(r.id)}"${r.head ? ' data-head' : ''}${r.revert ? ' data-revert' : ''}><span class="ed-gm">${chips}${e(r.msg)}</span><span class="ed-gh">${e(r.id)}</span></div>`
    })
    .join('')
  return (
    `<div class="ed-ghead"><span>${e(labels.desc)}</span><span>${e(labels.hash)}</span></div>` +
    `<div class="ed-gbody"><svg class="ed-gsvg" viewBox="0 0 ${w} ${h}" style="width:${(w / 16).toFixed(3)}em;height:${(h / 16).toFixed(3)}em" aria-hidden="true">${paths}${dots}</svg><div class="ed-glist">${list}</div></div>`
  )
}

// ---------- 原始檔控制、檔案總管 ----------
const FILE_PATH = '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>'
const DIR_ICON = '<svg class="ed-fi ed-fi-dir" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>'
/** 副檔名 → 小圖示的種類與角標字(顏色在 CSS 的 .ed-fi-<種類>) */
const KIND_OF: Record<string, [string, string]> = { html: ['html', '<>'], htm: ['html', '<>'], css: ['css', '#'], js: ['js', 'JS'], mjs: ['js', 'JS'], ts: ['ts', 'TS'], tsx: ['ts', 'TS'], json: ['json', '{}'], md: ['md', 'M↓'], log: ['log', '≡'], db: ['db', 'DB'], sqlite: ['db', 'DB'], pem: ['key', '⚷'], key: ['key', '⚷'], png: ['img', '▣'], jpg: ['img', '▣'], svg: ['img', '▣'] }
export function fileIcon(name: string): string {
  const base = baseName(name)
  const ext = base.includes('.') ? base.slice(base.lastIndexOf('.') + 1).toLowerCase() : ''
  const [kind, mark] = base === '.gitignore' ? ['git', '◆'] : base.startsWith('.env') ? ['key', '⚷'] : KIND_OF[ext] ?? ['file', '']
  return `<svg class="ed-fi ed-fi-${kind}" viewBox="0 0 24 24" aria-hidden="true">${FILE_PATH}${mark ? `<text x="12" y="17" text-anchor="middle">${e(mark)}</text>` : ''}</svg>`
}
export interface ScmLabels {
  title: string
  placeholder: string
  commit: string
  staged: string
  changes: string
  restore: string
  stage: string
  unstage: string
  clean: string
}
const btn = (op: string, arg: string, text: string, tip: string, cls = ''): string => `<button type="button" class="ed-ib${cls ? ` ${cls}` : ''}" data-t="git:${op}:${e(arg)}" title="${e(tip)}" aria-label="${e(tip)}">${e(text)}</button>`
const fileRow = (name: string, letter: Status, actions: string, staged: boolean): string => {
  const dir = dirName(name)
  const risk = !staged && riskOf(name) ? ` data-risk="1" title="${e(riskOf(name)!)}"` : ''
  return `<div class="ed-fr" data-file="${e(name)}" data-s="${letter}"${risk}>${fileIcon(name)}<span class="ed-fn">${e(baseName(name))}</span>${dir ? `<span class="ed-fd">${e(dir)}</span>` : ''}<span class="ed-acts">${actions}</span><b class="ed-fl" title="${LETTER_TIP[letter]}">${letter}</b></div>`
}
export function scmHtml(st: GitCore, l: ScmLabels): string {
  const { staged, changes } = changeRows(st)
  const stagedRows = staged.map((f) => fileRow(f.name, f.st, btn('unstage', f.name, '－', `${l.unstage} ${f.name}`), true)).join('')
  const changeRowsHtml = changes
    .map((f) => fileRow(f.name, f.st, (f.st === 'M' ? btn('restore', f.name, '↶', `${l.restore} ${f.name}`) : '') + btn('add', f.name, '＋', `${l.stage} ${f.name}`), false))
    .join('')
  return (
    `<div class="ed-grp" data-grp="staged"><b><i class="ed-chev">▾</i>${e(l.staged)}</b><em>${staged.length}</em></div>${stagedRows}` +
    `<div class="ed-grp" data-grp="changes"><b><i class="ed-chev">▾</i>${e(l.changes)}</b><em>${changes.length}</em></div>${changeRowsHtml || (staged.length ? '' : `<div class="ed-none">${e(l.clean)}</div>`)}`
  )
}
export function filesHtml(st: GitCore, project: string): string {
  const rows = treeRows(st)
    .map((r) => {
      const cls = `ed-tr${r.ignored ? ' ignored' : ''}${r.dir ? ' dir' : ''}`
      const letter = r.letter ? `<b class="ed-fl" data-s="${r.letter}">${r.letter}</b>` : ''
      return `<div class="${cls}" data-path="${e(r.path)}" style="padding-left:${(0.6 + r.depth * 0.9).toFixed(2)}em">${r.dir ? DIR_ICON : fileIcon(r.path)}<span class="ed-fn">${e(r.name)}</span>${letter}</div>`
    })
    .join('')
  return `<div class="ed-proj">${e(project)}</div>${rows}`
}

/** 終端機輸出:腳本打過的指令(提示字、指令、輸出的每一行) */
export function termLogHtml(log: TermEntry[], prompt: string): string {
  return log.map((t) => {
    const st = t.stale ? ' data-stale="1"' : ''
    return `<div class="ed-ln ed-echo"${st}><span class="ed-ps">${e(prompt)}</span> ${e(t.cmd)}</div>${t.lines.map((l) => `<div class="ed-ln"${st}${l.tone ? ` data-tone="${l.tone}"` : ''}>${e(l.text) || '&nbsp;'}</div>`).join('')}`
  }).join('')
}
