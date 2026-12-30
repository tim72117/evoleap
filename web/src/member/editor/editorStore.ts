// 編輯器的共用狀態:一個小型外部 store(useSyncExternalStore)。
// 資料來源是後端的即時腳本(和 MCP 共用同一份):編輯 = 改完整份腳本 PUT 回去,後端再推新版本回來,所有人(含 MCP)看到同一份。
import { useSyncExternalStore } from 'react'
import type { StageScript } from '../../live/stage'
import type { DocItem, DocRef, EditorState, ProjectFile, LiveCaptureReq, LiveControl, PlayerHandle, Selection, Step, TimelineData, UiState } from './contract'
import { setLiveProject } from '../../live/liveScript'
import { answerAuth, commitScript, createProject, deleteProject, listProjects, patchProject, renameProject, type AuthRequest, type ProjectList } from './liveDoc'
import { scriptSceneryProblem } from './scenery/sceneryEdit'
import { collectSetRefs, ensureSets } from '../../live/sceneryRegistry'
import { defineSig, diffAll } from './changeLog'
import { diffScenes, sceneKey } from './sceneDiff'
import { diffCast } from './castDiff'
import { GLOW_MS, touchedKeys } from './mcpActivity'

const EMPTY_TIMELINE: TimelineData = { blocks: [], narrations: [], chapters: [], scenes: [], cast: [] }

// 時間軸縮放程度記在瀏覽器,重新整理後沿用
const ZOOM_KEY = 'editor:pxPerSec'
const clampZoom = (v: number): number => Math.min(400, Math.max(1, v))
function savedZoom(): number {
  try {
    const v = Number(localStorage.getItem(ZOOM_KEY))
    return v > 0 ? clampZoom(v) : 60
  } catch {
    return 60
  }
}

const INITIAL: EditorState = {
  conn: 'connecting',
  docId: '',
  docName: '',
  docs: [],
  docItems: null,
  projectsError: null,
  projectsBusy: false,
  authRequests: [],
  version: 0,
  script: null,
  assets: {},
  loaded: null,
  duration: 0,
  time: 0,
  playing: false,
  timeline: EMPTY_TIMELINE,
  selection: { step: null, actor: null },
  aspect: 'landscape',
  pxPerSec: savedZoom(),
  canUndo: false,
  canRedo: false,
  mutedActors: [],
  saveError: null,
  sceneChanges: [],
  changeLog: [],
  sceneFlash: {},
  actorFlash: {},
  mcpActivity: {},
  ui: { leftTab: 'script', rightTab: 'inspector', labOpen: true, labSub: 'actor', stylePicker: { open: false } },
  project: {},
  projectVersion: 0,
  projectError: null,
  projectNotice: null,
}

type Listener = () => void
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T

type UndoEntry = { before: StageScript; after: StageScript }
/** 比內容,不管欄位順序 */
function sameScript(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false
  const x = a as Record<string, unknown>
  const y = b as Record<string, unknown>
  const keys = Object.keys(x).filter((k) => x[k] !== undefined)
  return keys.length === Object.keys(y).filter((k) => y[k] !== undefined).length && keys.every((k) => sameScript(x[k], y[k]))
}

export class EditorStore {
  private state: EditorState = INITIAL
  private listeners = new Set<Listener>()
  private player: PlayerHandle | null = null
  private undoStack: UndoEntry[] = []
  private redoStack: UndoEntry[] = []
  /** 本機編輯送出中的數量,與最後一次完成的時間(用來判斷收到的新版本是不是自己造成的) */
  private localPending = 0
  private localDoneAt = 0
  /** 專案檔存檔送出中的數量與最後完成時間(同上,判斷收到的專案檔是不是自己改的) */
  private projPending = 0
  private projDoneAt = 0
  private projQueue: Promise<unknown> = Promise.resolve()

  /** 預覽播放器註冊:收到後端的截圖/操控指令時由它處理 */
  readonly handlers: {
    capture?: (req: LiveCaptureReq) => void | Promise<void>
    control?: (c: LiveControl) => void
  } = {}

