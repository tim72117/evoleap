// 展示員(presenter):ai-assistant 把「流程」交給展示員「演」。展示員只管畫面長什麼樣子:對話怎麼畫、輸入框與送出鈕在哪;
// 不管流程(誰先誰後、能不能送)。內建 claude、gemini;自訂的用 registerPresenter(name, presenter) 登記(寫法見 INTERFACE.md「如何寫自訂展示員」)。
// 共通詞彙與介面規格見 ../../AI-ASSISTANT-DESIGN.md。
import type { ActorInstance } from '../../types'
import { kit } from '../../kit'
import './gemini.css'
import claudeDesktop from '../claude-desktop/actor'
import type { ReplyStep } from './model'

/** 展示員掛好之後,ai-assistant 操作的把手 */
export interface PresenterHandle {
  /** 畫對話:chat 是目前看得到的訊息(共通詞彙),p 是最後一則演到哪(0–1),ms 是舞台時間 */
  draw(chat: ReplyStep[], p: number, ms: number): void
  /** 輸入區:輸入框(點了列出建議)、打字的字、佔位字、送出鈕、放建議與按鈕的容器(foot 會被插在 dock 最前面) */
  composer: { input: HTMLElement; typed: HTMLElement; placeholder: HTMLElement; send: HTMLElement; dock: HTMLElement; emptyText: string }
  /** 現在等學員按的確認卡的選項元素(依選項順序,第 0 個是拒絕);沒有確認卡回 [] */
  choices(): HTMLElement[]
  /** 聊天模式就地切換(選用;不重掛、對話不動)。沒有聊天模式概念的展示員不用實作 */
  setChatMode?(on: boolean): void
  /** 展示員自己的目標名稱(腳本聚光、示範游標用),找不到回 null */
  target(name: string): HTMLElement | null
  /** 深色外觀 */
  setDark(on: boolean): void
}

export interface Presenter {
  name: string
  mount(host: HTMLElement, props: Record<string, unknown>): PresenterHandle
}

/** claude:Claude 桌面版的卡片(演員 claude-desktop,look: card) */
const claude: Presenter = {
  name: 'claude',
  mount(host, props) {
    host.style.fontSize = '16px'
    host.replaceChildren()
    const inst = claudeDesktop.mount(host, { ...props, look: 'card' } as never) as ActorInstance<unknown>
    const q = <E extends HTMLElement = HTMLElement>(s: string): E => host.querySelector<E>(s)!
    const placeholder = q('.cd-placeholder')
    // 聊天模式:同一個 claude-desktop 就地切換(chatMode 事件放在對話最前面重播);沒用到聊天模式的課不注入,維持原本的分頁與模式
    let chatOn = !!(props as { chat?: boolean }).chat
    let chatUsed = chatOn
    return {
      setChatMode(on) {
        if (on || chatUsed) {
          chatUsed = true
          chatOn = on
        }
      },
      choices: () => [...(([...host.querySelectorAll<HTMLElement>('.cd-log .ask.pending')].at(-1))?.querySelectorAll<HTMLElement>('[data-opt]') ?? [])],
      draw(chat, p, ms) {
        const events = chat.map((step, i) => {
          const dur = (step as { ms?: number }).ms ?? claudeDesktop.duration(claudeDesktop.kinds.find((k) => k in step)!, step, {}, undefined)
          const k = i === chat.length - 1 ? p : 1
          return { kind: claudeDesktop.kinds.find((x) => x in step)!, step, start: ms - k * dur, dur, local: k * dur, p: k }
        })
        if (chatUsed) events.unshift({ kind: 'chatMode', step: { chatMode: chatOn }, start: 0, dur: 1, local: 1, p: 1 } as never)
        inst.render({ events, view: null } as never, ms)
      },
      composer: { input: q('.cd-input'), typed: q('.cd-typed'), placeholder, send: q('.cd-send'), dock: q('.cm-dock'), emptyText: (props as { labels?: { placeholder?: string } }).labels?.placeholder ?? placeholder.textContent ?? '' },
      target: (name) => inst.target(name as never, null as never) as HTMLElement | null,
      setDark: (on) => host.classList.toggle('dark', on),
    }
  },
}

// ---------- gemini:Gemini 風格的對話外框(粗略版:頂端星形 + 名稱、泡泡、圓角輸入條、思考中閃爍的星形) ----------

const STAR = '✦'
const TODO_MARK: Record<string, string> = { pending: '○', doing: '◐', done: '●' }
const MODE_NAME: Record<string, string> = { auto: '自動', ask: '詢問', plan: '規劃', accept: '接受編輯' }

