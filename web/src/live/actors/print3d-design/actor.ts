// 演員 print3d-design:兒童 3D 列印課的「自己設計」。畫面像入門的 3D 建模軟體:左邊直排的形狀工具、中間工作區
// (工作平面、X/Y/Z 軸、選取外框、寬深高尺寸線、角落的視角方塊)、右邊屬性面板、上面一條工具列。
// 研發基地繪圖工具(studio/proposal/print3d)的核心版,幾何同樣用 shapes/mesh.ts。
// 規格見 ../../README.md「演員」(2A.1)、「動作要是操作」(2A.4)、「init/apply」(2A.5)。
//
// props(登場設定,全部可省略):
//   shape    一開始的形狀:box(方塊)、prism(多邊形柱)、cone(錐台)、sphere(球)、vase(花瓶)、twist(扭轉柱)、star(星星柱)
//   shapes   工具列上可以選的形狀(陣列;預設全部)。沒寫 shape 時用第一個
//   width、depth、height、radius、sides、taper、wave、waves、twist、inner   一開始的尺寸(只收那個形狀有的欄位)
//   wall     壁厚 mm(0 = 實心,預設);scale 整體縮放(1 = 100%)
//   view     一開始的視角:iso(立體,預設)、top(上面)、front(前面)、side(側面);也可以用 yaw、pitch 寫角度(pitch 0–90)
//   wire     一開始就開線框
//
// 動作(依序操作;對不上狀態時載入就報錯):
//   { "shape": "vase" }                    換形狀(放不下的尺寸移到最近的一格)
//   { "adjust": { "height": 60 } }         改尺寸,可一次改多個;值要停在滑桿的格子上(範圍見 shape.ts 的 SLIDERS)
//   { "hollow": true } / { "hollow": false }  挖空(頂部開口)/ 填實;壁厚用 { "adjust": { "wall": 3 } }(1–5,每格 0.5)
//   { "undo": true }、{ "redo": true }      復原、重做(沒有可做的會報錯)
//   { "reset": true }                      回到登場時的設計(也可以再 undo;不改視角和線框)
//   { "view": "top" }                      轉到 iso、top、front、side
//   { "wire": true } / { "wire": false }   線框開、關
//   { "turn": 30 }、{ "tilt": 10 }          視角往右轉 30 度、再往下俯看 10 度
//
// 學員直接操作(selfPress + press):形狀工具、滑桿、挖空、復原／重做／重新開始、視角、線框;沒在播放時也能在影片舞台上操作,
// 靜態互動的互動點不用寫 interact。拖曳工作區轉視角(雙擊回到腳本的視角),只影響自己看到的,不進時間軸。
//
// 存檔、讀檔、匯出 STL(按鈕在工具列):存檔下載作品檔(JSON),讀檔選回來;STL 的單位是 mm、Z 朝上、底面在 z=0。
// 這三顆只有真人點得動(見 files.ts),腳本動作不會觸發下載;{ "restore": {…} } 是讀檔用的步驟。
//
// 目標:save、open、stl、window、view(工作區)、panel(屬性面板)、toolbar、cube(視角方塊)、shapes、shape:形狀、field:欄位(例如 field:height)、
//       hollow、undo、redo、reset、view:iso|top|front|side、wire、size(做出來的大小)、slot(屬性面板的空位)
// 區塊(parts):shapes、sizes、hollow、scale、history、files、views、size
import { toStl, type ShapeParams } from '../../../shapes/mesh'
import { kit } from '../../kit'
import { defineActor } from '../../types'
import './actor.css'
import { fileTools, safeName, workText } from './files'
import { drawDesign } from './gl'
import { drawIcon } from './icons'
import { cube, mm, overlay } from './overlay'
import { boxOf, sizeOf, viewFor } from './scene'
import { solidMesh } from './solid'
import { KINDS, PITCH_LIMIT, SCALE, SHAPE_NAMES, SLIDERS, VIEWS, VIEW_NAMES, WALL, applyStep, initState, openWork, pressSteps, valueText, viewOf, workData, type DesignProps, type DesignState, type Key, type Kind, type Slider, type Step } from './shape'

