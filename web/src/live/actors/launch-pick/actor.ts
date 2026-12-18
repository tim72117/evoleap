// 演員 launch-pick:上線前的另外兩個選擇(從做好到上線 · 序章 0.2),和 launch-plan 同一種呈現:選一格、請客人試用、看請求走過哪幾站。
//   props.part: "domain"(網址:免費網址或自己的網域)或 "secret"(寄信金鑰:寫在畫面的程式裡或放在伺服器的設定)
//   { "pick": "free" }     domain 選 free / own;secret 選 front / server
//   { "visit": true }      請客人試用(要先選)
//   { "restart": true }    重來
// 學員直接操作(selfPress + press):點格子。目標:window、board、pick:<選項>、visit、restart、phone
import { kit } from '../../kit'
import { defineActor } from '../../types'
import { webSize } from '../../webSize'
import '../launch-plan/actor.css'
import './actor.css'
import { anyoneIcon, checkBadge, codeIcon, crossBadge, mailIcon, phoneIcon, serverIcon, staticIcon, urlIcon } from '../launch-plan/art'
import { KINDS, OPTIONS, applyStep, flowOf, initState, pressSteps, resultOf, solved, type Hop, type Kind, type PlanState, type Step } from './plan'

const DURATION: Record<Kind, number> = { pick: 900, visit: 1400, restart: 500 }
const ICON: Record<Hop['icon'], () => string> = { phone: phoneIcon, url: urlIcon, static: staticIcon, server: serverIcon, code: codeIcon, anyone: anyoneIcon, mail: mailIcon }
const OPTION_ICON: Record<string, () => string> = { free: urlIcon, own: urlIcon, front: codeIcon, server: serverIcon }

export default defineActor<Kind, Step, Record<string, unknown>, PlanState, string>({
  name: 'launch-pick',
  page: true,
  selfPress: true,
  kinds: [...KINDS],
  duration: (kind) => DURATION[kind],
  autoFocus: () => false,
  cursor(kind, step) {
    return { moves: [{ at: 120, target: kind === 'pick' ? `pick:${step.pick}` : kind, shape: 'pointer' }], clickAt: 200 }
  },
  init: initState,
  apply: applyStep,

  mount(root, props) {
    root.classList.add('A-launch-plan', 'A-launch-pick')
    const fit = props.look === 'card' ? webSize(root) : null
    const part = props.part === 'secret' ? 'secret' : 'domain'
    const pressable = !!root.closest('[data-pressable]')
    const tag = pressable ? 'button type="button"' : 'div'
    const end = pressable ? 'button' : 'div'
    const { question, options } = OPTIONS[part]
    root.innerHTML = `
      <div class="lp-board" data-t="board">
        <section class="lp-dest">
          <div class="lp-head"><h3>${question}</h3></div>
          <div class="lk-picks">${options.map((o) => `<${tag} class="lp-slot lk-slot" data-t="pick:${o.id}" aria-label="${o.label}">${OPTION_ICON[o.id]()}<span>${o.label}</span><small>${o.sub}</small></${end}>`).join('')}</div>
        </section>
        <div class="lp-guest" data-t="phone">
          <${tag} class="lp-go" data-t="visit">請客人試用</${end}>
          <div class="lp-flows"><div class="lp-flow" data-t="flow"></div></div>
        </div>
        <div class="lp-foot"><p class="lp-verdict" aria-live="polite"></p><${tag} class="lp-again" data-t="restart">重來</${end}></div>
      </div>`
    const q = <E extends Element = HTMLElement>(sel: string) => root.querySelector(sel) as unknown as E
    let latest: PlanState | null = null

    return {
      render(frame) {
        fit?.()
        root.classList.toggle('lp-narrow', root.getBoundingClientRect().width < 640)
        const view = frame.view
        if (!view) return
        const st = view.state
        latest = st
        for (const o of options) q(`[data-t="pick:${o.id}"]`).classList.toggle('is-on', st.pick === o.id)
        q('[data-t="visit"]').classList.toggle('is-ready', !!st.pick && !st.visited)
        const r = st.visited ? resultOf(st) : null
        const box = q('[data-t="flow"]')
        box.className = `lp-flow${st.visited ? ' is-run' : ''}${r ? ` is-${r.tone}` : ''}`
        const hops = flowOf(st)
        kit.setIf(
          box,
          'html',
          hops
            .map((h, k) => {
              const last = k === hops.length - 1
              return `${k ? '<i class="lp-arrow" aria-hidden="true"></i>' : ''}<span class="lp-node${last && r ? ` is-${r.tone}` : ''}">${ICON[h.icon]()}<b>${h.label}</b>${last && r ? (r.tone === 'ok' ? checkBadge() : crossBadge()) : ''}</span>`
            })
            .join(''),
        )
        kit.setIf(q('.lp-verdict'), 'text', st.visited ? (r?.text ?? '') : '')
        q('.lp-verdict').classList.toggle('is-ok', st.visited && solved(st))
      },
      press: (name) => (latest ? pressSteps(latest, name) : null),
      target(name) {
        if (name === 'window') return root
        if (name === 'board') return q('.lp-board')
        return q(`[data-t="${name}"]`)
      },
    }
  },
})
