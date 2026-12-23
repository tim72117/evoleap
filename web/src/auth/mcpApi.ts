// 遠端 MCP 的授權同意與連線管理(server/internal/api/oauth.go)。
import { errorText } from '../i18n/errorText'
import { ApiError } from './api'

export type McpAuthorizeInfo = {
  clientName: string
  redirectHost: string
  email: string
  name: string
  csrf: string
  /** 用戶端名稱是否驗證過(目前一律 false:動態註冊、自行申報) */
  verified: boolean
  /** 轉址是本機(localhost / 127.0.0.1 / [::1]) */
  local: boolean
  isAdmin: boolean
}
export type McpConnection = { id: string; name: string; createdAt: string; lastUsedAt: string }

const AUTHORIZE_KEYS = ['response_type', 'client_id', 'redirect_uri', 'code_challenge', 'code_challenge_method', 'state', 'resource']

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(res.status, data.error ?? 'unknown', errorText(data))
  return data as T
}

export const mcpAuthApi = {
  request: (search: string) => request<McpAuthorizeInfo>('GET', `/api/oauth/authorize${search}`),
  /** 同意或拒絕;回傳要把瀏覽器導回去的網址 */
  decide: (search: string, csrf: string, approve: boolean, adminConfirm = false) => {
    const q = new URLSearchParams(search)
    const params = Object.fromEntries(AUTHORIZE_KEYS.map((k) => [k, q.get(k) ?? '']))
    return request<{ redirect: string }>('POST', '/api/oauth/authorize', { ...params, csrf, approve, admin_confirm: adminConfirm }).then((r) => r.redirect)
  },
  connections: () => request<{ connections: McpConnection[] }>('GET', '/api/oauth/connections').then((r) => r.connections),
  revoke: (id: string) => request<void>('DELETE', `/api/oauth/connections/${encodeURIComponent(id)}`),
}
