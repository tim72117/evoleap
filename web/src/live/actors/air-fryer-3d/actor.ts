// 演員 air-fryer-3d:氣炸鍋 3D 互動展示(平底盤 vs 海星導流底盤:爆炸、剖面、氣流粒子、酥脆度)。
// 整個原頁面掛成演員:3D 畫面、頂部/底部工具列、標籤,學員直接自由操作(拖曳旋轉、滾輪縮放、按鈕與滑桿)。
// 目前沒有腳本動作(kinds 為空),腳本只要 show 它;以後要腳本控制再加。
//
// props:
//   model   模型網址(選填);只接受同站 .glb 檔名,或 https://storage.googleapis.com/shuttle-voice/3d/ 底下的 .glb;
//           沒寫用預設 https://storage.googleapis.com/shuttle-voice/3d/airfryer/airfryer.v3.glb
//
// 目標:window
// 模型不放在專案裡,載入失敗(網址不合法、逾時、CORS、缺少必要零件)在畫面中央用純文字顯示原因。
// 畫面大小跟著舞台給的位置(ResizeObserver),three 只有演員出場時才下載。
import { defineActor } from '../../types'
import { markLive } from '../../liveSurface'
import './actor.css'
import { DEFAULT_MODEL, loadModel, pickModelUrl } from './model'

export type AirFryerProps = { model?: string }
type Focus = 'all' | 'fan' | 'basket' | 'plate' | 'drawer'
type Cam = import('./scene').Cam
type Style = import('./scene').FlowStyle
export type AirFryerStep = {
  view: true; arrange?: 'both' | 'flat' | 'star'; explode?: boolean | number; section?: boolean; flow?: boolean; reset?: boolean; focus?: Focus
  only?: string[] | null; ghost?: string[]; cam?: Cam | null; speed?: number; play?: boolean; crisp?: number; style?: Style; tags?: string[] | null; ui?: boolean; ms?: number
}
export type AirFryerState = {
  layout: 'both' | 'flat' | 'star'; explode: boolean | number; section: boolean; flow: boolean; resets: number; focus: Focus
  only: string[] | null; ghost: string[]; cam: Cam | null; speed: number; play: boolean; crisp: number | null; style: Style; tags: string[] | null; ui: boolean; ms: number | null
}

const urlOf = (props: unknown): string | null => pickModelUrl((props as AirFryerProps | undefined)?.model)

export default defineActor<'view', AirFryerStep, AirFryerProps, AirFryerState, 'window'>({
  name: 'air-fryer-3d',
  kinds: ['view'],
  duration: () => 0,
  init: () => ({ layout: 'star', explode: false, section: true, flow: true, resets: 0, focus: 'all', only: null, ghost: [], cam: null, speed: 1, play: true, crisp: null, style: 'particles', tags: null, ui: true, ms: null }),
  apply: (st, _k, step) => ({
    layout: step.arrange ?? st.layout,
    explode: step.explode ?? st.explode,
    section: step.section ?? st.section,
    flow: step.flow ?? st.flow,
    resets: st.resets + (step.reset ? 1 : 0),
    focus: step.focus ?? st.focus,
    only: step.only !== undefined ? step.only : st.only,
    ghost: step.ghost ?? st.ghost,
    cam: step.cam !== undefined ? step.cam : st.cam,
    speed: step.speed ?? st.speed,
    play: step.play ?? st.play,
    crisp: step.crisp ?? st.crisp,
    style: step.style ?? st.style,
    tags: step.tags !== undefined ? step.tags : st.tags,
    ui: step.ui ?? st.ui,
    ms: step.ms ?? null, // 轉場時間只對這一步有效
  }),
  // 腳本的切換不打斷影片
  interrupts: () => false,
  // 自帶互動:課頁用靜態互動(沒有播放控制),演員整個撐滿安全區,點擊由演員內的 DOM 自己處理
  page: true,
  bare: true,

  // 排時間之前先預載:場景模組(含 three)與模型
  async load(script) {
    const cast = (script as { cast?: Record<string, { actor?: string; props?: unknown }> }).cast ?? {}
    const urls = new Set<string>()
    for (const c of Object.values(cast)) if (c.actor === 'air-fryer-3d') urls.add(urlOf(c.props) ?? DEFAULT_MODEL)
    await Promise.allSettled([import('./scene'), ...[...urls].map((u) => loadModel(u))])
  },

  mount(root, props) {
    root.classList.add('A-air-fryer-3d')
    markLive(root) // 學員隨時可以拖曳、按按鈕:播放中手勢層讓開
    const stageEl = document.createElement('div')
    stageEl.className = 'af-host'
    root.appendChild(stageEl)
    const tip = document.createElement('div')
    tip.className = 'af-tip'
    root.appendChild(tip)
    const say = (main: string, sub?: string): void => {
      tip.replaceChildren()
      const a = document.createElement('div')
      a.textContent = main
      tip.appendChild(a)
      if (sub) {
        const b = document.createElement('small')
        b.textContent = sub
        a.appendChild(document.createElement('br'))
        a.appendChild(b)
      }
      tip.hidden = false
    }
    let dead = false
    let handle: { dispose(): void; set(v: import('./scene').AirFryerView): void } | null = null
    let want: AirFryerState | null = null
    let applied = ''
    let lastCrisp: number | null = null // 酥脆度只在腳本改了值時才設,不然每換一步就把演到一半的進度蓋回去
    let doneResets = 0
    const sync = (): void => {
      if (!handle || !want) return
      const key = JSON.stringify([want.layout, want.explode, want.section, want.flow, want.focus, want.only, want.ghost, want.cam, want.speed, want.play, want.crisp, want.style, want.tags, want.ui])
      const reset = want.resets !== doneResets
      if (key === applied && !reset) return
      applied = key
      doneResets = want.resets
      handle.set({ layout: want.layout, explode: want.explode, section: want.section, flow: want.flow, focus: want.focus, only: want.only, ghost: want.ghost, cam: want.cam, speed: want.speed, play: want.play, style: want.style, tags: want.tags, ui: want.ui, ms: want.ms ?? undefined, ...(want.crisp !== null && want.crisp !== lastCrisp ? { crisp: want.crisp } : {}), reset })
      lastCrisp = want.crisp
    }
    const url = urlOf(props)
    if (!url) say('模型載入失敗', '網址不在允許範圍（只接受同站 .glb 檔名或 GCS shuttle-voice/3d/ 目錄）')
    else {
      say('載入模型中…')
      Promise.all([import('./scene'), loadModel(url, (pct) => !dead && say('載入模型中… ' + pct + '%'))])
        .then(([scene, gltf]) => {
          if (dead) return
          tip.hidden = true
          handle = scene.startAirFryer(stageEl, gltf)
          sync()
        })
        .catch((e: unknown) => {
          if (!dead) say('模型載入失敗', e instanceof Error ? e.message : String(e))
        })
    }
    return {
      // 狀態有變才套用到 3D 畫面(學員自己按的按鈕不會被每格畫面蓋回去)
      render(frame) {
        want = frame.view?.state ?? null
        sync()
      },
      target: (name) => (name === 'window' ? root : null),
      destroy() {
        dead = true
        handle?.dispose()
        handle = null
        stageEl.remove()
        tip.remove()
      },
    }
  },
})
