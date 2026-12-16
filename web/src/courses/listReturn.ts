import { routerBasename } from '../i18n/locale'
import { useT } from '../i18n/I18nProvider'
import { COURSE_LIST } from '../content/topics'

// 從首頁(全部課程)點進課程後,返回要回到首頁的同一個位置。
// 點卡片時記下捲動位置與篩選條件(sessionStorage,只限這個分頁);課程頁的「返回」因此改指向首頁,首頁讀回來還原後清掉。
// 走到課程以外的頁面(主題課程、會員頁等)就作廢。

export type ListReturn = { y: number; topic: string; tag: string; /** 點下去的目的地(網址路徑) */ to: string }

const KEY = 'courses:listReturn'

export function saveListReturn(v: ListReturn) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(v))
  } catch {
    /* 私密模式等:沒記到就照原本的返回行為 */
  }
}

export function readListReturn(): ListReturn | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as ListReturn | null
    return v && typeof v.y === 'number' ? v : null
  } catch {
    return null
  }
}

export function clearListReturn() {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    /* 同上 */
  }
}

/** 停在這些網址時保留紀錄:首頁、單課頁(/courses/<課程>/<課>)、登入頁,和這次點進去的那一頁(規劃中的課連到總覽頁) */
export const keepsListReturn = (pathname: string, entry?: string) =>
  pathname === COURSE_LIST.path || pathname === COURSE_LIST.legacyPath || pathname === entry || /^\/courses\/[^/]+\/[^/]+/.test(pathname) || pathname.startsWith('/login')

/** 站內連到全部課程的路徑:英文版(basename /en)的清單網址是 /en/courses,不是 /en */
export const courseListPath = () => (routerBasename() ? (COURSE_LIST.legacyPath as string) : COURSE_LIST.path)

/** 課程頁的「返回」:從首頁進來的改回首頁,否則用原本的目的地 */
export function useBackTarget(fallback: { to: string; label: string }): { to: string; label: string } {
  const t = useT()
  return readListReturn() ? { to: courseListPath(), label: `← ${t.site.nav.courses}` } : fallback
}
