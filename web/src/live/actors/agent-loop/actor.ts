// 演員 agent-loop:AI 助理(agent)怎麼運作、怎麼在推論中呼叫工具。
// 上面是三方(客人、AI 模型、你的程式),亮的是現在輪到誰;下面是對話紀錄,每一步多一則:客人問 → 模型推論 → 模型「說」要呼叫工具 → 你的程式執行 → 結果回到對話 → 模型再推論 → 回答。
//   props.scenarios: [{ id, label, events: [{ k: user|think|call|run|result|answer, text, tool, args, data, note }] }]
//   { "scenario": "wed" }   換情境(從頭開始)
//   { "next": true }        演下一步(next: 3 一次演三步)
//   { "restart": true }     這個情境從頭來
// 學員直接操作(selfPress + press):點情境、下一步、重來。目標:window、board、scenario:<id>、next、restart、stage:<user|model|app>、log、msg:N(從 0 起算)
import { kit } from '../../kit'
import { defineActor } from '../../types'
import { webSize } from '../../webSize'
import '../launch-plan/actor.css'
import './actor.css'
import { KINDS, applyStep, counts, initState, parseScenarios, pressSteps, stageOf, type AgentEvent, type Kind, type PlanState, type Scenario, type Stage, type Step } from './plan'

const DURATION: Record<Kind, number> = { scenario: 500, next: 1100, restart: 400 }
const WHO: Record<AgentEvent['k'], { stage: Stage; tag: string }> = {
  user: { stage: 'user', tag: '客人' },
  think: { stage: 'model', tag: '模型推論(客人看不到)' },
  call: { stage: 'model', tag: '模型提出工具呼叫' },
  run: { stage: 'app', tag: '你的程式執行' },
  result: { stage: 'app', tag: '結果交回模型' },
  answer: { stage: 'model', tag: '模型回答客人' },
}
const NODES: { id: Stage; label: string; sub: string }[] = [
  { id: 'user', label: '客人', sub: '打字問問題' },
  { id: 'model', label: 'AI 模型', sub: '推論、決定呼叫什麼' },
  { id: 'app', label: '你的程式', sub: '執行工具(handler)' },
]
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

function bubble(e: AgentEvent, n: number, isNew: boolean): string {
  const { stage, tag } = WHO[e.k]
  let body = ''
  if (e.k === 'call') body = `<code>${esc(e.tool ?? '')}(${esc(JSON.stringify(e.args ?? {}))})</code>`
  else if (e.k === 'result') body = `<code>${esc(e.tool ? `${e.tool} → ` : '')}${esc(e.data ?? '')}</code>`
  else body = `<span>${esc(e.text ?? '')}</span>`
  return `<li class="al-msg al-${e.k} al-by-${stage}${isNew ? ' is-new' : ''}" data-t="msg:${n}"><i class="al-tag">${tag}</i>${body}</li>`
}

export default defineActor<Kind, Step, Record<string, unknown>, PlanState, string>({
  name: 'agent-loop',
  page: true,
  selfPress: true,
  kinds: [...KINDS],
  duration: (kind) => DURATION[kind],
  autoFocus: () => false,
  cursor(kind, step) {
    return { moves: [{ at: 120, target: kind === 'scenario' ? `scenario:${step.scenario}` : kind, shape: 'pointer' }], clickAt: 200 }
  },
  init: initState,
  apply: applyStep,

  mount(root, props) {
    root.classList.add('A-launch-plan', 'A-agent-loop')
    const fit = props.look === 'card' ? webSize(root) : null
    const scenarios: Scenario[] = parseScenarios(props.scenarios)
    const pressable = !!root.closest('[data-pressable]')
    const tag = pressable ? 'button type="button"' : 'div'
    const end = pressable ? 'button' : 'div'
    root.innerHTML = `
      <div class="lp-board" data-t="board">
        <div class="al-scen">${scenarios.map((s) => `<${tag} class="lp-slot al-chip" data-t="scenario:${s.id}">${esc(s.label)}</${end}>`).join('')}</div>
        <div class="al-stages">${NODES.map((n) => `<div class="al-node" data-t="stage:${n.id}"><b>${n.label}</b><small>${n.sub}</small></div>`).join('<i class="lp-arrow al-arrow" aria-hidden="true"></i>')}</div>
        <p class="al-count" aria-live="polite"></p>
        <ol class="al-log" data-t="log"></ol>
        <p class="lp-verdict al-note" aria-live="polite"></p>
        <div class="lp-foot"><${tag} class="lp-go al-next" data-t="next">下一步</${end}><${tag} class="lp-again" data-t="restart">重來</${end}></div>
      </div>`
    const q = <E extends Element = HTMLElement>(sel: string) => root.querySelector(sel) as unknown as E
    let latest: PlanState | null = null
    let lastShown = 0

    return {
      render(frame) {
        fit?.()
        root.classList.toggle('lp-narrow', root.getBoundingClientRect().width < 640)
        const view = frame.view
        if (!view) return
        const st = view.state
        latest = st
        const events = scenarios.find((s) => s.id === st.scenario)!.events
        const shown = events.slice(0, st.shown)
        const last = shown[shown.length - 1]
        for (const s of scenarios) q(`[data-t="scenario:${s.id}"]`).classList.toggle('is-on', s.id === st.scenario)
        const active = stageOf(last)
        for (const n of NODES) q(`[data-t="stage:${n.id}"]`).classList.toggle('is-active', n.id === active)
        const c = counts(shown)
        kit.setIf(q('.al-count'), 'text', st.shown ? `模型推論 ${c.thinks} 次、呼叫工具 ${c.calls} 次` : '按「下一步」,看一句話怎麼走完一圈')
        const grew = st.shown > lastShown
        kit.setIf(q('.al-log'), 'html', shown.map((e, i) => bubble(e, i, grew && i === shown.length - 1)).join(''))
        lastShown = st.shown
        const log = q('.al-log')
        log.scrollTop = log.scrollHeight
        kit.setIf(q('.al-note'), 'text', last?.note ?? '')
        const done = st.shown >= events.length
        q('[data-t="next"]').classList.toggle('is-ready', !done)
        kit.setIf(q('[data-t="next"]'), 'text', done ? '這一圈走完了' : '下一步')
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
