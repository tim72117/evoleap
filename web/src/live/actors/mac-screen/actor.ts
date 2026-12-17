// 演員 mac-screen:擬真的 macOS 桌面畫面(選單列、桌布、Dock、桌面上的檔案圖示),沒有視窗。
// ai-float 沒指定基底時預設用它;也可以當一般演員放在腳本裡,表示「學員的電腦桌面」。
// 全部用 CSS 與內嵌 SVG 畫,沒有圖檔,也沒有任何 Apple 的圖樣或桌布;沒有 CSS animation/transition,畫面只由狀態決定。
// 字級與尺寸全用 em,根字級由容器寬高(container query 單位)決定:寬畫面照 flat 安全區放大到 17px,手機縮到 11px;
// 容器 ≤ 640px 時整個畫面變成手機(狀態列、動態島、App 圖示格、底部 Dock、Home 指示條)。
//
// props(登場設定,只描述起始狀態):
//   appName    選單列的 App 名稱(粗體,預設 "Finder")
//   time       選單列右邊的時間文字(預設 "週三 9:41";固定字串,不讀真實時鐘,影片才能逐格重現)
//   wallpaper  桌布:dawn(預設,暖桃到玫瑰)| meadow(鼠尾草綠)| dusk(薰衣草到珊瑚)| ocean(淡藍青)| sand(米沙色)
//   dock       Dock 的 App,陣列;每項是代號字串,或 { "app": 代號, "running": true }。
//              代號:finder、browser、terminal、messages、notes、mail、code、settings、trash(trash 固定顯示在最右、分隔線之後,可不寫)
//              預設:finder(執行中)、browser、messages、notes、terminal、settings
//   desktop    桌面右上角的圖示(像 macOS 把檔案放在桌面),陣列 { "name": "專案", "kind": "folder" | "doc" | "disk" };預設沒有
//
// 動作:
//   { "app": "終端機" }          換選單列的 App 名稱(Dock 上同名的 App 會亮起執行中小點;約 0.3 秒)
//   { "clock": "週三 9:42" }     換選單列的時間文字
// 舞台的 show / hide 可以順便帶動作。
//
// 目標(腳本裡寫成「演員代號:目標」):window、menubar、dock、dock:<代號>、item:<桌面圖示名稱>
import { kit } from '../../kit'
import { defineActor, type ActorView, type CommonStepFields } from '../../types'
import './actor.css'

export type MacWallpaper = 'dawn' | 'meadow' | 'dusk' | 'ocean' | 'sand'
export type DockEntry = string | { app: string; running?: boolean }
export interface DesktopItem {
  name: string
  kind?: 'folder' | 'doc' | 'disk'
}
export interface MacScreenProps {
  appName?: string
  time?: string
  wallpaper?: MacWallpaper
  dock?: DockEntry[]
  desktop?: DesktopItem[]
}
export interface MacScreenState {
  appName: string
  time: string
}

const KINDS = ['app', 'clock'] as const
type Kind = (typeof KINDS)[number]
export type MacScreenStep = CommonStepFields & ({ app: string } | { clock: string })
type Target = 'window' | 'menubar' | 'dock' | `dock:${string}` | `item:${string}`

export const WALLPAPERS: readonly MacWallpaper[] = ['dawn', 'meadow', 'dusk', 'ocean', 'sand']
export const DEFAULT_DOCK: DockEntry[] = [{ app: 'finder', running: true }, 'browser', 'messages', 'notes', 'terminal', 'settings']
export const DEFAULT_TIME = '週三 9:41'

