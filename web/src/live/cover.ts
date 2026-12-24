// 課前封面:學員進入單課、按下播放前看到的一張畫面(腳本頂層選填欄位 cover;沒有 cover 的腳本行為完全不變)。
// 純函式放這裡(解析、要不要蓋封面),畫面在 cover/LessonCover.tsx,插圖在 cover/CoverArt.tsx。

/** 腳本頂層的 cover */
export interface LessonCover {
  /** 內建插圖的代號(cover/CoverArt.tsx 的 COVER_ART);只用圖形不放字 */
  art: string
  /** 左上的課號標籤,例如「第 0.2 課」;沒寫就不顯示 */
  label?: string
  /** 標題;沒寫用課名 */
  title?: string
  /** 一句話說明 */
  subtitle?: string
  /** 按鈕文字;沒寫用「開始」 */
  play?: string
}

/** 內建插圖代號(新增插圖時兩邊都要加:這裡、server/internal/scriptcheck 的 coverArts) */
export const COVER_ART_NAMES: readonly string[] = ['kids-tree']

/** 解析腳本的 cover:沒寫、格式不對、插圖代號不認得都當作沒有封面(不擋播放;格式由腳本檢查器報) */
export function parseCover(raw: unknown): LessonCover | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const c = raw as Record<string, unknown>
  if (typeof c.art !== 'string' || !COVER_ART_NAMES.includes(c.art)) return null
  const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v : undefined)
  return { art: c.art, label: str(c.label), title: str(c.title), subtitle: str(c.subtitle), play: str(c.play) }
}

/** 學員已經看過(從中途恢復、重看到一半)就不再蓋封面:播放位置到這裡以後算「已有進度」。與外殼的續播門檻(shell.ts 的 resume,5 秒)一致 */
export const COVER_PROGRESS_MS = 1000

/** 現在要不要蓋封面:有封面、還沒按過、而且還在開頭(沒有續播的進度、也沒有開始播) */
export function coverShouldShow(cover: LessonCover | null, state: { timeMs: number; playing: boolean; dismissed: boolean }): boolean {
  return !!cover && !state.dismissed && !state.playing && state.timeMs < COVER_PROGRESS_MS
}
