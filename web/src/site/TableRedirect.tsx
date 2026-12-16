import { Navigate, useLocation } from 'react-router-dom'
import { resolveRedirect } from '../content/redirects'
import { NotFoundPage } from './NotFoundPage'

/** 站內導覽打開舊網址:照轉址表(content/redirects.ts)換成新網址,保留查詢字串;表裡沒有就是找不到頁面。直接打開時伺服器已經 301 */
export function TableRedirect() {
  const { pathname, search, hash } = useLocation()
  const to = resolveRedirect(pathname, hash)
  return to ? <Navigate replace to={{ pathname: to.pathname, search, hash: to.hash }} /> : <NotFoundPage />
}
