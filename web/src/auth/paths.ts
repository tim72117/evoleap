// 登入相關路徑工具。獨立成檔,避免 UserMenu(會被 SiteLayout 引用)經由 routes.tsx 間接引入 LoginPage 造成循環引用。

export const LOGIN_PATH = '/login'
/** evoleap CLI 的登入核准頁(evoleap login --web 會打開這裡) */
export const CLI_AUTH_PATH = '/login/cli'
/** AI 工具(遠端 MCP)的授權同意頁;伺服器的 OAuth metadata 指到這裡(server/internal/api/oauth.go) */
export const MCP_CONNECT_PATH = '/connect/mcp'
/** Git 練習場(gitPractice/) */
export const GIT_PRACTICE_PATH = '/practice/git'

/** 只接受站內路徑(以 '/' 開頭、不是 '//' 或 '/\'),否則回首頁 */
export function safeNextPath(next: string | null | undefined): string {
  // 控制字元(tab、換行)會被瀏覽器解析網址時拿掉,「/<tab>/evil.com」就變成「//evil.com」,一律不收
  if (!next || !next.startsWith('/') || /[\u0000-\u001f\u007f]/.test(next)) return '/'
  // 照瀏覽器的規則解析一次:「\」當成「/」、「..」收掉之後仍要是本站、且路徑不是「//」開頭
  const base = 'https://site.invalid'
  const url = new URL(next, base)
  if (url.origin !== base || url.pathname.startsWith('//')) return '/'
  return next
}

/** 登入頁連結;nextPath 為登入後要回到的站內路徑 */
export function loginHref(nextPath?: string): string {
  // 登入頁本身不當成登入後要回去的地方(免得繞圈);CLI 的核准頁要先登入才能核准,登入後要回到它
  if (!nextPath || nextPath === '/' || nextPath === LOGIN_PATH || nextPath.startsWith(`${LOGIN_PATH}?`)) return LOGIN_PATH
  return `${LOGIN_PATH}?next=${encodeURIComponent(safeNextPath(nextPath))}`
}
