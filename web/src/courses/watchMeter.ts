// 會員「實際播放」的累計器:造訪紀錄的計時(guestActivity.ts 的 startGuestView,播放中每秒累計)是唯一的計時來源,
// 每累計一段就記在這裡;存播放進度(progress.ts)時用 take 領走「上次存檔以來新增的實際播放毫秒」,以 watchedDeltaMs 一起送出,
// 所以進度累計(progress.watched_ms)與造訪明細(member_views.watched_ms)是同一份計時,不會算兩套。
const pending = new Map<string, number>()

export const watchMeter = {
  add(lesson: string, ms: number): void {
    if (ms > 0) pending.set(lesson, (pending.get(lesson) ?? 0) + ms)
  },
  /** 還沒送出的毫秒(不清掉) */
  peek(lesson: string): number {
    return Math.round(pending.get(lesson) ?? 0)
  },
  /** 領走並歸零;回傳整數毫秒,單次不超過 maxMs(伺服器單次上限 120000,多的留到下次) */
  take(lesson: string, maxMs = 120_000): number {
    const v = Math.min(Math.floor(pending.get(lesson) ?? 0), maxMs)
    if (v <= 0) return 0
    const rest = (pending.get(lesson) ?? 0) - v
    if (rest > 0) pending.set(lesson, rest)
    else pending.delete(lesson)
    return v
  },
  /** 送出失敗時還回去 */
  give(lesson: string, ms: number): void {
    this.add(lesson, ms)
  },
}
