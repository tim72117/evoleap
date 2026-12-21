// browser 的 props.stageCues(選填):網頁的「走到哪一步」(data-bw-stage)與 AI 進度的互通規則。不認得畫面,由 actor.ts 接上 DOM。
//   網頁換步驟 → 發互動模式代號(bw:cue)= 步驟代號,並對外回報訊號 web:stage(別的演員用 cast.<代號>.listens 聽)
//   收到 ai:state(listens 一個 ai-assistant / claude-desktop)→ 點網頁裡 data-bw-signal="ai-<狀態>" 的元素,發代號 "<步驟>:<狀態>"

export const STAGE_SIGNAL = 'web:stage'

export interface StageCuesHost {
  /** 點網頁裡 data-bw-signal="名稱" 的元素 */
  signal(name: string): void
  cue(value: string): void
  /** 叫舞台現在來問 signals() */
  changed(): void
}

export function createStageCues(host: StageCuesHost) {
  let stage = ''
  let ai = ''
  const timers = new Set<ReturnType<typeof setTimeout>>()
  return {
    stage(value: string): void {
      stage = value
      host.cue(value)
      host.changed()
    },
    signals: (): Record<string, unknown> => ({ [STAGE_SIGNAL]: stage || null }),
    // 舞台轉發來的訊號:同一個狀態只處理一次;晚一拍做,不在舞台轉發的當下改畫面
    hear(_from: string, signals: Record<string, unknown>): void {
      const id = setTimeout(() => {
        timers.delete(id)
        const next = typeof signals['ai:state'] === 'string' ? (signals['ai:state'] as string) : ''
        if (next === ai) return
        ai = next
        if (!next) return
        host.signal(`ai-${next}`)
        host.cue(`${stage}:${next}`)
      }, 0)
      timers.add(id)
    },
    destroy(): void {
      for (const id of timers) clearTimeout(id)
      timers.clear()
    },
  }
}

const SIGNAL_CLICK = '[data-bw-signal='

/** 學員接手中(畫面是他的,時間軸不蓋掉):新增的點擊裡,點通知元素(data-bw-signal)的那些仍要交給網頁 —— 那是別的演員做完事的通知,不是代替學員操作 */
export const signalClicks = (clicks: readonly unknown[], from: number): string[] => clicks.slice(from).filter((c): c is string => typeof c === 'string' && c.startsWith(SIGNAL_CLICK))
