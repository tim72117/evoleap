// 演員 mangrove-mudflat:環境教育「清疏水筆仔」的泥灘。天空與潮水、潮溝、招潮蟹與洞穴、水鳥、胎生苗,右上角是不能拔的保留區。
// 小苗越多,招潮蟹越少、水鳥飛走、潮溝變窄卡垃圾;拔掉後回來。數量與時間都是示意,不是實測。規則與狀態在 mud.ts。
//
// props:seeds 一開始插著幾株(0–24,預設 0)
//
// 動作:
//   { "drop": 3 }      胎生苗從上面掉下來插進泥裡(株數)
//   { "grow": 12 }     小苗長出來、變密(株數)
//   { "pull": true }   拔最前面那一株(也可寫位置編號 0–23)
//   { "clear": 8 }     連續拔幾株
//   { "tug": 3 }       拉一下但沒拔起來
//   { "keep": true }   想拔保留區:提醒不能拔
//   { "tide": true }   漲潮帶來 3 株
//   { "again": true }  回到登場時的樣子
//
// 學員直接操作(selfPress + press):按住小苗往上拖拔起來(滑鼠、觸控),不用寫 interact。
// 目標:window、field、hud、seed、seed:編號、crabs、bird、creek、keep、count、tide、again、slot
// callout 由演員自己標(圈起來加一張說明),不蓋暗其他地方。
import { kit } from '../../kit'
import { defineActor } from '../../types'
import './actor.css'
import { CRABS, KINDS, SLOTS, applyStep, crabsOf, initState, messageOf, openness, pressSteps, type Kind, type MudProps, type MudState, type Step } from './mud'
import { bird, crab, ground, keepArea, mudHole, seedling, splash } from './art'

const DURATION: Record<Kind, number> = { drop: 2200, grow: 2600, pull: 900, clear: 3200, tug: 700, keep: 1800, tide: 2000, again: 900 }

const CRAB_SPOTS: readonly (readonly [number, number])[] = [
  [0.27, 0.64], [0.57, 0.8], [0.13, 0.84], [0.7, 0.62], [0.44, 0.96], [0.87, 0.81], [0.46, 0.6], [0.73, 0.97],
]

