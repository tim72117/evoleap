// 編輯器的共用狀態:一個小型外部 store(useSyncExternalStore)。
// 資料來源是後端的即時腳本(和 MCP 共用同一份):編輯 = 改完整份腳本 PUT 回去,後端再推新版本回來,所有人(含 MCP)看到同一份。
import { useSyncExternalStore } from 'react'
import type { StageScript } from '../../live/stage'
import type { EditorState, LiveCaptureReq, LiveControl, PlayerHandle, Selection, Step, TimelineData, UiState } from './contract'
import { commitScript } from './liveDoc'
import { defineSig, diffAll } from './changeLog'
import { diffScenes, sceneKey } from './sceneDiff'

const EMPTY_TIMELINE: TimelineData = { blocks: [], narrations: [], chapters: [], scenes: [], cast: [] }

const INITIAL: EditorState = {
  conn: 'connecting',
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
  pxPerSec: 60,
  canUndo: false,
  canRedo: false,
  mutedActors: [],
  saveError: null,
  sceneChanges: [],
  changeLog: [],
  sceneFlash: {},
  ui: { leftTab: 'script', rightTab: 'inspector', labOpen: true, labSub: 'actor' },
}

type Listener = () => void
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T

export class EditorStore {
  private state: EditorState = INITIAL
  private listeners = new Set<Listener>()
  private player: PlayerHandle | null = null
  private undoStack: StageScript[] = []
  private redoStack: StageScript[] = []
  /** 本機編輯送出中的數量,與最後一次完成的時間(用來判斷收到的新版本是不是自己造成的) */
  private localPending = 0
  private localDoneAt = 0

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
      const changes = diffScenes(prev, script)
      if (changes.length) {
        const flash = { ...this.state.sceneFlash }
        for (const c of changes) flash[sceneKey(c.checkpoint, c.step, c.scene)] = now
        for (const k of Object.keys(flash)) if (now - flash[k] > 60000) delete flash[k]
        patch.sceneChanges = [{ at: now, version, source, changes }, ...this.state.sceneChanges].slice(0, 30)
        patch.sceneFlash = flash
        // MCP 改了場景:左邊自動切到「場景」頁籤
        if (source === 'mcp') this.openScenesTab()
      }
    }
    this.set(patch)
  }

  /** 依步驟內容把舊索引對應到新腳本(取內容相同且離舊索引最近的);找不到內容就沿用索引,越界回 null */
  private remapStep(prev: StageScript | null, script: StageScript, idx: number): number | null {
    const old = prev?.steps[idx]
    if (old !== undefined) {
      const key = JSON.stringify(old)
      let best = -1
      script.steps.forEach((st, i) => {
        if (JSON.stringify(st) === key && (best < 0 || Math.abs(i - idx) < Math.abs(best - idx))) best = i
      })
      if (best >= 0) return best
    }
    return idx < script.steps.length ? idx : null
  }

  /** 重設成初始狀態(離開再進編輯器時用);保留訂閱者與播放器綁定 */
  reset(): void {
    this.state = INITIAL
    this.undoStack = []
    this.redoStack = []
    this.localPending = 0
    this.localDoneAt = 0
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
    this.set({ selection: { ...this.state.selection, ...sel } })
  }
  setPxPerSec(v: number): void {
    this.set({ pxPerSec: Math.min(400, Math.max(8, v)) })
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
      await commitScript(draft)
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
      this.undoStack.push(base)
      if (this.undoStack.length > 100) this.undoStack.shift()
      this.redoStack = []
    }
    this.set({ saveError: null, canUndo: this.undoStack.length > 0, canRedo: false })
    return true
  }
  undo(): Promise<void> {
    return this.enqueue(async () => {
      const prev = this.undoStack.pop()
      const cur = this.latest ?? this.state.script
      if (!prev || !cur) return
      if (await this.runEdit((d) => Object.assign(d, prev, { steps: prev.steps, cast: prev.cast }), { record: false })) this.redoStack.push(cur)
      else this.undoStack.push(prev)
      this.set({ canUndo: this.undoStack.length > 0, canRedo: this.redoStack.length > 0 })
    })
  }
  redo(): Promise<void> {
    return this.enqueue(async () => {
      const next = this.redoStack.pop()
      const cur = this.latest ?? this.state.script
      if (!next || !cur) return
      if (await this.runEdit((d) => Object.assign(d, next, { steps: next.steps, cast: next.cast }), { record: false })) this.undoStack.push(cur)
      else this.redoStack.push(next)
      this.set({ canUndo: this.undoStack.length > 0, canRedo: this.redoStack.length > 0 })
    })
  }
  insertStep(index: number, step: Step): Promise<boolean> {
    return this.edit((d) => void d.steps.splice(Math.min(Math.max(index, 0), d.steps.length), 0, step as never))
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

export const editorStore = new EditorStore()

/** 讀 store 的一小塊狀態;selector 要回傳穩定的參照(直接取欄位即可) */
export function useEditor<T>(selector: (s: EditorState) => T): T {
  return useSyncExternalStore(editorStore.subscribe, () => selector(editorStore.get()))
}
