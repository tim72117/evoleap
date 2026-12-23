// 演員 print3d-nametag:兒童 3D 列印課 1.2「第一次列印」,作品是印上自己名字的名牌吊飾(不用 AI)。
// 畫面像入門 3D 建模軟體:上面五個分頁(做吊牌、檢查、切片、列印、取件),左邊工作區、右邊清玻璃面板。
// 工作區沿用 print3d-design 的工作平面、座標軸、尺寸線、視角方塊;列印和取件改用 print3d-layers 的印表機畫面。
// 檢查、時間、溫度都是模擬。規則與狀態在 tag.ts。規格見 ../../README.md「演員」(2A.1、2A.4、2A.5)。
//
// props(登場設定,全部可省略):
//   name  一開始的名字(中文最多 3 個字,英數最多 8 個;預設空白)
//   tag   吊牌形狀 rect(長方)、round(圓角,預設)、circle(圓)
//   size  字的大小 mm(4–12,預設 8);side 掛繩孔在 left(預設)或 top;inset 孔離邊 mm(0.5–6,每格 0.5,預設 2.5)
//   mode  一開始的分頁(預設 make);layer 切片看到第幾層;yaw、pitch 視角
//
// 動作(依序操作;順序不對時載入就報錯):
//   { "mode": "check" }          換分頁:make、check、slice、print、pickup
//   { "name": "小明" }            打名字
//   { "tag": "circle" }、{ "size": 6 }、{ "hole": "top" }、{ "inset": 1 }
//   { "layer": 10 } / { "layer": "all" }   切片看第幾層(1–23)
//   { "load": true } → { "file": true } → { "start": true }   裝料、選檔、開始(start 就是一層層長出來,可用 ms 調快慢)
//   { "again": true }            重新走一次列印三步
//   { "cool": true } / { "cool": "all" }   熱床降一段溫度(60 → 45 → 35 → 28°C)
//   { "take": true }             拿起來;還超過 30°C 就拿不起來,面板提醒很燙
//   { "view": "top" }(iso、top)、{ "turn": 30 }、{ "tilt": 10 }
// 改了名字、形狀、字或孔,選好的檔和印好的吊牌會清掉。
//
// 學員直接操作(selfPress + press),互動點不用寫 interact。名字輸入框是一般的 <input>(支援中文輸入法)。
// 存檔與選檔是給學員練習的,用畫面裡的虛擬檔案夾(folder.ts),不下載也不開啟裝置上的檔案:
// 做吊牌分頁按「存成 STL」,打檔名後按「儲存」,檔案出現在檔案夾(可以存很多個,同名蓋掉舊的);列印分頁按「2 選檔」打開檔案夾,點哪個檔就印哪個。
// 腳本:{ "naming": true }(打開存檔視窗)、{ "save": "檔名" 或 true }、{ "browse": true }、{ "file": true }、{ "close": true };目標 save、file、pick(檔案夾第一個檔)、folder。
//
// 目標:save、folder、pick、window、view、panel、tabs、mode:分頁、name、tag:形狀、size、hole:left|top、inset、result:text、result:hole、
//       layer、count、estimate、load、file、start、again、warning、progress、temp、cool、take、view:iso|top、cube、slot
// 區塊(parts):tabs、views、files
import { TAP_AT, tapPlan, tapped } from '../print3d-design/tap'
import { kit } from '../../kit'
import { defineActor } from '../../types'
import { cube, overlay } from '../print3d-design/overlay'
import { viewFor, type Box } from '../print3d-design/scene'
import './actor.css'
import { partBox, PLATE, drawBench, drawMachine } from './gl'
import {
  BASE, KINDS, LAYER, LAYERS, MAX_NARROW, MAX_WIDE, MODES, MODE_NAMES, PITCH_LIMIT, RAISE, RANGES, SAFE, SIDES, SIDE_NAMES, TAGS, TAG_NAMES, TEMPS, VIEWS,
  applyStep, checksOf, clip, initState, layerKind, layoutOf, minutesOf, pressSteps,
  type Kind, type Step, type TagProps, type TagState, type ViewName,
} from './tag'
import { dockHost } from '../../flatStage'
import { MAX_NAME, defaultName, fileName, folderFiles, keepFile } from './folder'

/** 乾淨舞台的設計寬度(演員 CSS 的 px 是照這個寬度寫的) */
const DESIGN_WIDE = 1920
const DESIGN_TALL = 860

const DURATION: Record<Kind, number> = { mode: 400, name: 500, tag: 600, size: 500, hole: 600, inset: 500, layer: 500, load: 800, file: 600, start: 7000, again: 500, cool: 1500, take: 1000, view: 800, turn: 800, tilt: 800, save: 700, browse: 600, close: 400, naming: 600 }

const TAG_ICONS = {
  rect: '<rect x="3" y="9" width="34" height="22"/><circle cx="10" cy="20" r="3"/>',
  round: '<rect x="3" y="9" width="34" height="22" rx="9"/><circle cx="10" cy="20" r="3"/>',
  circle: '<circle cx="20" cy="20" r="16"/><circle cx="10" cy="20" r="3"/>',
}

