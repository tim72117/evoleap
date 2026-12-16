// 舊網址轉址表(redirects.json)的前端解讀;伺服器讀同一份檔案(server/cmd/server/redirects.go,scripts/seo.mjs 複製到 dist)。
// 要加或改舊網址只改 redirects.json。kind:
//   - exact:整個路徑相同(優先於 prefix);/courses/<課程>/<課號> 形式的,那個網址現在有課時不轉
//   - prefix:from/ 底下的網址,其餘部分接到 to 後面(dropRest 時捨棄)
//   - gone:from 與底下的網址已經刪除(伺服器回 410)
//   - hash:只有瀏覽器端看得到的錨點
// to 不可以再命中任何規則(不轉兩次);redirects.test.ts 檢查。
// 檔案是 { asOf, rules }:asOf 是表裡的課號最後一次對照線上課程地圖的日期(伺服器用)。
import { safeDecodeURIComponent } from '../site/safeDecode'
import table from './redirects.json'

export type RedirectRule = {
  kind: string
  from: string
  to?: string
  status?: number
  hash?: string
  /** 只轉中文網址(/en 底下的同一路徑是自己的頁) */
  zhOnly?: boolean
  dropRest?: boolean
}

export const REDIRECT_RULES: RedirectRule[] = table.rules
export const REDIRECT_AS_OF: string = table.asOf

const under = (path: string, from: string) => path.startsWith(`${from}/`)

/** 只看路徑的規則(exact、prefix);回傳的網址可帶 #錨點 */
function targetOf(path: string): string | undefined {
  const exact = REDIRECT_RULES.find((r) => r.kind === 'exact' && r.from === path)
  if (exact) return exact.to
  const prefix = REDIRECT_RULES.find((r) => r.kind === 'prefix' && under(path, r.from))
  return prefix && (prefix.dropRest ? prefix.to : prefix.to + path.slice(prefix.from.length))
}

const split = (url: string) => {
  const i = url.indexOf('#')
  return i < 0 ? { pathname: url, hash: '' } : { pathname: url.slice(0, i), hash: url.slice(i) }
}

/** 舊網址要換成的路徑與錨點(路徑不含 /en);不用轉回 undefined。查詢字串由呼叫端保留 */
export function resolveRedirect(pathname: string, hash = ''): { pathname: string; hash: string } | undefined {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  const to = targetOf(path)
  const hit = to === undefined ? undefined : split(to)
  const next = { pathname: hit?.pathname ?? path, hash: hit?.hash || hash }
  const anchor = safeDecodeURIComponent(next.hash)
  const byHash = REDIRECT_RULES.find((r) => r.kind === 'hash' && r.from === next.pathname && r.hash === anchor)
  if (byHash) return split(byHash.to!)
  return hit && next
}