const DURATION: Record<Kind, number> = { shape: 700, adjust: 700, hollow: 800, undo: 600, redo: 600, reset: 700, turn: 800, tilt: 800, view: 800, wire: 400, restore: 600 }

const svg = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`
const ICONS = {
  save: svg('M12 3v12M7 10l5 5 5-5M4 19h16'),
  open: svg('M3 6h6l2 2h10v11H3zM3 11h18'),
  stl: svg('M12 3 20 7.5v9L12 21l-8-4.5v-9zM12 8v8M9 13l3 3 3-3'),
  undo: svg('M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12h-3'),
  redo: svg('M15 5l5 5-5 5M20 10H10a6 6 0 0 0 0 12h3'),
  reset: svg('M20 12a8 8 0 1 1-2.4-5.7M19 2v5h-5'),
  iso: svg('M12 3 20 7.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9'),
  top: svg('M12 3 20 7.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9').replace('<path', '<path class="pd-face" d="M12 3 20 7.5 12 12 4 7.5z"/><path'),
  front: svg('M12 3 20 7.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9').replace('<path', '<path class="pd-face" d="M4 7.5l8 4.5v9l-8-4.5z"/><path'),
  side: svg('M12 3 20 7.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9').replace('<path', '<path class="pd-face" d="M20 7.5l-8 4.5v9l8-4.5z"/><path'),
  wire: svg('M4 4h16v16H4zM4 12h16M12 4v16M4 4l16 16'),
}
/** 兩個設計之間的樣子:同一種形狀時尺寸平順變過去 */
function between(a: ShapeParams, b: ShapeParams, t: number): ShapeParams {
  const out = { ...b }
  for (const key of Object.keys(b) as (keyof ShapeParams)[]) {
    if (key !== 'kind') out[key] = t >= 1 ? b[key] : kit.lerp(a[key], b[key], t)
  }
  return out
}

export default defineActor<Kind, Step, DesignProps, DesignState, string>({
  name: 'print3d-design',
  // 版面照 1920 寬的舞台畫(固定 px),靜態互動時整個等比例縮放
  fixedSize: true,
  selfPress: true,
  kinds: [...KINDS],
  parts: { shapes: '.pd-shapes', sizes: '.pd-sizes', hollow: '.pd-hollowing', scale: '.pd-scaling', history: '.pd-history', files: '.pd-files', views: '.pd-views', size: '.pd-size' },

  duration: (kind) => DURATION[kind],
  autoFocus: () => false,

  init: initState,
  apply: applyStep,

  mount(root, props) {
    root.classList.add('A-print3d-design')
    // 靜態互動(外層標 data-pressable):可以點的畫成按鈕;影片裡是一般元素
    const pressable = !!root.closest('[data-pressable]')
    if (pressable) root.classList.add('pd-pressable')
    const tag = pressable ? 'button type="button"' : 'div'
    const end = pressable ? 'button' : 'div'
    const btn = (name: string, label: string, cls = '') => `<${tag} class="pd-btn ${cls}" data-t="${name}">${label}</${end}>`
    const row = (r: Slider) =>
      `<div class="pd-row" data-key="${r.key}"><span>${r.label}</span><input type="range" class="pd-range" data-key="${r.key}" min="${r.min}" max="${r.max}" step="${r.step}" aria-label="${r.label}"${pressable ? '' : ' tabindex="-1"'}><b></b></div>`
    const first = initState(props)
    const tool = (name: keyof typeof ICONS, label: string, data: string = name) => btn(data, `${ICONS[name]}<span>${label}</span>`, 'pd-tool')
    // 檔案按鈕不標 data-t:點擊由 files.ts 直接處理
    const file = (name: 'save' | 'open' | 'stl', label: string) => `<${tag} class="pd-btn pd-tool" data-file="${name}">${ICONS[name]}<span>${label}</span></${end}>`
    root.innerHTML = `
      <div class="pd-shapes">${first.shapes.map((k) => btn(`shape:${k}`, `<canvas width="112" height="112" data-icon="${k}" aria-hidden="true"></canvas><span>${SHAPE_NAMES[k]}</span>`, 'pd-shape')).join('')}</div>
      <div class="pd-bar">
        <div class="pd-group pd-history">${tool('undo', '復原')}${tool('redo', '重做')}${tool('reset', '重新開始')}</div>
        <div class="pd-group pd-files">${file('save', '存檔')}${file('open', '讀檔')}${file('stl', '匯出 STL')}</div>
        <div class="pd-group pd-views">${VIEW_NAMES.map((n) => tool(n, VIEWS[n].label, `view:${n}`)).join('')}${tool('wire', '線框')}</div>
      </div>
      <div class="pd-scene">
        <canvas class="pd-gl" aria-hidden="true"></canvas>
        <svg class="pd-over" aria-hidden="true"></svg>
        <svg class="pd-cube" viewBox="-64 -64 128 128" aria-hidden="true"></svg>
        <p class="pd-note" role="status" hidden></p>
        <p class="pd-nogl" hidden>這個瀏覽器無法顯示 3D 畫面（WebGL 不可用）。換一個瀏覽器，或開啟硬體加速後重新整理。</p>
      </div>
      <div class="pd-panel">
        <h3 class="pd-name"></h3>
        <div class="pd-sizes"></div>
        <div class="pd-hollowing">${btn('hollow', '挖空', 'pd-hollow')}${row(WALL)}</div>
        <div class="pd-scaling">${row(SCALE)}</div>
        <div class="pd-slot"></div>
        <div class="pd-size"><span>做出來的大小</span><b></b></div>
      </div>
      <i class="pd-send" hidden></i>`
    for (const canvas of root.querySelectorAll<HTMLCanvasElement>('canvas[data-icon]')) drawIcon(canvas, canvas.dataset.icon as ShapeParams['kind'])
    const q = <E extends Element = HTMLElement>(sel: string) => root.querySelector(sel) as unknown as E
    const scene = q('.pd-scene')
    const gl = q<HTMLCanvasElement>('.pd-gl')
    const nogl = q('.pd-nogl')
    const over = q<SVGSVGElement>('.pd-over')
    const cubeBox = q<SVGSVGElement>('.pd-cube')
    const sizes = q('.pd-sizes')
    const sizeText = q('.pd-size b')
    const isTall = kit.tallWatch(root)
    let latest: DesignState | null = null
    let sizesFor = ''

    // 滑桿:拖的時候把值寫在 data-t 上並送出 click,走和按鈕一樣的點擊流程;放開(change)算一次拖曳
    let gesture = 1
    const mark = (input: HTMLInputElement) => (input.dataset.t = `set:${input.dataset.key}=${input.value}#${gesture}`)
    if (pressable) {
      const rangeOf = (e: Event) => (e.target instanceof HTMLInputElement && e.target.type === 'range' ? e.target : null)
      root.addEventListener('input', (e) => {
        const input = rangeOf(e)
        if (!input) return
        mark(input)
        input.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      })
      root.addEventListener('change', (e) => {
        if (rangeOf(e)) gesture++
      })
    }

    if (pressable) {
      const send = q('.pd-send')
      const baseName = (p: ShapeParams) => `3D作品-${SHAPE_NAMES[p.kind]}-${sizeOf(boxOf(p)).map(mm).join('x')}mm`
      fileTools(root, q('.pd-note'), {
        save: () => (latest ? { name: safeName(baseName(latest.p), 'json'), text: workText('design', workData(latest)) } : null),
        stl: () => (latest ? { name: safeName(baseName(latest.p), 'stl'), data: toStl(solidMesh(latest.p)) } : null),
        open: (text) => openWork(latest ?? initState(props), text),
        send: (name) => {
          offset = { yaw: 0, pitch: 0 }
          send.dataset.t = name
          send.dispatchEvent(new MouseEvent('click', { bubbles: true }))
          delete send.dataset.t
        },
      })
    }

    // 觀看者拖曳出來的視角差(度);只影響自己看到的,不進時間軸
    let offset = { yaw: 0, pitch: 0 }
    let from0: { x: number; y: number; at: typeof offset } | null = null
    let moved = false
    let redraw = () => {}
    let scriptPitch = 0
    // 只量整個舞台被外層縮放的倍率,決定畫布解析度
    const stage = root.closest<HTMLElement>('.live-stage')
    const stageScale = () => (stage?.offsetWidth ? stage.getBoundingClientRect().width / stage.offsetWidth : 1)
    // 外框變大小時暫停中也要重畫;等一格讓外層先套好 transform
    const box = stage?.parentElement?.parentElement
    if (box && typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(() => {
        if (!root.isConnected) return ro.disconnect()
        requestAnimationFrame(() => redraw())
      })
      ro.observe(box)
    }
    scene.addEventListener('pointerdown', (e) => {
      from0 = { x: e.clientX, y: e.clientY, at: offset }
      moved = false
    })
    scene.addEventListener('pointermove', (e) => {
      if (!from0) return
      const dx = e.clientX - from0.x
      const dy = e.clientY - from0.y
      if (!moved && Math.hypot(dx, dy) < 5) return
      if (!moved) scene.setPointerCapture?.(e.pointerId)
      moved = true
      const wanted = from0.at.pitch + dy * 0.3
      const pitch = Math.min(PITCH_LIMIT[1] - scriptPitch, Math.max(PITCH_LIMIT[0] - scriptPitch, wanted))
      from0.y += (wanted - pitch) / 0.3
      offset = { yaw: from0.at.yaw - dx * 0.4, pitch }
      redraw()
    })
    for (const type of ['pointerup', 'pointercancel']) scene.addEventListener(type, () => (from0 = null))
    // 拖完放開不要被播放器當成點一下
    scene.addEventListener('click', (e) => {
      if (moved) e.stopPropagation()
      moved = false
    })
    scene.addEventListener('dblclick', () => {
      offset = { yaw: 0, pitch: 0 }
      redraw()
    })

    return {
      render(frame, ms) {
        const view = frame.view
        if (!view) return
        redraw = () => this.render(frame, ms)
        root.classList.toggle('pd-tallscreen', isTall())
        const kind = view.ev?.kind as string | undefined
        const from = view.prev
        const to = kind === 'hide' ? view.prev : view.state
        const acting = !!kind && (KINDS as readonly string[]).includes(kind)
        const t = acting ? kit.ease.inOutCubic(view.ev!.p) : 1
        latest = to

        // 面板:停在這一步的結果
        const { p } = to
        if (sizesFor !== p.kind) {
          sizesFor = p.kind
          sizes.innerHTML = SLIDERS[p.kind].map(row).join('')
        }
        for (const input of root.querySelectorAll<HTMLInputElement>('.pd-range')) {
          const key = input.dataset.key as Key
          const value = String(key === 'wall' ? p.wall || to.wall : p[key])
          if (input.value !== value) input.value = value
          if (pressable) mark(input)
          kit.setIf(input.nextElementSibling as HTMLElement, 'text', valueText(key, Number(value)))
        }
        root.classList.toggle('pd-solid', !p.wall)
        for (const el of root.querySelectorAll<HTMLElement>('.pd-shape')) el.classList.toggle('is-on', el.dataset.t === `shape:${p.kind}`)
        kit.setIf(q('.pd-name'), 'text', SHAPE_NAMES[p.kind])
        const wire = q('[data-t="wire"]')
        wire.classList.toggle('is-on', to.wire)
        if (pressable) wire.setAttribute('aria-pressed', String(to.wire))
        const hollow = q('.pd-hollow')
        hollow.classList.toggle('is-on', p.wall > 0)
        kit.setIf(hollow, 'text', p.wall > 0 ? '已挖空' : '挖空')
        if (pressable) hollow.setAttribute('aria-pressed', String(p.wall > 0))
        for (const [name, can] of [['undo', to.past.length > 0], ['redo', to.future.length > 0], ['reset', pressSteps(to, 'reset') !== null]] as const) {
          const el = q(`[data-t="${name}"]`)
          el.classList.toggle('is-off', !can)
          if (pressable) el.setAttribute('aria-disabled', String(!can))
        }
        const size = sizeOf(boxOf(p)).map(mm)
        kit.setIf(sizeText, 'text', `${size[0]} × ${size[1]} × ${size[2]} mm`)

        // 工作區:換形狀時前半舊的淡出、後半新的淡入;其他動作尺寸平順變過去
        const swap = from.p.kind !== to.p.kind && t < 1
        const shown = swap ? (t < 0.5 ? from.p : to.p) : between(from.p, to.p, t)
        const opacity = swap ? Math.abs(1 - 2 * t) : 1
        scriptPitch = kit.lerp(from.pitch, to.pitch, t)
        const yaw = kit.lerp(from.yaw, to.yaw, t) + offset.yaw
        const pitch = Math.min(PITCH_LIMIT[1], Math.max(PITCH_LIMIT[0], scriptPitch + offset.pitch))
        const current = offset.yaw || offset.pitch ? null : viewOf(to.yaw, to.pitch)
        for (const n of VIEW_NAMES) {
          const el = q(`[data-t="view:${n}"]`)
          el.classList.toggle('is-on', current === n)
          if (pressable) el.setAttribute('aria-pressed', String(current === n))
        }
        kit.setIf(cubeBox as unknown as HTMLElement, 'html', cube(yaw, pitch))
        const [cw, ch] = [scene.clientWidth, scene.clientHeight]
        if (!cw || !ch) return
        const box = boxOf(shown)
        const camera = viewFor(yaw, pitch, box, cw, ch)
        over.setAttribute('viewBox', `0 0 ${cw} ${ch}`)
        kit.setIf(over as unknown as HTMLElement, 'html', overlay(camera, box))
        over.style.opacity = String(opacity)
        const ratio = Math.min(2, Math.max(0.1, (window.devicePixelRatio || 1) * (stageScale() || 1)))
        const [pw, ph] = [Math.round(cw * ratio), Math.round(ch * ratio)]
        if (gl.width !== pw || gl.height !== ph) Object.assign(gl, { width: pw, height: ph })
        // 線框切換在動作一半時換
        const ok = drawDesign(gl, { p: shown, box, view: camera, wire: t < 0.5 ? from.wire : to.wire, opacity }, () => redraw())
        // null:context 暫時遺失,保留原本的畫面
        if (ok !== null) nogl.hidden = ok
      },
      press(name) {
        // 按視角鈕:自己拖出來的角度歸零,才會正好是那個視角
        if (name.startsWith('view:')) offset = { yaw: 0, pitch: 0 }
        return latest ? pressSteps(latest, name) : null
      },
      target(name) {
        if (name === 'window') return root
        if (name === 'view') return scene
        if (name === 'panel') return q('.pd-panel')
        if (name === 'toolbar') return q('.pd-bar')
        if (name === 'cube') return cubeBox as unknown as HTMLElement
        if (name === 'shapes' || name === 'size' || name === 'slot') return q(`.pd-${name}`)
        if (name.startsWith('field:')) return root.querySelector<HTMLElement>(`.pd-row[data-key="${name.slice(6)}"]`)
        if (name === 'save' || name === 'open' || name === 'stl') return q(`[data-file="${name}"]`)
        return root.querySelector<HTMLElement>(`[data-t="${name}"]`)
      },
    }
  },
})
