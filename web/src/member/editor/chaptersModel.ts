// 章節格式(chapters → scenes → content,見 studio/interactive/sceneNormalize.ts)的讀取工具。純函式。
type Rec = Record<string, unknown>

export interface ContentItem extends Rec { id: string; say?: string; ms?: number; do?: unknown; lines?: Rec[] }
export interface ChapterScene extends Rec { id: string; title?: string; interact?: boolean; trigger?: string; initial?: unknown; entry?: unknown; content: ContentItem[] }
export interface Chapter extends Rec { id: string; title?: string; scenes: ChapterScene[] }

const isObj = (x: unknown): x is Rec => typeof x === 'object' && x !== null && !Array.isArray(x)

/** 不是章節格式回 null */
export function chaptersOf(script: unknown): Chapter[] | null {
  const list = isObj(script) ? script.chapters : undefined
  if (!Array.isArray(list)) return null
  return (list.filter(isObj) as Chapter[]).map((c) => ({ ...c, scenes: Array.isArray(c.scenes) ? c.scenes.filter(isObj) as ChapterScene[] : [] }))
}

/** 在(可修改的)腳本裡找場景本身 */
export function findScene(script: unknown, sceneId: string): ChapterScene | null {
  const list = isObj(script) && Array.isArray(script.chapters) ? (script.chapters as Chapter[]) : []
  for (const c of list) for (const sc of c.scenes ?? []) if (sc.id === sceneId) return sc
  return null
}

export interface SceneAsk { actor: string; key: string; label: string; prompt: string }

/** 場景裡用到的提示詞:content 送出(aiSend)的,加上進場選單(asksOn)列出的 */
export function sceneAsks(script: unknown, scene: ChapterScene): SceneAsk[] {
  const used: { key: string; on?: string }[] = []
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) return v.forEach(walk)
    if (!isObj(v)) return
    const on = typeof v.on === 'string' ? v.on : undefined
    if (typeof v.aiSend === 'string') used.push({ key: v.aiSend, on })
    if (Array.isArray(v.asksOn)) for (const k of v.asksOn) if (typeof k === 'string') used.push({ key: k, on })
    Object.values(v).forEach(walk)
  }
  walk(scene.content)
  walk(scene.initial)
  walk(scene.entry)
  const cast = isObj(script) && isObj(script.cast) ? script.cast : {}
  const out: SceneAsk[] = []
  for (const { key, on } of used) {
    for (const [actor, entry] of Object.entries(cast)) {
      if (on && on !== actor) continue
      const asks = isObj(entry) && isObj(entry.props) && isObj(entry.props.asks) ? entry.props.asks : null
      const ask = asks && isObj(asks[key]) ? (asks[key] as Rec) : null
      if (!ask || out.some((x) => x.actor === actor && x.key === key)) continue
      out.push({ actor, key, label: typeof ask.label === 'string' ? ask.label : key, prompt: typeof ask.prompt === 'string' ? ask.prompt : '' })
    }
  }
  return out
}

// ── 結構操作:直接改(可修改的)腳本,做不到就丟錯。後端對應 server/internal/scriptscene/chapterops.go ──

function list(script: unknown): Chapter[] {
  const c = isObj(script) ? script.chapters : undefined
  if (!Array.isArray(c)) throw new Error('目前的腳本不是章節格式')
  return c as Chapter[]
}
const scenesOfAll = (chapters: Chapter[]): ChapterScene[] => chapters.flatMap((c) => c.scenes)
const itemsOfAll = (chapters: Chapter[]): ContentItem[] => scenesOfAll(chapters).flatMap((x) => x.content)

function freeName(base: string, used: (string | undefined)[], sep = ' '): string {
  const set = new Set(used)
  let name = base
  for (let n = 2; set.has(name); n++) name = `${base}${sep}${n}`
  return name
}
function chapterAt(chapters: Chapter[], id: string): number {
  const i = chapters.findIndex((c) => c.id === id)
  if (i < 0) throw new Error(`找不到章節「${id}」`)
  return i
}
function sceneAt(chapters: Chapter[], id: string): [number, number] {
  for (let ci = 0; ci < chapters.length; ci++) {
    const si = chapters[ci].scenes.findIndex((x) => x.id === id)
    if (si >= 0) return [ci, si]
  }
  throw new Error(`找不到場景「${id}」`)
}
/** 播放端要求整支第一項有 segment */
function ensureFirstSegment(chapters: Chapter[]): void {
  const sc = chapters[0]?.scenes[0]
  const first = sc?.content[0]
  if (first && first.segment === undefined) first.segment = freeName(sc.title || sc.id, itemsOfAll(chapters).map((x) => x.segment as string | undefined))
}
function newScene(chapters: Chapter[], base: string): ChapterScene {
  const id = freeName(base, scenesOfAll(chapters).map((x) => x.id), '-')
  const item = freeName(`${id}-1`, itemsOfAll(chapters).map((x) => x.id), '-')
  return { id, title: '新場景', content: [{ id: item, ms: 2000, lines: [] }] }
}

