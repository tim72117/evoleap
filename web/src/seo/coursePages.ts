// 課程相關頁面的網址規則。這些頁(主題頁 /topics/<主題>、課程總覽 /courses/<課程>、英文總覽 /en/courses/<課程>、單課 /courses/<課程>/<課號>)
// 有哪些、<title>、description、noindex 與結構化資料全由資料庫決定:Go server 收到請求時讀資料庫組出來
// (server/cmd/server/courseseo.go,組法只寫在那裡;瀏覽器端換頁讀 GET /api/seo/page 拿同一份)。
// 這裡沒有課程或主題清單:新增一門課、一個主題只要寫資料庫,不用改程式也不用重新部署。
// build(scripts/seo.mjs)只輸出每種頁面一份留好空位的 HTML 樣板(dist/course-shells/)。

const SEGMENT = '[a-z0-9-]{1,32}'
const COURSE_PATH = new RegExp(`^(/en)?/courses/${SEGMENT}$`)
const TOPIC_PATH = new RegExp(`^/topics/${SEGMENT}$`)
const LESSON_PATH = new RegExp(`^/courses/${SEGMENT}/${SEGMENT}$`)

/** 是不是課程相關頁面(網址形狀):主題頁、課程總覽(含英文版)、單課網址;這個網址有沒有頁面由 server 看資料庫 */
export function isCoursePage(path: string): boolean {
  return COURSE_PATH.test(path) || TOPIC_PATH.test(path) || LESSON_PATH.test(path)
}