const g = (a: string, b: string): string => `linear-gradient(160deg,${a},${b})`
const svg = (inner: string): string => `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`
/** Dock 的 App:代號 → 顯示名稱、底色、線條圖樣(原創的簡單圖形) */
export const APPS: Record<string, { label: string; bg: string; glyph: string }> = {
  finder: { label: 'Finder', bg: g('#8ec5ff', '#3f7fe0'), glyph: svg('<path d="M4.5 8.2a1.8 1.8 0 0 1 1.8-1.8h3.4l1.8 2h6.2a1.8 1.8 0 0 1 1.8 1.8v6.6a1.8 1.8 0 0 1-1.8 1.8H6.3a1.8 1.8 0 0 1-1.8-1.8z"/>') },
  browser: { label: '瀏覽器', bg: g('#ffffff', '#e4e9f2'), glyph: svg('<circle cx="12" cy="12" r="7.6" stroke="#3f7fe0"/><path d="M12 4.4v15.2M4.4 12h15.2" stroke="#7fb2ff" stroke-width="1.3"/><path d="M15.6 8.4l-2 5.2-5.2 2 2-5.2z" stroke="#e8613c" fill="#e8613c"/>') },
  terminal: { label: '終端機', bg: g('#4a4f5a', '#23262e'), glyph: svg('<path d="M6.5 8.5l4 3.5-4 3.5M12.5 16h5"/>') },
  messages: { label: '訊息', bg: g('#7be08f', '#2fae55'), glyph: svg('<path d="M5 7.5A3.5 3.5 0 0 1 8.5 4h7A3.5 3.5 0 0 1 19 7.5v5a3.5 3.5 0 0 1-3.5 3.5H11l-4 3.5V16h-.5A1.5 1.5 0 0 1 5 14.5z" fill="#fff" stroke="none"/>') },
  notes: { label: '備忘錄', bg: g('#ffe98a', '#f2c22e'), glyph: svg('<path d="M8 8.5h8M8 12h8M8 15.5h5" stroke="#b98a0c"/>') },
  mail: { label: '郵件', bg: g('#9fd4ff', '#4a9be8'), glyph: svg('<rect x="4.5" y="6.5" width="15" height="11" rx="2"/><path d="M5 8l7 5.2L19 8"/>') },
  code: { label: '編輯器', bg: g('#6fb7ff', '#2a62c8'), glyph: svg('<path d="M9 8l-4 4 4 4M15 8l4 4-4 4M13.2 6.5l-2.4 11"/>') },
  settings: { label: '設定', bg: g('#c9ced8', '#8d94a3'), glyph: svg('<circle cx="12" cy="12" r="3"/><path d="M12 4.5v2.2M12 17.3v2.2M4.5 12h2.2M17.3 12h2.2M6.7 6.7l1.5 1.5M15.8 15.8l1.5 1.5M17.3 6.7l-1.5 1.5M8.2 15.8l-1.5 1.5"/>') },
  trash: { label: '垃圾桶', bg: g('rgba(255,255,255,.7)', 'rgba(210,216,228,.7)'), glyph: svg('<path d="M7 8h10l-.8 9.2a1.5 1.5 0 0 1-1.5 1.3H9.3a1.5 1.5 0 0 1-1.5-1.3zM6 8h12M10 8V6.5h4V8" stroke="#6b7384"/>') },
}

