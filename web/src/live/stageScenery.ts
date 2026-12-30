// stageScenery.ts — 舞台最底層的佈景的畫法(資料模型與驗證在 sceneryModel.ts)。stage.ts 只在腳本寫了 scenery 時才下載這個模組。
// 畫面只由 (鏡頭, ms, 換景進度) 決定。圖層與景物的 DOM 只建一次,之後每格只改有變的 transform / opacity;飄落等散佈物件沿用同一個節點。
import { hazeOf, layerMat, project, type Camera } from '../anim/depth.ts'
import { placeScenery, type Placed } from '../anim/scenery.ts'
import { forAspect, forMood, swayOf } from '../anim/setHelpers.ts'
import { HORIZON, repeatOffsets, type Matrix, type View } from '../parallax/parallax.ts'
import type { CameraPose } from './kit'
import { resolveScenery, type SceneryFrame, type StageScenery } from './sceneryModel.ts'
import './stageScenery.css'

export interface SceneryLayer {
  /** pose:舞台鏡頭(.st-cam 的平移與倍率);view:舞台的像素大小;frame:這一刻的佈景(換景中是兩景) */
  draw(pose: CameraPose, view: { w: number; h: number }, ms: number, frame: SceneryFrame): void
  remove(): void
}

/** 一景:一張 svg;weight 是淡化中佔的比重 */
export interface SceneryPane {
  svg: SVGSVGElement
  draw(pose: CameraPose, view: { w: number; h: number }, ms: number, weight: number): void
}

export { checkSceneryChange, resolveScenery, sceneryFrame } from './sceneryModel.ts'
export { collectSetRefs, ensureSets } from './sceneryRegistry.ts'

const tints = new WeakMap<StageScenery, readonly number[]>()
const tintOfSpec = (spec: StageScenery | null): readonly number[] => {
  if (!spec) return [1, 1, 1]
  let t = tints.get(spec)
  if (!t) tints.set(spec, (t = resolveScenery(spec).mood.tint ?? [1, 1, 1]))
  return t
}

/** 這一刻佈景色調的各色版倍率(換景中是兩景之間),給前景的演員跟著染色;沒有色調回 null */
export function tintOf({ from, to, p }: SceneryFrame): [number, number, number] | null {
  const a = tintOfSpec(from)
  const b = tintOfSpec(to)
  const mixed = [0, 1, 2].map((i) => Math.round((a[i]! + (b[i]! - a[i]!) * p) * 1000) / 1000) as [number, number, number]
  return mixed.every((v) => v === 1) ? null : mixed
}

/** 地面線(和 anim 場景組一致) */
const GROUND = 900
const NS = 'http://www.w3.org/2000/svg'

