// 演員 device:薄外層,依「容器寬度」在 mac、ipad、iphone 三種裝置外框之間切換,裡面包覆一位內容演員(寫法與 phone-frame 一致)。
// 裝置外框不在這裡重寫:iphone 用 phone-frame、ipad 用 ipad 演員,mac 因為現有的 macbook(3D 筆電,沒有放內容的位置)
// 和 mac-screen(桌面畫面,視窗只放得下 browser 的網頁)都沒辦法包覆任意演員,所以這裡畫一個最小的 Mac 螢幕外框(只有螢幕與底座)。
//
// props(登場設定):
//   actor        被包覆的演員名稱(必填,例如 "browser"、"chat")
//   props        被包覆演員自己的 props(選填;照該演員的 INTERFACE.md)
//   device       auto(預設,依容器寬度)| mac | ipad | iphone(固定)
//   breakpoints  { iphone, ipad }:容器寬度(px)小於等於 iphone 畫 iPhone、小於等於 ipad 畫 iPad,再寬畫 Mac(預設 600、1024)
//   orientation  ipad 用:portrait | landscape(預設 landscape);homeBar  ipad 用:Home 指示條(預設 true)
//
// 動作:{ "inner": { …被包覆演員的動作… } }(與 phone-frame、ipad 相同,轉給被包覆的演員)
// 目標:被包覆演員的目標名稱原樣轉發;另有 frame(整台機身)、screen(螢幕)。
//
// 換裝置時:重新掛上新的外框與被包覆的演員,再用最後一次的畫面(frame、ms)重畫一次;畫面只由狀態與時間決定,所以內容會回到同一個狀態。
// 捲動位置、被包覆演員自己在畫面外暫存的東西(例如輸入到一半的文字)不保證保留。
import { defineActor, type ActorFrame, type ActorInstance, type CommonStepFields, type CursorPlan } from '../../types'
import { ACTORS } from '../index'
import { ensureActors } from '../lazy'
import { checkWrapProps, failAs, mountWrapped, wrapApply, wrapCursor, wrapDuration, wrapInit, wrapInterrupts, wrappedNamesOf, type WrapProps, type WrapState, type WrapStep } from '../../wrapActor'
import { DEVICE_MODES, normalizeBreakpoints, pickDevice, type Breakpoints, type DeviceKind, type DeviceMode } from './layout'
import { ORIENTATIONS, type IpadOrientation } from '../ipad/layout'
import './actor.css'

export interface DeviceProps extends WrapProps {
  device?: DeviceMode
  breakpoints?: Partial<Breakpoints>
  orientation?: IpadOrientation
  homeBar?: boolean
}
export type DeviceState = WrapState
export type DeviceStep = CommonStepFields & WrapStep
type Kind = 'inner'
type Target = 'frame' | 'screen' | (string & {})

const WHO = 'device'
/** 腳本裡所有 device 要包覆的演員 */
export const wrappedNames = (script: unknown): string[] => wrappedNamesOf(script, WHO)

const MAC_HTML = '<div class="dv-mac"><div class="dv-lid"><div class="dv-screen"><i class="dv-notch" aria-hidden="true"></i><div class="dv-content"></div></div></div><div class="dv-base" aria-hidden="true"><i></i></div></div>'

