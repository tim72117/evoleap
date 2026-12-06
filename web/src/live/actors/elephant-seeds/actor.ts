// 演員 elephant-seeds:大象搬運種子。左邊的母樹林有三種果樹,右邊是沒有樹的空地。
// 學員點樹讓大象吃果子,點地面讓它走過去,按「排便」讓種子落地,按「發芽」看樹苗長在哪裡。
// 重點:種子落在母樹旁邊,森林不會擴大;大象走遠再排便,森林就被帶到遠方。數量與時間是示意,不是實測。
//
// 動作:
//   { "eat": "a" }      走到那棵樹吃果子(a、b、c:野芒果、榕樹、大果樹);肚子最多裝 6 顆
//   { "walk": 0.8 }     走到這個位置(0 最左、1 最右)
//   { "dung": true }    在現在的位置排便,肚子裡的種子落地
//   { "grow": true }    地上的種子發芽
//   { "again": true }   重來
// 學員直接操作(selfPress + press)。目標:window、field、hud、tree:<a|b|c>、gap、elephant、gut、dung、grow、again、slot
import { kit } from '../../kit'
import { defineActor } from '../../types'
import './actor.css'
import { defs, dung, elephant, ground, preloadElephant, sky, sprout, tree, type Species } from './art'
import { GAP_FROM, GUT_MAX, KINDS, TREES, applyStep, initState, messageOf, pressSteps, reach, type Kind, type SeedState, type Step } from './seeds'

const DURATION: Record<Kind, number> = { eat: 1800, walk: 1800, dung: 1500, grow: 2200, again: 800 }

const GROUND = 0.78
const SPECIES: Record<string, Species> = {
  a: { color: '#f0a417', canopy: 'round', tall: 0.95, wide: 0.95, fruit: 'drop' },
  b: { color: '#c93a1a', canopy: 'wide', tall: 0.85, wide: 1.1, fruit: 'round' },
  c: { color: '#7c3aed', canopy: 'tall', tall: 1.1, wide: 0.9, fruit: 'big' },
}