/** 每個控制項在哪些分頁看得到 */
const CONTROL_MODES: Partial<Record<Kind, readonly string[]>> = {
  name: ['make'], tag: ['make'], hole: ['make'], size: ['make', 'check'], inset: ['make', 'check'], layer: ['slice'],
  naming: ['make'], save: ['make'], load: ['print'], browse: ['print'], file: ['print'], start: ['print'], again: ['print'], cool: ['pickup'], take: ['pickup'],
}

/** 腳本做這個動作時,虛擬滑鼠要點哪裡;沒有按鈕、按鈕不在目前分頁,或步驟自己寫了長度(ms)的回傳 null */
function clickTarget(kind: string, step: Step, prev: TagState | undefined): string | null {
  if (step.ms != null) return null
  if (kind === 'mode') return `mode:${step.mode}`
  if (kind === 'view') return `view:${step.view}`
  const modes = CONTROL_MODES[kind as Kind]
  if (!modes || (prev && !modes.includes(prev.mode))) return null
  if (kind === 'tag') return `tag:${step.tag}`
  if (kind === 'hole') return `hole:${step.hole}`
  if (kind === 'browse') return 'file'
  if (kind === 'naming') return 'save'
  // 存檔視窗開著:點「儲存」
  if (kind === 'save' && prev?.folder === 'save') return 'confirm'
  // 檔案夾開著:點裡面的檔
  if (kind === 'file' && prev?.folder === 'open') return prev.files.length ? 'pick' : null
  return kind
}