const APPLE = '<svg class="ms-apple" viewBox="0 0 24 24" aria-hidden="true"><path d="M12.2 7.1c-1.3-.9-3.8-1.2-5.3.9-1.6 2.3-.6 6.3 1.2 8.6.9 1.1 1.8 1.7 2.6 1.4.6-.3 1.1-.5 1.7-.5.6 0 1.1.2 1.7.5.8.3 1.7-.2 2.6-1.4.8-1 1.3-2.1 1.5-2.8-2.3-.9-2.8-4.2-.2-5.5-1.2-1.5-3.2-1.5-4.4-.8-.5.3-.9.5-1.4.6z" fill="currentColor"/><path d="M13.6 2.2c.1 1.4-.8 2.7-2.1 3.1-.1-1.4.8-2.7 2.1-3.1z" fill="currentColor"/></svg>'
const WIFI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3.5 9.5a12.5 12.5 0 0 1 17 0M6.5 12.8a8.2 8.2 0 0 1 11 0M9.4 16a4 4 0 0 1 5.2 0"/><circle cx="12" cy="19" r="1" fill="currentColor" stroke="none"/></svg>'
const BATTERY = '<svg viewBox="0 0 28 24" fill="none" aria-hidden="true"><rect x="2" y="7" width="21" height="10" rx="3" stroke="currentColor" stroke-width="1.6" opacity=".6"/><rect x="4" y="9" width="14" height="6" rx="1.6" fill="currentColor"/><path d="M25 10.5v3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" opacity=".6"/></svg>'
const CONTROL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="5.5" rx="2.75"/><circle cx="16.8" cy="7.75" r="1.5" fill="currentColor" stroke="none"/><rect x="3.5" y="13.5" width="17" height="5.5" rx="2.75"/><circle cx="7.2" cy="16.25" r="1.5" fill="currentColor" stroke="none"/></svg>'
const MENUS = ['檔案', '編輯', '顯示', '視窗', '說明']
/** 手機畫面的主畫面 App(不含 Dock 與垃圾桶) */
const PHONE_APPS = ['messages', 'notes', 'mail', 'browser', 'code', 'terminal', 'settings', 'finder']
/** 手機狀態列只留時鐘(「週三 9:41」→「9:41」) */
const clockOf = (t: string): string => /\d{1,2}:\d{2}/.exec(t)?.[0] ?? t

const fail = (m: string): never => {
  throw new Error(`mac-screen:${m}`)
}
const text = (v: unknown, what: string): string => (typeof v === 'string' && v.trim() ? v : fail(`${what}要寫非空的字串`))

/** 把 props.dock 整理成一致的清單(驗證代號) */
export function dockOf(props: MacScreenProps): { app: string; running: boolean }[] {
  const list = (props.dock ?? DEFAULT_DOCK).map((e) => (typeof e === 'string' ? { app: e, running: false } : { app: e?.app, running: !!e?.running }))
  for (const e of list) if (typeof e.app !== 'string' || !Object.hasOwn(APPS, e.app)) fail(`dock 沒有這個 App「${String(e.app)}」,可用:${Object.keys(APPS).join('、')}`)
  return list
}

