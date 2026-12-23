// 演員 print3d-layers:兒童 3D 列印課「一層一層長出來」。列印平台上的模型由下往上一層一層疊起來,噴頭跟著走;
// 旁邊的面板顯示層高、疊了幾層、現在多高。規格見 ../../README.md「演員」(2A.1)、「動作要是操作」(2A.4)、「init/apply」(2A.5)。
//
// props(登場設定):
//   shape    "dome"(小圓頂,看得出一階一階;預設)、"block"(方塊)
//   height   模型高度 mm(預設 30)
//   layer    一開始的層高 mm(預設 5);height 要能被層高整除
//   printed  一開始已經疊好幾層(預設 0)
//   choices  面板下方可以點的層高按鈕,例如 [5, 3, 1, 0.2];不寫就沒有按鈕
//   yaw、pitch  一開始的視角(度;預設 34、28;yaw 不限、可轉整圈,pitch 12–65)
//
// 動作(依序操作;對不上狀態時載入就報錯):
//   { "print": "all" }     噴頭繼續往上疊到最後一層;{ "print": 2 } 疊到第 2 層(不能比現在少)
//   { "slice": 1 }         層高改成 1 mm,平台清空(要再 print)
//   { "peek": 3 }          把第 3 層拿起來看它的形狀(要已經疊到那一層);{ "peek": false } 放回去
//   { "turn": 30 }         視角往右轉 30 度(負數往左);{ "tilt": 10 } 再往下俯看 10 度
//
// 部位操作(認識印表機;介紹文字在 parts.ts):
//   { "mode": "parts" }       換面板:parts(認識部位)、move(移動)、feed(送料)、heat(加熱)、layers(分層,預設);換面板時噴嘴回到中間
//   { "inspect": "spool" }    標亮部位並顯示介紹:spool、nozzle、bed、xaxis、yaxis、zaxis、screen;false 取消
//   { "jog": "x+" }           移一格:x 噴頭左右、y 熱床前後、z 橫桿上下;"x=12" 直接移到指定位置(面板滑桿用)
//   { "dot": true }           熱床上放一個亮點,讓學員把噴嘴移過去;false 拿掉
//   { "feed": true }          送料:線從線材捲走到噴嘴、擠出一點
//   { "color": "orange" }     換線材顏色:teal、orange、purple
//   { "heat": true }          噴嘴和熱床加熱(變紅);false 關掉
// 學員直接操作(靜態互動,selfPress + press,互動點不寫 interact):點部位(3D 畫面或面板)、移動、送料、換色、加熱;
// 「繼續看」是互動點的選項,不寫 target,顯示在畫面上方。
// 整課寫成互動點的 demo(示範時間線)時,學員隨時可以按分頁、部位與按鈕:影片暫停,按播放回到講解。
//
// 觀看者也可以直接拖曳畫面轉視角(雙擊回到腳本的視角);拖曳只影響自己看到的角度,不進時間軸。
//
// 畫面上的列印機(畫法在 scene.ts,Three.js 的透視 3D;尺與標註是疊在上面的 SVG):X 軸橫桿與皮帶、Y 軸滑軌上前後移動的熱床、Z 軸絲桿與馬達、噴頭組、線材捲、控制盒螢幕。
//
// 目標:window、model、nozzle、spool、bed、screen、xaxis(X 軸橫桿)、yaxis(Y 軸滑軌)、zaxis(Z 軸絲桿與馬達)、panel、slot(面板中間的空位)、layer(層高)、count(層數)、choice:層高(例如 choice:0.2)
// 狀態 tried:完整疊好過的層高
import { TAP_AT, tapPlan, tapped } from '../print3d-design/tap'
import { kit } from '../../kit'
import { dockHost } from '../../flatStage'
import { defineActor, type CommonStepFields, type ScriptStep } from '../../types'
import './actor.css'
import { FILAMENTS, drawPrinter, type FilamentColor, type Layer, type Part } from './gl'
import { AXES, COLOR_IDS, COLOR_NAMES, DOT, HOME, HOT_PARTS, MODES, MODE_NAMES, PARTS, PART_IDS, jog, reached, type Dot, type Mode, type Pose } from './parts'
import { BEAM_UP, BED, EXTENT, GANTRY, PITCH_LIMIT, SPOOL_AT, bounds, camera, path, type V, type View } from './scene'

export type LayerShape = 'dome' | 'block'
export type Print3dProps = { shape?: LayerShape; height?: number; layer?: number; printed?: number; choices?: number[]; yaw?: number; pitch?: number; mode?: Mode }
export type Print3dState = {
  shape: LayerShape; height: number; layer: number; count: number; peek: number | null; tried: number[]; yaw: number; pitch: number
  mode: Mode; part: Part | null; seen: Part[]; pose: Pose; dot: Dot | null; fed: boolean; color: FilamentColor; hot: boolean
}
const MACHINE = ['mode', 'inspect', 'jog', 'dot', 'feed', 'color', 'heat'] as const
type Kind = 'print' | 'slice' | 'peek' | 'turn' | 'tilt' | (typeof MACHINE)[number]
type Step = CommonStepFields & {
  print?: number | 'all'; slice?: number; peek?: number | false; turn?: number; tilt?: number
  tap?: boolean; mode?: Mode; inspect?: Part | false; jog?: string; dot?: boolean; feed?: boolean; color?: FilamentColor; heat?: boolean
}

