// 演員 salon-agent:onagent 沙龍預約案例的畫面(版面、配色、資料移植自 SupportDemo.tsx / SupportDemo.module.css)。
// 左邊(直式在上面)是三個分頁:完成品(設計師週曆)、幕後(每次工具呼叫的參數與回傳,原案例把它藏起來)、程式(YAML 與 handler 節錄);
// 右邊(直式在下面)是手機客服框。全部是模擬:不連 LLM、不打任何網路,回覆事先寫好。規則與資料在 salon.ts,程式節錄在 code.ts。
//
// props:
//   tabs   要顯示的分頁,例如 ["app"] 只留完成品(不出現分頁列,也不能用 tab、code、mark 切到沒列的畫面);不寫就是三個都有
//
// 動作:
//   { "ask": "wed" }      客人問一句:wed、tue(Amy 星期三/二有空嗎)、book(幫我訂)、mine(我有哪些預約)、cancel(取消)
//   { "tab": "peek" }     切分頁:app、peek、code
//   { "code": "handler" } 切到程式分頁的一段:tool、handler、steps
//   { "mark": "name" }    在工具定義上標出 name、description、parameters;false 清掉
//   { "again": true }     回到一開始
//
// 學員直接操作(selfPress + press):點預設問句、分頁、程式段落、重新開始,不用寫 interact。
// 目標:window、panel、calendar、phone、thread、chips、tabs、tab:分頁、ask:問句、log、code、booked、sim、again、slot
import { kit } from '../../kit'
import { defineActor } from '../../types'
import './actor.css'
import {
  KINDS, QUESTIONS, SECTIONS, SENT, STYLISTS, STYLIST_AVATARS, STYLIST_COLORS, TABS, TIME_ROWS, WEEK,
  answer, applyStep, askMs, callAt, initState, isBooked, pressSteps, resultAt, slotId,
  type Call, type Kind, type Msg, type Question, type SalonState, type Step,
} from './salon'
import { HANDLER, STEPS, TOOL } from './code'

const DURATION: Record<Exclude<Kind, 'ask'>, number> = { tab: 500, code: 500, mark: 600, again: 600 }
/** 訂到時徽章飛過去的時間 */
const FLY_MS = 1100

const CALENDAR_ICON = '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>'
const BOLT_ICON = '<svg viewBox="0 0 24 24"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>'

const esc = (s: string) => kit.esc(s)
const json = (v: unknown): string => {
  if (Array.isArray(v)) return v.length ? `[ ${v.map(json).join(', ')} ]` : '[]'
  if (v && typeof v === 'object') {
    const entries = Object.entries(v)
    return entries.length ? `{ ${entries.map(([k, x]) => `${k}: ${json(x)}`).join(', ')} }` : '{}'
  }
  return typeof v === 'string' ? `"${v}"` : String(v)
}

type Props = { tabs?: string[] }

