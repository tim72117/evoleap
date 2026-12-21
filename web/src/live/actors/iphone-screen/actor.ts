// 演員 iphone-screen:擬真的手機主畫面(狀態列、動態島、App 圖示格、底部 Dock、Home 指示條),表示「學員的手機」。
// 畫面的 markup 與樣式在 screen.ts、screen.css,mac-screen 的窄畫面用的是同一份。全部用 CSS 與內嵌 SVG 畫,沒有圖檔與 Apple 圖樣;
// 沒有 CSS animation/transition,畫面只由狀態決定。
//
// props(登場設定):
//   time       狀態列時間(預設 "週三 9:41",只顯示裡面的時鐘;固定字串,不讀真實時鐘)
//   wallpaper  桌布:dawn(預設)| meadow | dusk | ocean | sand
//   dock       底部 Dock 的 App(寫法同 mac-screen;只顯示前四個,不含垃圾桶)
//
// 動作:{ "clock": "週三 9:42" }  換狀態列時間
// 目標:window(整個螢幕)、status(狀態列)、dock(底部 Dock)
//
// 內容插槽:openPhoneApp(root) 把一個「開啟中的 App」區塊放進螢幕(device 用它放內容演員);沒呼叫就是主畫面。
import { kit } from '../../kit'
import { defineActor, type ActorView, type CommonStepFields } from '../../types'
import { ART_HTML, BODY_HTML, clockOf, DEFAULT_TIME, dockOf, phoneHtml, WALLPAPERS, type DockEntry, type Wallpaper } from './screen'
import './actor.css'

export interface IphoneScreenProps {
  time?: string
  wallpaper?: Wallpaper
  dock?: DockEntry[]
}
export interface IphoneScreenState {
  time: string
}
export type IphoneScreenStep = CommonStepFields & { clock: string }
type Kind = 'clock'
type Target = 'window' | 'status' | 'dock'

const WHO = 'iphone-screen'
const fail = (m: string): never => {
  throw new Error(`${WHO}:${m}`)
}
const text = (v: unknown, what: string): string => (typeof v === 'string' && v.trim() ? v : fail(`${what}要寫非空的字串`))

/** 在掛好的 iphone-screen(root)上開一個 App:蓋掉圖示格與 Dock,保留狀態列、動態島、Home 指示條;回傳放內容的元素 */
export function openPhoneApp(root: HTMLElement): HTMLElement {
  root.querySelector<HTMLElement>('.ms-phone')!.classList.add('ips-appopen')
  root.querySelector<HTMLElement>('.ms-desk')!.insertAdjacentHTML('beforeend', '<div class="ips-app"></div>')
  return root.querySelector<HTMLElement>('.ips-app')!
}

const actor = defineActor<Kind, IphoneScreenStep, IphoneScreenProps, IphoneScreenState, Target>({
  name: WHO,
  kinds: ['clock'],
  page: true,
  init(props) {
    if (props.wallpaper !== undefined && !WALLPAPERS.includes(props.wallpaper)) fail(`wallpaper 要是 ${WALLPAPERS.join('、')} 其中之一`)
    if (props.dock !== undefined && !Array.isArray(props.dock)) fail('dock 要寫陣列')
    dockOf(props, WHO)
    return { time: text(props.time ?? DEFAULT_TIME, 'time') }
  },
  apply: (st, _kind, step) => ({ ...st, time: text(step.clock, 'clock') }),
  duration: () => 300,
  autoFocus: () => undefined,
  mount(root, props) {
    root.classList.add('A-iphone-screen')
    root.innerHTML = `<div class="ips-shell ms-screen" data-wallpaper="${props.wallpaper ?? 'dawn'}">${BODY_HTML}<div class="ms-desk">${ART_HTML}${phoneHtml(dockOf(props, WHO))}</div></div>`
    const ptimeEl = root.querySelector<HTMLElement>('.ms-ptime')!
    const start = actor.init!(props)
    return {
      render(frame) {
        const view = frame.view as ActorView<IphoneScreenState> | null
        kit.setIf(ptimeEl, 'text', clockOf((view?.state ?? start).time))
      },
      target(name) {
        if (name === 'window') return root.querySelector<HTMLElement>('.ms-desk')
        if (name === 'status') return root.querySelector<HTMLElement>('.ms-pstatus')
        return name === 'dock' ? root.querySelector<HTMLElement>('.ms-pdock') : null
      },
    }
  },
})

export default actor

// 開發時引擎的程式一改就整頁重新載入(同其他演員)。
if (import.meta.hot) import.meta.hot.accept(() => location.reload())
