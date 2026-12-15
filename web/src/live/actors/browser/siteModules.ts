// 遠端網頁模組(試作):示範網頁(site/<版本>/index.tsx)另外編成獨立的 ES module(npm run site:module),
// 演出前照清單動態載入,換內容不用重建網站。沒有清單、抓不到、不相容時,一律退回打包內建的版本。
//
// 清單一個模組版本一筆(name、version、url、apiVersion),同名的越後面越新;腳本只引用名稱,
// 要釘版本就在腳本最外層寫 "modules": { "名稱": "版本" },沒寫用最新的相容版本。

/** 模組格式的版本:匯出的欄位或意義改了、舊播放器讀不了時加一 */
export const API_VERSION = 1

/** 清單和模組都只能放在自己來源的這個資料夾底下 */
export const MODULE_DIR = '/local/site-modules/'

export interface ModuleEntry {
  name: string
  version: string
  url: string
  apiVersion: number
}

/** 模組匯出的內容:已經算成 HTML 字串,不依賴 React */
export interface RemoteSite {
  title: string
  html: string
  css: string
  js: string
}

export interface Loader {
  /** 網站自己的來源,例如 http://localhost:5190 */
  origin: string
  fetchJson: (url: string) => Promise<unknown>
  importModule: (url: string) => Promise<unknown>
}

/** 清單裡的網址要在自己來源的 MODULE_DIR 底下;不合格回 null */
export function allowedUrl(url: string, origin: string): string | null {
  try {
    const u = new URL(url, origin)
    return u.origin === origin && u.pathname.startsWith(MODULE_DIR) && u.pathname.endsWith('.js') && !u.search && !u.hash ? u.href : null
  } catch {
    return null
  }
}

/** 挑出要用的那一筆:有釘版本就只認那一版,否則同名裡最後一筆相容的 */
export function pickModule(manifest: unknown, name: string, pin?: string): ModuleEntry | null {
  const list = (manifest as { modules?: unknown } | null)?.modules
  if (!Array.isArray(list)) return null
  const match = (e: Partial<ModuleEntry> | null): e is ModuleEntry =>
    !!e && e.name === name && e.apiVersion === API_VERSION && typeof e.url === 'string' && typeof e.version === 'string' && (pin === undefined || e.version === pin)
  return (list as ModuleEntry[]).filter(match).at(-1) ?? null
}

/** 載入清單裡有的那些網頁;回傳「名稱 → 內容與網址」,沒回傳的呼叫端用內建版。不會丟出錯誤 */
export async function loadRemoteSites(names: string[], pins: Record<string, string>, loader: Loader): Promise<Map<string, RemoteSite & { url: string }>> {
  const out = new Map<string, RemoteSite & { url: string }>()
  if (!names.length) return out
  let manifest: unknown
  try {
    manifest = await loader.fetchJson(new URL(`${MODULE_DIR}manifest.json`, loader.origin).href)
  } catch {
    return out // 沒有清單是正常情況
  }
  await Promise.all(
    names.map(async (name) => {
      const entry = pickModule(manifest, name, pins[name])
      if (!entry) return
      const url = allowedUrl(entry.url, loader.origin)
      if (!url) return void console.warn(`網頁模組「${name}」的網址不在允許範圍,改用內建版:${entry.url}`)
      try {
        const m = (await loader.importModule(url)) as Partial<RemoteSite> & { apiVersion?: unknown; name?: unknown }
        const { title, html, css, js } = m
        if (m.apiVersion !== API_VERSION || m.name !== name || typeof title !== 'string' || typeof html !== 'string' || !html || typeof css !== 'string' || typeof js !== 'string') {
          throw new Error('模組內容不相容')
        }
        out.set(name, { title, html, css, js, url })
      } catch (e) {
        console.warn(`網頁模組「${name}」載入失敗,改用內建版`, e)
      }
    }),
  )
  return out
}

/** 瀏覽器用的 loader。目前只有開發模式會用(正式站沒有清單,不多發請求);其他環境回 null */
export function browserLoader(): Loader | null {
  if (!import.meta.env.DEV || typeof location === 'undefined') return null
  const within = <T>(p: Promise<T>): Promise<T> => Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(new Error('逾時')), 3000))])
  return {
    origin: location.origin,
    fetchJson: (url) => within(fetch(url, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))),
    // 網址是完整的(不是 / 開頭),dev server 不會替它加 ?import,public/ 裡的檔案才讀得到
    importModule: (url) => within(import(/* @vite-ignore */ url)),
  }
}
