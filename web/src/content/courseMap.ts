// 課程地圖(一門課 → 單元 → 一堂一堂的課):從資料庫讀(GET /api/courses/{id}/map,伺服器的 courses、course_units、lessons 表)。
// 課程資料以資料庫為準;測試用寫在程式裡的假資料(server/internal/store/storetest/fixture、src/test/courseFixture.ts),不比對正式站的課程內容。
import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { langQuery } from '../i18n/current'
import { useLocale } from '../i18n/I18nProvider'
import { contentKey } from './cacheEpoch'

export type CourseAccess = 'free' | 'login-free'

export type MapLesson = {
  id: string
  title: string
  /** 單課頁的搜尋標題:有填時單課頁的 document.title(只接站名,不接課程名稱)與 h1 用它;卡片、清單、側欄、上一課/下一課、麵包屑仍用 title */
  seoTitle?: string
  /** 這一堂學會什麼 */
  summary: string
  /** 實際的存取方式(伺服器已套用這門課的預設) */
  access: CourseAccess
  /** open:已開放;draft:草稿(只有管理員會拿到,其他人看到的是 planned);planned:規劃中 */
  status: 'open' | 'draft' | 'planned'
  /** 課程頁要播的腳本(資料庫的路徑);看得到這一課的人才有,暫時記在課程資料裡 */
  script?: string
  /** 預估的學習時間(分鐘,含影片與跟做);還沒估的課沒有 */
  minutes?: number
  /** 這一課的唯一識別(改課號、換腳本都不變);追蹤紀錄記成 lesson:<key>,伺服器會把舊格式 live:/kids:<腳本> 換成它 */
  key?: string
  /** 第一次開放的時間(RFC3339);只有已開放、且有紀錄的課才有 */
  openedAt?: string
  /** 這一課有專頁(腳本寫了 page):卡片封面連到專頁 */
  page?: boolean
}
export type MapUnit = {
  id: string
  title: string
  /** 單元標題下的小字(兒童課是比喻,網頁怎麼運作是這個單元回答的問題) */
  subtitle: string
  /** 簡短名稱(「做出自己的軟體」的階段:起步、零基礎、基礎);沒有就用 title */
  label?: string
  /** 先不公開:課程總覽、課程地圖、sitemap 不列這個單元,單元裡各課的網址還打得開(noindex) */
  hidden?: boolean
  lessons: MapLesson[]
}
export type CourseArtKind = 'tools' | 'chat' | 'build' | 'agent' | 'advanced'
export type CourseMap = {
  id: string
  title: string
  access: CourseAccess
  /** 課程資訊(課程總覽頁顯示的內容,資料庫的 courses 表):簡介、說明段落、搜尋結果的標題與描述、插圖樣式 */
  summary?: string
  about?: string[]
  seoTitle?: string
  description?: string
  art?: CourseArtKind
  /** 課程簡介影片的腳本路徑(資料庫的,任何訪客都拿得到);沒有就沒有簡介影片 */
  introScript?: string
  /** 所屬主題(伺服器也在 /map 帶上) */
  topicId?: string
  topic?: string
  topicSlogan?: string
  topicPath?: string
  /** false 表示這門課沒有自己的總覽頁 */
  overview?: boolean
  units: MapUnit[]
}

/** 伺服器說沒有這門課(404):不存在,或所屬主題還沒發布而看的人不是管理員 */
export class MissingCourseError extends Error {
  constructor() {
    super('課程地圖讀取失敗(404)')
  }
}

export async function fetchCourseMap(id: string): Promise<CourseMap> {
  const res = await fetch(`/api/courses/${encodeURIComponent(id)}/map${langQuery()}`, { credentials: 'same-origin' })
  if (res.status === 404) throw new MissingCourseError()
  if (!res.ok) throw new Error(`課程地圖讀取失敗(${res.status})`)
  return (await res.json()) as CourseMap
}

export type CourseMapState = { status: 'loading' } | { status: 'error'; /** 伺服器回 404(MissingCourseError) */ missing?: boolean } | { status: 'ready'; map: CourseMap }

