// browser 演員的「區域」:腳本只寫一個演員名稱 browser,用 props.region 切換要開哪個區域,載入腳本時(loadScript)
// 一次改寫成實際的演員。下游(舞台、播放器、互動點、錄製)看到的永遠是具體演員名稱,所以 DOM 類別 A-<演員名>、
// 各演員的 kinds / targets / INTERFACE.md 都不變。
//
//   { "actor": "browser", "props": { "region": "tabs",     …env-tabs 的 props } }   → env-tabs(分頁環境:網頁/終端機/對話分頁)
//   { "actor": "browser", "props": { "region": "devtools", …devtools 的 props } }   → devtools(被檢視的網頁加開發者工具)
//   { "actor": "browser", "props": { "region": "console",  …ads-console 的 props } } → ads-console(Google Ads 後台頁,外面包瀏覽器視窗)
//   { "actor": "browser", "props": { "region": "page",     …browser 的 props } }    → browser(單純的網頁視窗)
//   { "actor": "browser", "props": { …沒寫 region } }                                → browser,完全照舊
//
// 改寫在 cast 與其他演員 props 裡內嵌的演員設定(phone-frame 等包覆演員的 props)都會處理。
// 舊名稱 env-tabs / ads-console 仍可直接寫,行為不變(別名);devtools 已經併入 browser(2026-12-20):
// 它的實作搬到 actors/browser/devtools/,腳本直接寫 { "actor": "devtools" } 會報錯,要寫 browser + region: "devtools"
// (actors/lazy.ts 只讓 ensureActors 載得到區域實作,演員展示頁不再列它)。
// check-script-interface.mjs 有一份同樣規則的實作(它是 mjs 不能 import 這裡),browserRegions.test.ts 檢查兩邊一致。

/** region 對應的實際演員 */
export const BROWSER_REGIONS = { page: 'browser', tabs: 'env-tabs', devtools: 'devtools', console: 'ads-console' } as const
export type BrowserRegion = keyof typeof BROWSER_REGIONS

/** 已經併入 browser 的演員名稱:腳本不能再直接寫,要改寫成 browser + region(對應的區域名稱) */
export const MERGED_INTO_BROWSER = { devtools: 'devtools' } as const

type Spec = { actor?: unknown; props?: unknown }
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** 一筆演員設定({ actor, props }):是 browser 且寫了 props.region 才改寫,其餘原樣回傳(同一個物件) */
export function resolveBrowserSpec<T extends Spec>(spec: T): T {
  if (typeof spec.actor === 'string' && spec.actor in MERGED_INTO_BROWSER) {
    const region = MERGED_INTO_BROWSER[spec.actor as keyof typeof MERGED_INTO_BROWSER]
    throw new Error(`演員「${spec.actor}」已經併入 browser:請改寫成 { "actor": "browser", "props": { "region": "${region}", …原本的 props } }`)
  }
  if (spec.actor !== 'browser' || !isObject(spec.props) || !('region' in spec.props)) return spec
  const { region, ...rest } = spec.props
  if (typeof region !== 'string' || !(region in BROWSER_REGIONS)) {
    throw new Error(`browser 的 region 只能是 ${Object.keys(BROWSER_REGIONS).join('、')}(目前是 ${JSON.stringify(region)})`)
  }
  return { ...spec, actor: BROWSER_REGIONS[region as BrowserRegion], props: rest }
}

/** 整份腳本(或任何一段 JSON)裡所有 browser + region 的演員設定改寫成實際演員;沒有用到 region 的腳本原樣回傳(同一個物件) */
export function resolveBrowserScript<S>(script: S): S {
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) {
      let out: unknown[] | null = null
      v.forEach((x, i) => {
        const r = walk(x)
        if (r !== x) (out ??= [...v])[i] = r
      })
      return out ?? v
    }
    if (!isObject(v)) return v
    let out: Record<string, unknown> | null = null
    for (const [k, x] of Object.entries(v)) {
      const r = walk(x)
      if (r !== x) (out ??= { ...v })[k] = r
    }
    const here = out ?? v
    return resolveBrowserSpec(here)
  }
  return walk(script) as S
}
