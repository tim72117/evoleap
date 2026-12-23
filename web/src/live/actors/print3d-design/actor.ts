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
//   print    用途;有寫就多「列印」分頁(上面三個分頁:設計、列印、取件),滑桿範圍也照用途。目前有 coaster(杯墊,2.1):
//            多邊形柱邊數 3–64、半徑 10–40、厚度 2–12 mm,隱藏挖空與整體縮放。沒寫的課照舊
//
// 動作(依序操作;對不上狀態時載入就報錯):
//   { "shape": "vase" }                    換形狀(放不下的尺寸移到最近的一格)
//   { "adjust": { "height": 60 } }         改尺寸,可一次改多個;值要停在滑桿的格子上(範圍見 shape.ts 的 SLIDERS)
//   { "hollow": true } / { "hollow": false }  挖空(頂部開口)/ 填實;壁厚用 { "adjust": { "wall": 3 } }(1–5,每格 0.5)
//   { "undo": true }、{ "redo": true }      復原、重做(沒有可做的會報錯)
//   { "reset": true }                      回到登場時的設計(也可以再 undo;不改視角和線框)
//   { "view": "top" }                      轉到 iso、top、front、side
//   { "wire": true } / { "wire": false }   線框開、關
//   (有 print 時)列印分頁,做法和 print3d-nametag 一樣,印表機畫面沿用 print3d-layers:
//   { "mode": "print" }                    換分頁:make、print、pickup
//   { "load": true } → { "browse": true } → { "file": true } → { "start": true }   裝料、打開檔案夾、選檔(選的是目前的設計)、開始(一層層印,可用 ms 調快慢)
//   { "again": true }、{ "cool": true } / { "cool": "all" }、{ "take": true }、{ "close": true }   重印、熱床降溫、拿起來(30°C 以下才拿得起來)、關檔案夾
//   列印分頁開始前會列出檢查提示(底面平、大小、厚度、邊數),是簡化的模擬,不是真的切片結果;改了設計,選好的檔和印好的就作廢
//   { "turn": 30 }、{ "tilt": 10 }          視角往右轉 30 度、再往下俯看 10 度
//
// 學員直接操作(selfPress + press):形狀工具、滑桿、挖空、復原／重做／重新開始、視角、線框;沒在播放時也能在影片舞台上操作,
// 靜態互動的互動點不用寫 interact。拖曳工作區轉視角(雙擊回到腳本的視角),只影響自己看到的,不進時間軸。
//
// 匯出 STL(按鈕在工具列):單位 mm、Z 朝上、底面在 z=0。只有真人點得動(見 files.ts),腳本動作不會觸發下載。
//
// 目標:stl、window、view(工作區)、panel(屬性面板)、toolbar、cube(視角方塊)、shapes、shape:形狀、field:欄位(例如 field:height)、
//       hollow、undo、redo、reset、view:iso|top|front|side、wire、size(做出來的大小)、slot(屬性面板的空位)
//       (有 print 時)tabs、mode:make|print|pickup、check:flat|size|thick|sides、load、file、pick(檔案夾裡的檔)、folder、start、again、progress、temp、cool、take
// 區塊(parts):shapes、sizes、hollow、scale、history、files、views、size、tabs
import { toStl, type ShapeParams } from '../../../shapes/mesh'
import { kit } from '../../kit'
import { dockHost } from '../../flatStage'
import { defineActor } from '../../types'
import './actor.css'
import { fileTools, safeName } from './files'
import { drawDesign } from './gl'
import { drawIcon } from './icons'
import { drawPrintMachine } from './machine'
import { cube, mm, overlay } from './overlay'
import { MODES, MODE_NAMES, SAFE, TEMPS, checksOf, hasBad, layersOf, minutesOf } from './print'
import { boxOf, sizeOf, viewFor } from './scene'
import { solidMesh } from './solid'
import { KINDS, PITCH_LIMIT, SCALE, SHAPE_NAMES, VIEWS, VIEW_NAMES, WALL, applyStep, initState, pressSteps, slidersOf, valueText, viewOf, type DesignProps, type DesignState, type Key, type Kind, type Slider, type Step } from './shape'