const actor = defineActor<Kind, MacScreenStep, MacScreenProps, MacScreenState, Target>({
  name: 'mac-screen',
  kinds: KINDS,
  // 當基底時鋪滿 ai-float 的畫面,尺寸全用 em,不是固定舞台尺寸的演員
  page: true,
  init(props) {
    if (props.wallpaper !== undefined && !WALLPAPERS.includes(props.wallpaper)) fail(`wallpaper 要是 ${WALLPAPERS.join('、')} 其中之一`)
    if (props.dock !== undefined && !Array.isArray(props.dock)) fail('dock 要寫陣列')
    dockOf(props)
    for (const d of props.desktop ?? []) text((d as DesktopItem)?.name, 'desktop 每一項的 name')
    return { appName: text(props.appName ?? 'Finder', 'appName'), time: text(props.time ?? DEFAULT_TIME, 'time') }
  },
  apply(st, kind, step) {
    if (kind === 'app') return { ...st, appName: text((step as { app: unknown }).app, 'app') }
    if (kind === 'clock') return { ...st, time: text((step as { clock: unknown }).clock, 'clock') }
    return fail(`不會「${kind}」`)
  },
  duration: () => 300,
  autoFocus: () => undefined,

  mount(root, props) {
    root.classList.add('A-mac-screen')
    root.dataset.wallpaper = props.wallpaper ?? 'dawn'
    const dock = dockOf(props)
    const desktop = props.desktop ?? []
    const itemIcon = (k: DesktopItem['kind']): string =>
      k === 'doc' ? '<i class="ms-doc"></i>' : k === 'disk' ? '<i class="ms-disk"></i>' : '<i class="ms-folder"></i>'
    root.innerHTML =
      `<div class="ms-body" aria-hidden="true"></div><div class="ms-desk"><div class="ms-art" aria-hidden="true"><i class="ms-blob b1"></i><i class="ms-blob b2"></i><i class="ms-blob b3"></i><i class="ms-hill"></i></div>` +
      `<div class="ms-menubar"><span class="ms-logo">${APPLE}</span><b class="ms-app"></b>${MENUS.map((m) => `<span class="ms-menu">${m}</span>`).join('')}` +
      `<span class="ms-fill"></span><span class="ms-status">${WIFI}${BATTERY}${CONTROL}</span><span class="ms-time"></span></div>` +
      `<div class="ms-items">${desktop.map((d) => `<div class="ms-item" data-name="${kit.esc(d.name)}">${itemIcon(d.kind)}<span>${kit.esc(d.name)}</span></div>`).join('')}</div>` +
      `<div class="ms-dockbox"><div class="ms-dock">${dock
        .map((e) => `<div class="ms-dock-item" data-app="${e.app}" data-keep="${e.running ? 1 : 0}"><i style="background:${APPS[e.app].bg}">${APPS[e.app].glyph}</i><u></u></div>`)
        .join('')}${dock.some((e) => e.app === 'trash') ? '' : `<span class="ms-sep"></span><div class="ms-dock-item" data-app="trash" data-keep="0"><i style="background:${APPS.trash.bg}">${APPS.trash.glyph}</i><u></u></div>`}</div></div>` +
      // 手機大小時(容器 ≤ 640px)Mac 變成手機:狀態列、App 圖示格、底部 Dock(CSS 切換,桌機版的選單列與 Dock 隱藏)
      `<div class="ms-phone" aria-hidden="true"><div class="ms-pstatus"><b class="ms-ptime"></b><span class="ms-pright"><svg viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="14" width="3" height="6" rx="1"/><rect x="8" y="11" width="3" height="9" rx="1"/><rect x="13" y="8" width="3" height="12" rx="1"/><rect x="18" y="5" width="3" height="15" rx="1"/></svg>${WIFI}${BATTERY}</span></div>` +
      `<div class="ms-pgrid">${PHONE_APPS.map((a) => `<div class="ms-papp"><i style="background:${APPS[a].bg}">${APPS[a].glyph}</i><span>${APPS[a].label}</span></div>`).join('')}</div>` +
      `<div class="ms-pdock">${dock.filter((e) => e.app !== 'trash').slice(0, 4).map((e) => `<i style="background:${APPS[e.app].bg}">${APPS[e.app].glyph}</i>`).join('')}</div><span class="ms-phome"></span></div></div>`
    const appEl = root.querySelector<HTMLElement>('.ms-app')!
    const timeEl = root.querySelector<HTMLElement>('.ms-time')!
    const ptimeEl = root.querySelector<HTMLElement>('.ms-ptime')!
    const items = [...root.querySelectorAll<HTMLElement>('.ms-dock-item')]
    const start = actor.init!(props)

    return {
      render(frame) {
        const st = (frame.view as ActorView<MacScreenState> | null)?.state ?? start
        kit.setIf(appEl, 'text', st.appName)
        kit.setIf(timeEl, 'text', st.time)
        kit.setIf(ptimeEl, 'text', clockOf(st.time))
        for (const it of items) {
          const app = it.dataset.app!
          it.dataset.running = String(app !== 'trash' && (it.dataset.keep === '1' || APPS[app].label === st.appName))
        }
      },
      target(name) {
        if (name === 'window') return root.querySelector<HTMLElement>('.ms-desk')
        if (name === 'menubar') return root.querySelector<HTMLElement>('.ms-menubar')
        if (name === 'dock') return root.querySelector<HTMLElement>('.ms-dock')
        const d = /^dock:(.+)$/.exec(name)
        if (d) return items.find((i) => i.dataset.app === d[1]) ?? null
        const m = /^item:(.+)$/.exec(name)
        return m ? [...root.querySelectorAll<HTMLElement>('.ms-item')].find((i) => i.dataset.name === m[1]) ?? null : null
      },
    }
  },
})

export default actor

// 開發時引擎的程式一改就整頁重新載入(同其他演員)。
if (import.meta.hot) import.meta.hot.accept(() => location.reload())