export default defineActor<Kind, Step, Props, SalonState, string>({
  name: 'salon-agent',
  selfPress: true,
  kinds: [...KINDS],

  duration: (kind, step, _props, prev) => (kind === 'ask' ? askMs(answer(prev ?? initState(), step.ask!).calls.length) : DURATION[kind]),
  autoFocus: () => false,

  init: () => initState(),
  apply: applyStep,

  mount(root, props) {
    root.classList.add('A-salon-agent')
    const pressable = !!root.closest('[data-pressable]')
    if (pressable) root.classList.add('sa-pressable')
    const btn = (name: string, cls: string, label: string) =>
      pressable ? `<button type="button" class="${cls}" data-t="${name}">${label}</button>` : `<div class="${cls}" data-t="${name}">${label}</div>`

    const tabs = Object.entries(TABS).filter(([k]) => !props.tabs || props.tabs.includes(k))

    root.innerHTML = `
      <div class="sa-wrap">
        <section class="sa-panel" data-name="panel">
          <div class="sa-top">
            <div class="sa-tabs" data-name="tabs">${tabs.length > 1 ? tabs.map(([k, v]) => btn(`tab:${k}`, 'sa-tab', v)).join('') : ''}</div>
            <span class="sa-sim" data-name="sim">模擬畫面</span>
          </div>
          <div class="sa-view sa-app" data-name="calendar">
            <div class="sa-nav">
              <span class="sa-title"><i></i>Acme 沙龍預約</span>
              <span class="sa-legend">設計師：${STYLISTS.map((n) => `<span><em style="border-color:${STYLIST_COLORS[n]}">${STYLIST_AVATARS[n]}</em>${n}</span>`).join('')}</span>
            </div>
            <table class="sa-week">
              <thead><tr><th></th>${WEEK.map((d) => `<th><small>${d.day}</small><b>${d.date}</b></th>`).join('')}</tr></thead>
              <tbody>${TIME_ROWS.map(
                (time) => `<tr><td class="sa-time">${time}</td>${WEEK.map((d) => {
                  const cell = d.byTime[time]
                  if (!cell) return '<td></td>'
                  const color = STYLIST_COLORS[cell.stylist]
                  return `<td><span class="sa-who" data-slot="${slotId(d.isoDate, time)}"><span class="sa-badge" style="background:${color}">${CALENDAR_ICON}</span><em style="border-color:${color}">${STYLIST_AVATARS[cell.stylist]}</em></span></td>`
                }).join('')}</tr>`,
              ).join('')}</tbody>
            </table>
          </div>
          <div class="sa-view sa-peek" data-name="log"></div>
          <div class="sa-view sa-code" data-name="code">
            <div class="sa-sections">${Object.entries(SECTIONS).map(([k, v]) => btn(`code:${k}`, 'sa-section', v)).join('')}</div>
            <div class="sa-src" data-src="tool"><p>support-app-tools.yaml（節錄）</p><pre>${TOOL.map((l) => `<span${l.part ? ` data-part="${l.part}"` : ''}>${esc(l.text)}</span>`).join('')}</pre></div>
            <div class="sa-src" data-src="handler"><p>SupportDemo.tsx（節錄，中文註解是本課加的）</p><pre>${esc(HANDLER)}</pre></div>
            <div class="sa-src" data-src="steps"><p>用 onagent CLI 做自己的版本</p><ol>${STEPS.map((s) => `<li><b>${s.title}</b><code>${esc(s.cmd)}</code><small>${s.note}</small></li>`).join('')}</ol></div>
          </div>
          <div class="sa-bar">${btn('again', 'sa-again', '重新開始')}<div class="sa-slot"></div></div>
        </section>
        <section class="sa-phone" data-name="phone">
          <div class="sa-screen">
            <header><span class="sa-bolt">${BOLT_ICON}</span><div><b>客服</b><small>模擬 · 沒有連到真的 AI</small></div></header>
            <div class="sa-thread" data-name="thread"></div>
            <footer>
              <div class="sa-chips" data-name="chips">${Object.entries(QUESTIONS).map(([k, v]) => btn(`ask:${k}`, 'sa-chip', v)).join('')}</div>
              <div class="sa-input"><span></span><i><svg viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7"/></svg></i></div>
              <div class="sa-powered">Powered by <b>onagent</b></div>
            </footer>
          </div>
        </section>
        <span class="sa-fly" hidden>${CALENDAR_ICON}</span>
      </div>`

    const q = <E extends Element = HTMLElement>(sel: string) => root.querySelector(sel) as unknown as E
    const all = (sel: string) => [...root.querySelectorAll<HTMLElement>(sel)]
    const wrap = q('.sa-wrap')
    const thread = q('.sa-thread')
    const peek = q('.sa-peek')
    const fly = q('.sa-fly')
    const input = q('.sa-input span')
    const drawn = new Map<Element, string>()
    const html = (el: Element, value: string) => {
      if (drawn.get(el) === value) return
      drawn.set(el, value)
      el.innerHTML = value
    }
    const bubble = (m: Msg) => `<div class="sa-row is-${m.from}"><p>${esc(m.text)}</p></div>`
    const card = (c: Call, done: boolean) =>
      `<div class="sa-call"><div class="sa-call-head"><code>${c.name}</code><span class="${done ? 'is-done' : ''}">${done ? '已回傳' : '執行中'}</span></div><dl><dt>參數</dt><dd>${esc(json(c.args))}</dd><dt>回傳</dt><dd>${done ? esc(json(c.result)) : '…'}</dd></dl></div>`

    /** 上次為哪一段捲過程式 */

    let scrolled = ''


    return {
      render(frame) {
        const view = frame.view
        if (!view) return
        const kind = view.ev?.kind as string | undefined
        const mine = !!kind && (KINDS as readonly string[]).includes(kind)
        const st = kind === 'hide' ? view.prev : view.state
        const from = mine ? view.prev : st
        const p = mine ? view.ev!.p : 1
        const asking = mine && kind === 'ask' && p < 1
        const local = asking ? p * askMs(st.calls.length - from.calls.length) : Infinity
        const added = st.calls.slice(from.calls.length)

        // 對話
        let msgs = st.msgs
        let thinking = false
        let typed = ''
        if (asking) {
          const [user, reply] = st.msgs.slice(-2)
          msgs = from.msgs
          if (local < SENT) typed = user.text.slice(0, Math.ceil(user.text.length * kit.clamp(local / (SENT - 150))))
          else {
            msgs = [...msgs, user]
            if (local >= callAt(added.length)) msgs = [...msgs, reply]
            else thinking = true
          }
        }
        html(thread, `<div class="sa-day">Today</div>${msgs.slice(-8).map(bubble).join('')}${thinking ? '<div class="sa-row is-ai"><p class="sa-dots"><i></i><i></i><i></i></p></div>' : ''}`)
        kit.setIf(input, 'text', typed || '問問這週誰有空檔…')
        input.classList.toggle('is-typing', !!typed)

        // 幕後
        const shown = asking ? [...from.calls.map((c) => card(c, true)), ...added.flatMap((c, i) => (local >= callAt(i) ? [card(c, local >= resultAt(i))] : []))] : st.calls.map((c) => card(c, true))
        html(peek, shown.length ? shown.slice(-3).join('') : '<p class="sa-empty">還沒有工具呼叫。點一句問話，看 AI 助理叫了哪個工具。</p>')

        // 週曆:訂位、取消在 book_appointment 回傳時才改
        const bookIndex = added.findIndex((c) => c.name === 'book_appointment')
        const changeAt = bookIndex < 0 ? 0 : resultAt(bookIndex)
        const booked = asking && local < changeAt ? from.mine : st.mine
        const fresh = mine && kind === 'ask' ? st.mine.find((id) => !from.mine.includes(id)) : undefined
        const flying = asking && !!fresh && local >= changeAt && local < changeAt + FLY_MS
        for (const el of all('.sa-who')) {
          const id = el.dataset.slot!
          const cut = id.lastIndexOf('-')
          const on = isBooked(booked, id.slice(0, cut), id.slice(cut + 1) as (typeof TIME_ROWS)[number])
          el.classList.toggle('is-booked', on && !(flying && id === fresh))
          el.classList.toggle('is-mine', booked.includes(id))
        }

        for (const el of all('.sa-tab')) el.classList.toggle('is-on', el.dataset.t === `tab:${st.tab}`)
        q('.sa-app').hidden = st.tab !== 'app'
        peek.hidden = st.tab !== 'peek'
        q('.sa-code').hidden = st.tab !== 'code'
        for (const el of all('.sa-section')) el.classList.toggle('is-on', el.dataset.t === `code:${st.section}`)
        for (const el of all('.sa-src')) el.hidden = el.dataset.src !== st.section
        for (const el of all('[data-part]')) el.classList.toggle('is-mark', el.dataset.part === st.mark)
        // 窄畫面程式放不下:把旁白正在講的那一段捲到看得到(只在換段落或版面大小變了才捲,之後學員自己捲不會被拉回去)
        if (st.tab === 'code') {
          const src = all('.sa-src').find((el) => el.dataset.src === st.section)
          const marked = src?.querySelector<HTMLElement>('.is-mark')
          const at = src && `${st.section}:${st.mark}:${src.clientWidth}x${src.clientHeight}`
          if (src && src.clientHeight && at !== scrolled) {
            scrolled = at!
            const scale = src.getBoundingClientRect().height / (src.offsetHeight || 1) || 1
            src.scrollTop = marked ? src.scrollTop + (marked.getBoundingClientRect().top - src.getBoundingClientRect().top) / scale - src.clientHeight * 0.2 : 0
          }
        } else scrolled = ''

        // 徽章:先在畫面中間放大,再縮小飛到那一格
        fly.hidden = true
        if (flying && st.tab === 'app') {
          const cell = q(`[data-slot="${fresh}"]`)
          const box = wrap.getBoundingClientRect()
          const r = cell.getBoundingClientRect()
          if (r.width && box.width) {
            const scale = box.width / (wrap.offsetWidth || 1)
            const end = [(r.right - box.left) / scale - 4, (r.top - box.top) / scale + 4]
            const start = [wrap.offsetWidth / 2, wrap.offsetHeight / 2]
            const k = (local - changeAt) / FLY_MS
            const move = kit.ease.inOutCubic(kit.clamp((k - 0.5) / 0.5))
            const size = k < 0.2 ? kit.lerp(1.5, 4.2, k / 0.2) : kit.lerp(4, 1, move)
            const who = WEEK.flatMap((d) => TIME_ROWS.map((t) => [slotId(d.isoDate, t), d.byTime[t]?.stylist] as const)).find(([id]) => id === fresh)![1]!
            fly.hidden = false
            Object.assign(fly.style, { left: `${kit.lerp(start[0], end[0], move)}px`, top: `${kit.lerp(start[1], end[1], move)}px`, background: STYLIST_COLORS[who], transform: `scale(${size.toFixed(3)})` })
          }
        }
        const active = asking ? view.ev!.step.ask : undefined
        for (const el of all('.sa-chip')) el.classList.toggle('is-on', el.dataset.t === `ask:${active as Question}`)
      },
      press: (name) => pressSteps(name),
      target(name) {
        if (name === 'window') return root
        if (name === 'slot') return q('.sa-slot')
        if (name === 'booked') return root.querySelector<HTMLElement>('.sa-who.is-mine')
        if (name.startsWith('tab:') || name.startsWith('ask:') || name === 'again') return root.querySelector<HTMLElement>(`[data-t="${name}"]`)
        return root.querySelector<HTMLElement>(`[data-name="${name}"]`)
      },
    }
  },
})