/** svg 字串裡的 #rgb / #rrggbb 換色(url(#id) 不動) */
function recolor(svg: string, fn: (v: number, channel: number) => number): string {
  return svg.replace(/(?<!url\(\s*["']?)#([0-9a-f]{6}|[0-9a-f]{3})\b/gi, (_, hex: string) => {
    const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex
    return `#${[0, 1, 2].map((i) => Math.round(Math.min(255, fn(parseInt(full.slice(i * 2, i * 2 + 2), 16), i))).toString(16).padStart(2, '0')).join('')}`
  })
}

/** 舞台長寬比 → 佈景的取景框(1920×1080 的世界座標):地面貼著下緣;直式取中間 1080 寬、往上多看天空 */
export function frameOf(w: number, h: number): { x: number; y: number; w: number; h: number } {
  const aspect = w > 0 && h > 0 ? w / h : 16 / 9
  const width = Math.max(1080, Math.min(1920, 1080 * aspect))
  const height = width / aspect
  return { x: 960 - width / 2, y: 1080 - height, w: width, h: height }
}

const fx = (n: number): number => Math.round(n * 100) / 100
const matrix = (m: readonly number[]): string => `matrix(${m.map((n) => Math.round(n * 1000) / 1000).join(' ')})`

/** 值有變才寫 DOM */
function attr(el: Element & { _a?: Record<string, string> }, name: string, value: string): void {
  const last = (el._a ??= {})
  if (last[name] === value) return
  last[name] = value
  el.setAttribute(name, value)
}

/** 照順序排好子節點,多的移掉 */
function arrange(parent: Element, nodes: Element[]): void {
  let at = parent.firstElementChild
  for (const node of nodes) {
    if (node === at) at = at.nextElementSibling
    else parent.insertBefore(node, at)
  }
  while (at) {
    const next = at.nextElementSibling
    at.remove()
    at = next
  }
}

let paneSeq = 0
/** 淡化中同時有兩張 svg:各自的 id 加上前綴,url(#…) 才不會指到另一景的漸層 */
export const scoped = (markup: string, prefix: string): string =>
  markup.replace(/(\bid\s*=\s*["']?|url\(\s*["']?#)/gi, (m) => m + prefix)

export function prepareScenery(spec: StageScenery): (box: HTMLElement) => SceneryPane {
  const { set, mood, merged, fade, blur } = resolveScenery(spec)
  const tint = mood.tint
  const tinted = (s: string): string => (tint ? recolor(s, (v, c) => v * tint[c]!) : s)
  const sky = mood.sky ?? set?.sky
  const ground = set && set.ground !== 'none' ? tinted(mood.ground ?? set.ground ?? '#b5d99c') : null
  // 遠處的景物往天色靠(和 anim 的 haze 同一個公式,直接改顏色,不用濾鏡)
  const hazed = (s: string, depth: number): string => {
    const h = hazeOf(depth)
    const hex = sky ?? '#dff1fb'
    if (!h || !/^#[0-9a-f]{6}$/i.test(hex)) return tinted(s)
    return tinted(recolor(s, (v, c) => v * (1 - h) + parseInt(hex.slice(1 + c * 2, 3 + c * 2), 16) * h))
  }

  return (box) => {
    const prefix = `sc${++paneSeq}-`
    const svg = document.createElementNS(NS, 'svg')
    svg.setAttribute('preserveAspectRatio', 'none')
    // 模糊會讓邊緣透出底色:圖往外多蓋一點,由外框裁掉
    const bleed = blur * 2
    svg.style.cssText = `opacity:${1 - fade};left:${-bleed}px;top:${-bleed}px;width:calc(100% + ${bleed * 2}px);height:calc(100% + ${bleed * 2}px);${blur ? `filter:blur(${blur}px);` : ''}`
    const el = <K extends keyof SVGElementTagNameMap>(tag: K, parent?: Element): SVGElementTagNameMap[K] => {
      const node = document.createElementNS(NS, tag)
      parent?.appendChild(node)
      return node
    }
    const skyRect = sky ? el('rect', svg) : null
    skyRect?.setAttribute('fill', sky!)
    const back = el('g', svg)
    const groundRect = ground ? el('rect', svg) : null
    groundRect?.setAttribute('fill', ground!)
    const world = el('g', svg)

    const group = (markup: string): SVGGElement => {
      const g = el('g')
      g.innerHTML = scoped(markup, prefix)
      return g
    }
    /** 預覽(member/editor/sceneryPreview.ts)靠 data-id 標名字 */
    const tag = (node: SVGGElement, id: string): SVGGElement => (node.setAttribute('data-id', id), node)
    const layers = forMood(set?.layers ?? [], spec.mood ?? 'day').map((l) => ({ ...l, body: tinted(l.svg), node: tag(el('g'), l.id), tiles: '' }))
    const props = (set?.props ?? []).map((p) => ({ ...p, body: hazed(p.svg, p.depth), node: tag(el('g'), p.id), tiles: '' }))
    const nearest = Math.min(...layers.map((l) => l.depth))
    let scattered = new Map<string, SVGGElement>()
    /** 有 repeat 的圖鋪滿看得到的範圍;要鋪的格子有變才重建 */
    const fill = (item: { node: SVGGElement; body: string; repeat?: number; tiles: string }, m: Matrix, screen: View): void => {
      const offsets = item.repeat ? repeatOffsets(m, item.repeat, 600, screen) : [0]
      const key = offsets.join()
      if (item.tiles === key) return
      item.tiles = key
      const body = scoped(item.body, prefix)
      item.node.innerHTML = item.repeat ? offsets.map((dx) => `<g transform="translate(${dx} 0)">${body}</g>`).join('') : body
    }

    box.appendChild(svg)
    return {
      svg,
      draw(pose, view, ms, weight) {
        const opacity = String((1 - fade) * weight)
        if (svg.style.opacity !== opacity) svg.style.opacity = opacity
        const frame = frameOf(view.w, view.h)
        const middle = frame.y + frame.h / 2
        const screen: View = { w: 1920, h: middle * 2, horizon: HORIZON }
        // 舞台鏡頭看到的中心點換成佈景世界的鏡頭:深度 0 和舞台內容 1:1,越遠動得越少
        const cam: Camera = {
          x: 960 + ((view.w / 2 - pose.x) / pose.zoom - view.w / 2) * (frame.w / view.w),
          y: middle + ((view.h / 2 - pose.y) / pose.zoom - view.h / 2) * (frame.h / view.h),
          zoom: pose.zoom,
        }
        attr(svg, 'viewBox', `${fx(frame.x)} ${fx(frame.y)} ${fx(frame.w)} ${fx(frame.h)}`)
        if (skyRect) {
          attr(skyRect, 'x', String(fx(frame.x)))
          attr(skyRect, 'y', String(fx(frame.y)))
          attr(skyRect, 'width', String(fx(frame.w)))
          attr(skyRect, 'height', String(fx(frame.h)))
        }
        const aspect = view.h > view.w ? 'portrait' : 'landscape'
        const placed = placeScenery(merged, cam, ms, GROUND, screen)
        const next = new Map<string, SVGGElement>()
        const nodeOf = (p: Placed): { depth: number; node: SVGGElement } => {
          const node = scattered.get(p.key) ?? group(p.air ? tinted(p.body) : hazed(p.body, p.depth))
          next.set(p.key, node)
          attr(node, 'transform', p.transform)
          attr(node, 'opacity', String(fx(p.opacity)))
          return { depth: p.depth, node }
        }
        // 比背景層遠的空中物件夾在背景層之間,其餘和景物一起照深度畫
        const behind = (p: Placed): boolean => p.air && p.depth > nearest
        const order = (list: { depth: number; node: SVGGElement }[]): SVGGElement[] => list.sort((a, b) => b.depth - a.depth).map((i) => i.node)
        arrange(back, order([
          ...forAspect(layers, aspect).map((l) => {
            const m = layerMat(cam, l.depth, screen)
            fill(l, m, screen)
            attr(l.node, 'transform', matrix(m) + swayOf(l.sway, ms))
            return l
          }),
          ...placed.filter(behind).map(nodeOf),
        ]))
        arrange(world, order([
          ...forAspect(props, aspect).map((p) => {
            const m = project(cam, p.depth, screen)
            const at: Matrix = [m[0], 0, 0, m[3], m[0] * p.x + m[4], m[3] * GROUND + m[5]]
            fill(p, at, screen)
            attr(p.node, 'transform', matrix(at))
            return p
          }),
          ...placed.filter((p) => !behind(p)).map(nodeOf),
        ]))
        scattered = next
        if (groundRect) {
          // 鏡頭推近往上時,地面跟著最近的背景層往上蓋,景物和地面之間不露縫
          const m = layers.length ? layerMat(cam, nearest, screen) : null
          const top = Math.min(HORIZON, m ? m[3] * HORIZON + m[5] : HORIZON)
          attr(groundRect, 'x', String(fx(frame.x)))
          attr(groundRect, 'y', String(fx(top)))
          attr(groundRect, 'width', String(fx(frame.w)))
          attr(groundRect, 'height', String(fx(Math.max(0, frame.y + frame.h - top))))
        }
      },
    }
  }
}

/** 佈景圖層:有景才建 DOM;換景時新舊兩景相加混合(plus-lighter),中間不會透出底色 */
export function mountScenery(root: HTMLElement): SceneryLayer {
  let box: HTMLDivElement | null = null
  const panes = new Map<string, SceneryPane>()
  const keys = new WeakMap<StageScenery, string>()
  const keyOf = (s: StageScenery): string => keys.get(s) ?? (keys.set(s, JSON.stringify(s)), keys.get(s)!)
  const clear = (): void => {
    box?.remove()
    box = null
    panes.clear()
  }
  return {
    draw(pose, view, ms, { from, to, p }) {
      if (!view.w || !view.h) return
      const want = new Map<string, { spec: StageScenery; weight: number }>()
      const add = (spec: StageScenery | null, weight: number): void => {
        if (!spec || weight <= 0) return
        const key = keyOf(spec)
        want.set(key, { spec, weight: (want.get(key)?.weight ?? 0) + weight })
      }
      add(from, 1 - p)
      add(to, p)
      if (!want.size) return clear()
      if (!box) {
        box = document.createElement('div')
        box.className = 'st-scenery'
        box.setAttribute('aria-hidden', 'true')
        root.prepend(box)
      }
      for (const [key, pane] of panes) {
        if (want.has(key)) continue
        pane.svg.remove()
        panes.delete(key)
      }
      for (const [key, { spec, weight }] of want) {
        let pane = panes.get(key)
        if (!pane) panes.set(key, (pane = prepareScenery(spec)(box)))
        const blend = want.size > 1 ? 'plus-lighter' : ''
        if (pane.svg.style.mixBlendMode !== blend) pane.svg.style.mixBlendMode = blend
        pane.draw(pose, view, ms, weight)
      }
    },
    remove: clear,
  }
}
