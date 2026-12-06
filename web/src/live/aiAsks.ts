// 課程自己的 AI 選項(演員共用):選單只列目前情境相關的;選了之後,那句話送進 AI 助手的對話,AI 一段一段回,
// 要動畫面時(do)切到畫面演給你看,最後切回對話。流程是固定的,不是真的 AI。
// 演員只給:狀態(state)、怎麼判斷一個條件(cond)、怎麼送一個步驟(press)、這一步現在做不做得了(canDo)。
import { mountAiDock, type AiCtl } from './aiDock'
import { chatMs } from './aiPane'
import type { ClaudeStep } from './actors/claude-desktop/actor'

/** when:現在的情境才列出(全部符合):asked:<之前問過的代號或那句話>,其他條件由演員的 cond 判斷。問過的不再列出(repeat: true 除外) */
export type AiAsk<Do extends object = object> = { id?: string; say: string; turns: { chat?: ClaudeStep; do?: Do }[]; when?: string[]; repeat?: boolean }

export const userSaid = (chat: readonly unknown[], say: string): boolean => chat.some((c) => (c as { user?: string } | null)?.user === say)

/** 選項在這個狀態下相不相關;cond 回 undefined 表示不認得這個條件(載入就報錯) */
export function askRelevant<St extends { chat: readonly unknown[] }>(ask: AiAsk, st: St, all: readonly AiAsk[], cond: (w: string, st: St) => boolean | undefined, who = ''): boolean {
  const said = (key: string): string => all.find((a) => a.id === key)?.say ?? key
  if (!ask.repeat && userSaid(st.chat, ask.say)) return false
  return (ask.when ?? []).every((w) => {
    if (w.startsWith('asked:')) return userSaid(st.chat, said(w.slice(6)))
    const r = cond(w, st)
    if (r === undefined) throw new Error(`${who}asks.when 不認得「${w}」`)
    return r
  })
}

type Opts<St extends { chat: readonly unknown[] }> = {
  frame: HTMLElement
  icon: string
  asks: readonly AiAsk[]
  state: () => St | null
  cond: (w: string, st: St) => boolean | undefined
  /** 送一個步驟(經過演員的 press 流程) */
  press: (step: object) => void
  /** 這一步在目前狀態下做得了嗎 */
  canDo: (st: St, step: object) => boolean
}

export function mountAsks<St extends { chat: readonly unknown[] }>(o: Opts<St>): void {
  const all = o.asks.map((a, i) => ({ ...a, id: a.id ?? `own${i}` }))
  const runAsk = (ask: AiAsk, ctl: AiCtl): void => {
    ctl.close()
    let at = 100
    let failed = false
    const later = (fn: () => void): void =>
      ctl.later(at, () => {
        if (!failed) fn()
      })
    const talk = (chat: ClaudeStep): void => {
      o.press({ pane: 'ai' })
      o.press({ chat })
    }
    later(() => talk({ user: ask.say } as ClaudeStep))
    at += chatMs({ user: ask.say } as ClaudeStep) + 150
    for (const turn of ask.turns) {
      if (turn.chat) {
        const chat = turn.chat
        later(() => talk(chat))
        at += chatMs(chat) + 300
      }
      if (turn.do) {
        const step = turn.do
        later(() => o.press({ pane: 'screen' }))
        at += 500
        later(() => {
          const st = o.state()
          try {
            if (st && o.canDo(st, step)) return o.press(step)
          } catch {
            // 當成做不了:往下說明並停住
          }
          failed = true
          talk({ say: '這一步現在不用做：畫面和剛才不一樣了，我先停在這裡。' } as ClaudeStep)
        })
        at += 1800
      }
    }
    later(() => o.press({ pane: 'ai' }))
    ctl.later(at + 100, ctl.done)
  }
  mountAiDock(o.frame, {
    icon: o.icon,
    ask: () => {
      const st = o.state()
      return all.filter((a) => !st || askRelevant(a, st, all, o.cond))
    },
    onAsk: (ask, ctl) => {
      const mine = all.find((a) => a.id === ask.id)
      if (!mine || !o.state()) return ctl.reply('畫面還沒準備好，等一下再試。')
      runAsk(mine, ctl)
    },
  })
}

export const SPARK = '<svg class="ai-ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/></svg>'
