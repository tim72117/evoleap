// 演員 print3d-promo-back:3D 列印宣傳片的「背景層」(1080×1920 直式;研發基地專用,不進公開 bundle;登記在 ../../registerActors.ts)。
// 排在演員表最前面:漸層底色(每段一色、交叉淡化)、白點紋、漂浮的色塊、課程操作畫面的彩色框。
// 同時把課程演員(props.screens 列的代號,預設 a)縮放後放進框裡並切圓角(位置與倍率看 shared.ts 的 SCREEN);
// 字卡與貼紙在 print3d-promo(排在演員表最後)。畫面全由時間 ms 算出(不用動畫、不用亂數)。
//
// props:{ "screens": ["a"] }  課程演員的代號;這些演員的 place 寫 w: 1040、h: 1160(SCREEN 的原尺寸);位置與縮放由這裡依 SCREEN 覆蓋
// 動作:無(整支片依 ms 演出)
// 目標:window
import { defineActor, type CommonStepFields } from '../../../../live/types'
import { H, LEAD, SCREEN, STARTS, W, clamp, screenH, screenW, segOf } from './shared'
import './actor.css'

type Step = CommonStepFields
type Props = { screens?: string[] }

const BG = [
  'linear-gradient(170deg,#ffe9a8,#ffc4b0 45%,#ffb3d9)',
  'linear-gradient(170deg,#c9f1ff,#cfd8ff 50%,#e6c9ff)',
  'linear-gradient(170deg,#fff0a6,#ffd3a1 50%,#ffb8b8)',
  'linear-gradient(170deg,#d3ffd9,#b8f0ee 50%,#bcdcff)',
  'linear-gradient(170deg,#e3d4ff,#ffd0ec 50%,#fff0b8)',
  'linear-gradient(170deg,#c8f4e4,#fff2b0 50%,#ffcfa8)',
  'linear-gradient(170deg,#ffe38f,#ffbfae 45%,#ffaed6 70%,#d4bcff)',
]
const BLOBS: [number, number, number, string][] = [[-160, 120, 520, '#ffd23f'], [760, -80, 500, '#ff7fb0'], [720, 1500, 600, '#5cc8ff'], [-200, 1340, 560, '#8ee06b'], [820, 760, 380, '#b79bff']]
const FRAME_COLORS = ['#f5498c', '#7650ee', '#ff7a2f', '#0fa595']

const actor = defineActor<'beat', Step, Props, object, 'window'>({
  name: 'print3d-promo-back',
  kinds: ['beat'],
  init() {
    return {}
  },
  apply() {
    throw new Error('print3d-promo-back 不用寫動作,整支片依時間演出')
  },
  duration() {
    return 0
  },
  autoFocus() {
    return undefined
  },
  mount(root, props) {
    root.classList.add('A-print3d-promo-back')
    root.innerHTML =
      `<div class="abs" data-k="bg0" style="inset:0"></div><div class="abs" data-k="bg" style="inset:0"></div>` +
      `<div class="abs" style="inset:0;background-image:radial-gradient(circle,rgba(255,255,255,.75) 5px,transparent 6px);background-size:64px 64px"></div>` +
      BLOBS.map(([x, y, s, c]) => `<div class="abs" data-k="blob" style="left:${x}px;top:${y}px;width:${s}px;height:${s}px;border-radius:50%;background:${c};opacity:.55"></div>`).join('') +
      `<div class="abs" data-k="frame"></div>`
    const q = (k: string): HTMLElement => root.querySelector<HTMLElement>(`[data-k="${k}"]`)!
    const bg0 = q('bg0')
    const bg = q('bg')
    const frame = q('frame')
    const blobs = Array.from(root.querySelectorAll<HTMLElement>('[data-k="blob"]'))
    const screens = props.screens ?? ['a']
    return {
      render(_frame, stageMs) {
        const ms = stageMs - LEAD // 對齊 v4 的時間軸
        const s = segOf(ms)
        const t = ms - STARTS[s]
        bg0.style.background = BG[Math.max(0, s - 1)]
        bg.style.background = BG[s]
        bg.style.opacity = String(s === 0 ? 1 : clamp(t / 350))
        blobs.forEach((el, i) => {
          el.style.transform = `translate(${Math.sin(ms / 1900 + i * 2) * 36}px,${Math.cos(ms / 2300 + i) * 36}px)`
        })
        // 操作畫面框(前四段),到第五段開始前 260ms 收掉
        const show = s < 4
        const out = clamp((STARTS[4] - ms) / 260)
        const { x, y, pad } = SCREEN
        const col = Math.min(s, 3)
        const mix = Math.round(100 * (s === 0 || s > 3 ? 1 : clamp(t / 350)))
        Object.assign(frame.style, {
          display: show ? '' : 'none',
          left: `${x - pad}px`,
          top: `${y - pad}px`,
          width: `${screenW + pad * 2}px`,
          height: `${screenH + pad * 2}px`,
          borderRadius: '58px',
          background: '#fff',
          border: `10px solid color-mix(in srgb, ${FRAME_COLORS[col]} ${mix}%, ${FRAME_COLORS[Math.min(Math.max(0, s - 1), 3)]})`,
          boxShadow: '0 40px 60px -24px rgba(80,30,90,.5)',
          opacity: String(out),
        })
        // 課程演員:縮小、切圓角(外框 slot 的位置由腳本 place 決定,這裡只加縮放與裁切)
        const cast = root.closest('.st-cast')
        if (cast) {
          for (const id of screens) {
            const slot = cast.querySelector<HTMLElement>(`.slot[data-cast="${id}"]`)
            if (!slot) continue
            // 舞台每格會依腳本的 place 重設 left/top(百分比),所以用 translate 補上到框的位移
            const dx = SCREEN.x - (parseFloat(slot.style.left) / 100) * W
            const dy = SCREEN.y - (parseFloat(slot.style.top) / 100) * H
            slot.style.setProperty('translate', `${dx}px ${dy}px`)
            slot.style.setProperty('scale', String(SCREEN.k))
            slot.style.transformOrigin = '0 0'
            slot.style.clipPath = 'inset(0px round 44px)'
          }
        }
      },
      target() {
        return root
      },
    }
  },
})

export { W, H }
export default actor

if (import.meta.hot) import.meta.hot.accept(() => location.reload())
