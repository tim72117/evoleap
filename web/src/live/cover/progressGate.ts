// 課前封面等「會員上次進度」讀完才能按。讀取失敗(reject)、一直沒回應、或 effect 重跑時舊的那次被作廢,
// 都不能讓封面永遠卡在載入:一定要有一條路讓「已檢查」旗標變成 true。

/** 進度讀太久就放行的逾時(毫秒) */
export const PROGRESS_CHECK_TIMEOUT_MS = 5000

export interface ProgressGateHandlers<T> {
  /** 讀到進度(成功)且這次沒被作廢時才呼叫;套用進度用 */
  onLoaded: (saved: T) => void
  /** 不論成功、失敗(reject)、被作廢或逾時都會呼叫(可重複,設旗標要冪等) */
  onSettled: () => void
}

/** 讀進度並保證 onSettled 一定會被呼叫;回傳取消函式(effect 清理用:只作廢 onLoaded,onSettled 仍會被呼叫) */
export function runProgressGate<T>(
  load: () => Promise<T>,
  { onLoaded, onSettled }: ProgressGateHandlers<T>,
  timeoutMs: number = PROGRESS_CHECK_TIMEOUT_MS,
  timers: { set: (f: () => void, ms: number) => unknown; clear: (h: unknown) => void } = { set: (f, ms) => setTimeout(f, ms), clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>) },
): () => void {
  let alive = true
  const timer = timers.set(onSettled, timeoutMs)
  let p: Promise<T>
  try {
    p = load()
  } catch (e) {
    p = Promise.reject(e)
  }
  p.then(
    (saved) => {
      if (alive) onLoaded(saved)
    },
    () => {},
  ).finally(() => {
    timers.clear(timer)
    onSettled()
  })
  return () => {
    alive = false
  }
}
