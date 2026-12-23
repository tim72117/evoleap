// 共通的「AI 對話框」(所有課程的演員共用,見 README「AI 對話框」):
// 播放器控制列(頁面放的)有個 AI 圖示,按下後這個對話膠囊從演員畫面下方彈出;對話是模擬的(不能打字),
// 點膠囊往上出現選單,選一句「對 AI 說的話」,之後由演員照固定流程處理,最後 reply() 回一句話說明做了什麼。
// 演員只負責:給選項(ask)、選了之後做什麼(onAsk)。開關、選單、回覆計時、事件、收合延遲都在這裡。
// 頁面(InteractiveScenePage)靠 `.ai-dock` 判斷有沒有對話框,用 window 事件開關與同步狀態:
//   'course-ai-toggle'(頁面 → 對話框,切換開關)、'course-ai-state'(對話框 → 頁面,detail 是 open)。
import { messages } from '../i18n/current'
import './aiDock.css'

export type AiAsk = { id: string; say: string }

export type AiCtl = {
  /** 回一句話(選單位置顯示,幾秒後自己收起),AI 這一輪就結束 */
  reply: (text: string) => void
  /** 不在對話框回話(結果演在別的地方):把對話框收起來,這一輪照樣還沒結束,直到呼叫 done */
  close: () => void
  /** AI 這一輪結束(配 close) */
  done: () => void
  /** 等一下再做(畫面已離開就不做) */
  later: (ms: number, fn: () => void) => void
}

type Opts = {
  /** 膠囊左邊的圖示(svg 字串) */
  icon: string
  /** 選項。給函式時每次打開選單都重算:只列出目前情境相關的;空清單顯示 emptyText */
  ask: readonly AiAsk[] | (() => readonly AiAsk[])
  emptyText?: string
  /** 膠囊沒展開選單時的字 */
  placeholder?: string
  /** 選好之後,選單收合 COLLAPSE_MS 才呼叫(先收好再動畫面,學員才看得出是 AI 做的) */
  onAsk: (ask: AiAsk, ctl: AiCtl) => void
}

export const COLLAPSE_MS = 450
const REPLY_MS = 7000

export function mountAiDock(host: HTMLElement, opts: Opts): HTMLElement {
  const el = document.createElement('div')
  el.className = 'ai-dock'
  el.dataset.open = 'false'
  el.dataset.menu = 'false'
  el.innerHTML = `<div class="ai-menu" role="menu"></div>
    <div class="ai-pill">
      <span class="ai-mark">${opts.icon}</span>
      <button type="button" class="ai-field" aria-haspopup="menu" aria-expanded="false"></button>
    </div>`
  host.append(el)
  const field = el.querySelector<HTMLButtonElement>('.ai-field')!
  const menu = el.querySelector<HTMLElement>('.ai-menu')!
  menu.setAttribute('aria-label', messages().player.aiMenuLabel)
  const placeholder = opts.placeholder ?? messages().player.aiPlaceholder
  field.textContent = placeholder
  let replyTimer = 0
  let busy = false
  /** 忙不忙也寫在元素上:帶著做的課要等 AI 做完才自動接著播 */
  const setBusy = (on: boolean): void => {
    busy = on
    el.dataset.busy = String(on)
  }
  /** 打開對話框前的焦點:按 Esc 收起時還回去 */
  let opener: HTMLElement | null = null
  /** 中止過幾次:中止後,先前排好的動作都不再做 */
  let epoch = 0
  const BUSY_TEXT = messages().player.aiBusy
  const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

  const setMenu = (open: boolean): void => {
    el.dataset.menu = String(open)
    field.setAttribute('aria-expanded', String(open))
  }
  const setOpen = (open: boolean): void => {
    if (open && el.dataset.open !== 'true') opener = document.activeElement as HTMLElement | null
    el.dataset.open = String(open)
    if (!open) setMenu(false)
    window.dispatchEvent(new CustomEvent('course-ai-state', { detail: open }))
  }
  const showMenu = (): void => {
    window.clearTimeout(replyTimer)
    if (busy) {
      menu.className = 'ai-menu ai-reply'
      menu.setAttribute('role', 'status')
      menu.textContent = BUSY_TEXT
      return setMenu(true)
    }
    field.textContent = placeholder
    menu.className = 'ai-menu'
    menu.setAttribute('role', 'menu')
    const list = typeof opts.ask === 'function' ? opts.ask() : opts.ask
    if (!list.length) {
      menu.className = 'ai-menu ai-reply'
      menu.setAttribute('role', 'status')
      menu.textContent = opts.emptyText ?? messages().player.aiEmpty
      return setMenu(true)
    }
    menu.innerHTML = list.map((a) => `<button type="button" role="menuitem" data-ask="${esc(a.id)}">${esc(a.say)}</button>`).join('')
    setMenu(true)
  }
  const reply = (text: string): void => {
    menu.className = 'ai-menu ai-reply'
    menu.setAttribute('role', 'status')
    menu.textContent = text
    setMenu(true)
    setBusy(false)
    window.clearTimeout(replyTimer)
    replyTimer = window.setTimeout(() => {
      if (el.isConnected) setOpen(false)
    }, REPLY_MS)
  }
  const later = (ms: number, fn: () => void): void => {
    const at = epoch
    window.setTimeout(() => {
      if (el.isConnected && at === epoch) fn()
    }, ms)
  }

  const done = (): void => {
    setBusy(false)
    if (el.dataset.menu === 'true') showMenu()
  }

  const toggle = (): void => {
    if (!el.isConnected) return window.removeEventListener('course-ai-toggle', toggle)
    if (el.dataset.open === 'true') return setOpen(false)
    setOpen(true)
    showMenu()
  }
  window.addEventListener('course-ai-toggle', toggle)
  // 播放器往回拖或接著播:這一輪還沒做完的就不做了
  const cancel = (): void => {
    if (!el.isConnected) return window.removeEventListener('course-ai-cancel', cancel)
    if (!busy) return
    epoch++
    setBusy(false)
    field.textContent = placeholder
    setOpen(false)
  }
  window.addEventListener('course-ai-cancel', cancel)

  field.addEventListener('click', (e) => {
    e.stopPropagation()
    if (el.dataset.menu === 'true') setMenu(false)
    else showMenu()
  })
  el.addEventListener('click', (e) => e.stopPropagation())
  el.addEventListener('keydown', (e) => {
    e.stopPropagation()
    if (e.key === 'Escape') {
      setOpen(false)
      if (opener?.isConnected) opener.focus()
    }
  })
  menu.addEventListener('click', (e) => {
    const pick = (e.target as Element).closest<HTMLElement>('[data-ask]')
    const all = typeof opts.ask === 'function' ? opts.ask() : opts.ask
    const ask = pick && all.find((a) => a.id === pick.dataset.ask)
    if (!ask || busy) return
    setBusy(true)
    setMenu(false) // 選了之後選單先收合,AI 的回覆好了再展開
    field.textContent = ask.say
    later(COLLAPSE_MS, () => opts.onAsk(ask, { reply, later, close: () => setOpen(false), done }))
  })
  return el
}