/**
 * 草稿的課當成規劃中(沒有腳本、不能點)。伺服器本來就只把草稿給管理員,但管理員在會員空間「模擬身分」時
 * 伺服器仍把他當管理員,畫面要照模擬的身分(useCourseMap)。
 */
export function hideDrafts<T extends { lessons: MapLesson[] }>(units: T[], isAdmin: boolean): T[] {
  if (isAdmin) return units
  return units.map((u) => ({ ...u, lessons: u.lessons.map((l) => (l.status === 'draft' ? { ...l, status: 'planned' as const, script: undefined } : l)) }))
}

// 讀過的課程地圖記在記憶體裡(依課程與登入的人分開:管理員拿到的有草稿,不能給別人看):換課、回到上一頁時先用記住的,背景再讀一次更新,
// 不用每次都先顯示讀取中(單課頁要等地圖才知道要不要登入,不記的話每一課都先空白一下)。
// 同一份地圖正在讀的時候共用同一個請求(同一頁上好幾個元件讀同一門課,只打一次 API)。
const mapCache = new Map<string, CourseMap>()
const inflight = new Map<string, Promise<CourseMap>>()
function loadCourseMap(key: string, id: string): Promise<CourseMap> {
  let p = inflight.get(key)
  if (!p) {
    p = fetchCourseMap(id)
      .then((map) => {
        mapCache.set(key, map)
        return map
      })
      .catch((err) => {
        // 404:記住的舊地圖不能再用(例如主題取消發布)
        if (err instanceof MissingCourseError) mapCache.delete(key)
        throw err
      })
      .finally(() => inflight.delete(key))
    inflight.set(key, p)
  }
  return p
}

/** 讀一門課的課程地圖;讀不到時是 error(畫面提示稍後再試)。草稿的課只有管理員看得到(伺服器依登入的人決定,畫面另外照模擬的身分,見 hideDrafts) */
export function useCourseMap(id: string): CourseMapState {
  // 登入的人換了(登入、登出)就重讀:地圖內容依人而不同
  const who = useAuth().user?.id ?? 'guest'
  // 語言也是 key 的一部分:切換語言(頁面不重載時)要重讀,課程名稱才會換
  const { locale } = useLocale()
  const key = contentKey(locale, who, id)
  // 結果記著是哪一組(key)讀到的:課程或登入的人換了的那一個 render,不能拿上一組的結果(例如管理員登出後還看到草稿)
  const [res, setRes] = useState<{ key: string; state: CourseMapState } | null>(null)
  const hit = mapCache.get(key)
  const state: CourseMapState = res?.key === key ? res.state : hit ? { status: 'ready', map: hit } : { status: 'loading' }
  // 模擬其他身分時(simulation 不是 admin),畫面照模擬的身分:看不到草稿
  const simulating = useAuth().simulation !== 'admin'
  useEffect(() => {
    let cancelled = false
    loadCourseMap(key, id).then(
      (map) => !cancelled && setRes({ key, state: { status: 'ready', map } }),
      // 已經有記住的就繼續用,沒有才是讀不到
      (err) =>
        !cancelled &&
        setRes((r) => {
          const missing = err instanceof MissingCourseError
          if (!missing && ((r?.key === key && r.state.status === 'ready') || mapCache.has(key))) return r
          return { key, state: { status: 'error', missing } }
        }),
    )
    return () => {
      cancelled = true
    }
  }, [id, key])
  return useMemo(() => (state.status === 'ready' && simulating ? { status: 'ready', map: { ...state.map, units: hideDrafts(state.map.units, false) } } : state), [state, simulating])
}

/**
 * 一次讀好幾門課的課程地圖(首頁、課程列表、等級卡片只要知道各課開放了沒):同一份快取與請求,讀到的先放進去;還沒讀到或讀不到的是 undefined,
 * 呼叫的畫面不顯示開放狀態(不用前端的課程資料頂替)。只看開放狀態,所以不處理模擬身分(草稿本來就不算開放)。
 */
