// 演員 ipad-screen:擬真的平板主畫面(狀態列、App 圖示格、底部 Dock、Home 指示條),表示「學員的平板」。
// 機身用 ipad 演員的(mountIpadFrame),桌布與 App 圖示用 iphone-screen 的同一份(screen.ts、screen.css);沒有 Apple 圖樣,沒有 CSS animation/transition。
//
// props(登場設定):
//   time         狀態列時間(預設 "週三 9:41",只顯示裡面的時鐘)
//   wallpaper    桌布:dawn(預設)| meadow | dusk | ocean | sand
//   dock         底部 Dock 的 App(寫法同 mac-screen;顯示前六個,不含垃圾桶)
//   orientation  portrait | landscape(預設 landscape)
//   homeBar      Home 指示條(預設 true)
//
// 動作:{ "clock": "週三 9:42" }  換狀態列時間
// 目標:frame(整台機身)、screen(螢幕)、dock(底部 Dock)
//
// 內容插槽:openIpadApp(root) 清掉主畫面,回傳放「開啟中的 App」的元素(device 用它放內容演員)。
import { kit } from '../../kit'
import { defineActor, type ActorView, type CommonStepFields } from '../../types'
import { mountIpadFrame } from '../ipad/actor'
import { ORIENTATIONS, type IpadOrientation } from '../ipad/layout'
import { appsHtml, ART_HTML, clockOf, DEFAULT_TIME, dockOf, WALLPAPERS, type DockEntry, type Wallpaper } from '../iphone-screen/screen'
import './actor.css'

export interface IpadScreenProps {
  time?: string
  wallpaper?: Wallpaper
  dock?: DockEntry[]
  orientation?: IpadOrientation
  homeBar?: boolean
}
export interface IpadScreenState {
  time: string
}
export type IpadScreenStep = CommonStepFields & { clock: string }
type Kind = 'clock'
type Target = 'frame' | 'screen' | 'dock'

const WHO = 'ipad-screen'
const fail = (m: string): never => {
  throw new Error(`${WHO}:${m}`)
}
const text = (v: unknown, what: string): string => (typeof v === 'string' && v.trim() ? v : fail(`${what}要寫非空的字串`))

/** 在掛好的 ipad-screen(root)上開一個 App:主畫面換成內容區(和 ipad 演員的內容區是同一個元素) */
export function openIpadApp(root: HTMLElement): HTMLElement {
  const content = root.querySelector<HTMLElement>('.ip-content')!
  content.innerHTML = ''
  return content
}

const actor = defineActor<Kind, IpadScreenStep, IpadScreenProps, IpadScreenState, Target>({
  name: WHO,
  kinds: ['clock'],
  page: true,
  init(props) {
    if (props.wallpaper !== undefined && !WALLPAPERS.includes(props.wallpaper)) fail(`wallpaper 要是 ${WALLPAPERS.join('、')} 其中之一`)
    if (props.dock !== undefined && !Array.isArray(props.dock)) fail('dock 要寫陣列')
    if (props.orientation !== undefined && !ORIENTATIONS.includes(props.orientation)) fail(`orientation 要是 ${ORIENTATIONS.join('、')} 其中之一`)
    if (props.homeBar !== undefined && typeof props.homeBar !== 'boolean') fail('homeBar 要是 true 或 false')
    dockOf(props, WHO)
    return { time: text(props.time ?? DEFAULT_TIME, 'time') }
  },
  apply: (st, _kind, step) => ({ ...st, time: text(step.clock, 'clock') }),
  duration: () => 300,
  autoFocus: () => undefined,
  mount(root, props) {
    const { body, screen, content } = mountIpadFrame(root, props)
    root.classList.add('A-ipad-screen')
    content.innerHTML = `<div class="ips-home ms-screen" data-wallpaper="${props.wallpaper ?? 'dawn'}" aria-hidden="true"><div class="ms-wall">${ART_HTML}${appsHtml(dockOf(props, WHO), 6)}</div></div>`
    const timeEl = root.querySelector<HTMLElement>('.ip-status b')!
    const start = actor.init!(props)
    return {
      render(frame) {
        const view = frame.view as ActorView<IpadScreenState> | null
        kit.setIf(timeEl, 'text', clockOf((view?.state ?? start).time))
      },
      target(name) {
        if (name === 'frame') return body
        if (name === 'screen') return screen
        return name === 'dock' ? root.querySelector<HTMLElement>('.ms-pdock') : null
      },
    }
  },
})

export default actor

// 開發時引擎的程式一改就整頁重新載入(同其他演員)。
if (import.meta.hot) import.meta.hot.accept(() => location.reload())
