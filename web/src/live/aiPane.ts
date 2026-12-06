// 演員裡的「AI 助手」分頁(fc2-git、devtools 共用):畫面就是 claude-desktop(card、plain),對話照演員狀態裡的 chat 清單畫。
// 發話一律從播放列的 AI 圖示(共通的 AI 對話框,aiDock.ts)發出;這裡的輸入框只是提示。
import claudeDesktop, { type ClaudeKind, type ClaudeStep } from './actors/claude-desktop/actor'
import './aiPane.css'

export type Assistant = { title?: string; folder?: string; model?: string; sessions?: string[] }

export const chatKind = (s: ClaudeStep): ClaudeKind | undefined => (['user', 'say', 'tool'] as const).find((k) => k in s)
export const chatMs = (s: ClaudeStep): number => claudeDesktop.duration(chatKind(s)!, s, {}, undefined)

/** ask:有課程自己的 AI 選項。對話只能從播放列的 AI 圖示發出(全課共通),輸入框只提示 */
export function mountAiPane(host: HTMLElement, assistant: Assistant, ask: boolean): (chat: readonly ClaudeStep[], p: number, ms: number) => void {
  host.classList.add('ai-pane-host')
  host.style.fontSize = '16px'
  const view = claudeDesktop.mount(host, { look: 'card', title: assistant.title ?? 'AI 助手', folder: assistant.folder ?? '~/projects', model: assistant.model ?? 'AI 模型', branch: 'main', mode: 'ask', sessions: assistant.sessions ?? [], plain: true,
    ...(ask ? { labels: { placeholder: '點播放列的 AI 圖示，選要對 AI 說的話' } } : {}) })
  /** p:最新一段演到哪(1 是演完);之前的都算演完 */
  return (chat, p, ms) => {
    const events = chat.map((step, i) => {
      const k = chatKind(step)!
      const dur = chatMs(step)
      const q = i === chat.length - 1 ? p : 1
      return { kind: k, step, start: 0, dur, local: q * dur, p: q }
    })
    view.render({ events, view: null } as unknown as Parameters<typeof view.render>[0], ms)
  }
}