/** 場景上移/下移一格;到章節邊界就移進相鄰章節,原章節空了就移除 */
export function stepScene(script: unknown, sceneId: string, dir: -1 | 1): void {
  const chapters = list(script)
  const [ci, si] = sceneAt(chapters, sceneId)
  const from = chapters[ci].scenes
  const to = chapters[ci + dir]
  if (si + dir >= 0 && si + dir < from.length) {
    ;[from[si], from[si + dir]] = [from[si + dir], from[si]]
  } else if (to) {
    const [sc] = from.splice(si, 1)
    if (dir < 0) to.scenes.push(sc)
    else to.scenes.unshift(sc)
    if (!from.length) chapters.splice(ci, 1)
  } else throw new Error(dir < 0 ? '已經是第一個場景' : '已經是最後一個場景')
  ensureFirstSegment(chapters)
}

/** 拖曳:場景移到指定章節的 beforeId 之前(null = 章節末尾),原章節空了就移除 */
export function moveScene(script: unknown, sceneId: string, chapterId: string, beforeId: string | null): void {
  if (sceneId === beforeId) return
  const chapters = list(script)
  const [ci, si] = sceneAt(chapters, sceneId)
  const to = chapters[chapterAt(chapters, chapterId)]
  const [sc] = chapters[ci].scenes.splice(si, 1)
  const at = beforeId === null ? -1 : to.scenes.findIndex((x) => x.id === beforeId)
  to.scenes.splice(at < 0 ? to.scenes.length : at, 0, sc)
  if (!chapters[ci].scenes.length) chapters.splice(ci, 1)
  ensureFirstSegment(chapters)
}

/** 拖曳:章節移到 beforeId 之前(null = 最後) */
export function moveChapter(script: unknown, id: string, beforeId: string | null): void {
  if (id === beforeId) return
  const chapters = list(script)
  const [c] = chapters.splice(chapterAt(chapters, id), 1)
  chapters.splice(beforeId === null ? chapters.length : chapterAt(chapters, beforeId), 0, c)
  ensureFirstSegment(chapters)
}

/** 在章節末尾加一個空場景,回新場景 id */
export function addScene(script: unknown, chapterId: string): string {
  const chapters = list(script)
  const ci = chapterAt(chapters, chapterId)
  const sc = newScene(chapters, `${chapterId}-s`)
  chapters[ci].scenes.push(sc)
  ensureFirstSegment(chapters)
  return sc.id
}

/** 連內容一起刪;章節空了就移除 */
export function removeScene(script: unknown, sceneId: string): void {
  const chapters = list(script)
  if (scenesOfAll(chapters).length === 1) throw new Error('至少要留一個場景')
  const [ci, si] = sceneAt(chapters, sceneId)
  chapters[ci].scenes.splice(si, 1)
  if (!chapters[ci].scenes.length) chapters.splice(ci, 1)
  ensureFirstSegment(chapters)
}

/** 在指定章節後面加新章節(含一個空場景),回新章節 id */
export function addChapter(script: unknown, afterId?: string): string {
  const chapters = list(script)
  const id = freeName('chapter', chapters.map((c) => c.id), '-')
  const at = afterId ? chapterAt(chapters, afterId) + 1 : chapters.length
  chapters.splice(at, 0, { id, title: '新章節', scenes: [newScene(chapters, `${id}-s`)] })
  ensureFirstSegment(chapters)
  return id
}

export function removeChapter(script: unknown, id: string): void {
  const chapters = list(script)
  if (chapters.length === 1) throw new Error('至少要留一個章節')
  chapters.splice(chapterAt(chapters, id), 1)
  ensureFirstSegment(chapters)
}

export function stepChapter(script: unknown, id: string, dir: -1 | 1): void {
  const chapters = list(script)
  const i = chapterAt(chapters, id)
  if (!chapters[i + dir]) throw new Error(dir < 0 ? '已經是第一章' : '已經是最後一章')
  ;[chapters[i], chapters[i + dir]] = [chapters[i + dir], chapters[i]]
  ensureFirstSegment(chapters)
}

export function renameChapter(script: unknown, id: string, title: string): void {
  const chapters = list(script)
  const c = chapters[chapterAt(chapters, id)]
  if (title) c.title = title
  else delete c.title
}