export default defineActor<Kind, Step, TagProps, TagState, string>({
  name: 'print3d-nametag',
  // 版面照 1920 寬的舞台畫(固定 px),靜態互動時整個等比例縮放
  fixedSize: true,
  selfPress: true,
  kinds: [...KINDS],
  parts: { tabs: '.nt-tabs', views: '.nt-views', files: '.nt-files' },

  duration: (kind, step, _props, prev) => DURATION[kind] + (clickTarget(kind, step, prev) ? TAP_AT : 0),
  cursor: (kind, step, prev) => tapPlan(clickTarget(kind, step, prev)),
  autoFocus: () => false,

  init: initState,
  apply: applyStep,

  mount(root) {
    root.classList.add('A-print3d-nametag')
    // 靜態互動(外層標 data-pressable):可以點的畫成按鈕;影片裡是一般元素
    const pressable = !!root.closest('[data-pressable]')
    if (pressable) root.classList.add('nt-pressable')
    const tag = pressable ? 'button type="button"' : 'div'
    const end = pressable ? 'button' : 'div'
    const btn = (name: string, label: string, cls = '') => `<${tag} class="nt-btn ${cls}" data-t="${name}">${label}</${end}>`
    const off = pressable ? '' : ' readonly tabindex="-1"'
    const row = (key: keyof typeof RANGES, label: string) =>
      `<div class="nt-row" data-key="${key}"><span>${label}</span><input type="range" class="nt-range" data-key="${key}" min="${RANGES[key].min}" max="${RANGES[key].max}" step="${RANGES[key].step}" aria-label="${label}"${off}><b></b></div>`
    const fileRow = `<${tag} class="nt-file"><i></i><b></b><small></small></${end}>`
    root.innerHTML = `
      <div class="nt-tabs">${pressable ? '<button type="button" class="nt-tabs-toggle" aria-haspopup="true" aria-expanded="false"><i></i><span></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg></button>' : ''}${MODES.map((m, i) => btn(`mode:${m}`, `<i>${i + 1}</i>${MODE_NAMES[m]}`, 'nt-tab')).join('')}</div>
      <div class="nt-scene">
        <canvas class="nt-gl nt-bench" aria-hidden="true"></canvas>
        <canvas class="nt-gl nt-machine" aria-hidden="true"></canvas>
        <svg class="nt-over" aria-hidden="true"></svg>
        <button type="button" class="nt-folderbtn" aria-label="選檔:打開檔案夾" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg></button>
        <button type="button" class="nt-spool" aria-label="裝料:點線材捲" hidden></button>
        <svg class="nt-cube" viewBox="-64 -64 128 128" aria-hidden="true"></svg>
        <div class="nt-views">${(Object.keys(VIEWS) as ViewName[]).map((v) => btn(`view:${v}`, VIEWS[v].label)).join('')}</div>
        <div class="nt-folder" data-name="folder" hidden>
          <div class="nt-folder-head"><b>我的檔案夾</b>${btn('close', '關閉')}</div>
          <div class="nt-saveform" hidden><label><span>檔名</span><input type="text" class="nt-filename" maxlength="${MAX_NAME}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"${off}></label><b>.stl</b>${btn('confirm', '儲存')}</div>
          <p></p>
          <div class="nt-folder-list">${fileRow.repeat(24)}</div>
        </div>
        <p class="nt-nogl" hidden>這個瀏覽器無法顯示 3D 畫面（WebGL 不可用）。換一個瀏覽器，或開啟硬體加速後重新整理。</p>
      </div>
      <div class="nt-panel">
        <div class="nt-page" data-for="make">
          <label class="nt-label" data-name="name"><span>名字</span><input type="text" class="nt-input" placeholder="打你的名字" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"${off}></label>
          <p class="nt-hint">中文最多 ${MAX_WIDE} 個字，英文、數字最多 ${MAX_NARROW} 個</p>
          <div class="nt-choices">${TAGS.map((s) => btn(`tag:${s}`, `<svg viewBox="0 0 40 40" aria-hidden="true">${TAG_ICONS[s]}</svg>${TAG_NAMES[s]}`, 'nt-shape')).join('')}</div>
        </div>
        <div class="nt-page" data-for="check">
          <h3>印得出來嗎？</h3>
          <div class="nt-card" data-name="result:text"><b></b><p></p></div>
          <div class="nt-card" data-name="result:hole"><b></b><p></p></div>
        </div>
        <div class="nt-shared">${row('size', '字的大小')}</div>
        <div class="nt-page" data-for="make"><div class="nt-choices nt-sides"><span>掛繩孔</span>${SIDES.map((s) => btn(`hole:${s}`, SIDE_NAMES[s])).join('')}</div></div>
        <div class="nt-shared">${row('inset', '孔離邊')}</div>
        <div class="nt-page" data-for="check"><p class="nt-hint">這是模擬的檢查，真的能不能印還要看印表機。</p></div>
        <div class="nt-page" data-for="slice">
          <h3>切成一層一層</h3>
          ${row('layer', '看第幾層')}
          <div class="nt-stat" data-name="count"><span>層數</span><b></b></div>
          <p class="nt-kind"></p>
          <div class="nt-stat"><span>每層厚</span><b>${LAYER} mm</b></div>
          <div class="nt-stat" data-name="estimate"><span>列印時間（估計）</span><b></b></div>
        </div>
        <div class="nt-page" data-for="print">
          <div class="nt-card is-warn" data-name="warning"><b>噴頭很燙，請大人幫忙</b><p>列印時不要把手伸進去。</p></div>
          <div class="nt-steps">${btn('load', '<i>1</i>裝料')}${btn('file', '<i>2</i>選檔')}${btn('start', '<i>3</i>開始')}</div>
          <div class="nt-progress" data-name="progress"><p></p><div><i></i></div></div>
          <p class="nt-hint nt-remind"></p>
          ${btn('again', '再印一次')}
        </div>
        <div class="nt-page" data-for="pickup">
          <h3>現在可以拿嗎？</h3>
          <div class="nt-temp" data-name="temp"><span>熱床</span><b></b></div>
          <div class="nt-card nt-verdict"><b></b><p></p></div>
          <div class="nt-choices">${btn('cool', '再等一下')}${btn('take', '拿起來')}</div>
        </div>
        <div class="nt-slot"></div>
        <div class="nt-files">${btn('save', '存成 STL')}</div>
      </div>
      <i class="nt-send" hidden></i>`
    const q = <E extends Element = HTMLElement>(sel: string) => root.querySelector(sel) as unknown as E
    const scene = q('.nt-scene')
    const bench = q<HTMLCanvasElement>('.nt-bench')
    const machine = q<HTMLCanvasElement>('.nt-machine')
    // 手機直式:「再印一次」不放在浮動面板裡,放到 3D 畫面的右下(面板上方);寬版回到面板
    const againBtn = q<HTMLElement>('.nt-panel [data-t="again"]')
    const againHome = againBtn.parentElement!
    const againNext = againBtn.nextSibling
    const barEl = q<HTMLElement>('.nt-progress')
    const barHome = barEl.parentElement!
    const barNext = barEl.nextSibling
    const placeAgain = (tall: boolean): void => {
      // 進度條也一起:手機直式浮在工具列上方一點點(只剩一條,沒有字)
      if (tall && barEl.parentElement !== scene) scene.append(barEl)
      if (!tall && barEl.parentElement !== barHome) barHome.insertBefore(barEl, barNext)
      if (tall && againBtn.parentElement !== scene) scene.append(againBtn)
      if (!tall && againBtn.parentElement !== againHome) againHome.insertBefore(againBtn, againNext)
      if (tall) {
        const [sr, pr] = [scene.getBoundingClientRect(), q('.nt-panel').getBoundingClientRect()]
        const shown = !root.classList.contains('nt-panel-closed') && getComputedStyle(q('.nt-panel')).display !== 'none'
        root.style.setProperty('--nt-again-bottom', shown ? `${(Math.max(0, sr.bottom - pr.top) / (Number(root.dataset.ntZ) || 1) + 20).toFixed(1)}px` : 'calc(var(--nt-dock-room, 24px) + 24px)')
      }
    }
    // 手機直式(可操作時):進度標籤收成畫板上方的下拉,按目前這一項展開、選了就收起;點別處也收起
    const tabs = q('.nt-tabs')
    const tabsToggle = pressable ? q<HTMLButtonElement>('.nt-tabs-toggle') : null
    const closeTabs = (): void => {
      tabs.classList.remove('is-open')
      tabsToggle?.setAttribute('aria-expanded', 'false')
    }
    tabsToggle?.addEventListener('click', (e) => {
      e.stopPropagation()
      const open = tabs.classList.toggle('is-open')
      tabsToggle.setAttribute('aria-expanded', String(open))
    })
    tabs.addEventListener('click', (e) => {
      if (e.target instanceof Element && e.target.closest('.nt-tab')) closeTabs()
    })
    const ac = new AbortController()
    document.addEventListener('pointerdown', (e) => {
      if (!root.isConnected) return
      if (e.target instanceof Node && !tabs.contains(e.target)) closeTabs()
    }, { signal: ac.signal })
    const folderBtn = q<HTMLButtonElement>('.nt-folderbtn')
    folderBtn.addEventListener('click', (e) => {
      e.stopPropagation()
      q<HTMLElement>('.nt-panel [data-t="file"]').click()
    })
    // 手機直式:裝料點線材捲、開始點印表機螢幕(同一個熱點,依下一步換位置與動作)
    const spool = q<HTMLButtonElement>('.nt-spool')
    spool.addEventListener('click', (e) => {
      e.stopPropagation()
      q<HTMLElement>(`.nt-panel [data-t="${spool.dataset.step}"]`).click()
    })
    const over = q<SVGSVGElement>('.nt-over')
    const cubeBox = q<SVGSVGElement>('.nt-cube')
    const nogl = q('.nt-nogl')
    const input = q<HTMLInputElement>('.nt-input')
    const send = q('.nt-send')
    const isTall = kit.tallWatch(root)
    // 手機(直式)版面:修改面板是浮在 3D 畫面上的框。「收起/調整」鈕放進舞台的下方浮動工具列(flatStage.ts 的 dockHost,
    // 和「恢復播放」同一條膠囊),按了收合、展開面板(只是看的人的畫面狀態,不進時間軸)
    const dockBtn = document.createElement('button')
    dockBtn.type = 'button'
    dockBtn.setAttribute('aria-expanded', 'true')
    dockBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2.2" /><circle cx="8" cy="17" r="2.2" /></svg><span>收起</span>'
    dockBtn.addEventListener('click', (e) => {
      e.stopPropagation()
      const closed = root.classList.toggle('nt-panel-closed')
      dockBtn.setAttribute('aria-expanded', String(!closed))
      dockBtn.querySelector('span')!.textContent = closed ? '調整' : '收起'
      redraw()
    })
    // 手機直式:列印、取件分頁預設看吊牌(基底),工具列的「列印機」鈕切換成 3D 列印機畫面(只是看的人的畫面狀態,不進時間軸)
    const machBtn = document.createElement('button')
    machBtn.type = 'button'
    machBtn.setAttribute('aria-pressed', 'false')
    machBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 20V5h14v15M5 9h14M9 20v-5h6v5" /></svg><span>列印機</span>'
    machBtn.addEventListener('click', (e) => {
      e.stopPropagation()
      machineUser = !root.classList.contains('nt-machine-on')
      machBtn.setAttribute('aria-pressed', String(machineUser))
      redraw()
    })
    /** 手機直式、可操作時,把鈕放進(或拿出)工具列最前面;並量工具列蓋住演員下緣多少,讓面板浮在它上面 */
    const syncDock = (): void => {
      const host = root.isConnected ? dockHost(root) : null
      const want = !!host && root.classList.contains('nt-tallscreen') && root.classList.contains('nt-pressable')
      if (want && dockBtn.parentElement !== host) host.prepend(dockBtn)
      if (!want) dockBtn.remove()
      if (want && machBtn.parentElement !== host) dockBtn.after(machBtn)
      if (!want) machBtn.remove()
      const room = host && want ? Math.max(0, root.getBoundingClientRect().bottom - host.getBoundingClientRect().top) / (Number(root.dataset.ntZ) || 1) + 14 : 0
      if (root.dataset.dockRoom !== String(Math.round(room))) {
        root.dataset.dockRoom = String(Math.round(room))
        root.style.setProperty('--nt-dock-room', room ? `${room.toFixed(1)}px` : '')
      }
    }

    // 乾淨舞台(flat)沒有 1920 畫布的縮放:這個演員的尺寸是 1920 寬(直式 860 寬)畫布的 px,
    // 所以在安全區裡自己用 CSS 的 scale 縮成設計寬度(舞台量指標位置時認這個、不認 transform;不用 CSS zoom:iOS Safari 的 zoom 會讓拉條等輸入元件的觸控位置算錯),橫向 1920、直向(高 > 寬 × 1.1)860;縮放舞台不動
    const fitFlat = (): void => {
      const safe = root.closest<HTMLElement>('[data-fs-safe]')
      if (!safe) {
        if (root.dataset.ntFlat) {
          delete root.dataset.ntFlat
          root.style.scale = ''
          delete root.dataset.ntZ
        }
        return
      }
      // 舞台會依腳本的 place 把演員的位置與大小(百分比)寫在行內樣式、而且每次重畫都再寫一次;
      // 所以這裡不改行內樣式,而是用 CSS 變數 + !important(見 actor.css 的 [data-nt-flat])讓演員鋪滿安全區
      const { width: w, height: h } = safe.getBoundingClientRect()
      if (w <= 0 || h <= 0) return
      const z = Math.min(1, w / (h > w * 1.1 ? DESIGN_TALL : DESIGN_WIDE))
      root.dataset.ntFlat = '1'
      root.dataset.ntZ = String(z)
      root.style.scale = z.toFixed(4)
      root.style.setProperty('--nt-w', `${(w / z).toFixed(1)}px`)
      root.style.setProperty('--nt-h', `${(h / z).toFixed(1)}px`)
      syncDock()
    }
    requestAnimationFrame(() => {
      fitFlat()
      const safe = root.closest('[data-fs-safe]')
      if (safe && typeof ResizeObserver === 'function') {
        const fit = new ResizeObserver(() => (root.isConnected ? fitFlat() : (fit.disconnect(), dockBtn.remove(), machBtn.remove())))
        fit.observe(safe)
        const host = dockHost(root)
        if (host) fit.observe(host)
      }
    })
    let latest: TagState | null = null
    /** 列印動畫還沒演完 */
    let busy = false

    // 觀看者拖曳出來的視角差(度);只影響自己看到的,不進時間軸
    let offset = { yaw: 0, pitch: 0 }
    let from0: { x: number; y: number; at: typeof offset } | null = null
    let moved = false
    let redraw = () => {}
    let glowLoop = false
    let dragging: HTMLInputElement | null = null
    // 手機直式:3D 列印機任何分頁都能開、能關。null = 照分頁自動(列印分頁還沒印好時開著),按了「列印機」鈕就照使用者的;換分頁回到自動
    let machineUser: boolean | null = null
    let machineFor = ''

    if (pressable) {
      // 滑桿和打字:把值寫在 data-t 上送出 click,走和按鈕一樣的點擊流程
      const emit = (el: HTMLElement, name: string) => {
        el.dataset.t = name
        el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        delete el.dataset.t
      }
      // 名字用看不見的代理元素送:輸入框本身不標 data-t,點它只是打字
      let composing = false
      const typed = () => {
        const name = clip(input.value)
        if (name !== input.value) input.value = name
        emit(send, `name:${name}`)
      }
      input.addEventListener('compositionstart', () => (composing = true))
      input.addEventListener('compositionend', () => {
        composing = false
        typed()
      })
      input.addEventListener('input', (e) => {
        // 注音、拼音還在組字時先不動,免得打斷輸入法
        if (!composing && !(e as InputEvent).isComposing) typed()
      })
      input.addEventListener('blur', () => {
        composing = false
        redraw()
      })
      input.addEventListener('keydown', (e) => {
        e.stopPropagation()
        if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) input.blur()
      })
      input.addEventListener('click', (e) => e.stopPropagation())
      const typedName = q<HTMLInputElement>('.nt-filename')
      typedName.addEventListener('click', (e) => e.stopPropagation())
      typedName.addEventListener('keydown', (e) => {
        e.stopPropagation()
        // Enter 等於按「儲存」(注音選字的 Enter 不算)
        if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) q<HTMLElement>('.nt-saveform .nt-btn').click()
      })
      // 手指拖著拉條時,畫面重畫不要把拉條的值改回去(每次輸入都會排一段變化動畫,重畫的值是動畫中間值,會和手指打架,手機上看起來就是拖不動)
      const release = (): void => {
        dragging = null
        redraw()
      }
      root.addEventListener('pointerdown', (e) => {
        if (e.target instanceof HTMLInputElement && e.target.type === 'range') dragging = e.target
      })
      for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, () => dragging && release(), { signal: ac.signal })
      root.addEventListener('input', (e) => {
        const range = e.target
        if (range instanceof HTMLInputElement && range.type === 'range') emit(range, `set:${range.dataset.key}=${range.value}`)
      })
    }

    // 只量整個舞台被外層縮放的倍率,決定畫布解析度
    const stage = root.closest<HTMLElement>('.live-stage')
    const stageScale = () => (stage?.offsetWidth ? stage.getBoundingClientRect().width / stage.offsetWidth : 1)
    const box = stage?.parentElement?.parentElement
    if (box && typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(() => {
        if (!root.isConnected) return ro.disconnect()
        requestAnimationFrame(() => redraw())
      })
      ro.observe(box)
    }
    scene.addEventListener('pointerdown', (e) => {
      if (e.target instanceof Element && e.target.closest('.nt-views, .nt-folder')) return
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
      offset = { yaw: from0.at.yaw - dx * 0.4, pitch: kit.clamp(from0.at.pitch + dy * 0.3, -75, 75) }
      redraw()
    })
    for (const type of ['pointerup', 'pointercancel']) scene.addEventListener(type, () => (from0 = null))
    scene.addEventListener('click', (e) => {
      if (moved) e.stopPropagation()
      moved = false
    })
    scene.addEventListener('dblclick', () => {
      offset = { yaw: 0, pitch: 0 }
      redraw()
    })

    const text = (sel: string, value: string) => kit.setIf(q(sel), 'text', value)
    const card = (sel: string, ok: boolean, title: string, message: string) => {
      q(sel).classList.toggle('is-bad', !ok)
      text(`${sel} b`, title)
      text(`${sel} p`, message)
    }
    const able = (name: string, can: boolean, on = false) => {
      const el = q(`.nt-panel [data-t="${name}"], .nt-scene > [data-t="${name}"]`)
      el.classList.toggle('is-off', !can && !on)
      el.classList.toggle('is-on', on)
      if (pressable) el.setAttribute('aria-disabled', String(!can))
    }

    return {
      destroy() {
        ac.abort()
      },
      render(frame, ms) {
        if (!frame.view) return
        const raw = frame.view.ev
        const view = tapped(frame.view, !!raw && !!clickTarget(raw.kind, raw.step as Step, frame.view.prev))
        redraw = () => this.render(frame, ms)
        // 可操作時桌面版也用同一套手機風格(浮動面板、畫板內下拉標籤、工具列);看影片時才依外框直橫版面
        root.classList.toggle('nt-tallscreen', pressable || isTall())
        placeAgain(root.classList.contains('nt-tallscreen'))
        syncDock()
        const kind = view.ev?.kind as string | undefined
        const from = view.prev
        const st = kind === 'hide' ? view.prev : view.state
        const p = kind && (KINDS as readonly string[]).includes(kind) ? view.ev!.p : 1
        const e = kit.ease.inOutCubic(p)
        latest = st
        root.dataset.mode = st.mode
        if (tabsToggle) {
          if (tabsToggle.dataset.mode !== st.mode) closeTabs()
          tabsToggle.dataset.mode = st.mode
          tabsToggle.querySelector('i')!.textContent = String(MODES.indexOf(st.mode) + 1)
          tabsToggle.querySelector('span')!.textContent = MODE_NAMES[st.mode]
        }
        // 手機直式:列印、取件分頁要按工具列的「列印機」才看 3D 列印機,平常看吊牌
        if (machineFor !== st.mode) {
          machineFor = st.mode
          machineUser = null
        }
        const tall = root.classList.contains('nt-tallscreen')
        const machineMode = tall ? (machineUser ?? (st.mode === 'print' && (!st.printed || (kind === 'start' && p < 1)))) : st.mode === 'print' || st.mode === 'pickup'
        machBtn.setAttribute('aria-pressed', String(machineMode))
        root.classList.toggle('nt-machine-on', machineMode)
        syncDock()

        // ---------- 面板 ----------
        for (const m of MODES) q(`[data-t="mode:${m}"]`).classList.toggle('is-on', st.mode === m)
        // 打字中不要蓋掉輸入框
        if (document.activeElement !== input && input.value !== st.name) input.value = st.name
        for (const range of root.querySelectorAll<HTMLInputElement>('.nt-range')) {
          const key = range.dataset.key as keyof typeof RANGES
          if (range !== dragging && range.value !== String(st[key])) range.value = String(st[key])
          kit.setIf(range.nextElementSibling as HTMLElement, 'text', key === 'layer' ? `${st.layer}` : `${st[key]} mm`)
        }
        for (const s of TAGS) q(`[data-t="tag:${s}"]`).classList.toggle('is-on', st.tag === s)
        for (const s of SIDES) q(`[data-t="hole:${s}"]`).classList.toggle('is-on', st.side === s)
        const checks = checksOf(st)
        card('[data-name="result:text"]', checks.text.ok, checks.text.ok ? '✓ 字' : '！ 字', checks.text.message)
        card('[data-name="result:hole"]', checks.hole.ok, checks.hole.ok ? '✓ 掛繩孔' : '！ 掛繩孔', checks.hole.message)
        root.classList.toggle('nt-badtext', !checks.text.ok)
        root.classList.toggle('nt-badhole', !checks.hole.ok)
        text('[data-name="count"] b', `第 ${st.layer} / ${LAYERS} 層`)
        text('.nt-kind', layerKind(st.layer))
        text('[data-name="estimate"] b', `約 ${minutesOf(st)} 分鐘`)

        // ---------- 虛擬檔案夾 ----------
        const folder = q('.nt-folder')
        folder.hidden = !st.folder || !(st.mode === 'make' || st.mode === 'print')
        const files = folderFiles(st.files, st.saved)
        const naming = st.folder === 'save'
        const form = q('.nt-saveform')
        const typedName = q<HTMLInputElement>('.nt-filename')
        // 剛打開存檔視窗:放預設檔名,之後不蓋掉使用者打的
        if (naming && form.hidden) typedName.value = defaultName(st)
        form.hidden = !naming
        // 腳本示範存成某個檔名:點「儲存」之前,欄位裡就要看得到
        if (naming && raw?.kind === 'save' && typeof (raw.step as Step).save === 'string') typedName.value = (raw.step as Step).save as string
        const justSaved = st.folder === 'saved' ? st.saved : ''
        text('.nt-folder p', naming ? '取一個檔名;和舊檔同名會蓋掉它' : st.folder === 'saved' ? `存好了:${justSaved}` : files.length ? '點一個檔案來列印' : '裡面還沒有檔案。回「做吊牌」按「存成 STL」。')
        folder.querySelectorAll<HTMLElement>('.nt-file').forEach((el, i) => {
          const d = files[i]
          el.hidden = !d
          if (!d) return
          const name = d.file
          el.dataset.fileName = name
          // 只有選檔時點得動
          if (st.folder === 'open') el.dataset.t = `pick:${name}`
          else delete el.dataset.t
          el.classList.toggle('is-new', name === justSaved)
          kit.setIf(el.querySelector('b') as HTMLElement, 'text', name)
          kit.setIf(el.querySelector('small') as HTMLElement, 'text', `${d.name || '沒有名字'}・${TAG_NAMES[d.tag]}・字 ${d.size} mm`)
        })

        const printing = kind === 'start' && p < 1
        busy = printing
        const done = printing ? Math.floor(p * LAYERS) : st.printed ? LAYERS : 0
        // 下一步:按鈕外圈有波動提示,3D 列印機對應的部件發光(裝料→線材捲、開始→螢幕)
        const next = printing || st.printed ? null : !st.loaded ? 'load' : !st.filed ? 'file' : 'start'
        able('load', !st.loaded, st.loaded)
        able('file', st.loaded && !st.printed, st.filed)
        able('start', st.filed && !st.printed, st.printed)
        for (const n of ['load', 'file', 'start']) q(`.nt-panel [data-t="${n}"]`).classList.toggle('is-next', n === next)
        // 手機直式:選檔是點左上角的檔案夾(不畫「選檔」按鈕)
        folderBtn.hidden = !(pressable && next === 'file' && st.mode === 'print' && root.classList.contains('nt-tallscreen'))
        able('again', st.printed && !printing)
        text('.nt-progress p', printing ? `列印中：第 ${done} / ${LAYERS} 層` : st.printed ? `印好了！共 ${LAYERS} 層` : st.filed ? (root.classList.contains('nt-tallscreen') ? '準備好了，點印表機的螢幕開始' : '準備好了，按「開始」') : st.loaded ? (root.classList.contains('nt-tallscreen') ? '點左上角的檔案夾，打開剛剛存的 STL' : '按「選檔」，打開剛剛存的 STL') : root.classList.contains('nt-tallscreen') ? '點一下發亮的線材捲，把料裝上去' : '照 1 → 2 → 3 的順序')
        q('.nt-progress i').style.width = `${((printing ? p : st.printed ? 1 : 0) * 100).toFixed(1)}%`
        const red = !checks.text.ok || !checks.hole.ok
        text('.nt-remind', st.filed ? `檔案：${st.picked}${red ? '（檢查還有紅色的地方）' : ''}` : red ? '檢查還有紅色的地方，建議先改好再印。' : '')

        const temp = Math.round(kind === 'cool' ? kit.lerp(TEMPS[from.cooled], TEMPS[st.cooled], e) : st.printed ? TEMPS[st.cooled] : 25)
        text('.nt-temp b', `${temp}°C`)
        q('.nt-temp').classList.toggle('is-hot', temp > SAFE)
        if (!st.printed) card('.nt-verdict', true, '還沒印好', '先到「列印」分頁印出吊牌。')
        else if (st.taken) card('.nt-verdict', true, '拿到了！', '穿上繩子，就是你的名牌吊飾。')
        else if (st.tooHot) card('.nt-verdict', false, '還很燙，先不要拿！', `熱床降到 ${SAFE}°C 以下才能拿。`)
        else card('.nt-verdict', temp <= SAFE, temp <= SAFE ? '涼了' : '熱床還熱熱的', temp <= SAFE ? '可以請大人幫忙拿下來了。' : '你覺得現在能拿嗎？')
        able('cool', st.printed && !printing && !st.taken && st.cooled < TEMPS.length - 1)
        able('take', st.printed && !printing && !st.taken)

        const shownView = offset.yaw || offset.pitch ? null : (Object.keys(VIEWS) as ViewName[]).find((v) => VIEWS[v].pitch === st.pitch && (st.yaw - VIEWS[v].yaw) % 360 === 0)
        for (const v of Object.keys(VIEWS)) q(`[data-t="view:${v}"]`).classList.toggle('is-on', v === shownView)

        // ---------- 3D ----------
        const yaw = kit.lerp(from.yaw, st.yaw, e) + offset.yaw
        const rawPitch = kit.lerp(from.pitch, st.pitch, e) + offset.pitch
        const [cw, ch] = [scene.clientWidth, scene.clientHeight]
        if (!cw || !ch) return
        const ratio = Math.min(2, Math.max(0.1, (window.devicePixelRatio || 1) * (stageScale() || 1)))
        const [pw, ph] = [Math.round(cw * ratio), Math.round(ch * ratio)]
        const canvas = machineMode ? machine : bench
        if (canvas.width !== pw || canvas.height !== ph) Object.assign(canvas, { width: pw, height: ph })
        const l = layoutOf(st)
        let ok: boolean | null
        if (machineMode) {
          const upto = printing ? p * (BASE + RAISE) : st.printed ? BASE + RAISE : 0
          const swing = printing ? kit.clamp(Math.min(p, 1 - p) * 12) : 0
          const phase = printing ? view.ev!.local / 150 : 0
          const heat = st.mode === 'pickup' ? kit.clamp((temp - 25) / 35) : printing ? 1 : 0
          const lift = st.taken ? (kind === 'take' ? e : 1) * 34 : 0
          ok = drawMachine(
            machine,
            {
              yaw,
              pitch: kit.clamp(rawPitch, 12, 65),
              design: st,
              upto,
              lift,
              nozzle: printing ? { x: Math.cos(phase) * (l.width / 2) * swing, z: upto + 0.5, hot: true } : { x: 36, z: 30, hot: false },
              bedY: printing ? -Math.sin(phase * 0.37) * (l.depth / 2) * swing : 0,
              spin: printing ? view.ev!.local : 0,
              heat,
              lcd: printing ? `列印中 ${Math.round(p * 100)}%` : `熱床 ${temp}°C`,
              reserve: root.classList.contains('nt-tallscreen') && !root.classList.contains('nt-panel-closed') && getComputedStyle(q('.nt-panel')).display !== 'none' ? Math.max(0, (scene.getBoundingClientRect().bottom - q('.nt-panel').getBoundingClientRect().top) / (scene.getBoundingClientRect().height || 1)) : 0,
              wave: (performance.now() / 1600) % 1,
              pulse: 0.5 + 0.5 * Math.sin((performance.now() / 1400) * Math.PI * 2),
              highlight: st.mode === 'print' && next ? ({ load: 'spool', file: 'screen', start: 'screen' } as const)[next] : null,
            },
            () => redraw(),
          )
          kit.setIf(over as unknown as HTMLElement, 'html', '')
          // 有發光的部件時一直重畫(泛光來回);沒有就停
          if (st.mode === 'print' && next && !glowLoop) {
            glowLoop = true
            const tick = (): void => {
              if (!root.isConnected || root.dataset.mode !== 'print' || !root.classList.contains('nt-machine-on')) return void (glowLoop = false)
              redraw()
              requestAnimationFrame(tick)
            }
            requestAnimationFrame(tick)
          }
          // 手機直式:裝料不用按鈕,點 3D 列印機上發光的線材捲
          const part = next === 'load' ? 'spool' : next === 'start' ? 'screen' : null
          const sb = pressable && ok === true && part && st.mode === 'print' && root.classList.contains('nt-tallscreen') ? partBox(part) : null
          spool.hidden = !sb
          if (sb) {
            spool.dataset.step = next!
            spool.setAttribute('aria-label', next === 'load' ? '裝料:點線材捲' : '開始:點印表機螢幕')
            const [cx, cy, d] = [sb.x + sb.w / 2, sb.y + sb.h / 2, Math.max(sb.w, sb.h, 0.2) * 1.25]
            Object.assign(spool.style, { left: `${(cx - d / 2) * 100}%`, top: `${(cy - d / 2) * 100}%`, width: `${d * 100}%`, height: `${((d * cw) / ch) * 100}%` })
          }
        } else {
          spool.hidden = true
          const pitch = kit.clamp(rawPitch, PITCH_LIMIT[0], PITCH_LIMIT[1])
          const bounds: Box = { lo: [-l.width / 2, -l.depth / 2, 0], hi: [l.width / 2, l.depth / 2, st.name ? BASE + RAISE : BASE] }
          const cam = viewFor(yaw, pitch, bounds, cw, ch, PLATE)
          const slicing = st.mode === 'slice'
          const upto = slicing ? (kind === 'layer' ? kit.lerp(from.layer, st.layer, e) : st.layer) * LAYER : BASE + RAISE
          const checking = st.mode === 'check'
          ok = drawBench(bench, cam, st, { upto, mark: slicing, ghost: slicing, badText: checking && !checks.text.ok, badHole: checking && !checks.hole.ok }, () => redraw())
          over.setAttribute('viewBox', `0 0 ${cw} ${ch}`)
          // 做吊牌時標尺寸;其他分頁畫面讓給吊牌
          kit.setIf(over as unknown as HTMLElement, 'html', st.mode === 'make' ? overlay(cam, bounds, PLATE) : '')
          kit.setIf(cubeBox as unknown as HTMLElement, 'html', cube(yaw, pitch))
        }
        if (ok !== null) nogl.hidden = ok
      },
      press(name) {
        if (name.startsWith('view:')) offset = { yaw: 0, pitch: 0 }
        // 「儲存」:用打的檔名存
        if (name === 'confirm') name = `save:${q<HTMLInputElement>('.nt-filename').value}`
        if (name.startsWith('save:') && latest) {
          const { name: who, tag, size, side, inset } = latest
          const file = fileName(name.slice(5), latest)
          keepFile({ name: who, tag, size, side, inset, file })
          name = `save:${file}`
        }
        if (name.startsWith('pick:') && latest) {
          const found = folderFiles(latest.files).find((d) => `pick:${d.file}` === name)
          return found ? pressSteps(latest, `file:${JSON.stringify(found)}`) : null
        }
        // 還在印:不能清掉、降溫或拿起來
        if (busy && (name === 'again' || name === 'cool' || name === 'take')) return null
        return latest ? pressSteps(latest, name) : null
      },
      target(name) {
        if (name === 'window') return root
        if (name === 'view') return scene
        if (name === 'panel') return q('.nt-panel')
        if (name === 'tabs') return q('.nt-tabs')
        if (name === 'cube') return cubeBox as unknown as HTMLElement
        if (name === 'slot') return q('.nt-slot')
        if (name === 'folder') return q('.nt-folder')
        // 檔案夾裡要點的那個檔:剛存的,沒有就第一個
        if (name === 'pick') return root.querySelector<HTMLElement>(`.nt-file[data-file-name="${CSS.escape(latest?.saved ?? '')}"]`) ?? q('.nt-file')
        if (name === 'save') return q('.nt-files .nt-btn')
        if (name === 'confirm') return q('.nt-saveform .nt-btn')
        if (name === 'size' || name === 'inset' || name === 'layer') return q(`.nt-row[data-key="${name}"]`)
        return root.querySelector<HTMLElement>(`[data-name="${name}"]`) ?? root.querySelector<HTMLElement>(`[data-t="${name}"]`)
      },
    }
  },
})