export default defineActor<Kind, Step, MudProps, MudState, string>({
  name: 'mangrove-mudflat',
  selfPress: true,
  kinds: [...KINDS],

  duration: (kind, step) => (kind === 'clear' ? Math.max(1200, (step.clear ?? 1) * 450) : DURATION[kind]),
  autoFocus: () => false,

  init: initState,
  apply: applyStep,

  mount(root) {
    root.classList.add('A-mangrove-mudflat')
    const pressable = !!root.closest('[data-pressable]')
    if (pressable) root.classList.add('mg-pressable')
    const tag = pressable ? 'button type="button"' : 'div'
    const end = pressable ? 'button' : 'div'
    const btn = (name: string, label: string) => `<${tag} class="mg-btn" data-t="${name}">${label}</${end}>`
    const mark = (name: string) => `<i class="mg-mark" data-mark="${name}"></i>`
    root.innerHTML = `
      <div class="mg-wrap">
        <div class="mg-field">
          <svg class="mg-svg" aria-hidden="true"></svg>
          ${['seed', 'crabs', 'bird', 'creek', 'keep', ...SLOTS.map((_, i) => `seed:${i}`)].map(mark).join('')}
          <div class="mg-tag" hidden><i></i><span></span></div>
        </div>
        <div class="mg-hud">
          <div class="mg-stats" data-name="count">
            <span>小苗 <b class="mg-n"></b></span><span>招潮蟹 <b class="mg-c"></b></span>
            <span class="mg-meter">泥灘恢復<em><i></i></em></span>
          </div>
          <p class="mg-say" aria-live="polite"></p>
          <div class="mg-actions">${btn('tide', '漲潮了')}${btn('again', '重新開始')}<div class="mg-slot"></div></div>
        </div>
      </div>
      <i class="mg-send" hidden></i>`
    const q = <E extends Element = HTMLElement>(sel: string) => root.querySelector(sel) as unknown as E
    const field = q('.mg-field')
    const svg = q<SVGSVGElement>('.mg-svg')
    const send = q('.mg-send')
    const label = q('.mg-tag')
    let latest: MudState | null = null
    let redraw = () => {}
    let note: { target: string; text: string; opacity: number } | null = null
    // 拖曳中的小苗:只是畫面上的樣子,不進狀態;拔起來或放掉時才送出動作
    let drag: { id: number; pointer: number; y: number; pull: number } | null = null
    /** 剛拔起來的那一株已經拉到多高(動畫從手上的位置接著飛) */
    let lifted: { id: number; pull: number } | null = null
    let size = { w: 0, h: 0 }

    const unit = () => Math.sqrt(size.w * size.h) / 1000
    const emit = (name: string) => {
      send.dataset.t = name
      send.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      delete send.dataset.t
    }
    /** 指標位置換成工作區自己的座標(舞台被縮放過也一樣) */
    const point = (e: PointerEvent) => {
      const r = field.getBoundingClientRect()
      return { x: ((e.clientX - r.left) * size.w) / (r.width || 1), y: ((e.clientY - r.top) * size.h) / (r.height || 1), scale: (r.width || 1) / (size.w || 1) }
    }

    if (pressable) {
      let used = false
      field.addEventListener('pointerdown', (e) => {
        used = false
        if (drag || !latest || e.button > 0) return
        const p = point(e)
        const s = unit()
        // 手指至少 26 螢幕像素的範圍
        const reach = Math.max(55 * s, 26 / p.scale)
        let best: number | null = null
        let near = reach
        for (const id of latest.seeds) {
          const [x, y] = SLOTS[id]
          const d = Math.hypot(p.x - x * size.w, (p.y - (y * size.h - 55 * s)) * 0.6)
          if (d < near) [best, near] = [id, d]
        }
        if (best !== null) {
          drag = { id: best, pointer: e.pointerId, y: p.y, pull: 0 }
          field.setPointerCapture?.(e.pointerId)
          used = true
          e.preventDefault()
          redraw()
        } else if (p.x > size.w * 0.68 && p.y < size.h * 0.4) {
          used = true
          emit('keep')
        }
      })
      field.addEventListener('pointermove', (e) => {
        if (!drag || e.pointerId !== drag.pointer) return
        drag.pull = kit.clamp((drag.y - point(e).y) / (95 * unit()))
        if (drag.pull < 1) return redraw()
        const { id } = drag
        drag = null
        lifted = { id, pull: 1 }
        emit(`pull:${id}`)
        redraw()
      })
      const release = (e: PointerEvent) => {
        if (!drag || e.pointerId !== drag.pointer) return
        const { id, pull } = drag
        drag = null
        if (pull > 0.15 && e.type === 'pointerup') emit(`tug:${id}`)
        redraw()
      }
      field.addEventListener('pointerup', release)
      field.addEventListener('pointercancel', release)
      // 拖完瀏覽器會再補一個 click:不要讓它傳到外面(暫停、播放)
      field.addEventListener('click', (e) => {
        if (used) e.stopPropagation()
        used = false
      })
    }

    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => (root.isConnected ? redraw() : ro?.disconnect())) : null
    ro?.observe(field)

    const place = (name: string, box: [number, number, number, number] | null) => {
      const el = q(`[data-mark="${name}"]`)
      const [x, y, w, h] = box ?? [0, 0, 0, 0]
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
        if (drag && !st.seeds.includes(drag.id)) drag = null
        if (lifted && st.seeds.includes(lifted.id) && !mine) lifted = null

        const [w, h] = [field.clientWidth, field.clientHeight]
        size = { w, h }
        const e = kit.ease.inOutCubic(p)
        const count = kit.lerp(from.seeds.length, st.seeds.length, e)
        const crabs = Math.round(kit.lerp(crabsOf(from.seeds.length), crabsOf(st.seeds.length), e))
        kit.setIf(q('.mg-n'), 'text', `${Math.round(count)} 株`)
        kit.setIf(q('.mg-c'), 'text', `${crabs} 隻`)
        q('.mg-meter i').style.width = `${(openness(count) * 100).toFixed(1)}%`
        kit.setIf(q('.mg-say'), 'text', messageOf(st))
        q('.mg-say').classList.toggle('is-warn', st.note === 'keep' || st.note === 'tug')
        if (!w || !h) return
        const s = unit()
        const at = (x: number, y: number) => [x * w, y * h] as const

        let out = ground(w, h, s, kit.clamp(1 - openness(count)), ms)
        for (const id of st.holes) if (!st.seeds.includes(id)) out += mudHole(...at(...SLOTS[id]), s)

        // 招潮蟹:多出來的從洞裡爬出來,少掉的躲回去
        const before = crabsOf(from.seeds.length)
        const after = crabsOf(st.seeds.length)
        for (let i = 0; i < CRABS; i++) {
          const up = i < before && i < after ? 1 : i < after ? kit.clamp(p * 1.6 - 0.5) : i < before ? 1 - kit.clamp(p * 2) : 0
          const sway = Math.sin(ms / 520 + i * 2.1) * 12 * s
          const [x, y] = at(...CRAB_SPOTS[i])
          out += crab(x + sway * up, y, s, up, ms / 240 + i, i % 2 === 1)
        }
        const calm = (n: number) => (n <= 6 ? 1 : 0)
        const stay = kit.lerp(calm(from.seeds.length), calm(st.seeds.length), e)
        out += bird(...at(0.36, 0.3), s, stay, false) + bird(...at(0.58, 0.33), s * 0.85, stay, true)

        // 小苗:由遠到近畫
        const ids = [...new Set([...from.seeds, ...st.seeds])].sort((a, b) => SLOTS[a][1] - SLOTS[b][1])
        const added = st.seeds.filter((i) => !from.seeds.includes(i))
        const removed = from.seeds.filter((i) => !st.seeds.includes(i))
        for (const id of ids) {
          const [x, y] = at(...SLOTS[id])
          const lean = ((id * 37) % 11) - 5
          const tall = 0.88 + ((id * 13) % 7) / 20
          if (added.includes(id)) {
            const k = kit.clamp(p * (1 + added.length * 0.18) - added.indexOf(id) * 0.18)
            if (kind === 'drop' || kind === 'tide') {
              const fall = kit.ease.inOutCubic(kit.clamp(k / 0.8))
              if (k > 0) out += seedling(x, y, s * tall, { lean: lean + (1 - fall) * 25, up: (1 - fall) * y * 0.9, falling: fall < 1 })
              if (k > 0.8 && k < 1) out += splash(x, y, s * 0.7, (k - 0.8) / 0.2)
            } else if (k > 0) out += seedling(x, y, s * tall, { lean, grow: kit.ease.outBack(k) })
          } else if (removed.includes(id)) {
            const order = kind === 'clear' ? [...st.holes].indexOf(id) - from.holes.length : 0
            const k = kind === 'clear' ? kit.clamp(p * removed.length - order) : p
            const held = lifted?.id === id ? lifted.pull * 60 : 0
            if (k <= 0) out += seedling(x, y, s * tall, { lean })
            else if (k < 1) {
              out += splash(x, y, s, k)
              const up = kind === 'clear' ? Math.min(1, k * 2) * 60 : kit.lerp(held, 60, Math.min(1, k * 3))
              out += seedling(x + k * 70 * s, y, s * tall, { lean: lean + k * 70, up: (up + k * 110) * s, fade: 1 - kit.clamp(k * 2 - 1), loose: true })
            }
          } else {
            const pulling = drag?.id === id ? drag.pull : kind === 'tug' && st.tugged === id ? Math.sin(p * Math.PI) * 0.5 : 0
            out += seedling(x, y, s * tall, { lean: lean + (drag?.id === id ? Math.sin(drag.pull * 22) * 3 : 0), up: pulling * 55 * s, loose: pulling > 0, held: drag?.id === id })
          }
        }
        const warn = kind === 'keep' && p < 1 ? Math.abs(Math.sin(p * Math.PI * 3)) : 0
        out += keepArea(w, h, s, warn)
        svg.setAttribute('viewBox', `0 0 ${w} ${h}`)
        svg.innerHTML = out
        root.classList.toggle('mg-dragging', !!drag)

        const first = st.seeds[0]
        const seedBox = (id: number): [number, number, number, number] => [SLOTS[id][0] * w - 40 * s, SLOTS[id][1] * h - 130 * s, 80 * s, 140 * s]
        place('seed', first === undefined ? null : seedBox(first))
        SLOTS.forEach((_, i) => place(`seed:${i}`, st.seeds.includes(i) ? seedBox(i) : null))
        place('crabs', [CRAB_SPOTS[0][0] * w - 55 * s, CRAB_SPOTS[0][1] * h - 55 * s, 110 * s, 80 * s])
        place('bird', [0.36 * w - 55 * s, 0.3 * h - 110 * s, 110 * s, 120 * s])
        place('creek', [0.54 * w - 80 * s, 0.76 * h - 50 * s, 160 * s, 100 * s])
        place('keep', [0.69 * w, 0.06 * h, 0.3 * w, 0.32 * h])

        // ---------- 演員自己的標示 ----------
        label.hidden = !note || note.opacity <= 0
        if (note && !label.hidden) {
          const name = note.target === 'field' ? '' : note.target
          const mark = name ? root.querySelector<HTMLElement>(`[data-mark="${name}"]`) : null
          const cx = mark ? mark.offsetLeft + mark.offsetWidth / 2 : w / 2
          const cy = mark ? mark.offsetTop + mark.offsetHeight / 2 : h / 2
          const r = mark ? Math.max(mark.offsetWidth, mark.offsetHeight) / 2 + 8 * s : 0
          const ring = label.firstElementChild as HTMLElement
          Object.assign(ring.style, { left: `${cx - r}px`, top: `${cy - r}px`, width: `${r * 2}px`, height: `${r * 2}px`, display: r ? '' : 'none' })
          const text = label.lastElementChild as HTMLElement
          kit.setIf(text, 'text', note.text)
          const [tw, th] = [text.offsetWidth, text.offsetHeight]
          const above = cy - r - th - 6 > 0
          Object.assign(text.style, { left: `${kit.clamp(cx - tw / 2, 6, Math.max(6, w - tw - 6))}px`, top: `${above ? cy - r - th - 6 : Math.min(h - th - 6, cy + r + 6)}px` })
          label.style.opacity = String(note.opacity)
        }
      },
      callout(on) {
        const mine = !!on && ['field', 'seed', 'crabs', 'bird', 'creek', 'keep'].includes(on.target.startsWith('seed:') ? 'seed' : on.target)
        const next = mine && on ? { target: on.target, text: on.text, opacity: on.opacity } : null
        if (JSON.stringify(next) !== JSON.stringify(note)) {
          note = next
          redraw()
        }
        return mine
      },
      press: (name) => (latest ? pressSteps(latest, name) : null),
      target(name) {
        if (name === 'window') return root
        if (name === 'field') return field
        if (name === 'hud') return q('.mg-hud')
        if (name === 'slot') return q('.mg-slot')
        if (name === 'count') return q('.mg-stats')
        if (name === 'tide' || name === 'again') return q(`[data-t="${name}"]`)
        return root.querySelector<HTMLElement>(`[data-mark="${name}"]`)
      },
    }
  },
})