  // ----- 訂閱 -----
  subscribe = (l: Listener): (() => void) => {
    this.listeners.add(l)
    return () => this.listeners.delete(l)
  }
  get = (): EditorState => this.state
  set(patch: Partial<EditorState>): void {
    let changed = false
    for (const k of Object.keys(patch) as (keyof EditorState)[]) {
      if (this.state[k] !== patch[k]) {
        changed = true
        break
      }
    }
    if (!changed) return
    this.state = { ...this.state, ...patch }
    for (const l of this.listeners) l()
  }

  // ----- 收到後端的新版本 -----
  /** 後端推來新版本:算場景差異並記錄。本機編輯送出中(或剛完成 1.5 秒內)收到的當作本機造成,其餘都當 MCP(或別處)的異動。 */
  receiveScript(version: number, script: StageScript, assets: EditorState['assets']): void {
    const prev = this.state.script
    const patch: Partial<EditorState> = { version, script, assets }
    this.recvSeq++
    this.latest = null
    // 選取的步驟索引要跟著新版腳本對應(例如 MCP 在前面插入一步);對不到就保留索引,越界則清掉
    const selStep = this.state.selection.step
    if (selStep != null) {
      const next = this.remapStep(prev, script, selStep)
      if (next !== selStep) patch.selection = { ...this.state.selection, step: next }
    }
    if (prev) {
      const now = Date.now()
      // 本機編輯送出中(或剛完成 1.5 秒內)收到的當作本機造成,其餘當 MCP(或別處)的異動
      const source: 'editor' | 'mcp' = this.localPending > 0 || now - this.localDoneAt < 1500 ? 'editor' : 'mcp'
      const items = diffAll(prev, script)
      if (items.length) patch.changeLog = [{ at: now, version, source, items }, ...this.state.changeLog].slice(0, 50)
      // MCP 改了角色定義:右邊自動切到「角色預覽 → 角色」
      if (source === 'mcp' && defineSig(prev) !== defineSig(script)) this.focusCharacter()
      if (source === 'mcp') {
        const keys = touchedKeys(prev, script, this.state.assets, assets)
        if (defineSig(prev) !== defineSig(script)) keys.push('lab')
        if (diffScenes(prev, script).length) keys.push('scenes')
        const m = this.glowPatch(keys)
        if (m) patch.mcpActivity = m
      }
      if (source === 'mcp') {
        const cast = diffCast(prev, script)
        if (cast.changed.length) {
          const af = { ...this.state.actorFlash }
          for (const id of cast.changed) af[id] = now
          for (const k of Object.keys(af)) if (now - af[k] > 60000) delete af[k]
          patch.actorFlash = af
        }
      }
      const changes = diffScenes(prev, script)
      if (changes.length) {
        const flash = { ...this.state.sceneFlash }
        for (const c of changes) flash[sceneKey(c.checkpoint, c.step, c.scene, c.location === 'top')] = now
        for (const k of Object.keys(flash)) if (now - flash[k] > 60000) delete flash[k]
        patch.sceneChanges = [{ at: now, version, source, changes }, ...this.state.sceneChanges].slice(0, 30)
        patch.sceneFlash = flash
        // MCP 改了場景:左邊自動切到「場景」頁籤
        if (source === 'mcp') this.openScenesTab()
      }
    }
    this.set(patch)
  }

  // ----- 多專案(一個專案 = 一支影片,各自有腳本、素材、影片設定;沒有「目前專案」)-----
  // 編輯器開啟時 docId = '':顯示「選擇專案」畫面,SSE 不帶 project。選了專案才顯示,換專案 = 重連(liveDoc.connectLiveDoc 看 docId)。
  // 選擇不存 localStorage。
  /** 建立後要自動開風格選擇視窗的專案 id */
  private openPickerFor: string | null = null