const DURATION: Record<Kind, number> = { shape: 700, adjust: 700, hollow: 800, undo: 600, redo: 600, reset: 700, turn: 800, tilt: 800, view: 800, wire: 400, mode: 400, load: 800, browse: 600, file: 600, close: 400, start: 6000, again: 500, cool: 1500, take: 1000 }

const svg = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`
const ICONS = {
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
  parts: { shapes: '.pd-shapes', sizes: '.pd-sizes', hollow: '.pd-hollowing', scale: '.pd-scaling', history: '.pd-history', files: '.pd-files', views: '.pd-views', size: '.pd-size', tabs: '.pd-modes' },

  duration: (kind) => DURATION[kind],
  autoFocus: () => false,

  init: initState,
  apply: applyStep,

  mount(root, props) {
    root.classList.add('A-print3d-design')
    // 靜態互動(外層標 data-pressable):可以點的畫成按鈕;影片裡是一般元素
    const pressable = !!root.closest('[data-pressable]')
    if (pressable) root.classList.add('pd-pressable', 'pd-float')
    const tag = pressable ? 'button type="button"' : 'div'
    const end = pressable ? 'button' : 'div'
    const btn = (name: string, label: string, cls = '') => `<${tag} class="pd-btn ${cls}" data-t="${name}">${label}</${end}>`
    const row = (r: Slider) =>
      `<div class="pd-row" data-key="${r.key}"><span>${r.label}</span><input type="range" class="pd-range" data-key="${r.key}" min="${r.min}" max="${r.max}" step="${r.step}" aria-label="${r.label}"${pressable ? '' : ' tabindex="-1"'}><b></b></div>`
    const first = initState(props)
    const tool = (name: keyof typeof ICONS, label: string, data: string = name) => btn(data, `${ICONS[name]}<span>${label}</span>`, 'pd-tool')
    // 檔案按鈕不標 data-t:點擊由 files.ts 直接處理
    const file = (name: 'stl', label: string) => `<${tag} class="pd-btn pd-tool" data-file="${name}">${ICONS[name]}<span>${label}</span></${end}>`
    // 視角合併成一個下拉(可以操作時用原生選單,手機會跳出系統的選擇器);播放中只是顯示目前的視角
    const viewPick = pressable
      ? `<select class="pd-btn pd-select" aria-label="視角"><option value="" disabled hidden>視角:自訂</option>${VIEW_NAMES.map((n) => `<option value="${n}">視角:${VIEWS[n].label}</option>`).join('')}</select>`
      : '<div class="pd-btn pd-select"><span>視角:立體</span></div>'
    root.innerHTML = `
      <div class="pd-shapes">${first.shapes.map((k) => btn(`shape:${k}`, `<canvas width="112" height="112" data-icon="${k}" aria-hidden="true"></canvas><span>${SHAPE_NAMES[k]}</span>`, 'pd-shape')).join('')}</div>
      <div class="pd-bar">
        ${first.print ? `<div class="pd-group pd-modes">${pressable ? '<button type="button" class="pd-modes-toggle" aria-haspopup="true" aria-expanded="false"><span></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg></button>' : ''}${MODES.map((m, i) => btn(`mode:${m}`, `<i>${i + 1}</i>${MODE_NAMES[m]}`, 'pd-tab')).join('')}</div>` : ''}
        <div class="pd-group pd-files">${file('stl', '匯出 STL')}</div>
        <div class="pd-group pd-views">${viewPick}${tool('wire', '線框')}</div>
      </div>
      <div class="pd-scene">
        <canvas class="pd-gl" aria-hidden="true"></canvas>
        <canvas class="pd-gl pd-machine" aria-hidden="true"></canvas>
        <svg class="pd-over" aria-hidden="true"></svg>
        <svg class="pd-cube" viewBox="-64 -64 128 128" aria-hidden="true"></svg>
        <p class="pd-note" role="status" hidden></p>
        <div class="pd-folder" data-name="folder" hidden>
          <div class="pd-folder-head"><b>我的檔案夾</b>${btn('close', '關閉')}</div>
          <p>點一個檔案來列印</p>
          <${tag} class="pd-file" data-t="pick"><i></i><b></b><small></small></${end}>
        </div>
        <p class="pd-nogl" hidden>這個瀏覽器無法顯示 3D 畫面（WebGL 不可用）。換一個瀏覽器，或開啟硬體加速後重新整理。</p>
      </div>
      <div class="pd-panel">
        <h3 class="pd-name"></h3>
        <div class="pd-sizes"></div>
        <div class="pd-hollowing">${btn('hollow', '挖空', 'pd-hollow')}${row(WALL)}</div>
        <div class="pd-scaling">${row(SCALE)}</div>
        <div class="pd-history">${tool('undo', '復原')}${tool('redo', '重做')}${tool('reset', '重新開始')}</div>
        <div class="pd-printpage">
          <h3>列印前先看一下</h3>
          <p class="pd-summary"></p>
          <div class="pd-checks">${['flat', 'size', 'thick', 'sides'].map((k) => `<div class="pd-card" data-name="check:${k}"><b></b><p></p></div>`).join('')}</div>
          <p class="pd-hint">模擬檢查，不是真的切片結果。噴頭很燙，請大人幫忙。</p>
          <div class="pd-stat" data-name="estimate"><span>列印時間（估計）</span><b></b></div>
          <div class="pd-steps">${btn('load', '<i>1</i>裝料')}${btn('file', '<i>2</i>選檔')}${btn('start', '<i>3</i>開始')}</div>
          <div class="pd-progrow"><div class="pd-progress" data-name="progress"><p></p><div><i></i></div></div>${btn('again', '再印一次')}</div>
          <p class="pd-hint pd-remind"></p>
        </div>
        <div class="pd-pickpage">
          <h3>現在可以拿嗎？</h3>
          <div class="pd-temp" data-name="temp"><span>熱床</span><b></b></div>
          <div class="pd-card pd-verdict"><b></b><p></p></div>
          <div class="pd-twin">${btn('cool', '再等一下')}${btn('take', '拿起來')}</div>
        </div>
        <div class="pd-slot"></div>
        <div class="pd-size"><span>做出來的大小</span><b></b></div>
      </div>`
    for (const canvas of root.querySelectorAll<HTMLCanvasElement>('canvas[data-icon]')) drawIcon(canvas, canvas.dataset.icon as ShapeParams['kind'])
    const q = <E extends Element = HTMLElement>(sel: string) => root.querySelector(sel) as unknown as E
    const scene = q('.pd-scene')
    const gl = q<HTMLCanvasElement>('.pd-gl')
    const nogl = q('.pd-nogl')
    const over = q<SVGSVGElement>('.pd-over')
    const cubeBox = q<SVGSVGElement>('.pd-cube')
    const sizes = q('.pd-sizes')
    const sizeText = q('.pd-size b')
    const machine = q<HTMLCanvasElement>('.pd-machine')
    const folder = q('.pd-folder')
    const text = (sel: string, value: string) => kit.setIf(q(sel), 'text', value)
    if (first.print) root.classList.add(`pd-${first.print}`)
    /** 列印動畫還沒演完 */
    let busy = false
    const isTall = kit.tallWatch(root)

    // 可操作時(手機與桌面同一套,同 print3d-nametag/layers):直式版面、白底、面板浮起、進度分頁收成下拉、「收起/調整」放進舞台下方工具列
    const modes = root.querySelector<HTMLElement>('.pd-modes')
    const modesToggle = pressable ? root.querySelector<HTMLButtonElement>('.pd-modes-toggle') : null
    const closeModes = (): void => {
      modes?.classList.remove('is-open')
      modesToggle?.setAttribute('aria-expanded', 'false')
    }
    modesToggle?.addEventListener('click', (e) => {
      e.stopPropagation()
      const open = modes!.classList.toggle('is-open')
      modesToggle.setAttribute('aria-expanded', String(open))
    })
    const ac = new AbortController()
    document.addEventListener('pointerdown', (e) => {
      if (root.isConnected && modes && e.target instanceof Node && !modes.contains(e.target)) closeModes()
    }, { signal: ac.signal })
    const dockBtn = document.createElement('button')
    dockBtn.type = 'button'
    dockBtn.setAttribute('aria-expanded', 'true')
    dockBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2.2" /><circle cx="8" cy="17" r="2.2" /></svg><span>收起</span>'
    dockBtn.addEventListener('click', (e) => {
      e.stopPropagation()
      const closed = root.classList.toggle('pd-panel-closed')
      dockBtn.setAttribute('aria-expanded', String(!closed))
      dockBtn.querySelector('span')!.textContent = closed ? '調整' : '收起'
      requestAnimationFrame(() => redraw())
    })
    const syncDock = (): void => {
      const host = pressable && root.isConnected ? dockHost(root) : null
      if (host && dockBtn.parentElement !== host) host.prepend(dockBtn)
      if (!host) dockBtn.remove()
      const z = Number(root.dataset.pdZ) || 1
      const room = host ? Math.max(0, root.getBoundingClientRect().bottom - host.getBoundingClientRect().top) / z + 14 : 0
      if (root.dataset.dockRoom !== String(Math.round(room))) {
        root.dataset.dockRoom = String(Math.round(room))
        root.style.setProperty('--pd-dock-room', room ? `${room.toFixed(1)}px` : '')
      }
    }
    if (pressable && typeof ResizeObserver === 'function') {
      // 面板內容變多變少時,工作區跟著變,3D 要重畫
      const sro = new ResizeObserver(() => (root.isConnected ? requestAnimationFrame(() => redraw()) : sro.disconnect()))
      sro.observe(scene)
    }

    // 乾淨舞台(flat):演員尺寸是 1920 寬(直式 860 寬)畫布的 px,在安全區裡用 CSS scale 縮成設計寬度(舞台量游標位置認 scale);
    // 大小與位置用 CSS 變數 + !important(見 actor.css 的 [data-pd-flat]),舞台寫的行內 place 不理它
    const fitFlat = (): void => {
      const safe = root.closest<HTMLElement>('[data-fs-safe]')
      if (!safe) return
      const { width: w, height: h } = safe.getBoundingClientRect()
      if (w <= 0 || h <= 0) return
      const z = Math.min(1, w / (h > w * 1.1 ? 860 : 1920))
      root.dataset.pdFlat = '1'
      root.dataset.pdZ = String(z)
      root.style.scale = z.toFixed(4)
      root.style.setProperty('--pd-w', `${(w / z).toFixed(1)}px`)
      root.style.setProperty('--pd-h', `${(h / z).toFixed(1)}px`)
      syncDock()
    }
    requestAnimationFrame(() => {
      fitFlat()
      const safe = root.closest('[data-fs-safe]')
      if (safe && typeof ResizeObserver === 'function') {
        const ro = new ResizeObserver(() => (root.isConnected ? fitFlat() : (ro.disconnect(), dockBtn.remove())))
        ro.observe(safe)
        const host = dockHost(root)
        if (host) ro.observe(host)
      }
    })
    /** 檔名(不含 .stl);列印分頁的檔案夾和匯出共用 */
    const baseName = (p: ShapeParams) => `${first.print === 'coaster' ? `杯墊-${Math.round(p.sides)}邊` : `3D作品-${SHAPE_NAMES[p.kind]}`}-${sizeOf(boxOf(p)).map(mm).join('x')}mm`
    let latest: DesignState | null = null
    /** 目前畫面上的視角(給視角下拉對照用;自己拖出來的角度是空字串) */
    let shownView = 'iso'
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
      // 視角下拉:選了就和按視角鈕一樣走點擊流程(data-t 只在送出的當下有,免得打開選單時被當成按了一次)
      root.addEventListener('change', (e) => {
        const pick = e.target
        if (!(pick instanceof HTMLSelectElement) || !pick.classList.contains('pd-select') || !pick.value) return
        pick.dataset.t = `view:${pick.value}`
        pick.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        delete pick.dataset.t
        // 這次選擇沒被接受(鏡頭沒動)時,選單要回到目前真正的視角
        setTimeout(() => {
          if (pick.value !== shownView) pick.value = shownView
        }, 300)
      })
    }

    if (pressable) {
      fileTools(root, q('.pd-note'), {
        stl: () => (latest ? { name: safeName(baseName(latest.p), 'stl'), data: toStl(solidMesh(latest.p)) } : null),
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
      if (e.target instanceof Element && e.target.closest('.pd-folder')) return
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
      destroy() {
        ac.abort()
      },
      render(frame, ms) {
        const view = frame.view
        if (!view) return
        redraw = () => this.render(frame, ms)
        root.classList.toggle('pd-tallscreen', pressable || isTall())
        const kind = view.ev?.kind as string | undefined
        const from = view.prev
        const to = kind === 'hide' ? view.prev : view.state
        const acting = !!kind && (KINDS as readonly string[]).includes(kind)
        const t = acting ? kit.ease.inOutCubic(view.ev!.p) : 1
        latest = to

        // 面板:停在這一步的結果
        const { p } = to
        if (sizesFor !== `${p.kind}/${to.print}`) {
          sizesFor = `${p.kind}/${to.print}`
          sizes.innerHTML = slidersOf(p.kind, to.print).map(row).join('')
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

        // 列印分頁:設計、列印、取件
        const mode = to.print ? to.mode : 'make'
        root.dataset.mode = mode
        if (modesToggle) {
          const label = MODE_NAMES[(to.print ? to.mode : 'make') as keyof typeof MODE_NAMES]
          if (modesToggle.dataset.label !== label) closeModes()
          modesToggle.dataset.label = label
          modesToggle.querySelector('span')!.textContent = label
        }
        syncDock()
        for (const m of MODES) root.querySelector(`[data-t="mode:${m}"]`)?.classList.toggle('is-on', mode === m)
        if (to.print) {
          const checks = checksOf(p)
          for (const c of checks) {
            const el = q(`[data-name="check:${c.key}"]`)
            el.classList.toggle('is-bad', c.level === 'bad')
            el.classList.toggle('is-note', c.level === 'note')
            text(`[data-name="check:${c.key}"] b`, c.title)
            text(`[data-name="check:${c.key}"] p`, c.message)
          }
          const printing = kind === 'start' && view.ev!.p < 1
          busy = printing
          const layers = layersOf(p)
          const done = printing ? Math.floor(view.ev!.p * layers) : to.printed ? layers : 0
          const [bw, bd] = sizeOf(boxOf(p))
          text('.pd-summary', `${SHAPE_NAMES[p.kind]}・${Math.round(p.sides)} 邊・直徑 ${p.radius * 2} mm・厚 ${p.height} mm`)
          text('[data-name="estimate"] b', `約 ${minutesOf(p)} 分鐘`)
          const able = (name: string, can: boolean, on = false) => {
            const el = q(`.pd-panel [data-t="${name}"]`)
            el.classList.toggle('is-off', !can && !on)
            el.classList.toggle('is-on', on)
            if (pressable) el.setAttribute('aria-disabled', String(!can))
          }
          able('load', !to.loaded, to.loaded)
          able('file', to.loaded && !to.printed, to.filed)
          able('start', to.filed && !to.printed, to.printed)
          able('again', to.printed && !printing)
          text('.pd-progress p', printing ? `列印中：第 ${done} / ${layers} 層` : to.printed ? `印好了！共 ${layers} 層` : to.filed ? '準備好了，按「開始」' : to.loaded ? '按「選檔」，打開要印的檔案' : '照 1 → 2 → 3 的順序')
          q('.pd-progress i').style.width = `${((printing ? view.ev!.p : to.printed ? 1 : 0) * 100).toFixed(1)}%`
          const red = hasBad(checks)
          text('.pd-remind', to.filed ? `檔案：${baseName(p)}.stl${red ? '（檢查還有紅色的地方）' : ''}` : red ? '檢查還有紅色的地方，建議先改好再印。' : '')
          const temp = Math.round(kind === 'cool' ? kit.lerp(TEMPS[from.cooled], TEMPS[to.cooled], t) : to.printed ? TEMPS[to.cooled] : 25)
          text('.pd-temp b', `${temp}°C`)
          q('.pd-temp').classList.toggle('is-hot', temp > SAFE)
          const verdict = (ok: boolean, title: string, message: string) => {
            q('.pd-verdict').classList.toggle('is-bad', !ok)
            text('.pd-verdict b', title)
            text('.pd-verdict p', message)
          }
          if (!to.printed) verdict(true, '還沒印好', '先到「列印」分頁印出杯墊。')
          else if (to.taken) verdict(true, '拿到了！', '放上杯子，就是你的杯墊。')
          else if (to.tooHot) verdict(false, '還很燙，先不要拿！', `熱床降到 ${SAFE}°C 以下才能拿。`)
          else verdict(temp <= SAFE, temp <= SAFE ? '涼了' : '熱床還熱熱的', temp <= SAFE ? '可以請大人幫忙拿下來了。' : '你覺得現在能拿嗎？')
          able('cool', to.printed && !printing && !to.taken && to.cooled < TEMPS.length - 1)
          able('take', to.printed && !printing && !to.taken)
          // 虛擬檔案夾:只放目前的設計
          folder.hidden = !to.folder || mode !== 'print'
          text('.pd-file b', `${baseName(p)}.stl`)
          text('.pd-file small', `${SHAPE_NAMES[p.kind]}・${Math.round(p.sides)} 邊・${bw} × ${bd} × ${p.height} mm`)
          const pick = q('.pd-file')
          if (to.folder) pick.dataset.t = 'pick'
          else delete pick.dataset.t

          if (mode !== 'make') {
            const [cw, ch] = [scene.clientWidth, scene.clientHeight]
            if (!cw || !ch) return
            const ratio = Math.min(2, Math.max(0.1, (window.devicePixelRatio || 1) * (stageScale() || 1)))
            const [pw, ph] = [Math.round(cw * ratio), Math.round(ch * ratio)]
            if (machine.width !== pw || machine.height !== ph) Object.assign(machine, { width: pw, height: ph })
            const height = p.height * (p.scale || 1)
            const upto = printing ? view.ev!.p * height : to.printed ? height : 0
            const swing = printing ? kit.clamp(Math.min(view.ev!.p, 1 - view.ev!.p) * 12) : 0
            const phase = printing ? view.ev!.local / 150 : 0
            const heat = mode === 'pickup' ? kit.clamp((temp - 25) / 35) : printing ? 1 : 0
            const lift = to.taken ? (kind === 'take' ? t : 1) * 34 : 0
            const ok = drawPrintMachine(
              machine,
              {
                yaw: kit.lerp(from.yaw, to.yaw, t) + offset.yaw,
                pitch: kit.clamp(kit.lerp(from.pitch, to.pitch, t) + offset.pitch, 12, 65),
                p,
                upto,
                lift,
                nozzle: printing ? { x: Math.cos(phase) * (bw / 2) * swing, z: upto + 0.5, hot: true } : { x: 36, z: 30, hot: false },
                bedY: printing ? -Math.sin(phase * 0.37) * (bd / 2) * swing : 0,
                spin: printing ? view.ev!.local : 0,
                heat,
                lcd: printing ? `列印中 ${Math.round(view.ev!.p * 100)}%` : `熱床 ${temp}°C`,
              },
              () => redraw(),
            )
            if (ok !== null) nogl.hidden = ok
            return
          }
        }

        // 工作區:換形狀時前半舊的淡出、後半新的淡入;其他動作尺寸平順變過去
        const swap = from.p.kind !== to.p.kind && t < 1
        const shown = swap ? (t < 0.5 ? from.p : to.p) : between(from.p, to.p, t)
        const opacity = swap ? Math.abs(1 - 2 * t) : 1
        scriptPitch = kit.lerp(from.pitch, to.pitch, t)
        const yaw = kit.lerp(from.yaw, to.yaw, t) + offset.yaw
        const pitch = Math.min(PITCH_LIMIT[1], Math.max(PITCH_LIMIT[0], scriptPitch + offset.pitch))
        const current = offset.yaw || offset.pitch ? null : viewOf(to.yaw, to.pitch)
        shownView = current ?? ''
        const pick = q('.pd-select')
        if (pick instanceof HTMLSelectElement) {
          if (pick.value !== shownView) pick.value = shownView
        } else kit.setIf(pick.firstElementChild as HTMLElement, 'text', `視角:${current ? VIEWS[current].label : '自訂'}`)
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
        // 還在印:不能清掉、降溫或拿起來
        if (busy && (name === 'again' || name === 'cool' || name === 'take' || name.startsWith('mode:'))) return null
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
        if (name === 'tabs') return q('.pd-modes')
        if (name === 'folder') return q('.pd-folder')
        if (name === 'pick') return q('.pd-file')
        if (name.startsWith('check:') || name === 'estimate' || name === 'progress' || name === 'temp') return root.querySelector<HTMLElement>(`[data-name="${name}"]`)
        if (name.startsWith('field:')) return root.querySelector<HTMLElement>(`.pd-row[data-key="${name.slice(6)}"]`)
        if (name === 'stl') return q(`[data-file="${name}"]`)
        if (name.startsWith('view:')) return q('.pd-select')
        return root.querySelector<HTMLElement>(`[data-t="${name}"]`)
      },
    }
  },
})