const actor = defineActor<Kind, DeviceStep, DeviceProps, DeviceState, Target>({
  name: WHO,
  kinds: ['inner'],
  page: true,
  // 三種外框用到的演員都要先載入(依寬度切換時不能等下載)
  load: (script) => ensureActors([...wrappedNames(script), 'phone-frame', 'ipad'], script),
  interrupts: (step) => wrapInterrupts(step),
  init(props) {
    checkWrapProps(WHO, props)
    if (props.device !== undefined && !DEVICE_MODES.includes(props.device)) failAs(WHO, `device 要是 ${DEVICE_MODES.join('、')} 其中之一`)
    if (props.orientation !== undefined && !ORIENTATIONS.includes(props.orientation)) failAs(WHO, `orientation 要是 ${ORIENTATIONS.join('、')} 其中之一`)
    if (props.homeBar !== undefined && typeof props.homeBar !== 'boolean') failAs(WHO, 'homeBar 要是 true 或 false')
    normalizeBreakpoints(props.breakpoints)
    return wrapInit(WHO, props)
  },
  apply: (st, _kind, step) => wrapApply(WHO, st, step),
  duration: (_kind, step, props, prev) => wrapDuration(WHO, step, props, prev),
  autoFocus: () => undefined,
  cursor: (_kind, step, prev): CursorPlan | null => wrapCursor(WHO, step, prev),
  mount(root, props) {
    const mode: DeviceMode = props.device ?? 'auto'
    const bp = normalizeBreakpoints(props.breakpoints)
    root.classList.add('A-device')
    root.innerHTML = '<div class="dv-host"></div>'
    const host = root.querySelector<HTMLElement>('.dv-host')!
    const wrapProps: WrapProps = { actor: props.actor, ...(props.props ? { props: props.props } : {}) }

    const build = (kind: DeviceKind): ActorInstance<DeviceState> => {
      // 前一個外框演員在 host 上加過類別與屬性(A-phone-frame、A-ipad、data-orientation),換外框前清乾淨
      host.className = 'dv-host'
      host.removeAttribute('data-orientation')
      host.innerHTML = ''
      root.dataset.device = kind
      if (kind === 'mac') {
        host.innerHTML = MAC_HTML
        const lid = host.querySelector<HTMLElement>('.dv-lid')!
        const screen = host.querySelector<HTMLElement>('.dv-screen')!
        return mountWrapped(WHO, host.querySelector<HTMLElement>('.dv-content')!, wrapProps, (n) => (n === 'frame' ? lid : n === 'screen' ? screen : null))
      }
      const frame = kind === 'ipad' ? ACTORS.ipad : ACTORS['phone-frame']
      if (!frame) return failAs(WHO, `外框演員「${kind === 'ipad' ? 'ipad' : 'phone-frame'}」還沒載入`)
      const frameProps = kind === 'ipad' ? { ...wrapProps, ...(props.orientation ? { orientation: props.orientation } : {}), ...(props.homeBar !== undefined ? { homeBar: props.homeBar } : {}) } : wrapProps
      return frame.mount(host, frameProps) as ActorInstance<DeviceState>
    }

    // 量不到寬度(root 還沒掛上、display:none,clientWidth 為 0)時不猜:第一次先畫 mac,之後維持目前的裝置,等量得到再依寬度切換
    let kind: DeviceKind = 'mac'
    const pickNow = (): DeviceKind => {
      const width = root.clientWidth
      return width > 0 || mode !== 'auto' ? pickDevice(width, mode, bp) : kind
    }
    kind = pickNow()
    let current = build(kind)
    let last: { frame: ActorFrame<DeviceState>; ms: number } | null = null

    const result: ActorInstance<DeviceState> = {
      render(frame, ms) {
        last = { frame, ms }
        const next = pickNow()
        if (next !== kind) {
          kind = next
          current = build(kind)
        }
        current.render(frame, ms)
      },
      target: (name, view) => current.target(name, view),
    }
    if (current.press) result.press = (name) => current.press?.(name) ?? null
    // 視窗大小變了、但時間沒在走(暫停、拖曳之間):不用等下一次 render,馬上換外框並重畫
    if (mode === 'auto' && typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => {
        // 外層被拿掉(換場景、頁面離開)就不再觀察
        if (!root.isConnected) {
          observer.disconnect()
          return
        }
        const next = pickNow()
        if (next === kind) return
        kind = next
        current = build(kind)
        if (last) current.render(last.frame, last.ms)
      })
      observer.observe(root)
    }
    return result
  },
})

export default actor

// 開發時引擎的程式一改就整頁重新載入(同其他演員)。
if (import.meta.hot) import.meta.hot.accept(() => location.reload())