  /** 頁面改顯示某個專案('' = 回到選擇專案畫面):整個重置,再由 SSE 用新的 ?project= 重連載入 */
  showProject(id: string): void {
    if (id === this.state.docId) return
    const name = this.state.docs.find((d) => d.id === id)?.name ?? ''
    setLiveProject(id)
    this.switchReset({ docId: id, docName: name, docs: this.state.docs })
    if (id && this.openPickerFor === id) {
      this.openPickerFor = null
      this.openStylePicker()
    }
  }
  /** 收到顯示中專案的名稱;名稱被別處(MCP)改了就亮呼吸燈。其他專案的資訊忽略(清單走 receiveDocs)。 */
  receiveDoc(docId: string, docName: string): void {
    const cur = this.state
    if (docId !== cur.docId || cur.docName === docName) return
    const patch: Partial<EditorState> = { docName }
    if (cur.docName && !cur.projectsBusy && !this.fromSelfProject()) {
      const m = this.glowPatch(['switcher'])
      if (m) patch.mcpActivity = m
    }
    this.set(patch)
  }
  /** 專案清單更新(SSE docs 事件或 script 快照附帶)。帶摘要欄位(步驟數等)的順便更新 docItems;顯示中的專案被刪了就回到選擇畫面。 */
  receiveDocs(list: DocRef[]): void {
    const cur = this.state
    const docs = list.map((d) => ({ id: d.id, name: d.name }))
    const patch: Partial<EditorState> = {}
    if (JSON.stringify(docs) !== JSON.stringify(cur.docs)) patch.docs = docs
    if (list.some((d) => 'steps' in d || 'updatedAt' in d || 'styleName' in d)) patch.docItems = list as DocItem[]
    if (cur.docId) {
      const mine = docs.find((d) => d.id === cur.docId)
      if (!mine) {
        this.set(patch)
        return this.showProject('')
      }
      this.set(patch)
      if (mine.name !== cur.docName) this.receiveDoc(cur.docId, mine.name)
      return
    }
    this.set(patch)
  }
  /** 換顯示的專案(或回選擇畫面)的重置:等同 reset(),但保留連線、專案清單、授權請求與介面偏好(分頁、方向、縮放);風格選擇視窗關閉 */
  private switchReset(doc: { docId: string; docName: string; docs: DocRef[] }): void {
    const old = this.state
    // 播放位置回到開頭(載入器用目前位置續播,新專案不該接著舊專案的進度)
    try {
      this.player?.shell.pause()
      this.player?.shell.seek(0)
    } catch {
      /* 播放器還沒準備好就算了 */
    }
    this.state = {
      ...INITIAL,
      conn: old.conn,
      ...doc,
      docItems: old.docItems,
      projectsError: null,
      projectsBusy: old.projectsBusy,
      authRequests: old.authRequests,
      aspect: old.aspect,
      pxPerSec: old.pxPerSec,
      ui: { ...old.ui, stylePicker: { open: false } },
    }
    this.undoStack = []
    this.redoStack = []
    this.localPending = 0
    this.localDoneAt = 0
    this.projPending = 0
    // projDoneAt 保留:換專案後緊接的 snapshot(改名等)仍算自己的
    this.projQueue = Promise.resolve()
    this.latest = null
    this.recvSeq++
    this.queue = Promise.resolve()
    for (const l of this.listeners) l()
  }
  /** 用回應的清單更新 docs 與各專案摘要 */
  private applyProjectList(r: ProjectList): void {
    const items = Array.isArray(r.items) ? r.items : []
    this.set({ docItems: items, docs: items.map((d) => ({ id: d.id, name: d.name })), projectsError: null })
  }
  /** 單一旗標:操作送出中再點會被忽略(回傳 null) */
  private async projOp(fn: () => Promise<ProjectList>): Promise<ProjectList | null> {
    if (this.state.projectsBusy) return null
    this.set({ projectsBusy: true, projectsError: null })
    try {
      const r = await fn()
      this.applyProjectList(r)
      return r
    } catch (e) {
      this.set({ projectsError: e instanceof Error ? e.message : String(e) })
      return null
    } finally {
      this.projDoneAt = Date.now()
      this.set({ projectsBusy: false })
    }
  }
  /** 重抓專案清單(含步驟數、風格名稱);失敗只設 projectsError */
  async loadDocItems(): Promise<void> {
    try {
      this.applyProjectList(await listProjects())
    } catch (e) {
      this.set({ projectsError: e instanceof Error ? e.message : String(e) })
    }
  }
  /** 使用者自己按「新增」:建立後顯示新專案(MCP 建立的不會走這裡,只出現在清單)。沒沿用風格時,切過去後自動開風格選擇視窗 */
  async createDoc(name?: string, inherit = true): Promise<boolean> {
    const n = name?.trim() || undefined
    const r = await this.projOp(() => createProject(n, inherit, this.state.docId || undefined))
    if (!r?.id) return false
    if (!inherit) this.openPickerFor = r.id
    this.showProject(r.id)
    return true
  }
  /** 顯示某個專案(換專案 = 重連);'' = 回選擇畫面 */
  openDoc(id: string): void {
    this.showProject(id)
  }
  async renameDoc(id: string, name: string): Promise<boolean> {
    return (await this.projOp(() => renameProject(id, name.trim()))) !== null
  }
  async deleteDoc(id: string): Promise<boolean> {
    const r = await this.projOp(() => deleteProject(id))
    if (r && id === this.state.docId) this.showProject('')
    return r !== null
  }
  /** 從草稿載入建立專案後顯示它(回應的 id);回應沒帶 id 就只更新清單 */
  showCreated(id: string | undefined): void {
    if (id) this.showProject(id)
    else void this.loadDocItems()
  }

