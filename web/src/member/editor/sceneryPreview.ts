// MCP 的 scenery_preview:把一組場景組離屏畫成「色調 × 橫直式」的對照圖(標圖層、景物 id 與地面線)。
// 不動使用者的腳本與舞台;畫法就是舞台用的 prepareScenery,只是不套淡化與模糊。
import { rasterize, type BoardShot } from '../../live/captureSvg'
import { MOODS } from '../../anim/setHelpers'
import { ensureSets, getSet } from '../../live/sceneryRegistry'
import { frameOf, prepareScenery } from '../../live/stageScenery'
import type { LiveCaptureReq } from './contract'

type Aspect = 'landscape' | 'portrait'
const VIEW: Record<Aspect, { w: number; h: number }> = { landscape: { w: 1920, h: 1080 }, portrait: { w: 1080, h: 1920 } }
/** 地面線(和 stageScenery 一致) */
const GROUND = 900
const MAX_MOODS = 6
const HEAD = 24
const GAP = 8

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
const text = (x: number, y: number, s: string, size = 12): string =>
  `<text x="${x}" y="${y}" font-family="sans-serif" font-size="${size}" fill="#111" stroke="#fff" stroke-width="3" paint-order="stroke">${esc(s)}</text>`

/** 一格裡各圖層、景物的 id 標在它看得到的左上角;互相蓋到就往下挪 */
function labels(svg: SVGSVGElement, x: number, y: number, w: number, h: number): string {
  const base = svg.getBoundingClientRect()
  const placed: { x: number; y: number; w: number }[] = []
  let out = ''
  for (const node of svg.querySelectorAll('[data-id]')) {
    const r = node.getBoundingClientRect()
    const id = node.getAttribute('data-id')!
    if (!r.width || r.right <= base.left || r.left >= base.right || r.bottom <= base.top || r.top >= base.bottom) continue
    const width = id.length * 7 + 6
    const lx = Math.min(Math.max(r.left - base.left, 0) + 2, w - width)
    let ly = Math.min(Math.max(r.top - base.top, 0) + 12, h - 3)
    while (ly < h - 16 && placed.some((p) => Math.abs(p.y - ly) < 12 && lx < p.x + p.w && p.x < lx + width)) ly += 12
    placed.push({ x: lx, y: ly, w: width })
    out += text(x + lx, y + ly, id, 11)
  }
  return out
}

export async function renderSceneryPreview(req: NonNullable<LiveCaptureReq['scenery']>, ms: number) {
  await ensureSets([req.ref])
  const set = getSet(req.ref)
  if (!set) throw new Error(`讀不到場景組「${req.ref}」`)
  const all = req.moods?.length ? req.moods : [...new Set([...Object.keys(MOODS), ...Object.keys(set.moods ?? {})])]
  const moods = all.slice(0, MAX_MOODS)
  const aspects: Aspect[] = req.aspects?.length ? req.aspects : ['landscape', 'portrait']
  const cellH = moods.length > 3 ? 270 : 360
  const cellW = (a: Aspect): number => Math.round((cellH * VIEW[a].w) / VIEW[a].h)

  // 量文字位置要在文件裡,放到畫面外
  const host = document.createElement('div')
  host.style.cssText = 'position:fixed;left:-20000px;top:0'
  host.setAttribute('aria-hidden', 'true')
  document.body.appendChild(host)
  const shots: BoardShot[] = []
  let over = ''
  const width = aspects.reduce((n, a) => n + cellW(a) + GAP, -GAP)
  const height = moods.length * (HEAD + cellH)
  try {
    moods.forEach((mood, row) => {
      const y = row * (HEAD + cellH) + HEAD
      let x = 0
      for (const aspect of aspects) {
        const w = cellW(aspect)
        const view = VIEW[aspect]
        const box = document.createElement('div')
        box.style.cssText = `position:relative;width:${w}px;height:${cellH}px;overflow:hidden`
        host.appendChild(box)
        const pane = prepareScenery({ set: req.ref, mood, fade: 0, blur: 0 })(box)
        pane.draw({ x: 0, y: 0, zoom: 1 }, view, ms, 1)
        pane.svg.style.cssText = `display:block;width:${w}px;height:${cellH}px`
        over += text(x + 2, y - 7, `${mood} · ${aspect}`, 13)
        const frame = frameOf(view.w, view.h)
        const ground = y + ((GROUND - frame.y) / frame.h) * cellH
        over += `<path d="M${x} ${ground}h${w}" stroke="#e11d48" stroke-width="1" stroke-dasharray="6 4"/>`
        over += labels(pane.svg, x, y, w, cellH)
        const clone = pane.svg.cloneNode(true) as SVGSVGElement
        clone.removeAttribute('style')
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
        clone.setAttribute('width', String(w))
        clone.setAttribute('height', String(cellH))
        shots.push({ x, y, w, h: cellH, svg: new XMLSerializer().serializeToString(clone) })
        box.remove()
        x += w + GAP
      }
    })
  } finally {
    host.remove()
  }
  shots.push({ x: 0, y: 0, w: width, h: height, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${over}</svg>` })
  const info = {
    ref: req.ref,
    moods,
    ...(all.length > moods.length ? { omittedMoods: all.slice(MAX_MOODS) } : {}),
    aspects,
    groundY: GROUND,
    layers: set.layers.map((l) => ({ id: l.id, depth: l.depth, ...(l.moods ? { moods: l.moods } : {}), ...(l.aspect ? { aspect: l.aspect } : {}) })),
    props: set.props.map((p) => ({ id: p.id, x: p.x, depth: p.depth, ...(p.aspect ? { aspect: p.aspect } : {}) })),
  }
  return { ...(await rasterize(shots)), info }
}