/** 共通回覆詞彙 → gemini 的 HTML(chat 是目前看得到的訊息,p 是最後一則演到哪) */
function geminiLog(chat: ReplyStep[], p: number): string {
  const e = kit.esc
  const last = chat.length - 1
  // 確認卡:後面接著 choose 的就是已回答(也看 ask 自己的 select)
  const chosen = (i: number): number | undefined => {
    const a = chat[i] as { select?: number }
    if (a.select !== undefined) return a.select
    const c = chat.slice(i + 1).find((s) => 'choose' in s) as { choose?: number } | undefined
    return c?.choose
  }
  return chat
    .map((raw, i) => {
      const s = raw as Record<string, unknown>
      const k = i === last ? p : 1
      if ('user' in s) return `<div class="gm-msg gm-user"><div class="gm-bubble">${e(s.user)}</div></div>`
      if ('thinking' in s) return k < 1 || i === last ? `<div class="gm-think"><span class="gm-star gm-blink">${STAR}</span>${typeof s.thinking === 'string' ? e(s.thinking) : '思考中…'}</div>` : ''
      if ('say' in s) {
        const text = [...String(s.say)]
        return `<div class="gm-msg gm-bot"><span class="gm-star">${STAR}</span><div class="gm-bubble">${e(text.slice(0, Math.ceil(text.length * k)).join(''))}</div></div>`
      }
      if ('tool' in s) return `<div class="gm-chip">⚙ ${e(s.tool)}${s.arg ? ` ${e(s.arg)}` : ''}${s.out && k >= 1 ? `<small>${e(s.out)}</small>` : ''}</div>`
      if ('edit' in s) return `<div class="gm-chip">✎ ${e(s.edit)}<small>${(s.lines as unknown[] | undefined)?.length ?? 0} 行</small></div>`
      if ('todos' in s) return `<ul class="gm-todos">${(s.todos as [string, string][]).map(([t, st]) => `<li data-state="${e(st)}">${TODO_MARK[st] ?? '○'} ${e(t)}</li>`).join('')}</ul>`
      if ('ask' in s) {
        const options = (s.options as string[] | undefined) ?? ['拒絕', '允許']
        const sel = chosen(i)
        const pending = sel === undefined && i === last
        return `<div class="gm-ask${pending ? ' pending' : ''}"><div class="gm-q">${e(s.q ?? s.ask)}</div>${s.preview ? `<pre>${e(s.preview)}</pre>` : ''}<div class="gm-opts">${options.map((o, n) => `<span class="gm-opt${sel === n ? ' on' : ''}" data-opt="${n}">${e(o)}</span>`).join('')}</div></div>`
      }
      if ('mode' in s) return `<div class="gm-chip">模式:${e(MODE_NAME[String(s.mode)] ?? s.mode)}</div>`
      return ''
    })
    .join('')
}

/** gemini:Gemini 風格的對話外框(粗略版;共通詞彙用最簡單的方式畫) */
const gemini: Presenter = {
  name: 'gemini',
  mount(host, props) {
    host.style.fontSize = '16px'
    host.classList.add('A-gemini')
    const empty = (props as { labels?: { placeholder?: string } }).labels?.placeholder ?? '問問 Gemini'
    host.innerHTML = `<div class="gm-win" data-slot="window">
      <header class="gm-head"><span class="gm-star">${STAR}</span><b>${kit.esc((props as { title?: string }).title ?? 'Gemini')}</b></header>
      <div class="gm-log"></div>
      <div class="gm-dock"><div class="gm-input"><span class="gm-text"><span class="gm-typed"></span><span class="gm-placeholder">${kit.esc(empty)}</span></span><span class="gm-send">➤</span></div></div>
    </div>`
    const q = <E extends HTMLElement = HTMLElement>(s: string): E => host.querySelector<E>(s)!
    const log = q('.gm-log')
    const named: Record<string, HTMLElement> = { window: q('.gm-win'), chat: log, log, input: q('.gm-input'), send: q('.gm-send') }
    return {
      draw(chat, p) {
        const stick = log.scrollHeight - log.scrollTop - log.clientHeight < 40
        if (kit.setIf(log, 'html', geminiLog(chat, p)) && stick) log.scrollTop = log.scrollHeight
      },
      composer: { input: q('.gm-input'), typed: q('.gm-typed'), placeholder: q('.gm-placeholder'), send: q('.gm-send'), dock: q('.gm-dock'), emptyText: empty },
      choices: () => [...log.querySelectorAll<HTMLElement>('.gm-ask.pending [data-opt]')],
      target: (name) => named[name] ?? null,
      setDark: (on) => host.classList.toggle('dark', on),
    }
  },
}

export const PRESENTERS: Record<string, Presenter> = { claude, gemini }
export const DEFAULT_PRESENTER = 'claude'

/** 登記自訂展示員(腳本用 presenter: "<name>" 選用);名稱不能重複 */
export function registerPresenter(name: string, presenter: Omit<Presenter, 'name'>): void {
  if (!name || typeof presenter?.mount !== 'function') throw new Error('ai-assistant:registerPresenter(name, presenter) 要有名稱與 mount 函式')
  if (Object.hasOwn(PRESENTERS, name)) throw new Error(`ai-assistant:展示員「${name}」已經登記過`)
  PRESENTERS[name] = { ...presenter, name }
}
export const presenterOf = (name: string | undefined): Presenter => PRESENTERS[name ?? DEFAULT_PRESENTER] ?? (() => { throw new Error(`ai-assistant:沒有展示員「${name}」(有:${Object.keys(PRESENTERS).join('、')})`) })()
