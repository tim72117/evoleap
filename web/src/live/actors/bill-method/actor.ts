// 演員 bill-method:一種收費方式(先做訂閱)的圖像說明(如何獲利 · 3.1 收費方式與定價)。
// 用 props.part 分成三個分頁:cycle 收費循環、fit 適用的服務、care 要注意的事項;沒寫就三段都畫。
//
// 動作(都是單純觀看,不停影片):
//   { "cycle": 1..4 }          點亮收費循環的第幾站(1 使用者訂閱、2 自動扣款、3 持續使用、4 停付即失效)
//   { "plan": "month|year" }   切換月繳或年繳
//   { "fit": "ongoing|data|cost|value" }   選一張適用的服務
//   { "care": "reason|cancel|monthly|fail|remind|truth" }   選一個要注意的事項
//   { "restart": true }        全部回到一開始
// 學員直接操作(selfPress + press):點圖卡。目標:window、cycle:N、plan:month|year、fit:<id>、care:<id>、restart。
import { kit } from '../../kit'
import { defineActor } from '../../types'
import { webSize } from '../../webSize'
import './actor.css'
import { icon } from './art'
import { CARE, CYCLE, FIT, KINDS, PARTS, PLAN_LABEL, PLAN_NOTE, applyStep, initState, pressSteps, type BillState, type Card, type Kind, type Part, type Step } from './model'

const DURATION: Record<Kind, number> = { cycle: 900, plan: 700, fit: 800, care: 800, restart: 400 }
const HINT: Record<Part, string> = { cycle: '點一站，看這一步發生什麼事', fit: '點一張卡，看為什麼適合', care: '點一張卡，看沒做會怎樣' }

export default defineActor<Kind, Step, Record<string, unknown>, BillState, string>({
  name: 'bill-method',
  page: true,
  selfPress: true,
  kinds: [...KINDS],
  duration: (kind) => DURATION[kind],
  autoFocus: () => false,
  interrupts: () => false,
  cursor(kind, step) {
    const target = kind === 'cycle' ? `cycle:${step.cycle}` : kind === 'plan' ? `plan:${step.plan}` : kind === 'fit' ? `fit:${step.fit}` : kind === 'care' ? `care:${step.care}` : 'restart'
    return { moves: [{ at: 120, target, shape: 'pointer' }], clickAt: 200 }
  },
  init: initState,
  apply: applyStep,

  mount(root, props) {
    root.classList.add('A-bill-method')
    const fit = props.look === 'card' ? webSize(root) : null
    const parts: Part[] = PARTS.includes(props.part as Part) ? [props.part as Part] : [...PARTS]
    const pressable = !!root.closest('[data-pressable]')
    const tag = pressable ? 'button type="button"' : 'div'
    const end = pressable ? 'button' : 'div'
    const card = (kind: string, c: Card) =>
      `<${tag} class="bm-card" data-t="${kind}:${c.id}">${icon(c.id, c.title)}<b>${c.title}</b><span>${c.sub}</span></${end}>`

    const cycle = `<section class="bm-sec" data-part="cycle">
        <div class="bm-plan"><span class="bm-lab">繳費週期</span>
          <${tag} class="bm-chip" data-t="plan:month">${PLAN_LABEL.month}</${end}><${tag} class="bm-chip" data-t="plan:year">${PLAN_LABEL.year}</${end}>
          <span class="bm-note"></span></div>
        <div class="bm-track">${CYCLE.map((c, i) => `${i ? '<i class="bm-arrow" aria-hidden="true"></i>' : ''}${card('cycle', c)}`).join('')}</div>
        <div class="bm-loop" aria-hidden="true">${icon('repeat', '續約')}<span>續約後回到「自動扣款」，一圈一圈循環</span></div>
        <p class="bm-detail" data-d="cycle"></p></section>`
    const grid = (part: Part, kind: string, list: Card[], cols: string) =>
      `<section class="bm-sec" data-part="${part}"><div class="bm-grid ${cols}">${list.map((c) => card(kind, c)).join('')}</div><p class="bm-detail" data-d="${part}"></p></section>`

    root.innerHTML = `<div class="bm-board" data-t="board">
      ${parts.includes('cycle') ? cycle : ''}${parts.includes('fit') ? grid('fit', 'fit', FIT, 'is-4') : ''}${parts.includes('care') ? grid('care', 'care', CARE, 'is-6') : ''}
      <div class="bm-foot"><p class="bm-hint">${parts.length === 1 ? HINT[parts[0]] : '點圖卡看說明'}</p><${tag} class="bm-again" data-t="restart">重來</${end}></div></div>`
    const q = <E extends Element = HTMLElement>(sel: string) => root.querySelector(sel) as unknown as E
    const qa = (sel: string) => [...root.querySelectorAll<HTMLElement>(sel)]
    let latest: BillState | null = null

    return {
      render(frame) {
        fit?.()
        root.classList.toggle('bm-narrow', root.getBoundingClientRect().width < 640)
        const view = frame.view
        if (!view) return
        const st = view.state
        latest = st
        if (parts.includes('cycle')) {
          for (const el of qa('[data-t^="cycle:"]')) {
            const n = Number(el.dataset.t!.split(':')[1])
            el.classList.toggle('is-lit', n <= st.cycle)
            el.classList.toggle('is-on', n === st.cycle)
          }
          qa('.bm-arrow').forEach((el, i) => el.classList.toggle('is-lit', i + 1 < st.cycle))
          for (const el of qa('[data-t^="plan:"]')) el.classList.toggle('is-on', el.dataset.t === `plan:${st.plan}`)
          kit.setIf(q('.bm-note'), 'text', PLAN_NOTE[st.plan])
          q('.bm-loop').classList.toggle('is-lit', st.cycle >= 4)
          kit.setIf(q('[data-d="cycle"]'), 'text', st.cycle ? CYCLE[st.cycle - 1].detail : '')
        }
        const pick = (part: 'fit' | 'care', list: Card[]) => {
          if (!parts.includes(part)) return
          for (const el of qa(`[data-t^="${part}:"]`)) el.classList.toggle('is-on', el.dataset.t === `${part}:${st[part]}`)
          kit.setIf(q(`[data-d="${part}"]`), 'text', list.find((c) => c.id === st[part])?.detail ?? '')
        }
        pick('fit', FIT)
        pick('care', CARE)
        const touched = (parts.includes('cycle') && st.cycle > 0) || (parts.includes('fit') && !!st.fit) || (parts.includes('care') && !!st.care)
        q('.bm-again').classList.toggle('is-ready', touched)
      },
      press: (name) => (latest ? pressSteps(latest, name) : null),
      target(name) {
        if (name === 'window') return root
        if (name === 'board') return q('.bm-board')
        return q(`[data-t="${name}"]`)
      },
    }
  },
})
