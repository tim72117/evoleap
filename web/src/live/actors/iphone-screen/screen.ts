// iphone-screen 與 mac-screen 共用的部分:桌布名單、App 圖示、Dock 整理、手機畫面的 markup(樣式在 screen.css,只寫這一份)。
import './screen.css'

export type Wallpaper = 'dawn' | 'meadow' | 'dusk' | 'ocean' | 'sand'
export type DockEntry = string | { app: string; running?: boolean }

export const WALLPAPERS: readonly Wallpaper[] = ['dawn', 'meadow', 'dusk', 'ocean', 'sand']
export const DEFAULT_DOCK: DockEntry[] = [{ app: 'finder', running: true }, 'browser', 'messages', 'notes', 'terminal', 'settings']
export const DEFAULT_TIME = '週三 9:41'

const g = (a: string, b: string): string => `linear-gradient(160deg,${a},${b})`
const svg = (inner: string): string => `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`
/** App:代號 → 顯示名稱、底色、線條圖樣(原創的簡單圖形) */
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

export const WIFI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3.5 9.5a12.5 12.5 0 0 1 17 0M6.5 12.8a8.2 8.2 0 0 1 11 0M9.4 16a4 4 0 0 1 5.2 0"/><circle cx="12" cy="19" r="1" fill="currentColor" stroke="none"/></svg>'
export const BATTERY = '<svg viewBox="0 0 28 24" fill="none" aria-hidden="true"><rect x="2" y="7" width="21" height="10" rx="3" stroke="currentColor" stroke-width="1.6" opacity=".6"/><rect x="4" y="9" width="14" height="6" rx="1.6" fill="currentColor"/><path d="M25 10.5v3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" opacity=".6"/></svg>'

/** 手機畫面的主畫面 App(不含 Dock 與垃圾桶) */
const PHONE_APPS = ['messages', 'notes', 'mail', 'browser', 'code', 'terminal', 'settings', 'finder']
/** 手機狀態列只留時鐘(「週三 9:41」→「9:41」) */
export const clockOf = (t: string): string => /\d{1,2}:\d{2}/.exec(t)?.[0] ?? t

/** 把 props.dock 整理成一致的清單(驗證代號);who 是丟錯時的演員名稱 */
export function dockOf(props: { dock?: DockEntry[] }, who: string): { app: string; running: boolean }[] {
  const list = (props.dock ?? DEFAULT_DOCK).map((e) => (typeof e === 'string' ? { app: e, running: false } : { app: e?.app, running: !!e?.running }))
  for (const e of list) if (typeof e.app !== 'string' || !Object.hasOwn(APPS, e.app)) throw new Error(`${who}:dock 沒有這個 App「${String(e.app)}」,可用:${Object.keys(APPS).join('、')}`)
  return list
}

/** App 圖示格與底部 Dock(取 dock 前 max 個,不含垃圾桶);iphone-screen、mac-screen 窄畫面、ipad-screen 共用 */
export const appsHtml = (dock: { app: string }[], max: number): string =>
  `<div class="ms-pgrid">${PHONE_APPS.map((a) => `<div class="ms-papp"><i style="background:${APPS[a].bg}">${APPS[a].glyph}</i><span>${APPS[a].label}</span></div>`).join('')}</div>` +
  `<div class="ms-pdock">${dock.filter((e) => e.app !== 'trash').slice(0, max).map((e) => `<i style="background:${APPS[e.app].bg}">${APPS[e.app].glyph}</i>`).join('')}</div>`

/** 手機畫面:狀態列、App 圖示格、底部 Dock(四個)、Home 指示條 */
export const phoneHtml = (dock: { app: string }[]): string =>
  `<div class="ms-phone" aria-hidden="true"><div class="ms-pstatus"><b class="ms-ptime"></b><span class="ms-pright"><svg viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="14" width="3" height="6" rx="1"/><rect x="8" y="11" width="3" height="9" rx="1"/><rect x="13" y="8" width="3" height="12" rx="1"/><rect x="18" y="5" width="3" height="15" rx="1"/></svg>${WIFI}${BATTERY}</span></div>` +
  `${appsHtml(dock, 4)}<span class="ms-phome"></span></div>`

/** 機身與桌布(放在 .ms-desk 開頭) */
export const BODY_HTML = '<div class="ms-body" aria-hidden="true"></div>'
export const ART_HTML = '<div class="ms-art" aria-hidden="true"><i class="ms-blob b1"></i><i class="ms-blob b2"></i><i class="ms-blob b3"></i><i class="ms-hill"></i></div>'
