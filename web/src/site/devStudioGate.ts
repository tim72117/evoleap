// dev server 的研發基地權限判斷(vite.config.ts 的 devStudioGate 外掛使用)。
// 正式環境由 Go server 檢查(server/cmd/server/static.go);dev server 直接提供原始碼,所以要連內部模組一起擋。
import { isInternalPath } from './internalPaths'

// 比對前一律轉小寫(macOS 檔案系統與 dev server 的掛載路徑都不分大小寫);原始碼路徑不錨定開頭,/@fs/<絕對路徑> 也要擋到
const INTERNAL_SOURCE = /\/src\/studio\/(?!interactive\/)|\/src\/seo\/internalpages|\/src\/content\/live\/(lab|promo)\/|\/assets\/internal\/|^\/__studio\//

/** 解開百分比編碼、收掉多餘的斜線與 . ..(dev server 找檔案時會做這些,只比對原字串擋不住) */
function normalizePath(pathname: string): string {
  let decoded = pathname
  try {
    decoded = decodeURIComponent(pathname)
  } catch {
    /* 壞掉的編碼照原字串比對 */
  }
  const parts: string[] = []
  for (const part of decoded.split('/')) {
    if (part === '..') parts.pop()
    else if (part && part !== '.') parts.push(part)
  }
  return `/${parts.join('/')}${parts.length && decoded.endsWith('/') ? '/' : ''}`
}

/** 請求是內部頁面、內部檔案,或不需要檢查(null) */
export function gatedKind(pathname: string): 'page' | 'file' | null {
  // 原字串(掛載路由用它比對)和正規化後的路徑(找檔案用它)任一個是內部的就擋
  const paths = [pathname.toLowerCase(), normalizePath(pathname).toLowerCase()]
  if (paths.some((p) => INTERNAL_SOURCE.test(p))) return 'file'
  const internal = paths.find(isInternalPath)
  if (!internal) return null
  return /\.[^/]+$/.test(internal) ? 'file' : 'page'
}

/**
 * adminStatus 是 /api/admin/me 的 HTTP 狀態,連不上 Go server 時是 null。
 * - pass:放行
 * - login:未登入,導向登入頁
 * - shell:沒有權限的頁面,只給前端外殼;內部模組下載不到,畫面顯示找不到頁面
 * - block:沒有權限的檔案,回 404
 * 只有明確回 200 才放行,其他情況(含連不上)都擋下。
 */
export function devGateDecision(kind: 'page' | 'file', adminStatus: number | null): 'pass' | 'login' | 'shell' | 'block' {
  if (adminStatus === 200) return 'pass'
  if (kind === 'file') return 'block'
  return adminStatus === 401 ? 'login' : 'shell'
}
