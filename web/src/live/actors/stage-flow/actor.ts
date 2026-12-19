// 演員 stage-flow:資訊圖式的流程(一欄一個階段:大編號、階段名稱、幾個圖示,階段之間用彎曲的線串起來)。
// 風格:米色底、扁平圖示圓章、柔和的配色,階段名稱上下交錯,像一張流程資訊圖。階段一個一個長出來,目前這一站會放大發亮。
//
// props:
//   title    左上角小標(選用)
//   stages   [{ id, title, en?, color?, items: [{ icon, label }] }];顏色可省略(依序取調色盤);圖示:list、user、search、file、doc、book、check、bolt、robot、flag、box
//
// 動作(依序;代號不存在時載入就報錯):
//   { "stage": "match" }   長出到這一站(前面的站一起出現),這一站成為目前站,連到它的線畫出來
//   { "focus": "load" }    不新增,只把目前站換成已出現的那一站
//   { "reset": true }      全部收起來
//
// 目標(腳本裡寫成「演員代號:目標」):window、stage:<id>
import { kit } from '../../kit'
import { defineActor, type CommonStepFields } from '../../types'
import './actor.css'

type Kind = 'stage' | 'focus' | 'reset'
type Step = CommonStepFields & { stage?: string; focus?: string; reset?: boolean }
interface Item {
  icon: string
  label: string
}
interface StageDef {
  id: string
  title: string
  en?: string
  color?: string
  items: Item[]
}
interface Props {
  title?: string
  stages?: StageDef[]
  /** true:整張圖一開始就完整畫出來(像一張插圖,沒有逐站長出來) */
  still?: boolean
}
interface State {
  ids: string[]
  shown: number
  active: number
}

const KINDS: readonly Kind[] = ['stage', 'focus', 'reset']
const PALETTE = ['#e9a23b', '#e4694f', '#4f9aa0', '#7fb08f', '#5a7fb0', '#a56fb5']
const GLYPHS: Record<string, string> = {
  list: 'M5 6h14M5 12h14M5 18h9',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-5-5',
  file: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
  doc: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h4',
  book: 'M5 4h10a3 3 0 013 3v13H8a3 3 0 01-3-3zM8 8h6',
  check: 'M5 12.5l5 5L19 7',
  bolt: 'M13 3L5 14h6l-1 7 8-11h-6z',
  robot: 'M6 8h12v10H6zM12 4v4M9 13h.01M15 13h.01M9 16h6',
  flag: 'M6 21V4M6 5h12l-2 4 2 4H6',
  box: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8',
}
const W = 1000
const H = 600
const need = (v: unknown, what: string): string => {
  if (typeof v !== 'string' || !v) throw new Error(`${what} 要寫階段代號`)
  return v
}
const colorOf = (s: StageDef, i: number): string => s.color ?? PALETTE[i % PALETTE.length]
const xOf = (i: number, n: number): number => (n <= 1 ? W / 2 : 90 + (i * (W - 180)) / (n - 1))
const ysOf = (m: number): number[] => Array.from({ length: m }, (_, k) => 300 + (k - (m - 1) / 2) * 128)
/** 第 i 站到第 i+1 站的彎線:偶數站往下走、奇數站往上走 */
function curve(i: number, n: number): { d: string; x: number; y: number } {
  const x1 = xOf(i, n) + 58
  const x2 = xOf(i + 1, n) - 58
  const down = i % 2 === 0
  const y1 = down ? 210 : 400
  const y2 = down ? 400 : 210
  const mx = (x1 + x2) / 2
  return { d: `M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`, x: x1, y: y1 }
}

