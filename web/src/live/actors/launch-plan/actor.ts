// 演員 launch-plan:上線前想清楚「放哪裡、資料存哪」(從做好到上線 · 序章 0.2)。用圖像呈現:
// 兩個部分(菜單頁、訂購單)各是一張小圖,放到「靜態網站託管」或「伺服器」的圖上;訂購單放伺服器時,
// 再選資料存「我的電腦」或「雲端資料庫」;最後請客人的手機試用,看每個部分是通是不通。
//
// 動作(依序操作;對不上狀態時載入就報錯):
//   { "put": "menu", "to": "static" }   把菜單頁(menu)或訂購單(order)放到靜態網站託管(static)或伺服器(server)
//   { "save": "cloud" }                 訂購單在伺服器時,資料存在自己的電腦(local)或雲端資料庫(cloud)
//   { "visit": true }                   請客人試用(兩個部分都放好才行)
//   { "restart": true }                 全部重來
// 學員直接操作(selfPress + press):點圖上的格子。目標:window、board、put:<部分>:<位置>、save:<local|cloud>、visit、restart、phone、result:<部分>
import { kit } from '../../kit'
import { defineActor } from '../../types'
import { webSize } from '../../webSize'
import './actor.css'
import { NODE_ICON, NODE_LABEL, checkBadge, cloudDbIcon, crossBadge, laptopIcon, menuIcon, orderIcon, serverIcon, staticIcon, warnBadge } from './art'
import { KINDS, PARTS, WHERE, applyStep, flowOf, initState, pressSteps, ready, results, solved, type Kind, type Part, type PlanState, type Step, type Where } from './plan'

const DURATION: Record<Kind, number> = { put: 900, save: 900, visit: 1400, restart: 500 }
const PART_ICON: Record<Part, () => string> = { menu: menuIcon, order: orderIcon }
const BADGE = { ok: checkBadge, warn: warnBadge, bad: crossBadge }

export default defineActor<Kind, Step, Record<string, unknown>, PlanState, string>({
  name: 'launch-plan',
  page: true,
  selfPress: true,
  kinds: [...KINDS],
  duration: (kind) => DURATION[kind],
  autoFocus: () => false,
  cursor(kind, step) {
    const target = kind === 'put' ? `put:${step.put}:${step.to}` : kind === 'save' ? `save:${step.save}` : kind
    return { moves: [{ at: 120, target, shape: 'pointer' }], clickAt: 200 }
  },
  init: initState,
  apply: applyStep,

  mount(root, props) {
    root.classList.add('A-launch-plan')
    // 網頁大小呈現:字級除掉舞台縮放倍率,頂端讓開標題列
    const fit = props.look === 'card' ? webSize(root) : null
    // 分頁用:props.part 只畫那一個部分(menu 或 order);沒寫就兩個都畫
    const parts: Part[] = props.part === 'menu' || props.part === 'order' ? [props.part] : ['menu', 'order']
    const pressable = !!root.closest('[data-pressable]')
    const tag = pressable ? 'button type="button"' : 'div'
    const end = pressable ? 'button' : 'div'
    /** 一個格子:虛線的空位,放進東西就變實心的圖 */
    const slot = (name: string, icon: string, label: string, extra = '') => `<${tag} class="lp-slot ${extra}" data-t="${name}" aria-label="${label}">${icon}<span>${label}</span></${end}>`
    const dest = (w: Where, icon: string) => `
      <section class="lp-dest" data-where="${w}">
        <div class="lp-head">${icon}<h3>${WHERE[w]}</h3></div>
        <div class="lp-slots">${parts.map((p) => slot(`put:${p}:${w}`, PART_ICON[p](), PARTS[p])).join('')}</div>
        ${w === 'server' && parts.includes('order') ? `<div class="lp-store"><p>訂單的資料存在哪?</p><div class="lp-slots">${slot('save:local', laptopIcon(), '我的電腦')}${slot('save:cloud', cloudDbIcon(), '雲端資料庫')}</div></div>` : ''}
      </section>`
    root.innerHTML = `
      <div class="lp-board" data-t="board">
        <div class="lp-dests">${dest('static', staticIcon())}${dest('server', serverIcon())}</div>
        <div class="lp-guest" data-t="phone">
          <${tag} class="lp-go" data-t="visit">請客人試用</${end}>
          <div class="lp-flows">${parts.map((p) => `<div class="lp-flow" data-t="flow:${p}"></div>`).join('')}</div>
        </div>
        <div class="lp-foot"><p class="lp-verdict" aria-live="polite"></p><${tag} class="lp-again" data-t="restart">重來</${end}></div>
      </div>`
    const q = <E extends Element = HTMLElement>(sel: string) => root.querySelector(sel) as unknown as E
    let latest: PlanState | null = null

    return {
      render(frame) {
        fit?.()
        // 畫面實際寬度(螢幕 px,不是舞台座標)窄時改成一欄
        root.classList.toggle('lp-narrow', root.getBoundingClientRect().width < 640)
        const view = frame.view
        if (!view) return
        const st = view.state
        latest = st
        for (const p of parts) for (const w of ['static', 'server'] as Where[]) q(`[data-t="put:${p}:${w}"]`).classList.toggle('is-on', st[p] === w)
        if (parts.includes('order')) {
          q('.lp-store').classList.toggle('is-open', st.order === 'server')
          for (const s of ['local', 'cloud']) q(`[data-t="save:${s}"]`).classList.toggle('is-on', st.store === s)
        }
        q('[data-t="visit"]').classList.toggle('is-ready', ready(st) && !st.visited)
        const shown = st.visited ? results(st) : []
        for (const p of parts) {
          const r = shown.find((x) => x.part === p)
          const nodes = flowOf(st, p)
          const box = q(`[data-t="flow:${p}"]`)
          box.className = `lp-flow${st.visited ? ' is-run' : ''}${r ? ` is-${r.tone}` : ''}`
          const hops = nodes.map((n, k) => {
            const last = k === nodes.length - 1
            const badge = last && r ? BADGE[r.tone]() : ''
            return `${k ? '<i class="lp-arrow" aria-hidden="true"></i>' : ''}<span class="lp-node${last && r ? ` is-${r.tone}` : ''}">${NODE_ICON[n]()}<b>${NODE_LABEL[n]}</b>${badge}</span>`
          })
          kit.setIf(box, 'html', `<span class="lp-pic">${PART_ICON[p]()}</span>${hops.join('')}`)
        }
        kit.setIf(q('.lp-verdict'), 'text', st.visited ? (solved(st) ? (parts.length === 2 ? '分工正確:只有畫面放靜態託管,要存資料的放伺服器和雲端資料庫' : parts[0] === 'menu' ? '放對了:只有畫面的頁面,放靜態託管就夠' : '放對了:要存資料的訂購單,放伺服器,資料存雲端資料庫') : (shown.find((x) => x.tone !== 'ok')?.text ?? '')) : '')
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