  // ----- 授權(AI 要改一個不是畫面上顯示的專案,後端等頁面允許或拒絕,最多 60 秒)-----
  receiveAuthRequest(r: AuthRequest): void {
    const cur = this.state.authRequests
    if (cur.some((x) => x.requestId === r.requestId)) return
    this.set({ authRequests: [...cur, r] })
  }
  /** 後端說這個授權請求已經結束(別的頁面回答、逾時、專案被刪、AI 取消):收回提示 */
  resolveAuthRequest(requestId: string): void {
    const cur = this.state.authRequests
    if (cur.some((x) => x.requestId === requestId)) this.set({ authRequests: cur.filter((x) => x.requestId !== requestId) })
  }
  /** 回答第一個待授權請求;授權只在這個頁面期間有效,不另存 */
  async answerAuthRequest(requestId: string, allow: boolean): Promise<void> {
    const connId = this.state.authRequests.find((x) => x.requestId === requestId)?.connId
    this.set({ authRequests: this.state.authRequests.filter((x) => x.requestId !== requestId) })
    try {
      await answerAuth(requestId, allow, connId)
    } catch (e) {
      this.set({ projectsError: e instanceof Error ? e.message : String(e) })
    }
  }

  // ----- 影片設定檔(後端稱專案檔;製作設定,不屬於腳本;不動復原堆疊與舞台)-----
  /** 收到專案檔(SSE 或 PATCH 回應):只收比目前新的版本;不是自己剛送出的就記一筆異動並提示 */
  receiveProject(project: ProjectFile, version: number): void {
    const prev = this.state.projectVersion
    if (version <= prev) return
    const patch: Partial<EditorState> = { project, projectVersion: version }
    // 版本 0 → 第一次收到是初始載入,不算異動
    if (prev > 0 && !this.fromSelfProject()) {
      const labels = changedProjectFields(this.state.project, project)
      if (labels.length) {
        const now = Date.now()
        const text = `MCP 修改影片設定:${labels.join('、')}`
        patch.changeLog = [{ at: now, version: this.state.version, source: 'mcp' as const, items: [{ kind: 'project' as const, op: 'changed' as const, text }] }, ...this.state.changeLog].slice(0, 50)
        patch.projectNotice = { at: now, text }
        const m = this.glowPatch(labels.includes('風格') ? ['project', 'style'] : ['project'])
        if (m) patch.mcpActivity = m
      }
    }
    this.set(patch)
  }
  private fromSelfProject(): boolean {
    return this.projPending > 0 || Date.now() - this.projDoneAt < 1500
  }
  /** 存專案檔:PATCH 頂層欄位(值 null = 刪除該欄位,內層物件整個取代);成功以回應更新,失敗保留原值並設 projectError。依序排隊。 */
  saveProject(patch: Record<string, unknown>): Promise<boolean> {
    const run = async (): Promise<boolean> => {
      this.projPending++
      try {
        const r = await patchProject(patch, this.state.docId)
        this.receiveProject(r.project ?? {}, r.version)
        this.set({ projectError: null })
        return true
      } catch (e) {
        this.set({ projectError: e instanceof Error ? e.message : String(e) })
        return false
      } finally {
        this.projPending--
        this.projDoneAt = Date.now()
      }
    }
    const p = this.projQueue.then(run, run)
    this.projQueue = p.catch(() => undefined)
    return p
  }