/** 這個層高要疊幾層;除不盡就丟錯 */
export function layersOf(height: number, layer: number): number {
  const n = height / layer
  if (!(layer > 0) || Math.abs(n - Math.round(n)) > 1e-6 || Math.round(n) < 1) throw new Error(`高 ${height} mm 不能剛好分成每層 ${layer} mm`)
  return Math.round(n)
}

/** 第 i 層(從 0 起)的半寬 mm:圓頂用這一層中間高度的半徑 */
export function halfWidthOf(shape: LayerShape, height: number, layer: number, i: number): number {
  if (shape === 'block') return 20
  const t = ((i + 0.5) * layer) / height
  return 30 * Math.sqrt(Math.max(0, 1 - t * t))
}

const fmt = (v: number) => String(+v.toFixed(2))
const finite = (v: number, name: string) => {
  if (!Number.isFinite(v)) throw new Error(`${name} 要是數字(度)`)
  return v
}
const inRange = (v: number, [lo, hi]: readonly [number, number], name: string) => {
  if (!(v >= lo && v <= hi)) throw new Error(`${name} 要在 ${lo} 到 ${hi} 度之間(現在是 ${v})`)
  return v
}
/** 畫布每個版面 px 要幾個像素:裝置像素比 × 舞台目前縮放的倍率,上限 2。舞台 1:1(錄影)時是 1 */
export const canvasRatio = (dpr: number, scale: number): number => Math.min(2, Math.max(0.1, (dpr || 1) * (scale > 0 ? scale : 1)))
/** SVG viewBox(投影後的畫面座標) */
const VIEW = { x: -540, y: -545, w: 1080, h: 920 }

/** 學員點了 name(data-t)時要演的步驟;不能點回傳 null */
export function pressSteps(st: Print3dState, name: string): ScriptStep[] | null {
  const [what, arg] = [name.split(':')[0], name.slice(name.indexOf(':') + 1)]
  const steps = (...list: object[]) => list as ScriptStep[]
  if (what === 'mode') return MODES.includes(arg as Mode) ? steps({ mode: arg }) : null
  if (what === 'choice' && st.mode === 'layers') return steps({ slice: Number(arg) }, { print: 'all' })
  if (what === 'part' && (st.mode === 'parts' || (st.mode === 'heat' && HOT_PARTS.includes(arg as Part)))) return steps({ inspect: arg })
  if (what === 'jog' && st.mode === 'move') return steps(arg.includes('=') ? { jog: arg, ms: 250 } : { jog: arg })
  if (st.mode === 'feed') {
    if (name === 'feed') return st.fed ? steps({ mode: 'feed' }, { feed: true }) : steps({ feed: true })
    if (what === 'color') return steps({ color: arg })
  }
  if (name === 'heat' && st.mode === 'heat') return steps({ heat: !st.hot })
  return null
}

function actionMs(kind: Kind, step: Step, prev: Print3dState | undefined): number {
  if (kind === 'feed') return 2600
  if (kind === 'heat') return 1600
  if (kind === 'mode' || kind === 'inspect' || kind === 'dot' || kind === 'color') return 400
  if (kind === 'jog') return 600
  if (kind === 'slice') return 700
  if (kind === 'peek' || kind === 'turn' || kind === 'tilt') return 800
  if (!prev) return 2000
  const total = layersOf(prev.height, prev.layer)
  const to = step.print === 'all' ? total : Number(step.print)
  return kit.clamp(600 + (to - prev.count) * 400, 1400, 4500)
}

/**
 * 腳本做這個動作時,虛擬滑鼠要點哪一顆;沒有對應按鈕、按鈕不在目前分頁,或步驟自己寫了長度(ms,滑桿拖曳也是)的回傳 null;
 * 寫了長度又要滑鼠點(例如配合旁白長度排時間)加 tap: true,長度含滑鼠移過去的時間(至少 TAP_AT)
 */
function clickTarget(kind: string, step: Step, prev: Print3dState | undefined): string | null {
  if (step.ms != null && !step.tap) return null
  if (kind === 'mode') return `mode:${step.mode}`
  const on = (...modes: string[]) => !prev || modes.includes(prev.mode)
  if (kind === 'slice') return on('layers') ? `choice:${step.slice}` : null
  if (kind === 'inspect') return step.inspect && on('parts') ? `part:${step.inspect}` : null
  if (kind === 'jog') return on('move') ? `jog:${step.jog}` : null
  if (kind === 'color') return on('feed') ? `color:${step.color}` : null
  if (kind === 'feed') return on('feed') ? kind : null
  if (kind === 'heat') return on('heat') ? kind : null
  return null
}

