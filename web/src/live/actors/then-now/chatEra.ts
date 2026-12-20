// 「後來:對話式 AI」在 then-now 這一側的示範:編輯器(貼上、存檔、打開)與網頁上手點測試。
// 聊天本身(提問、AI 回覆、貼回去再問)不在這裡:由 ai-assistant 的 AI 面板(claude-desktop 的 Chat 分頁)依腳本的 ai 步驟演出。畫面是時間 t(毫秒)的純函式。
import { kit } from '../../kit'
import type { ChatProps } from './content'

/** 五個階段:1 問 AI(編輯器空白)、2 貼上存檔打開、3 手點測試、4 把問題貼回去問(編輯器不動)、5 修正後貼上、存檔、重新整理、再點一次 */
export type ChatStage = 1 | 2 | 3 | 4 | 5
/** 各階段編輯器與預覽這一側演多久(毫秒,演員另外會放慢) */
export const CHAT_MS: Record<ChatStage, number> = { 1: 600, 2: 5400, 3: 3000, 4: 600, 5: 3600 }

type Target = 'editor' | 'save' | 'open'
export type ChatFrame = {
  html: string
  /** 網頁打開了沒(打開之後右邊才看得到) */
  opened: boolean
  /** 正在用手點網頁的哪裡 */
  probe: { at: string; state: 'move' | 'pass' | 'fail'; part: number } | null
}

export function chatFrame(stage: ChatStage, t: number, chat: ChatProps, lines: readonly string[]): ChatFrame {
  const U = chat.ui
  // 和手寫版同一份程式:AI 第一版少了一行,修正就是把那一行補上
  const GUARD = lines.findIndex((l) => l.includes(chat.guard))
  const CODE = lines.filter((_, i) => i !== GUARD)
  /** a 到 b 之間的進度(0..1) */
  const p = (a: number, b: number): number => Math.min(1, Math.max(0, (t - a) / (b - a)))
  let pointer: { on: Target; away: number; press: boolean } | null = null
  /** 滑鼠在 [from, to) 移到 on:前七成移動,後三成按下 */
  const click = (on: Target, from: number, to: number): void => {
    if (t >= from && t < to) pointer = { on, away: 1 - kit.ease.outCubic(p(from, from + (to - from) * 0.7)), press: t >= from + (to - from) * 0.7 }
  }
  let pasted = stage >= 3
  let saved = stage >= 3
  let opened = stage >= 3
  let fixed = false
  let probe: ChatFrame['probe'] = null

  if (stage === 2) {
    click('editor', 1400, 2500)
    click('save', 2900, 3800)
    click('open', 4000, 4900)
    pasted = t >= 2300
    saved = t >= 3600
    opened = t >= 4700
  }
  if (stage === 3) {
    const tests: [number, number, string, boolean][] = [
      [0, 900, chat.tests[0].at, chat.tests[0].ok],
      [900, 1800, chat.tests[1].at, chat.tests[1].ok],
      [1800, 2900, chat.tests[2].at, chat.tests[2].ok],
    ]
    for (const [from, to, at, ok] of tests) if (t >= from && t < to) probe = { at, state: p(from, to) < 0.6 ? 'move' : ok ? 'pass' : 'fail', part: p(from, to) }
    if (t >= 2900) probe = { at: chat.tests[2].at, state: 'fail', part: 1 }
  }
  if (stage === 4) probe = { at: chat.tests[2].at, state: 'fail', part: 1 }
  if (stage === 5) {
    click('editor', 0, 800)
    click('save', 1000, 1700)
    click('open', 1800, 2400)
    fixed = t >= 600
    saved = t >= 1500
    if (t >= 2400) probe = { at: chat.retest, state: t < 3000 ? 'move' : 'pass', part: p(2400, 3000) }
  }

  const mouse = (on: Target): string => {
    const m = pointer as { on: Target; away: number; press: boolean } | null
    return m?.on === on ? `<i class="tn-mouse${m.press ? ' press' : ''}" style="--away:${m.away.toFixed(3)}"></i>` : ''
  }
  const button = (on: Target, label: string): string => `<span class="tn-cbtn">${kit.esc(label)}${mouse(on)}</span>`
  const file = !pasted ? '' : (fixed ? lines : CODE).map((l) => (fixed && l === lines[GUARD] ? `<mark>${kit.esc(l)}</mark>` : kit.esc(l))).join('\n')
  const html =
    `<div class="tn-ced"><div class="tn-cbar"><b>${kit.esc(U.file)}</b>${button('save', saved ? U.saved : U.save)}${button('open', opened ? U.refresh : U.open)}</div>` +
    `<pre>${file || `<em>${kit.esc(U.blankFile)}</em>`}</pre>${mouse('editor')}</div>`
  return { html, opened, probe }
}