  /** 依步驟內容把舊索引對應到新腳本(取內容相同且離舊索引最近的);找不到內容就沿用索引,越界回 null */
  private remapStep(prev: StageScript | null, script: StageScript, idx: number): number | null {
    const old = prev?.steps?.[idx]
    if (old !== undefined) {
      const key = JSON.stringify(old)
      let best = -1
      script.steps?.forEach((st, i) => {
        if (JSON.stringify(st) === key && (best < 0 || Math.abs(i - idx) < Math.abs(best - idx))) best = i
      })
      if (best >= 0) return best
    }
    return idx < (script.steps?.length ?? 0) ? idx : null
  }

  /** 重設成初始狀態(離開再進編輯器時用);保留訂閱者與播放器綁定 */
  reset(): void {
    setLiveProject('')
    this.openPickerFor = null
    this.state = INITIAL
    this.undoStack = []
    this.redoStack = []
    this.localPending = 0
    this.localDoneAt = 0
    this.projPending = 0
    this.projDoneAt = 0
    this.projQueue = Promise.resolve()
    this.latest = null
    this.recvSeq++
    this.queue = Promise.resolve()
    for (const l of this.listeners) l()
  }

  // ----- 介面(分頁)狀態 -----
  setUi(patch: Partial<UiState>): void {
    const ui = this.state.ui
    if ((Object.keys(patch) as (keyof UiState)[]).every((k) => ui[k] === patch[k])) return
    this.set({ ui: { ...ui, ...patch } })
  }
  /** 讓某些部位亮呼吸燈(最後一次相關變更後 GLOW_MS 淡出);會同時亮「AI · MCP」分頁 */
  markMcp(keys: string[]): void {
    const m = this.glowPatch(keys)
    if (m) this.set({ mcpActivity: m })
  }
  private glowPatch(keys: string[]): Record<string, number> | null {
    if (!keys.length) return null
    const now = Date.now()
    const m: Record<string, number> = {}
    for (const [k, v] of Object.entries(this.state.mcpActivity)) if (v > now - 1000) m[k] = v
    for (const k of keys) m[k] = now + GLOW_MS
    m.ai = now + GLOW_MS
    return m
  }
  /** 打開風格選擇視窗;ids 省略 = 全部風格 */
  openStylePicker(ids?: string[]): void {
    this.setUi({ stylePicker: { open: true, ids } })
  }
  closeStylePicker(): void {
    this.setUi({ stylePicker: { open: false } })
  }
  /** 打開右邊「角色預覽 → 角色」 */
  focusCharacter(): void {
    this.setUi({ rightTab: 'lab', labOpen: true, labSub: 'char' })
  }
  /** 左邊切到「場景」頁籤 */
  openScenesTab(): void {
    this.setUi({ leftTab: 'scenes' })
  }

  // ----- 播放器 -----
  bindPlayer(p: PlayerHandle): () => void {
    this.player = p
    return () => {
      if (this.player === p) this.player = null
    }
  }
  getPlayer(): PlayerHandle | null {
    return this.player
  }
  seek(ms: number): void {
    const p = this.player
    if (!p) return
    const t = Math.min(Math.max(ms, 0), this.state.duration)
    p.shell.seek(t)
    this.set({ time: t })
  }
  play(): void {
    this.player?.shell.play()
  }
  pause(): void {
    this.player?.shell.pause()
  }
  togglePlay(): void {
    if (this.player?.shell.playing) this.pause()
    else this.play()
  }

