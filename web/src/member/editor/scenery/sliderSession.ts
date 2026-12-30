// 一支滑桿的一次操作:有真的改過值(onChange)才在放開時寫入;改回原值或半途消失就取消預覽。

export interface SliderSession {
  /** 使用者改了值(之後要嘛寫入、要嘛取消預覽) */
  change(): void
  /** 放開、鍵盤放開、失焦:沒改過什麼都不做(瀏覽器把值貼齊 step 不算改);改回原值 = 取消預覽 */
  done(v: number, on: { commit: (v: number) => void; cancel: () => void }): void
  /** 元件卸載、外面換了值:改到一半的預覽要取消 */
  abandon(cancel: () => void): void
  /** 腳本的值變了 */
  reset(v: number): void
}

export function createSliderSession(initial: number): SliderSession {
  let sent = initial
  let dirty = false
  return {
    change: () => void (dirty = true),
    done(v, on) {
      if (!dirty) return
      dirty = false
      if (v === sent) return on.cancel()
      sent = v
      on.commit(v)
    },
    abandon(cancel) {
      if (!dirty) return
      dirty = false
      cancel()
    },
    reset: (v) => void (sent = v),
  }
}
