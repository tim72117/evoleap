// 預覽跟著別的演員走(opt-in:props.followPreview,cast 寫 "listens": "<then-now 代號>"):收到要顯示的網頁版本與測試游標就記下來,下一次重畫照它畫。沒開的 browser 完全不受影響。
import { PAGE_SIGNAL, PROBE_SIGNAL, type Probe } from '../../probe'

export interface Followed {
  site: string | null
  probe: Probe | null
}

export function createFollow(redraw: () => void) {
  let now: Followed | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  return {
    /** 目前要照著畫的;從沒收到過是 null */
    get: (): Followed | null => now,
    /** 是這兩種訊號就收下並回 true;其他訊號回 false(交給別的規則)。不在舞台轉發的當下改畫面,晚一拍重畫 */
    hear(signals: Record<string, unknown>): boolean {
      if (!(PAGE_SIGNAL in signals) && !(PROBE_SIGNAL in signals)) return false
      const site = (signals[PAGE_SIGNAL] as { site?: unknown } | undefined)?.site
      now = { site: typeof site === 'string' ? site : null, probe: (signals[PROBE_SIGNAL] as Probe | undefined) ?? null }
      clearTimeout(timer)
      timer = setTimeout(redraw, 0)
      return true
    },
    destroy(): void {
      clearTimeout(timer)
    },
  }
}
