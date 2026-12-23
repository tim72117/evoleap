// 演員 object-3d:透明背景的 3D 物件,疊在別的演員(例如 svg)上,和 2D 畫面混在同一個舞台裡。
// 用 three.js 畫內建的低多邊形形狀(或選用的 .glb 模型),背景透明,所以放在 svg 演員後面(cast 裡排在後面的在上層)、
// 用同一個位置(例如都用 full)就能把 3D 物件「站」在 2D 場景裡。畫面只由姿態與影片時間決定(沒有自己的動畫迴圈),
// 暫停、拖進度條、截圖都一致。不處理點擊(pointer-events: none),底下的演員照常被點。
//
// props:
//   shape  內建形狀:cube、sphere、cone、cylinder、torus、gem(預設 gem)
//   color  物件顏色 #rgb 或 #rrggbb(預設 #83a56f)
//   flat   true = 低多邊形(平面著色,預設);false = 平滑
//   spin   繞 Y 軸恆定自轉(度/秒,預設 0);由影片時間算,不是即時計時
//   model  選用的模型網址(只接受同站 .glb 檔名,或 https://storage.googleapis.com/shuttle-voice/3d/ 底下的 .glb);有寫就不畫內建形狀
//   fov    視角(度,預設 35)
//
// 動作:{ "pose": true, "rotate": [x,y,z], "shift": [x,y], "scale": 1, "color": "#…", "camera": {az, el, dist}, "ease": "out|inOut|linear" }
//   沒寫的欄位沿用上一個姿態,在這一步的長度(預設 900 毫秒,ms 可覆寫)內補間到新的姿態。
// 目標:window
import { defineActor } from '../../types'
import './actor.css'
import { loadModel, pickModelUrl } from './model'
import { DEFAULT_COLOR, DEFAULT_MS, DEFAULT_SHAPE, SHAPES, applyPose, initPose, isColor, poseAt, type Pose, type PoseStep, type Shape } from './pose'

export type Object3dProps = { shape?: Shape; color?: string; flat?: boolean; spin?: number; model?: string; fov?: number }

/** 檢查 props 並補預設值;不合格就丟錯(載入腳本時就知道) */
function resolveProps(props: unknown): { shape: Shape; color: string; flat: boolean; spin: number; fov: number; model: string | undefined } {
  const p = (props ?? {}) as Object3dProps
  if (p.shape !== undefined && !SHAPES.includes(p.shape)) throw new Error(`object-3d:shape 只能是 ${SHAPES.join('、')}`)
  if (p.color !== undefined && !isColor(p.color)) throw new Error('object-3d:color 要是 #rgb 或 #rrggbb')
  if (p.spin !== undefined && (typeof p.spin !== 'number' || !Number.isFinite(p.spin) || Math.abs(p.spin) > 720)) throw new Error('object-3d:spin 要是 -720 到 720 的數字(度/秒)')
  if (p.fov !== undefined && (typeof p.fov !== 'number' || !(p.fov >= 10 && p.fov <= 90))) throw new Error('object-3d:fov 要是 10 到 90 的數字(度)')
  const model = pickModelUrl(p.model)
  if (model === null) throw new Error('object-3d:model 網址不在允許範圍(只接受同站 .glb 檔名或 GCS shuttle-voice/3d/ 目錄)')
  return { shape: p.shape ?? DEFAULT_SHAPE, color: p.color ?? DEFAULT_COLOR, flat: p.flat !== false, spin: p.spin ?? 0, fov: p.fov ?? 35, model }
}

export default defineActor<'pose', PoseStep, Object3dProps, Pose, 'window'>({
  name: 'object-3d',
  kinds: ['pose'],
  duration: () => DEFAULT_MS,
  init: (props) => {
    resolveProps(props)
    return initPose()
  },
  apply: (st, _k, step) => applyPose(st, step),
  // 不處理點擊,也不打斷影片
  interrupts: () => false,

  // 排時間之前先預載:場景模組(含 three)與用到的模型
  async load(script) {
    const cast = (script as { cast?: Record<string, { actor?: string; props?: unknown }> }).cast ?? {}
    const jobs: Promise<unknown>[] = [import('./scene')]
    for (const c of Object.values(cast)) {
      if (c.actor !== 'object-3d') continue
      try {
        const url = resolveProps(c.props).model
        if (url) jobs.push(loadModel(url))
      } catch {
        // props 不合格由 init 丟錯,這裡不重複處理
      }
    }
    await Promise.allSettled(jobs)
  },

  mount(root, props) {
    root.classList.add('A-object-3d')
    const tip = document.createElement('div')
    tip.className = 'o3-tip'
    tip.hidden = true
    root.appendChild(tip)
    const say = (text: string): void => {
      tip.textContent = text
      tip.hidden = false
    }
    let dead = false
    let handle: import('./scene').SceneHandle | null = null
    let last: { pose: Pose; ms: number } | null = null
    let size = { w: 0, h: 0 }
    const redraw = (): void => {
      if (handle && last && size.w > 0 && size.h > 0) handle.draw(last.pose, last.ms)
    }
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect
      if (!r) return
      size = { w: r.width, h: r.height }
      handle?.resize(r.width, r.height)
      redraw()
    })
    ro.observe(root)

    let cfg: ReturnType<typeof resolveProps>
    try {
      cfg = resolveProps(props)
    } catch (e) {
      say(e instanceof Error ? e.message : String(e))
      return { render() {}, target: (n) => (n === 'window' ? root : null), destroy: () => { dead = true; ro.disconnect(); tip.remove() } }
    }
    Promise.all([import('./scene'), cfg.model ? loadModel(cfg.model) : Promise.resolve(undefined)])
      .then(([scene, model]) => {
        if (dead) return
        handle = scene.startObject3d(root, { shape: cfg.shape, color: cfg.color, flat: cfg.flat, spin: cfg.spin, fov: cfg.fov, model })
        const r = root.getBoundingClientRect()
        size = { w: r.width, h: r.height }
        if (size.w > 0 && size.h > 0) handle.resize(size.w, size.h)
        redraw()
      })
      .catch((e: unknown) => {
        if (!dead) say('3D 載入失敗:' + (e instanceof Error ? e.message : String(e)))
      })

    return {
      // 這一刻的姿態(動作進行中補間)只由 prev、state、進度與影片時間決定
      render(frame, ms) {
        const v = frame.view
        last = { pose: v ? poseAt(v.prev, v.state, v.ev) : initPose(), ms }
        redraw()
      },
      target: (name) => (name === 'window' ? root : null),
      destroy() {
        dead = true
        ro.disconnect()
        handle?.dispose()
        handle = null
        tip.remove()
      },
    }
  },
})