export default defineActor<Kind, Step, Record<string, never>, SeedState, string>({
  name: 'elephant-seeds',
  selfPress: true,
  kinds: [...KINDS],

  // 點樹、點地面、按鈕都會讓畫面產生新內容(種子、樹苗),要停下影片
  duration: (kind) => DURATION[kind],
  autoFocus: () => false,
  init: initState,
  apply: applyStep,

  mount(root) {
    root.classList.add('A-elephant-seeds')
    preloadElephant()
    const pressable = !!root.closest('[data-pressable]')
    const tag = pressable ? 'button type="button"' : 'div'
    const end = pressable ? 'button' : 'div'
    const btn = (name: string, label: string) => `<${tag} class="es-btn" data-t="${name}">${label}</${end}>`
    root.innerHTML = `
      <div class="es-wrap">
        <div class="es-field" data-t="ground:50">
          <svg class="es-svg" aria-hidden="true"></svg>
          ${TREES.map((t) => `<${tag} class="es-tree" data-t="tree:${t.id}" aria-label="${t.name}" data-mark="tree:${t.id}"></${end}>`).join('')}
          <i class="es-mark" data-mark="gap"></i><i class="es-mark" data-mark="elephant"></i>
        </div>
        <div class="es-hud">
          <div class="es-stats" data-name="gut"><span>肚子裡 <b class="es-gut"></b></span><span>最遠離母樹 <b class="es-reach"></b></span></div>
          <p class="es-say" aria-live="polite"></p>
          <div class="es-actions">${btn('dung', '排便')}${btn('grow', '發芽')}${btn('again', '重來')}<div class="es-slot"></div></div>
        </div>
      </div>
      <i class="es-send" hidden></i>`
    const q = <E extends Element = HTMLElement>(sel: string) => root.querySelector(sel) as unknown as E
    const field = q('.es-field')
    const svg = q<SVGSVGElement>('.es-svg')
    const send = q('.es-send')
    let latest: SeedState | null = null
    let redraw = () => {}
    const emit = (name: string) => {
      send.dataset.t = name
      send.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      delete send.dataset.t
    }
    if (pressable) {
      // 點地面:大象走過去(點到樹、按鈕由它們自己處理)
      field.addEventListener('click', (e) => {
        if ((e.target as Element).closest('.es-tree')) return
        e.stopPropagation()
        const r = field.getBoundingClientRect()
        emit(`ground:${Math.round(kit.clamp((e.clientX - r.left) / (r.width || 1)) * 100)}`)
      })
    }
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => (root.isConnected ? redraw() : ro?.disconnect())) : null
    ro?.observe(field)

    const box = (name: string, x: number, y: number, w: number, h: number) => {
      const el = root.querySelector<HTMLElement>(`[data-mark="${name}"]`)!
      Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` })
    }

    return {
      render(frame, ms) {
        const view = frame.view
        if (!view) return
        redraw = () => this.render(frame, ms)
        const kind = view.ev?.kind as string | undefined
        const mine = !!kind && (KINDS as readonly string[]).includes(kind)
        const st = kind === 'hide' ? view.prev : view.state
        const from = mine ? view.prev : st
        const p = mine ? view.ev!.p : 1
        latest = st
        const [w, h] = [field.clientWidth, field.clientHeight]
        if (!w || !h) return
        const s = Math.sqrt(w * h) / 700
        const e = kit.ease.inOutCubic(p)
        const x = kit.lerp(from.x, st.x, kind === 'walk' || kind === 'eat' ? e : 1)
        const moving = (kind === 'walk' || kind === 'eat') && p < 1 && Math.abs(st.x - from.x) > 0.001
        const faceRight = st.x >= from.x

        const gutN = Math.round(kit.lerp(from.gut.length, st.gut.length, kind === 'eat' ? kit.clamp((p - 0.6) / 0.4) : kind === 'dung' ? e : 1))
        kit.setIf(q('.es-gut'), 'text', `${gutN} / ${GUT_MAX} 顆`)
        kit.setIf(q('.es-reach'), 'text', st.seeds.length ? `${Math.round(reach(st) * 100)}%` : '—')
        kit.setIf(q('.es-say'), 'text', messageOf(st))
        q('.es-say').classList.toggle('is-warn', st.note === 'none' || st.note === 'full')

        const horizon = GROUND * h
        let out = defs() + sky(w, h, s, horizon) + ground(w, h, s, horizon, GAP_FROM)
        out += `<text x="${(GAP_FROM + 0.25) * w}" y="${horizon + 40 * s}" font-size="${21 * s}" fill="#7d6035" text-anchor="middle" font-weight="700" opacity=".85">沒有樹的空地</text>
          <text x="${0.24 * w}" y="${horizon + 40 * s}" font-size="${21 * s}" fill="#3f5a2c" text-anchor="middle" font-weight="700" opacity=".85">母樹林</text>`
        TREES.forEach((t, i) => (out += tree(t.x * w, horizon + 4 * s, s, SPECIES[t.id], i * 2.3)))
        // 落地的種子、樹苗(畫在大象前面:靠近地面的後畫)
        const growing = kind === 'grow' ? e : 1
        st.seeds.forEach((sd, i) => {
          const t = TREES.find((tr) => tr.id === sd.tree)!
          const wasThere = from.seeds[i]
          const drop = kind === 'dung' && !wasThere ? kit.clamp(p * 1.5 - (i % 3) * 0.12) : 1
          const y = horizon + (26 + (i % 3) * 14) * s
          if (sd.sprout) out += sprout(sd.x * w, y, s, t.color, wasThere?.sprout ? 1 : growing)
          else out += dung(sd.x * w, y - (1 - drop) * 46 * s, s, drop, t.color)
        })
        out += elephant(x * w, horizon + 30 * s, 300 * s, !faceRight && moving, moving ? p : 0, kind === 'eat' ? Math.sin(Math.min(1, p * 1.5) * Math.PI) : 0)
        svg.setAttribute('viewBox', `0 0 ${w} ${h}`)
        svg.innerHTML = out

        for (const t of TREES) box(`tree:${t.id}`, t.x * w - 70 * s, GROUND * h - 270 * s, 140 * s, 270 * s)
        for (const t of TREES) {
          const el = root.querySelector<HTMLElement>(`.es-tree[data-t="tree:${t.id}"]`)!
          Object.assign(el.style, { left: `${t.x * w - 70 * s}px`, top: `${GROUND * h - 270 * s}px`, width: `${140 * s}px`, height: `${270 * s}px` })
        }
        box('gap', GAP_FROM * w, GROUND * h - 40 * s, (1 - GAP_FROM) * w, h - GROUND * h + 40 * s)
        box('elephant', x * w - 110 * s, GROUND * h - 170 * s, 220 * s, 220 * s)
      },
      press: (name) => (latest ? pressSteps(latest, name) : null),
      target(name) {
        if (name === 'window') return root
        if (name === 'field') return field
        if (name === 'hud') return q('.es-hud')
        if (name === 'slot') return q('.es-slot')
        if (name === 'gut') return q('.es-stats')
        if (name === 'dung' || name === 'grow' || name === 'again') return q(`[data-t="${name}"]`)
        return root.querySelector<HTMLElement>(`[data-mark="${name}"]`)
      },
    }
  },
})