export default defineActor<Kind, Step, Props, State, string>({
  name: 'stage-flow',
  kinds: KINDS,

  init(props) {
    const stages = props.stages ?? []
    if (stages.length < 2) throw new Error('stage-flow props.stages 至少要兩個階段')
    const ids = new Set<string>()
    for (const s of stages) {
      if (!s.id || ids.has(s.id)) throw new Error(`stage-flow 階段代號重複或沒寫:「${s.id}」`)
      ids.add(s.id)
      if (!s.items?.length) throw new Error(`stage-flow 階段「${s.id}」要有圖示(items)`)
      for (const it of s.items) if (!GLYPHS[it.icon]) throw new Error(`stage-flow 沒有圖示「${it.icon}」(有:${Object.keys(GLYPHS).join('、')})`)
    }
    return { ids: stages.map((x) => x.id), shown: 0, active: -1 }
  },

  apply(st, kind, step) {
    if (kind === 'reset') return { ...st, shown: 0, active: -1 }
    const id = need(kind === 'stage' ? step.stage : step.focus, kind)
    const i = st.ids.indexOf(id)
    if (i < 0) throw new Error(`stage-flow 沒有階段「${id}」(有:${st.ids.join('、')})`)
    if (kind === 'focus' && i >= st.shown) throw new Error(`focus:階段「${id}」還沒出現,先用 stage`)
    return { ...st, shown: kind === 'stage' ? Math.max(st.shown, i + 1) : st.shown, active: i }
  },

  duration(kind) {
    return kind === 'stage' ? 1500 : kind === 'focus' ? 600 : 400
  },

  mount(root, props) {
    const stages = props.stages ?? []
    const n = stages.length
    root.classList.add('A-stage-flow')
    const stageHtml = stages
      .map((s, i) => {
        const x = xOf(i, n)
        const color = colorOf(s, i)
        const up = i % 2 === 0
        const ys = ysOf(s.items.length)
        const head =
          `<text class="sf-no" x="${x}" y="${up ? 52 : 524}" fill="${color}">${String(i + 1).padStart(2, '0')}</text>` +
          `<text class="sf-name" x="${x}" y="${up ? 86 : 560}">${kit.esc(s.title)}</text>` +
          (s.en ? `<text class="sf-en" x="${x}" y="${up ? 108 : 584}">${kit.esc(s.en)}</text>` : '')
        const items = s.items
          .map(
            (it, k) =>
              `<g class="sf-item" data-k="${k}"><circle cx="${x}" cy="${ys[k]}" r="40" fill="${color}" fill-opacity="0.16" stroke="${color}" stroke-width="3.5"/>` +
              `<g transform="translate(${x - 20} ${ys[k] - 20}) scale(1.667)" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${GLYPHS[it.icon]}"/></g>` +
              `<text class="sf-lb" x="${x}" y="${ys[k] + 66}">${kit.esc(it.label)}</text></g>`,
          )
          .join('')
        return `<g class="sf-stage" data-id="${kit.esc(s.id)}">${head}${items}</g>`
      })
      .join('')
    const linkHtml = stages
      .slice(0, -1)
      .map((s, i) => {
        const c = curve(i, n)
        const color = colorOf(s, i)
        return `<g class="sf-link" data-i="${i}"><path class="sf-line" d="${c.d}" pathLength="1" stroke="${color}"/><circle class="sf-dot" cx="${c.x}" cy="${c.y}" r="13" fill="${color}"/></g>`
      })
      .join('')
    root.innerHTML = `<div class="sf-board">${props.title ? `<div class="sf-title">${kit.esc(props.title)}</div>` : ''}<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${linkHtml}${stageHtml}</svg></div>`
    const stageEls = [...root.querySelectorAll<SVGGElement>('.sf-stage')]
    const linkEls = [...root.querySelectorAll<SVGGElement>('.sf-link')]

    return {
      render(frame) {
        const view = frame.view
        if (!view) return
        const ev = view.ev && (KINDS as readonly string[]).includes(view.ev.kind) ? view.ev : null
        const to = view.state
        const from = view.prev
        const shownTo = props.still ? n : to.shown
        const shownFrom = props.still ? n : (from?.shown ?? 0)
        const activeTo = props.still ? -1 : to.active
        const p = ev ? kit.ease.inOutCubic(kit.progress(ev.local, 0, ev.dur)) : 1
        const shown = ev && ev.kind === 'stage' ? kit.lerp(shownFrom, shownTo, p) : shownTo
        stageEls.forEach((el, i) => {
          const enter = Math.min(1, Math.max(0, shown - i))
          const on = i === activeTo
          el.style.opacity = String(enter * (on || activeTo < 0 ? 1 : 0.55))
          el.style.transform = `translateY(${((1 - enter) * 24).toFixed(1)}px)`
          el.classList.toggle('is-on', on)
          el.querySelectorAll<SVGGElement>('.sf-item').forEach((item, k) => {
            const e2 = Math.min(1, Math.max(0, (enter - 0.25) * 2 - k * 0.15))
            item.style.opacity = String(e2)
          })
        })
        linkEls.forEach((el, i) => {
          const drawn = Math.min(1, Math.max(0, shown - (i + 0.35)))
          const line = el.querySelector<SVGPathElement>('.sf-line')!
          line.style.strokeDashoffset = String(1 - drawn)
          line.style.opacity = drawn > 0 ? '1' : '0'
          const dot = el.querySelector<SVGElement>('.sf-dot')!
          dot.style.opacity = String(Math.min(1, shown - i))
        })
      },
      target(name) {
        if (name === 'window') return root.querySelector<HTMLElement>('.sf-board')
        const m = /^stage:(.+)$/.exec(name)
        return m ? ((stageEls.find((e) => e.dataset.id === m[1]) as unknown as HTMLElement) ?? null) : null
      },
    }
  },
})
