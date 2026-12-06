// 演員 workspace:專案資料夾的練習面板 = 左邊是 AI 助手(claude-desktop),右邊是 Finder(演員 finder 嵌在裡面)。
// 學員從播放列的 AI 圖示選一句話請 AI 做事,AI 的回覆與動作(建立、改名、移動、刪除…)演在 Finder 裡;也可以自己點 Finder 的資料夾瀏覽。
//
// props:
//   tree、open、title        同 finder(open 是一開始打開的資料夾)
//   play                     true:可以操作時是練習面板(沒有就只是演示)
//   assistant                { "title", "folder", "model", "sessions" }(要 play):AI 助手分頁;folder 是它的「工作目錄」,顯示在對話標題旁
//   asks                     課程自己的 AI 選項:[{ id, say, turns: [{ chat } | { do: finder 的動作 }], when, repeat }](固定流程,不是真的 AI)
//                            when 的條件:exists:<路徑>、!exists:<路徑>(路徑從最上層寫起,例如 exists:Documents/practice/bakery/index.html)、cwd:<路徑>、asked:<代號或那句話>
//
// 動作:finder 的全部動作(open、mkdir、create、delete、rename、select、drag、drop、highlight,路徑可以用 "/" 開頭從最上層算),加上
//   { "pane": "ai" | "screen" }   切分頁(AI 助手、檔案)
//   { "chat": { "user": "…" } }   AI 助手的對話多一段(claude-desktop 的 user、say、tool);"chat": "clear" 清空
// 目標:window、ai、files、path、file:<名稱>(同 finder)
import { askRelevant as relevantAsk, mountAsks, SPARK, type AiAsk } from '../../aiAsks'
import { chatKind, chatMs, mountAiPane, type Assistant } from '../../aiPane'
import { kit } from '../../kit'
import { defineActor, type ActorFrame, type ActorView } from '../../types'
import type { ClaudeStep } from '../claude-desktop/actor'
import finder, { type FinderProps, type FinderState, type FinderTree } from '../finder/actor'
import './actor.css'

type Pane = 'ai' | 'screen'
const FINDER_KINDS = ['open', 'mkdir', 'create', 'delete', 'rename', 'select', 'drag', 'drop', 'highlight'] as const
const KINDS = [...FINDER_KINDS, 'pane', 'chat'] as const
type Kind = (typeof KINDS)[number]

export type WorkspaceAsk = AiAsk<Record<string, unknown>>
export interface WorkspaceProps extends FinderProps {
  play?: boolean
  assistant?: Assistant
  asks?: WorkspaceAsk[]
}
export interface WorkspaceState {
  fs: FinderState
  play: boolean
  assistant: boolean
  pane: Pane
  paneSeq: number
  chat: ClaudeStep[]
}
type Step = Record<string, unknown> & { pane?: Pane; chat?: ClaudeStep | 'clear' }

const isDir = (n: unknown): n is FinderTree => n !== null && typeof n === 'object'
const nodeAt = (tree: FinderTree, path: string): unknown => {
  let n: unknown = tree
  for (const s of path.split('/').filter(Boolean)) {
    if (!isDir(n) || !Object.prototype.hasOwnProperty.call(n, s)) return undefined
    n = n[s]
  }
  return n
}

/** workspace 的 when 條件 */
function cond(w: string, st: WorkspaceState): boolean | undefined {
  const not = w.startsWith('!')
  const body = not ? w.slice(1) : w
  if (body.startsWith('exists:')) return (nodeAt(st.fs.tree, body.slice(7)) !== undefined) !== not
  if (body.startsWith('cwd:')) return (st.fs.cwd === body.slice(4).replace(/^\/+|\/+$/g, '')) !== not
  return undefined
}
export const askRelevant = (ask: WorkspaceAsk, st: WorkspaceState, all: readonly WorkspaceAsk[] = []): boolean => relevantAsk(ask, st, all, cond, 'workspace ')

const kindOf = (step: Step): Kind | undefined => KINDS.find((k) => k in step)