export function useCourseMaps(ids: string[]): Record<string, CourseMap | undefined> {
  const { locale } = useLocale()
  const who = contentKey(locale, useAuth().user?.id ?? 'guest')
  const idsKey = ids.join(',')
  const [maps, setMaps] = useState<Record<string, CourseMap | undefined>>({})
  useEffect(() => {
    let cancelled = false
    setMaps(Object.fromEntries(idsKey.split(',').map((id) => [id, mapCache.get(`${who}:${id}`)])))
    for (const id of idsKey.split(',')) {
      loadCourseMap(`${who}:${id}`, id).then(
        (map) => !cancelled && setMaps((m) => ({ ...m, [id]: map })),
        () => {},
      )
    }
    return () => {
      cancelled = true
    }
  }, [idsKey, who])
  return maps
}

/**
 * 一次讀好幾門課的課程地圖並回傳各自的狀態(主題頁:要知道哪些還在讀、哪些讀不到);同一份快取與請求,草稿照模擬的身分處理。
 */
export function useCourseMapStates(ids: string[]): Record<string, CourseMapState> {
  const { locale } = useLocale()
  const auth = useAuth()
  const who = contentKey(locale, auth.user?.id ?? 'guest')
  const simulating = auth.simulation !== 'admin'
  const idsKey = ids.join(',')
  const [res, setRes] = useState<Record<string, CourseMapState>>({})
  useEffect(() => {
    let cancelled = false
    for (const id of idsKey ? idsKey.split(',') : []) {
      const key = `${who}:${id}`
      loadCourseMap(key, id).then(
        (map) => !cancelled && setRes((r) => ({ ...r, [key]: { status: 'ready', map } })),
        (err) => !cancelled && setRes((r) => ({ ...r, [key]: mapCache.has(key) ? { status: 'ready', map: mapCache.get(key)! } : { status: 'error', missing: err instanceof MissingCourseError } })),
      )
    }
    return () => {
      cancelled = true
    }
  }, [idsKey, who])
  return useMemo(
    () =>
      Object.fromEntries(
        (idsKey ? idsKey.split(',') : []).map((id): [string, CourseMapState] => {
          const key = `${who}:${id}`
          const hit = mapCache.get(key)
          const s: CourseMapState = res[key] ?? (hit ? { status: 'ready', map: hit } : { status: 'loading' })
          return [id, s.status === 'ready' && simulating ? { status: 'ready', map: { ...s.map, units: hideDrafts(s.map.units, false) } } : s]
        }),
      ),
    [idsKey, who, res, simulating],
  )
}

/** 一課在課程地圖裡的資料(任何單元);地圖沒有這一課是 undefined */
export function mapLessonOf(map: CourseMap | undefined, id: string): MapLesson | undefined {
  return map?.units.flatMap((u) => u.lessons).find((l) => l.id === id)
}

/**
 * 一門課各課的課名(資料庫的課程地圖,和課程總覽同一份、同一份快取):回傳「課號 → 課名」的函式。
 * 地圖還在讀、讀不到、或地圖裡沒有這一課時,回傳課號本身(不用前端寫死的課名頂替)。
 */
export function useLessonTitle(courseId: string): (id: string) => string {
  const state = useCourseMap(courseId)
  const map = state.status === 'ready' ? state.map : undefined
  return useMemo(() => (id: string) => mapLessonOf(map, id)?.title ?? id, [map])
}

/** 一課的搜尋標題(MapLesson.seoTitle);地圖還沒讀到、讀不到或沒填是 undefined */
export function useLessonSeoTitle(courseId: string, id: string): string | undefined {
  const state = useCourseMap(courseId)
  return state.status === 'ready' ? mapLessonOf(state.map, id)?.seoTitle : undefined
}

/** 資料庫裡的課程名稱(單課頁的標籤與 document.title 用,和 server 組的 <title> 同一個來源);地圖還沒讀到或讀不到是空字串 */
export function useCourseName(courseId: string): string {
  const state = useCourseMap(courseId)
  return state.status === 'ready' ? state.map.title : ''
}