export default defineActor<Kind, Step, Print3dProps, Print3dState, string>({
  name: 'print3d-layers',
  // 版面照 1920 寬的舞台畫(固定 px),靜態互動時整個等比例縮放
  fixedSize: true,
  kinds: ['print', 'slice', 'peek', 'turn', 'tilt', ...MACHINE],
  selfPress: true,

  duration: (kind, step, _props, prev) => actionMs(kind, step, prev) + (clickTarget(kind, step, prev) ? TAP_AT : 0),
  cursor: (kind, step, prev) => tapPlan(clickTarget(kind, step, prev)),

  autoFocus: () => false,

  init(props) {
    const height = props.height ?? 30
    const layer = props.layer ?? 5
    const total = layersOf(height, layer)
    const count = props.printed ?? 0
    if (count < 0 || count > total) throw new Error(`printed 要在 0 到 ${total} 之間`)
    for (const c of props.choices ?? []) layersOf(height, c)
    const mode = props.mode ?? 'layers'
    if (!MODES.includes(mode)) throw new Error(`mode 要是 ${MODES.join('、')}`)
    return {
      shape: props.shape ?? 'dome', height, layer, count, peek: null, tried: [], yaw: finite(props.yaw ?? 34, 'yaw'), pitch: inRange(props.pitch ?? 28, PITCH_LIMIT, 'pitch'),
      mode, part: null, seen: [], pose: HOME, dot: null, fed: mode !== 'feed', color: 'teal', hot: false,
    }
  },

  apply(state, kind, step) {
    const total = layersOf(state.height, state.layer)
    if (kind === 'mode') {
      const mode = step.mode as Mode
      if (!MODES.includes(mode)) throw new Error(`mode 要是 ${MODES.join('、')}`)
      return { ...state, mode, part: null, peek: null, pose: HOME, dot: null, fed: mode !== 'feed', hot: false }
    }
    if (kind === 'inspect') {
      if (step.inspect === false) return { ...state, part: null }
      const part = step.inspect as Part
      if (!PART_IDS.includes(part)) throw new Error(`inspect 要是 ${PART_IDS.join('、')} 或 false`)
      return { ...state, part, seen: state.seen.includes(part) ? state.seen : [...state.seen, part] }
    }
    if (kind === 'jog') return { ...state, pose: jog(state.pose, String(step.jog)) }
    if (kind === 'dot') return { ...state, dot: step.dot === false ? null : DOT }
    if (kind === 'feed') return { ...state, fed: step.feed !== false }
    if (kind === 'color') {
      const color = step.color as FilamentColor
      if (!COLOR_IDS.includes(color)) throw new Error(`color 要是 ${COLOR_IDS.join('、')}`)
      return { ...state, color }
    }
    if (kind === 'heat') return { ...state, hot: step.heat !== false, part: null }
    if (kind === 'turn') return { ...state, yaw: finite(state.yaw + Number(step.turn), 'turn') }
    if (kind === 'tilt') return { ...state, pitch: inRange(state.pitch + Number(step.tilt), PITCH_LIMIT, 'pitch') }
    if (kind === 'slice') {
      const layer = Number(step.slice)
      layersOf(state.height, layer)
      return { ...state, layer, count: 0, peek: null }
    }
    if (kind === 'print') {
      const to = step.print === 'all' ? total : Number(step.print)
      if (!Number.isInteger(to) || to < state.count || to > total) throw new Error(`print 要在 ${state.count} 到 ${total} 層之間`)
      const tried = to === total && !state.tried.includes(state.layer) ? [...state.tried, state.layer] : state.tried
      return { ...state, count: to, peek: null, tried }
    }
    if (step.peek === false) return { ...state, peek: null }
    const n = Number(step.peek)
    if (!Number.isInteger(n) || n < 1 || n > state.count) throw new Error(`第 ${step.peek} 層還沒疊好,不能拿起來看`)
    return { ...state, peek: n }
  },

  mount(root, props) {
    root.classList.add('A-print3d-layers')
    const choices = props.choices ?? []
    // 靜態互動(外層標 data-pressable):可以點的畫成按鈕;影片裡是一般元素
    const pressable = !!root.closest('[data-pressable]')
    if (pressable) root.classList.add('pl-pressable', 'pl-float')
    const btn = (name: string, label: string, cls = '') =>
      pressable ? `<button type="button" class="pl-btn ${cls}" data-t="${name}">${label}</button>` : `<div class="pl-btn ${cls}" data-t="${name}">${label}</div>`
    let latest: Print3dState | null = null
    const proxies = ['model', 'nozzle', 'spool', 'bed', 'screen', 'xaxis', 'yaxis', 'zaxis']
    // 可操作時進度標籤收成畫板內上方的下拉(在面板外面);看影片時還是面板裡的一排
    const tabsHtml = `<div class="pl-tabs">${pressable ? '<button type="button" class="pl-tabs-toggle" aria-haspopup="true" aria-expanded="false"><span></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg></button>' : ''}${MODES.slice(1).concat('layers').map((m) => btn(`mode:${m}`, MODE_NAMES[m], 'pl-tab')).join('')}</div>`
    root.innerHTML = `
      <div class="pl-scene">
        <canvas class="pl-gl" aria-hidden="true"></canvas>
        <svg class="pl-over" viewBox="${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          <g class="pl-world"></g>
          <g class="pl-tag"></g>
          <text class="pl-peek-label" x="0" y="${VIEW.y + 44}" text-anchor="middle"></text>
        </svg>
        <p class="pl-nogl" hidden>這個瀏覽器無法顯示 3D 畫面（WebGL 不可用）。換一個瀏覽器，或開啟硬體加速後重新整理。</p>
        ${proxies.map((n) => `<i class="pl-proxy" data-name="${n}"${pressable && n !== 'model' ? ` data-t="part:${n}" title="${PARTS[n as Part].name}"` : ''}></i>`).join('')}
      </div>
      <div class="pl-panel">
        ${pressable ? '' : tabsHtml}
        <div class="pl-mode" data-for="layers">
          <div class="pl-stat pl-layer"><span>層高</span><b></b></div>
          <div class="pl-stat pl-count"><span>疊了幾層</span><b></b></div>
          <div class="pl-stat pl-tall"><span>現在多高</span><b></b></div>
          <div class="pl-slot"></div>
          ${choices.length ? `<div class="pl-choices"><p>換一種層高</p>${choices.map((c) => (pressable ? `<button type="button" class="pl-choice" data-v="${c}" data-t="choice:${c}">${fmt(c)} mm</button>` : `<div class="pl-choice" data-v="${c}">${fmt(c)} mm</div>`)).join('')}</div>` : ''}
        </div>
        <div class="pl-mode" data-for="parts">
          <p class="pl-head">認識部位 <b class="pl-seen"></b></p>
          <div class="pl-grid">${PART_IDS.map((id) => btn(`part:${id}`, PARTS[id].name, 'pl-part')).join('')}</div>
          <div class="pl-info"><h3></h3><p></p></div>
        </div>
        <div class="pl-mode" data-for="move">
          <p class="pl-head">移動看看</p>
          ${([['噴頭', 'x', '左', '右'], ['熱床', 'y', '前', '後'], ['橫桿', 'z', '下', '上']] as const)
            .map(([name, axis, low, high]) => {
              const a = AXES[axis]
              return `<div class="pl-axis"><span>${name}</span><em>${low}</em><input type="range" class="pl-range" data-axis="${axis}" min="${a.min}" max="${a.max}" step="${a.step}" value="${HOME[a.key]}" aria-label="${name}(${low}到${high})"${pressable ? '' : ' tabindex="-1"'}><em>${high}</em></div>`
            })
            .join('')}
          <div class="pl-info pl-task"><h3></h3><p></p></div>
        </div>
        <div class="pl-mode" data-for="feed">
          <p class="pl-head">送料</p>
          ${btn('feed', '送料', 'pl-big')}
          <p class="pl-sub">線材顏色</p>
          <div class="pl-grid">${COLOR_IDS.map((c) => btn(`color:${c}`, `<i style="background:${FILAMENTS[c][0]}"></i>${COLOR_NAMES[c]}`, 'pl-color')).join('')}</div>
          <div class="pl-info pl-fed"><h3></h3><p></p></div>
        </div>
        <div class="pl-mode" data-for="heat">
          <p class="pl-head">加熱</p>
          <div class="pl-stat pl-temp-nozzle"><span>噴頭</span><b></b></div>
          <div class="pl-stat pl-temp-bed"><span>熱床</span><b></b></div>
          ${btn('heat', '打開加熱', 'pl-big')}
          <div class="pl-info pl-warn"><h3></h3><p></p></div>
        </div>
      </div>
      ${pressable ? tabsHtml : ''}`
    const q = <E extends Element = HTMLElement>(sel: string) => root.querySelector(sel) as unknown as E
    const world = q<SVGGElement>('.pl-world')
    const gl = q<HTMLCanvasElement>('.pl-gl')
    const nogl = q('.pl-nogl')
    const label = q<SVGTextElement>('.pl-peek-label')
    const layerText = q('.pl-layer b')
    const countText = q('.pl-count b')
    const tallText = q('.pl-tall b')
    const isTall = kit.tallWatch(root)

    // 可操作時(手機與桌面同一套):修改面板浮在 3D 底上、進度標籤是畫板內上方的下拉、「收起/調整」放進舞台的下方浮動工具列
    const tabs = root.querySelector<HTMLElement>('.pl-tabs')!
    const tabsToggle = pressable ? root.querySelector<HTMLButtonElement>('.pl-tabs-toggle') : null
    const closeTabs = (): void => {
      tabs.classList.remove('is-open')
      tabsToggle?.setAttribute('aria-expanded', 'false')
    }
    tabsToggle?.addEventListener('click', (e) => {
      e.stopPropagation()
      const open = tabs.classList.toggle('is-open')
      tabsToggle.setAttribute('aria-expanded', String(open))
    })
    const ac = new AbortController()
    document.addEventListener('pointerdown', (e) => {
      if (root.isConnected && e.target instanceof Node && !tabs.contains(e.target)) closeTabs()
    }, { signal: ac.signal })
    const dockBtn = document.createElement('button')
    dockBtn.type = 'button'
    dockBtn.setAttribute('aria-expanded', 'true')
    dockBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2.2" /><circle cx="8" cy="17" r="2.2" /></svg><span>收起</span>'
    dockBtn.addEventListener('click', (e) => {
      e.stopPropagation()
      const closed = root.classList.toggle('pl-panel-closed')
      dockBtn.setAttribute('aria-expanded', String(!closed))
      dockBtn.querySelector('span')!.textContent = closed ? '調整' : '收起'
      redraw()
    })
    const syncDock = (): void => {
      const host = pressable && root.isConnected ? dockHost(root) : null
      if (host && dockBtn.parentElement !== host) host.prepend(dockBtn)
      if (!host) dockBtn.remove()
      const z = Number(root.dataset.plZ) || 1
      const room = host ? Math.max(0, root.getBoundingClientRect().bottom - host.getBoundingClientRect().top) / z + 14 : 0
      if (root.dataset.dockRoom !== String(Math.round(room))) {
        root.dataset.dockRoom = String(Math.round(room))
        root.style.setProperty('--pl-dock-room', room ? `${room.toFixed(1)}px` : '')
      }
    }

    // 乾淨舞台(flat):演員的尺寸是 1920 寬(直式 860 寬)畫布的 px,在安全區裡自己用 CSS 的 scale 縮成設計寬度
    // (舞台量游標與說明位置認 scale);大小與位置用 CSS 變數 + !important(見 actor.css 的 [data-pl-flat]),舞台寫的行內 place 不理它
    const fitFlat = (): void => {
      const safe = root.closest<HTMLElement>('[data-fs-safe]')
      if (!safe) {
        if (root.dataset.plFlat) {
          delete root.dataset.plFlat
          root.style.scale = ''
        }
        return
      }
      const { width: w, height: h } = safe.getBoundingClientRect()
      if (w <= 0 || h <= 0) return
      const z = Math.min(1, w / (h > w * 1.1 ? 860 : 1920))
      root.dataset.plFlat = '1'
      root.dataset.plZ = String(z)
      root.style.scale = z.toFixed(4)
      root.style.setProperty('--pl-w', `${(w / z).toFixed(1)}px`)
      root.style.setProperty('--pl-h', `${(h / z).toFixed(1)}px`)
      syncDock()
    }
    requestAnimationFrame(() => {
      fitFlat()
      const safe = root.closest('[data-fs-safe]')
      if (safe && typeof ResizeObserver === 'function') {
        const fit = new ResizeObserver(() => (root.isConnected ? fitFlat() : (fit.disconnect(), dockBtn.remove())))
        fit.observe(safe)
        const host = dockHost(root)
        if (host) fit.observe(host)
      }
    })
    // 舞台的聚光燈用 offsetLeft 量位置,SVG 元素量不到:疊一個看不見的 HTML 框當目標,位置照 viewBox 換算
    const scene = q('.pl-scene')
    const proxy = (name: string) => q<HTMLElement>(`.pl-proxy[data-name="${name}"]`)
    const putProxy = (name: string, r: { x: number; y: number; w: number; h: number }) => {
      const k = Math.min(scene.clientWidth / VIEW.w, scene.clientHeight / VIEW.h)
      if (!k) return
      r = { x: r.x * fit.k + fit.x, y: r.y * fit.k + fit.y, w: r.w * fit.k, h: r.h * fit.k }
      kit.css(proxy(name), {
        left: `${(scene.clientWidth - VIEW.w * k) / 2 + (r.x - VIEW.x) * k}px`,
        top: `${(scene.clientHeight - VIEW.h * k) / 2 + (r.y - VIEW.y) * k}px`,
        width: `${r.w * k}px`,
        height: `${r.h * k}px`,
      })
    }
    // 滑桿:拖的時候把位置寫在 data-t 上並送出 click,走和按鈕一樣的點擊流程
    const ranges = [...root.querySelectorAll<HTMLInputElement>('.pl-range')]
    if (pressable)
      for (const input of ranges) {
        const mark = () => (input.dataset.t = `jog:${input.dataset.axis}=${input.value}`)
        mark()
        input.addEventListener('input', () => {
          mark()
          input.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        })
      }
    // 目前畫面的置中縮放(世界畫面座標 → viewBox)
    let fit = { k: 1, x: 0, y: 0 }
    // 觀看者拖曳出來的視角差(度);只影響自己看到的,不進時間軸
    let offset: View = { yaw: 0, pitch: 0 }
    let from0: { x: number; y: number; at: View } | null = null
    let moved = false
    let redraw = () => {}
    // 舞台的 callout 指到 3D 部件時,標在部件上(跟著轉視角),不用平面的框
    let tag: { part: Part; text: string; opacity: number } | null = null
    const tagLayer = root.querySelector<SVGGElement>('.pl-tag')!
    // 腳本目前的俯角:拖曳的差要讓兩者相加留在範圍內
    let scriptPitch = 0
    // 只量整個舞台被外層縮放的倍率;鏡頭、進場這些隨時間變的 transform 在舞台裡面,不影響畫布大小(同一時間畫出同樣結果)
    const stage = root.closest<HTMLElement>('.live-stage')
    const stageScale = () => (stage?.offsetWidth ? stage.getBoundingClientRect().width / stage.offsetWidth : 1)
    // 外框變大小(全螢幕、轉向)時縮放倍率跟著變,暫停中也要重畫;等一格讓外層先套好 transform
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
      // 開始拖了才抓住指標:一按下就抓的話,點部位的 click 會變成點在畫面上
      if (!moved) scene.setPointerCapture?.(e.pointerId)
      moved = true
      const wanted = from0.at.pitch + dy * 0.3
      const pitch = Math.min(PITCH_LIMIT[1] - scriptPitch, Math.max(PITCH_LIMIT[0] - scriptPitch, wanted))
      // 超出範圍的拖曳量不累積:往回拖馬上有反應
      from0.y += (wanted - pitch) / 0.3
      offset = { yaw: from0.at.yaw - dx * 0.4, pitch }
      redraw()
    })
    for (const type of ['pointerup', 'pointercancel']) scene.addEventListener(type, () => (from0 = null))
    // 拖完放開不要被播放器當成點一下(暫停／播放)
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
        if (!frame.view) return
        const raw = frame.view.ev
        const view = tapped(frame.view, !!raw && !!clickTarget(raw.kind, raw.step as Step, frame.view.prev))
        redraw = () => this.render(frame, ms)
        root.classList.toggle('pl-tallscreen', isTall())
        const kind = view.ev?.kind as string | undefined
        const ev = kind === 'print' || kind === 'slice' || kind === 'peek' ? view.ev : null
        const from = view.prev
        const to = kind === 'hide' ? view.prev : view.state
        const p = ev ? ev.p : 1
        // 換層高:前半是舊的淡出,後半換成清空的新設定
        const slicing = ev?.kind === 'slice'
        const base = slicing && p < 0.5 ? from : to
        const { layer, shape } = base
        const total = layersOf(base.height, layer)
        const printing = ev?.kind === 'print' ? ev : null
        const amount = printing ? kit.lerp(from.count, to.count, p) : base.count
        const full = Math.floor(amount + 1e-6)
        const part = amount - full
        const drawn = full + (part > 1e-6 ? 1 : 0)
        const lift = (st: Print3dState, i: number) => (st.peek === i + 1 ? 1 : 0)
        const e = ev?.kind === 'peek' ? kit.ease.inOutCubic(p) : 1
        // 視角:腳本的視角(turn、tilt 時平順轉過去)加上觀看者拖曳的差,限制在範圍內
        const rotating = view.ev && ['turn', 'tilt'].includes(view.ev.kind as string) ? kit.ease.inOutCubic(view.ev.p) : 1
        const clamp = (v: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, v))
        scriptPitch = kit.lerp(from.pitch, to.pitch, rotating)
        const cam = camera({
          yaw: kit.lerp(from.yaw, to.yaw, rotating) + offset.yaw,
          pitch: clamp(scriptPitch + offset.pitch, PITCH_LIMIT),
        })

        latest = to
        const machine = to.mode !== 'layers'
        root.dataset.mode = to.mode
        if (tabsToggle) {
          if (tabsToggle.dataset.mode !== to.mode) closeTabs()
          tabsToggle.dataset.mode = to.mode
          tabsToggle.querySelector('span')!.textContent = MODE_NAMES[to.mode]
        }
        syncDock()
        for (const input of ranges) {
          const value = String(to.pose[AXES[input.dataset.axis as keyof typeof AXES].key])
          if (input.value !== value) input.value = value
          if (pressable) input.dataset.t = `jog:${input.dataset.axis}=${value}`
        }
        const kindNow = view.ev?.kind as string | undefined
        const ease = kindNow && (MACHINE as readonly string[]).includes(kindNow) ? kit.ease.inOutCubic(view.ev!.p) : 1
        const mix = (a: number, b: number) => kit.lerp(a, b, ease)
        const heat = mix(from.hot ? 1 : 0, to.hot ? 1 : 0)
        const feed = mix(from.fed ? 1 : 0, to.fed ? 1 : 0)

        // 三軸運動:噴頭沿 X 左右、熱床沿 Y 前後(合起來噴嘴在模型上畫圓),橫桿沿 Z 上下
        const printingNow = !!printing && p < 1 && to.count > from.count
        const last = Math.max(0, Math.min(drawn, total) - 1)
        const half = halfWidthOf(shape, base.height, layer, last)
        const swing = printingNow ? kit.clamp(Math.min(p, 1 - p) * 8) : 0
        const phase = printing ? printing.local / 170 : 0
        // 部位操作時噴嘴照學員移到的位置;從分層畫面切過來時由停車位置滑過去
        const park = (st: Print3dState) => (st.mode === 'layers' ? { x: 36, bed: 0, z: st.count * st.layer + 7 } : st.pose)
        const nx = machine ? mix(park(from).x, to.pose.x) : printingNow ? Math.cos(phase) * half * swing : 36
        const bedY = machine ? mix(park(from).bed, to.pose.bed) : printingNow ? -Math.sin(phase) * half * swing : 0
        const tall = (st: Print3dState) => st.count * st.layer
        const nz = machine ? mix(park(from).z, to.pose.z) : printingNow ? (last + 1) * layer : kit.lerp(tall(from), tall(to), ev ? kit.ease.inOutCubic(p) : 1) + 7
        const spin = printingNow ? printing.local : 0
        const [tn, tb] = [Math.round(25 + 175 * (to.mode === 'heat' ? heat : 1)), Math.round(25 + 35 * (to.mode === 'heat' ? heat : 1))]
        const lcdText = printingNow ? `列印中 ${Math.round((drawn / total) * 100)}%　噴頭 200°C` : `噴頭 ${tn}°C　熱床 ${tb}°C`

        // 模型:一層一個柱體;拿起來的那一層升到模型上方
        let peekAmount = 0
        let peekIndex = -1
        const layers: Layer[] = []
        for (let i = 0; i < (machine ? 0 : drawn); i++) {
          const grow = i === full ? part : 1
          const up = ev?.kind === 'peek' ? kit.lerp(lift(from, i), lift(to, i), e) : lift(base, i)
          if (up > peekAmount) {
            peekAmount = up
            peekIndex = i
          }
          const z0 = i * layer + up * (base.height - i * layer + 8)
          layers.push({ half: halfWidthOf(shape, base.height, layer, i) * (0.15 + 0.85 * grow), z0, height: layer, raised: up > 0 })
        }

        // 尺:立在機器右邊,每 10 mm 一個刻度
        let ruler = `<path d="${path(cam, [[82, -20, 0], [82, -20, base.height]])}"/>`
        for (let mm = 0; mm <= base.height; mm += 10) {
          const [x, y] = cam.p([82, -20, mm])
          ruler += `<path d="M${x.toFixed(1)} ${y.toFixed(1)}h18"/><text x="${(x + 24).toFixed(1)}" y="${(y + 8).toFixed(1)}">${mm} mm</text>`
        }
        // 亮點:跟著熱床前後移動,虛線指到它在熱床上的位置
        let marker = ''
        if (to.dot) {
          const [x, y] = cam.p([to.dot.x, to.dot.y + bedY, to.dot.z])
          marker = `<g class="pl-dot${reached(to.pose, to.dot) ? ' is-hit' : ''}"><path d="${path(cam, [[to.dot.x, to.dot.y + bedY, 0], [to.dot.x, to.dot.y + bedY, to.dot.z]])}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="13"/></g>`
        }
        kit.setIf(world as unknown as HTMLElement, 'html', machine ? marker : `<g class="pl-ruler">${ruler}</g>`)
        label.textContent = peekIndex >= 0 ? `第 ${peekIndex + 1} 層:一片薄薄的${shape === 'dome' ? '圓' : '正方形'}` : ''
        label.style.opacity = peekAmount.toFixed(3)

        // 整台機器置中縮放進畫面(轉視角時外框大小會變)
        const ext = bounds(cam, EXTENT)
        // 可操作時面板浮在畫面下方:機器縮進上方剩下的空間(面板蓋住的比例 reserve)
        const sr = scene.getBoundingClientRect()
        const pr = q('.pl-panel').getBoundingClientRect()
        const reserve = pressable && !root.classList.contains('pl-panel-closed') && pr.height > 0 && sr.height > 0 ? Math.min(0.7, Math.max(0, (sr.bottom - pr.top) / sr.height)) : 0
        const room = VIEW.h * (1 - reserve)
        const k = Math.min(VIEW.w / ext.w, (room - 50) / ext.h)
        fit = { k, x: VIEW.x + VIEW.w / 2 - (ext.x + ext.w / 2) * k, y: VIEW.y + 25 + room / 2 - (ext.y + ext.h / 2) * k }
        world.setAttribute('transform', `translate(${fit.x.toFixed(1)} ${fit.y.toFixed(1)}) scale(${k.toFixed(4)})`)

        // 3D 畫面:畫布和 SVG 疊在一起,看得到的 viewBox 範圍依 xMidYMid meet 推算
        const [cw, ch] = [scene.clientWidth, scene.clientHeight]
        const meet = Math.min(cw / VIEW.w, ch / VIEW.h)
        if (meet > 0) {
          const ratio = canvasRatio(window.devicePixelRatio, stageScale())
          const [pw, ph] = [Math.round(cw * ratio), Math.round(ch * ratio)]
          if (gl.width !== pw || gl.height !== ph) Object.assign(gl, { width: pw, height: ph })
          const visible = { x: VIEW.x - (cw / meet - VIEW.w) / 2, y: VIEW.y - (ch / meet - VIEW.h) / 2, w: cw / meet, h: ch / meet }
          const ok = drawPrinter(gl, { camera: cam, fit, visible, shape, layers, contact: !machine && drawn ? halfWidthOf(shape, base.height, layer, 0) * 1.08 : 0, opacity: slicing ? Math.abs(1 - 2 * p) : 1, nozzle: { x: nx, z: nz, hot: printingNow }, bedY, spin, lcd: lcdText, highlight: tag?.part ?? to.part, heat, feed, drop: to.mode === 'feed' ? kit.clamp((feed - 0.8) * 5) : 0, color: to.color }, () => redraw())
          // null:context 暫時遺失,保留原本的畫面,回復時重畫
          if (ok !== null) nogl.hidden = ok
        }

        // 部件上的標籤:圓點釘在部件,拉一條引線到文字
        let tagged = ''
        if (tag) {
          const anchors: Record<Part, V> = {
            spool: SPOOL_AT,
            nozzle: [nx, -7, nz + 8],
            bed: [BED.half * 0.55, bedY - BED.half * 0.55, 0],
            xaxis: [-GANTRY.x * 0.55, GANTRY.y, nz + BEAM_UP],
            yaxis: [0, -68, -9],
            zaxis: [-GANTRY.x + 6, GANTRY.y, GANTRY.top * 0.62],
            screen: [46, -84, -15],
          }
          const [px, py] = cam.p(anchors[tag.part])
          const [x, y] = [fit.x + px * fit.k, fit.y + py * fit.k]
          const width = [...tag.text].reduce((w, c) => w + (c.charCodeAt(0) > 255 ? 32 : 18), 40)
          const side = x < VIEW.x + VIEW.w / 2 ? -1 : 1
          const cx = kit.clamp(x + side * (90 + width / 2), VIEW.x + width / 2 + 12, VIEW.x + VIEW.w - width / 2 - 12)
          const cy = kit.clamp(y - 100, VIEW.y + 40, VIEW.y + VIEW.h - 40)
          const words = tag.text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!)
          tagged = `<g opacity="${tag.opacity.toFixed(3)}"><path d="M${x.toFixed(1)} ${y.toFixed(1)}L${cx.toFixed(1)} ${cy.toFixed(1)}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="11"/><rect x="${(cx - width / 2).toFixed(1)}" y="${(cy - 30).toFixed(1)}" width="${width}" height="60" rx="30"/><text x="${cx.toFixed(1)}" y="${(cy + 11).toFixed(1)}" text-anchor="middle">${words}</text></g>`
        }
        kit.setIf(tagLayer as unknown as HTMLElement, 'html', tagged)

        const around = (pts: V[]) => bounds(cam, pts)
        const cube = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
          around([x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [z0, z1].map((z) => [x, y, z] as V))))
        putProxy('model', cube(-32, 32, bedY - 32, bedY + 32, 0, base.height))
        putProxy('nozzle', cube(nx - 9, nx + 9, -7, 5, nz - 2, nz + 30))
        putProxy('spool', cube(SPOOL_AT[0] - 12, SPOOL_AT[0] + 12, SPOOL_AT[1] - 4, SPOOL_AT[1] + 4, SPOOL_AT[2] - 12, SPOOL_AT[2] + 12))
        putProxy('screen', cube(14, 78, -84, -83, -24, -6))
        putProxy('bed', cube(-BED.half, BED.half, bedY - BED.half, bedY + BED.half, -BED.thick, 0))
        putProxy('xaxis', cube(-GANTRY.x - 18, GANTRY.x + 7, GANTRY.y, GANTRY.y + 1, nz + BEAM_UP - 10, nz + BEAM_UP + 10))
        putProxy('yaxis', cube(-28, 28, -76, 84, -14, -4))
        putProxy('zaxis', cube(-GANTRY.x - 6, -GANTRY.x + 18, GANTRY.y, GANTRY.y + 1, -12, GANTRY.top))

        layerText.textContent = `${fmt(layer)} mm`
        countText.textContent = `${drawn} / ${total}`
        tallText.textContent = `${fmt(drawn * layer)} mm`
        for (const el of root.querySelectorAll<HTMLElement>('.pl-choice')) el.classList.toggle('is-on', Number(el.dataset.v) === layer)

        for (const el of root.querySelectorAll<HTMLElement>('.pl-tab')) el.classList.toggle('is-on', el.dataset.t === `mode:${to.mode}`)

        // 部位操作的面板
        const text = (sel: string, value: string) => kit.setIf(q(sel), 'text', value)
        const info = (box: string, title: string, body: string) => {
          text(`${box} h3`, title)
          text(`${box} p`, body)
        }
        text('.pl-seen', `${to.seen.length} / ${PART_IDS.length}`)
        for (const el of root.querySelectorAll<HTMLElement>('.pl-part')) {
          const id = el.dataset.t!.slice(5) as Part
          el.classList.toggle('is-on', to.part === id)
          el.classList.toggle('is-seen', to.seen.includes(id))
        }
        const shown = to.part ? PARTS[to.part] : null
        info('[data-for="parts"] .pl-info', shown?.name ?? '', shown?.text ?? '點印表機上的部位，或點上面的名字。拖曳畫面可以轉方向。')
        if (to.dot) {
          const hit = reached(to.pose, to.dot)
          info('.pl-task', hit ? '到了！' : '小任務', hit ? '三個方向合起來，噴嘴就能到任何位置。' : '把噴嘴移到橘色亮點上。熱床也要動。')
        } else info('.pl-task', '', '噴頭左右、熱床前後、橫桿上下。')
        info('.pl-fed', to.fed ? '擠出來了' : '還沒送料', to.fed ? '線一路走到噴頭，加熱融化後從噴嘴擠出。' : '按「送料」，看線從哪裡走到哪裡。')
        for (const el of root.querySelectorAll<HTMLElement>('.pl-color')) el.classList.toggle('is-on', el.dataset.t === `color:${to.color}`)
        text('[data-t="feed"]', to.fed ? '再看一次' : '送料')
        text('.pl-temp-nozzle b', `${tn}°C`)
        text('.pl-temp-bed b', `${tb}°C`)
        text('[data-t="heat"]', to.hot ? '關掉加熱' : '打開加熱')
        const touched = to.mode === 'heat' && to.part && HOT_PARTS.includes(to.part)
        info('.pl-warn', to.hot ? (touched ? '很燙，不能摸' : '小心燙') : '', to.hot ? (touched ? '要碰它，先請大人關掉加熱，等它涼下來。' : '噴嘴約 200°C、熱床約 60°C。列印和取件請大人來。') : '打開加熱，看哪裡會變燙。')
        root.querySelector('.pl-warn')!.classList.toggle('is-hot', to.hot)
      },
      callout(on) {
        const part = on && PART_IDS.includes(on.target as Part) ? (on.target as Part) : null
        const next = on && part ? { part, text: on.text, opacity: on.opacity } : null
        if (JSON.stringify(next) !== JSON.stringify(tag)) {
          tag = next
          redraw()
        }
        return !!next
      },
      press: (name) => (latest ? pressSteps(latest, name) : null),
      target(name) {
        if (name === 'window') return root
        if (proxies.includes(name)) return proxy(name)
        if (name === 'panel') return q('.pl-panel')
        // 面板中間的空位:播放器把「繼續看」這類按鈕放在這裡
        if (name === 'slot') return q('.pl-slot')
        if (name === 'layer') return q('.pl-layer')
        if (name === 'count') return q('.pl-count')
        if (name.startsWith('choice:')) return root.querySelector<HTMLElement>(`.pl-choice[data-v="${name.slice(7)}"]`)
        // 面板上的按鈕與滑桿(虛擬滑鼠要點的地方)
        if (name.startsWith('jog:')) return root.querySelector<HTMLElement>(`.pl-range[data-axis="${name[4]}"]`)
        return root.querySelector<HTMLElement>(`.pl-panel [data-t="${name}"]`)
      },
    }
  },
})
