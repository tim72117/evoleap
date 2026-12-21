// 演員 ipad:iPad 外觀的外框,「包覆」另一位演員(內容區就是被包覆的演員),寫法與 phone-frame 一致。
// iPad 的樣子(鋁金屬機身、黑色螢幕邊、前鏡頭、窄狀態列、可選的 Home 指示條)只在這裡;被包覆的演員(例如 browser)不因畫面寬窄自己變樣。
// 純 HTML/CSS;沒有圖檔、沒有商標或圖樣;沒有 CSS animation/transition,畫面只由狀態決定。
//
// props(登場設定):
//   actor        被包覆的演員名稱(必填,例如 "browser"、"chat")
//   props        被包覆演員自己的 props(選填;照該演員的 INTERFACE.md)
//   orientation  portrait | landscape(預設 landscape):機身橫放或直放;機身比例橫向 4:3、直向 3:4,放不下時以較小的邊為準、置中
//   homeBar      螢幕下緣的 Home 指示條(預設 true)
//
// 動作:
//   { "inner": { …被包覆演員的動作… } }   轉給被包覆的演員演(狀態、時間、虛擬滑鼠都照它自己的規則)
// 例:{ "pad": { "inner": { "width": "tablet" } } }(被包覆的是 browser)
//
// 目標:被包覆演員的目標名稱原樣轉發(鏡頭、圈選、滑鼠照寫);另有 frame(整台機身)、screen(螢幕,含狀態列)。
// 字級與尺寸全用 em,字級由機身寬度決定(container query 單位)。
import { defineActor, type ActorInstance, type CommonStepFields, type CursorPlan } from '../../types'
import { ensureActors } from '../lazy'
import {
  checkWrapProps, failAs, mountWrapped, wrapApply, wrapCursor, wrapDuration, wrapInit, wrapInterrupts, wrappedNamesOf, type WrapProps, type WrapState, type WrapStep,
} from '../../wrapActor'
import { ORIENTATIONS, type IpadOrientation } from './layout'
import './actor.css'

export interface IpadProps extends WrapProps {
  orientation?: IpadOrientation
  homeBar?: boolean
}
export type IpadState = WrapState
export type IpadStep = CommonStepFields & WrapStep
type Kind = 'inner'
type Target = 'frame' | 'screen' | (string & {})

const WHO = 'ipad'
/** 腳本裡所有 ipad 要包覆的演員(cast 與其他演員的 props 裡都找,例如另一位演員 props 裡內嵌的演員) */
export const wrappedNames = (script: unknown): string[] => wrappedNamesOf(script, WHO)

const STATUS =
  '<div class="ip-status" aria-hidden="true"><b>9:41</b><span class="ip-sys"><svg viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg><svg viewBox="0 0 27 13"><rect x="0.5" y="0.5" width="23" height="12" rx="3.5" fill="none" stroke="currentColor" opacity="0.4"/><rect x="2" y="2" width="17" height="9" rx="2"/><rect x="25" y="4.5" width="1.5" height="4" rx="0.75"/></svg></span></div>'

/** 把 iPad 機身畫進 root(機身、前鏡頭、狀態列、Home 指示條),回傳機身、螢幕與放內容的元素(ipad-screen 也用這一份) */
export function mountIpadFrame(root: HTMLElement, props: { orientation?: IpadOrientation; homeBar?: boolean }): { body: HTMLElement; screen: HTMLElement; content: HTMLElement } {
  root.classList.add('A-ipad')
  root.dataset.orientation = props.orientation ?? 'landscape'
  root.innerHTML = `<div class="ip-body"><div class="ip-screen"><i class="ip-cam" aria-hidden="true"></i>${STATUS}<div class="ip-content"></div>${props.homeBar === false ? '' : '<i class="ip-home" aria-hidden="true"></i>'}</div></div>`
  return { body: root.querySelector<HTMLElement>('.ip-body')!, screen: root.querySelector<HTMLElement>('.ip-screen')!, content: root.querySelector<HTMLElement>('.ip-content')! }
}

const actor = defineActor<Kind, IpadStep, IpadProps, IpadState, Target>({
  name: WHO,
  kinds: ['inner'],
  page: true,
  load: (script) => ensureActors(wrappedNames(script), script),
  interrupts: (step) => wrapInterrupts(step),
  init(props) {
    checkWrapProps(WHO, props)
    if (props.orientation !== undefined && !ORIENTATIONS.includes(props.orientation)) failAs(WHO, `orientation 要是 ${ORIENTATIONS.join('、')} 其中之一`)
    if (props.homeBar !== undefined && typeof props.homeBar !== 'boolean') failAs(WHO, 'homeBar 要是 true 或 false')
    return wrapInit(WHO, props)
  },
  apply: (st, _kind, step) => wrapApply(WHO, st, step),
  duration: (_kind, step, props, prev) => wrapDuration(WHO, step, props, prev),
  autoFocus: () => undefined,
  cursor: (_kind, step, prev): CursorPlan | null => wrapCursor(WHO, step, prev),
  mount(root, props) {
    const { body, screen, content } = mountIpadFrame(root, props)
    return mountWrapped(WHO, content, props, (name) => (name === 'frame' ? body : name === 'screen' ? screen : null)) as ActorInstance<IpadState>
  },
})

export default actor

// 開發時引擎的程式一改就整頁重新載入(同其他演員)。
if (import.meta.hot) import.meta.hot.accept(() => location.reload())
