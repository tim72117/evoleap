// 虛擬檔案夾:練習「做吊牌時存檔、列印時選檔」,不碰裝置上的檔案。
// 腳本示範存的檔在演員狀態裡;學員自己存的另外記在這裡(含瀏覽器的儲存空間),影片往下演、狀態換掉也還在。
import { readDesign, type Design } from './tag'

const KEY = 'evoleap-print3d-folder'
/** 最多留幾個檔(超過丟掉最舊的) */
export const MAX_FILES = 24
/** 檔名最多幾個字(不含 .stl) */
export const MAX_NAME = 20

/** 檔案夾裡的一個檔:檔名(含 .stl)和裡面的吊牌 */
export type SavedFile = Design & { file: string }

export const defaultName = (d: Design): string => `名牌吊飾-${d.name || '未命名'}`

const clean = (v: unknown): string =>
  [...String(v ?? '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '').trim().replace(/(\.stl)+$/i, '')].slice(0, MAX_NAME).join('').trim()

/** 打的字 → 檔名:拿掉不能當檔名的字和重複的副檔名;空的用預設檔名(同樣清過,再套一次結果不變) */
export const fileName = (typed: unknown, d: Design): string => `${clean(typed) || clean(defaultName(d)) || '名牌吊飾'}.stl`

/** 同名的檔案蓋掉舊的 */
export const upsert = (list: readonly SavedFile[], f: SavedFile): SavedFile[] => [...list.filter((x) => x.file !== f.file), f]

/** 存下來的內容 → 檔案;壞掉的丟錯 */
export function readFile(raw: Record<string, unknown>): SavedFile {
  const { design } = readDesign(raw)
  return { ...design, file: fileName(raw.file, design) }
}

let mine: SavedFile[] | null = null

/** 學員自己存過的檔 */
export function myFiles(): SavedFile[] {
  if (mine) return mine
  mine = []
  let saved: Record<string, unknown>[] = []
  try {
    const list: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    if (Array.isArray(list)) saved = list as Record<string, unknown>[]
  } catch {
    // 讀不到(無痕視窗、資料壞掉):當成空的
  }
  for (const raw of saved) {
    try {
      mine = upsert(mine, readFile(raw))
    } catch {
      // 壞掉的那一筆跳過,其他照讀
    }
  }
  return mine
}

export function keepFile(f: SavedFile) {
  mine = upsert(myFiles(), f).slice(-MAX_FILES)
  try {
    localStorage.setItem(KEY, JSON.stringify(mine))
  } catch {
    // 存不進去也沒關係:這次開著的頁面還記得
  }
}

/** 檔案夾裡看得到的:示範的檔加上自己存的(同名以自己的為準),新的排前面,first 那一個放最前面 */
export function folderFiles(demo: readonly SavedFile[], first = ''): SavedFile[] {
  const all = myFiles().reduce(upsert, [...demo]).reverse()
  const head = all.filter((f) => f.file === first)
  return [...head, ...all.filter((f) => f.file !== first)].slice(0, MAX_FILES)
}