  // ----- 選取 -----
  select(sel: Partial<Selection>): void {
    // 選步驟或演員時順手放掉場景選取
    const drop = !('scene' in sel) && (sel.step != null || sel.actor != null) ? { scene: null } : {}
    this.set({ selection: { ...this.state.selection, ...drop, ...sel } })
  }
  setPxPerSec(v: number): void {
    const pxPerSec = clampZoom(v)
    this.set({ pxPerSec })
    try {
      localStorage.setItem(ZOOM_KEY, String(pxPerSec))
    } catch {
      /* 存不了就只在這次有效 */
    }
  }
  toggleMuted(actor: string): void {
    const cur = this.state.mutedActors
    this.set({ mutedActors: cur.includes(actor) ? cur.filter((a) => a !== actor) : [...cur, actor] })
  }

  // ----- 編輯(都是改整份腳本再送回後端)-----
  /** 編輯佇列:一筆做完(PUT 完成、本機基底更新)才做下一筆;失敗不卡住後面的 */
  private queue: Promise<unknown> = Promise.resolve()
  /** 自己剛送出、後端還沒推回的版本;下一筆編輯以它為基底(收到後端推來的新版就清掉) */
  private latest: StageScript | null = null
  private recvSeq = 0
  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const p = this.queue.then(fn, fn)
    this.queue = p.catch(() => undefined)
    return p
  }

  /** 改一份腳本的複本再送出;mutator 丟錯就不送。成功後可復原。依序排隊執行。 */
  edit(mutator: (draft: StageScript) => void, opts: { record?: boolean } = {}): Promise<boolean> {
    return this.enqueue(() => this.runEdit(mutator, opts))
  }
  private async runEdit(mutator: (draft: StageScript) => void, opts: { record?: boolean }): Promise<boolean> {
    const base = this.latest ?? this.state.script
    if (!base) return false
    const draft = clone(base)
    const seq = this.recvSeq
    this.localPending++
    try {
      mutator(draft)
      // 沒有實際改動(例如拖曳後放回原位):不送出、不記復原點、不清掉重做
      if (sameScript(base, draft)) {
        this.set({ saveError: null })
        return true
      }
      // 搬移、刪除步驟也可能讓佈景載不起來(例如 mid 變成最後一步):原本好的不讓它寫壞
      // 先把用到的場景組要回來;要不到時 base 和 draft 會是同一個問題,不擋其他編輯
      const refs = collectSetRefs([base, draft])
      if (refs.length) await ensureSets(refs).catch(() => undefined)
      const problem = scriptSceneryProblem(draft)
      if (problem && !scriptSceneryProblem(base)) throw new Error(`佈景:${problem}`)
      await commitScript(draft, this.state.docId)
    } catch (e) {
      this.set({ saveError: e instanceof Error ? e.message : String(e) })
      return false
    } finally {
      this.localPending--
      this.localDoneAt = Date.now()
    }
    // PUT 期間若已收到後端推來的版本,就以那個為準;否則先用自己送出的當下一筆的基底
    this.latest = this.recvSeq === seq ? draft : null
    if (opts.record !== false) {
      this.undoStack.push({ before: base, after: draft })
      if (this.undoStack.length > 100) this.undoStack.shift()
      this.redoStack = []
    }
    this.set({ saveError: null, canUndo: this.undoStack.length > 0, canRedo: false })
    return true
  }
  undo(): Promise<void> {
    return this.enqueue(() => this.restore(this.undoStack, this.redoStack, 'after', 'before'))
  }
  redo(): Promise<void> {
    return this.enqueue(() => this.restore(this.redoStack, this.undoStack, 'before', 'after'))
  }
  /** 整份換回紀錄裡的版本。目前腳本必須還是那次編輯留下的樣子:被 AI/MCP 或別處改過就不蓋回去,清掉紀錄。 */
  private async restore(from: UndoEntry[], to: UndoEntry[], expect: 'before' | 'after', target: 'before' | 'after'): Promise<void> {
    const entry = from.pop()
    const cur = this.latest ?? this.state.script
    if (!entry || !cur) return
    if (!sameScript(cur, entry[expect])) {
      this.undoStack = []
      this.redoStack = []
      this.set({ canUndo: false, canRedo: false, saveError: '腳本在別處被改過(例如 AI 或 MCP),為了不蓋掉那些修改,復原紀錄已清除' })
      return
    }
    const ok = await this.runEdit((d) => {
      for (const k of Object.keys(d)) delete (d as unknown as Record<string, unknown>)[k]
      Object.assign(d, clone(entry[target]))
    }, { record: false })
    ;(ok ? to : from).push(entry)
    this.set({ canUndo: this.undoStack.length > 0, canRedo: this.redoStack.length > 0 })
  }
  insertStep(index: number, step: Step): Promise<boolean> {
    return this.edit((d) => {
      if (!d.steps) throw new Error('章節格式的腳本不能插入步驟,請新增場景')
      d.steps.splice(Math.min(Math.max(index, 0), d.steps.length), 0, step as never)
    })
  }
  replaceStep(index: number, step: Step): Promise<boolean> {
    return this.edit((d) => {
      if (!d.steps[index]) throw new Error(`沒有第 ${index + 1} 步`)
      d.steps[index] = step as never
    })
  }
  patchStep(index: number, patch: Step): Promise<boolean> {
    return this.edit((d) => {
      const s = d.steps[index] as Step | undefined
      if (!s) throw new Error(`沒有第 ${index + 1} 步`)
      Object.assign(s, patch)
      for (const k of Object.keys(s)) if (s[k] === undefined) delete s[k]
    })
  }
  removeStep(index: number): Promise<boolean> {
    return this.edit((d) => void d.steps.splice(index, 1)).then((ok) => {
      if (ok) {
        const st = this.state.selection.step
        // 刪掉的正是選取的那步:清掉選取;選取在它後面:往前補一格
        if (st === index) this.select({ step: null })
        else if (st != null && st > index) this.select({ step: st - 1 })
      }
      return ok
    })
  }
  moveStep(from: number, to: number): Promise<boolean> {
    return this.edit((d) => {
      const [s] = d.steps.splice(from, 1)
      d.steps.splice(Math.min(Math.max(to, 0), d.steps.length), 0, s)
    })
  }
  duplicateStep(index: number): Promise<boolean> {
    return this.edit((d) => {
      const s = d.steps[index]
      if (!s) throw new Error(`沒有第 ${index + 1} 步`)
      d.steps.splice(index + 1, 0, clone(s))
    })
  }
  /** 取代整份腳本(腳本面板貼上整份 JSON 時用) */
  replaceScript(script: StageScript): Promise<boolean> {
    return this.edit((d) => {
      for (const k of Object.keys(d)) delete (d as unknown as Record<string, unknown>)[k]
      Object.assign(d, script)
    })
  }
}

const PROJECT_LABEL: Record<string, string> = { style: '風格', audience: '對象', brand: '品牌', notes: '備註' }
/** 前後兩版專案檔改了哪些頂層欄位(中文名稱) */
function changedProjectFields(a: ProjectFile, b: ProjectFile): string[] {
  const x = a as Record<string, unknown>
  const y = b as Record<string, unknown>
  const keys = new Set([...Object.keys(x), ...Object.keys(y)])
  keys.delete('schema')
  return [...keys].filter((k) => JSON.stringify(x[k]) !== JSON.stringify(y[k])).map((k) => PROJECT_LABEL[k] ?? k)
}

export const editorStore = new EditorStore()

/** 讀 store 的一小塊狀態;selector 要回傳穩定的參照(直接取欄位即可) */
export function useEditor<T>(selector: (s: EditorState) => T): T {
  return useSyncExternalStore(editorStore.subscribe, () => selector(editorStore.get()))
}