const actor = defineActor<Kind, Step, WorkspaceProps, WorkspaceState, string>({
  name: 'workspace',
  kinds: KINDS,
  page: true,
  selfPress: true,

  // 開資料夾、選取、切分頁只是看,不停影片;建立、改名、刪除、對話才停
  interrupts(step) {
    const kind = kindOf(step)
    return !(kind && ['open', 'select', 'drag', 'highlight', 'pane'].includes(kind))
  },

  init(props) {
    const fs = finder.init!({ tree: props.tree, open: props.open, title: props.title })
    const st: WorkspaceState = { fs, play: !!props.play, assistant: !!(props.assistant && props.play), pane: 'screen', paneSeq: 0, chat: [] }
    if (props.assistant && !props.play) throw new Error('workspace 的 props.assistant 要同時寫 play')
    for (const a of props.asks ?? []) {
      if (!a?.say || !Array.isArray(a.turns) || !a.turns.length) throw new Error('workspace 的 props.asks 每一項要有 say 和 turns')
      askRelevant(a, st, [])
    }
    if (props.asks && !props.assistant) throw new Error('workspace 的 props.asks 要同時寫 assistant')
    return st
  },

  apply(st, kind, step) {
    const v = step[kind]
    if (kind === 'pane') {
      if (v !== 'ai' && v !== 'screen') throw new Error('pane 要是 ai 或 screen')
      if (v === 'ai' && !st.assistant) throw new Error('pane "ai" 要有 AI 助手分頁:props 要寫 play、assistant')
      return { ...st, pane: v, paneSeq: st.paneSeq + 1 }
    }
    if (kind === 'chat') {
      if (!st.assistant) throw new Error('chat 要有 AI 助手分頁:props 要寫 play、assistant')
      if (v === 'clear') return { ...st, chat: [] }
      if (!v || typeof v !== 'object' || !chatKind(v as ClaudeStep)) throw new Error('chat 要給一個 claude-desktop 的步驟:user、say 或 tool')
      return { ...st, chat: [...st.chat, v as ClaudeStep] }
    }
    return { ...st, fs: finder.apply!(st.fs, kind, step as never) }
  },

  duration(kind, step, props, prev) {
    if (kind === 'chat') return step.chat && step.chat !== 'clear' ? chatMs(step.chat) : 0
    if (kind === 'pane') return 0
    // 練習面板:點了馬上有反應(動畫縮短);演示照 finder 的節奏
    const d = finder.duration(kind, step as never, props, prev?.fs)
    return props.play ? Math.min(d, 700) : d
  },
  autoFocus: () => undefined,
  cursor(kind, step, prev) {
    if (prev?.play || kind === 'pane' || kind === 'chat') return null
    return finder.cursor!(kind, step as never, prev?.fs)
  },

  mount(root, props) {
    root.classList.add('A-workspace')
    const playing = !!props.play && !!root.closest('[data-pressable]')
    root.classList.toggle('is-play', playing)
    const assistant = playing ? props.assistant : undefined
    root.innerHTML = `<div class="ws-frame" data-pane="screen">${
      assistant
        ? '<div class="ws-views" role="tablist" aria-label="切換 AI 助手或檔案"><button type="button" role="tab" data-t="ws:pane:ai" aria-selected="false">AI 助手</button><button type="button" role="tab" data-t="ws:pane:screen" aria-selected="true">檔案</button></div>'
        : ''
    }<div class="ws-body">${assistant ? '<div class="ws-ai" role="tabpanel" aria-label="AI 助手"><div class="ws-ai-host"></div></div>' : ''}<div class="ws-fs" role="tabpanel" aria-label="檔案"><div class="ws-path" data-name="path"></div><div class="ws-fs-host"></div></div></div>${playing ? '<i class="ws-send" hidden></i>' : ''}</div>`
    const q = <E extends Element = HTMLElement>(s: string): E => root.querySelector(s) as unknown as E
    const frameEl = q('.ws-frame')
    const fsHost = q('.ws-fs-host')
    const pathEl = q('.ws-path')
    const fsView = finder.mount(fsHost, { tree: props.tree, open: props.open, title: props.title })
    // 路徑列放進 Finder 視窗的最下面(像 macOS Finder 的「路徑列」),不浮在視窗外
    q('.ws-fs-host .fd-window')?.append(pathEl)
    const chatView = assistant ? mountAiPane(q('.ws-ai-host'), assistant, !!props.asks) : null
    let latest: WorkspaceState | null = null
    let lastSeq = 0
    const setPane = (pane: Pane): void => {
      frameEl.dataset.pane = pane
      for (const b of root.querySelectorAll<HTMLElement>('.ws-views button')) b.setAttribute('aria-selected', String(b.dataset.t === `ws:pane:${pane}`))
    }
    if (playing) {
      const send = q('.ws-send')
      const pressAs = (name: string): void => {
        send.dataset.t = name
        send.click()
        delete send.dataset.t
      }
      // Finder 的資料夾、檔案、上一層可以點(用代理元素走和按鈕一樣的點擊流程)
      fsHost.addEventListener('click', (e) => {
        const row = (e.target as Element).closest<HTMLElement>('.fd-row')
        if (!row || !row.dataset.path) return
        e.stopPropagation()
        pressAs(`ws:${row.classList.contains('is-dir') ? 'open' : 'select'}:/${row.dataset.path}`)
      })
      pathEl.addEventListener('click', (e) => {
        const crumb = (e.target as Element).closest<HTMLElement>('[data-path]')
        if (!crumb) return
        e.stopPropagation()
        pressAs(`ws:open:/${crumb.dataset.path}`)
      })
      if (props.asks)
        mountAsks<WorkspaceState>({
          frame: frameEl,
          icon: SPARK,
          asks: props.asks,
          state: () => latest,
          cond,
          press: (step) => pressAs(`ws:step:${JSON.stringify(step)}`),
          canDo: (st, step) => {
            try {
              const kind = kindOf(step as Step)
              if (!kind) return false
              actor.apply!(st, kind, step as Step)
              return true
            } catch {
              return false
            }
          },
        })
    }

    return {
      render(frame, ms) {
        const v = frame.view
        if (!v || !v.state) return
        latest = v.state
        const ev = v.ev
        const kind = ev?.kind as Kind | undefined
        const mine = !!kind && (FINDER_KINDS as readonly string[]).includes(kind)
        // finder 只看自己的動作;pane、chat 對它是「沒有動作」
        const inner: ActorView<FinderState> = { state: v.state.fs, prev: mine ? v.prev.fs : v.state.fs, ev: mine ? ev : null }
        fsView.render({ events: frame.events.filter((x) => (FINDER_KINDS as readonly string[]).includes(x.kind)), view: inner } as ActorFrame<FinderState>, ms)
        if (playing && (v.state.paneSeq !== lastSeq)) setPane(v.state.pane)
        lastSeq = v.state.paneSeq
        chatView?.(v.state.chat, kind === 'chat' ? ev!.p : 1, ms)
        // 路徑列:~ / Documents / practice / bakery,每一段可以點
        const parts = v.state.fs.cwd.split('/').filter(Boolean)
        const crumbs = [`<span class="ws-crumb" data-path=""><span class="fd-ico dir"></span>~</span>`].concat(parts.map((p, i) => `<span class="ws-crumb" data-path="${kit.esc(parts.slice(0, i + 1).join('/'))}"><span class="fd-ico dir"></span>${kit.esc(p)}</span>`))
        kit.setIf(pathEl, 'html', crumbs.join('<i>›</i>'))
      },
      press(name) {
        if (!playing || !latest || !name.startsWith('ws:')) return null
        const [, what, ...rest] = name.split(':')
        const arg = rest.join(':')
        const step: Step | null =
          what === 'step' ? (JSON.parse(arg) as Step) : what === 'pane' ? { pane: arg as Pane } : what === 'open' ? { open: arg } : what === 'select' ? { select: arg } : null
        const k = step && kindOf(step)
        if (!step || !k) return null
        try {
          actor.apply!(latest, k, step)
          return [step]
        } catch {
          return null
        }
      },
      target(name, view) {
        if (name === 'window') return root
        if (name === 'ai') return root.querySelector<HTMLElement>('.ws-ai')
        if (name === 'files') return root.querySelector<HTMLElement>('.ws-fs')
        if (name === 'path') return pathEl
        return fsView.target(name, view as never)
      },
    }
  },
})

/** 腳本和學員做過這些步驟之後的狀態(帶著做的課用) */
export const stateAfter = (props: Record<string, unknown>, steps: Record<string, unknown>[]): WorkspaceState =>
  steps.reduce<WorkspaceState>((st, s) => actor.apply!(st, kindOf(s as Step)!, s as Step), actor.init!(props as WorkspaceProps))

export default actor
