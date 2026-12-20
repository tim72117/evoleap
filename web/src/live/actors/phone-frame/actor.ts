// 演員 phone-frame:手機外觀的外框,「包覆」另一位演員(內容區就是被包覆的演員)。
// 手機的樣子(鈦色機身、黑色螢幕邊、動態島、9:41 狀態列、Home 指示條)只在這裡;被包覆的演員(例如 browser)不再因為畫面窄而自動變手機。
//
// props(登場設定):
//   actor   被包覆的演員名稱(必填,例如 "browser"、"chat")
//   props   被包覆演員自己的 props(選填;照該演員的 INTERFACE.md)
//
// 動作:
//   { "inner": { …被包覆演員的動作… } }   轉給被包覆的演員演(狀態、時間、虛擬滑鼠都照它自己的規則)
// 例:{ "phone": { "inner": { "width": "tablet" } } }(被包覆的是 browser)
//
// 目標:被包覆演員的目標名稱原樣轉發(鏡頭、圈選、滑鼠照寫);另有 frame(整支手機)、screen(螢幕)。
// 字級與尺寸全用 em;外框畫成手機的比例(約 9:19),高度用滿容器。
import { defineActor, type ActorEvent, type ActorFrame, type ActorInstance, type ActorView, type AnyActor, type CommonStepFields, type CursorPlan, type ScriptStep } from '../../types'
import { PHONE_HOME, PHONE_STATUS } from '../../phoneFrame'
import { ACTORS } from '../index'
import { ensureActors } from '../lazy'
import './actor.css'

export interface PhoneFrameProps {
  actor: string
  props?: Record<string, unknown>
}
export interface PhoneFrameState {
  /** 被包覆演員的名稱(cursor 只拿得到狀態,靠它找回被包覆的演員) */
  actor: string
  inner: unknown
}
export type PhoneFrameStep = CommonStepFields & { inner: Record<string, unknown> }
type Kind = 'inner'
type Target = 'frame' | 'screen' | (string & {})

const fail = (m: string): never => {
  throw new Error(`phone-frame:${m}`)
}
const wrapped = (name: string): AnyActor => (Object.hasOwn(ACTORS, name) && ACTORS[name]) || fail(`找不到被包覆的演員「${name}」(還沒載入或名稱打錯)`)
const kindOf = (def: AnyActor, step: object): string => def.kinds.find((k) => k in step) ?? fail(`被包覆的演員「${def.name}」沒有這個動作:${JSON.stringify(step).slice(0, 80)}`)
const innerOf = (step: PhoneFrameStep): Record<string, unknown> => {
  const v = step.inner
  return typeof v === 'object' && v && !Array.isArray(v) ? v : fail('inner 要寫成被包覆演員的動作(物件)')
}
/** 腳本裡所有 phone-frame 要包覆的演員(cast 與其他演員的 props 裡都找,例如另一位演員 props 裡內嵌的演員) */
export function wrappedNames(script: unknown): string[] {
  const out = new Set<string>()
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) return v.forEach(walk)
    if (typeof v !== 'object' || !v) return
    const o = v as Record<string, unknown>
    if (o.actor === 'phone-frame' && typeof (o.props as PhoneFrameProps | undefined)?.actor === 'string') out.add((o.props as PhoneFrameProps).actor)
    Object.values(o).forEach(walk)
  }
  walk(script)
  return [...out]
}

/** 外層的事件轉成被包覆演員的事件(kind、step 換成它自己的) */
function innerEvent(def: AnyActor, ev: ActorEvent): ActorEvent {
  const step = innerOf(ev.step as PhoneFrameStep)
  return { ...ev, kind: kindOf(def, step), step }
}

const actor = defineActor<Kind, PhoneFrameStep, PhoneFrameProps, PhoneFrameState, Target>({
  name: 'phone-frame',
  kinds: ['inner'],
  page: true,
  load: (script) => ensureActors(wrappedNames(script), script),
  interrupts: (step) => {
    const inner = step.inner as ScriptStep
    const def = Object.values(ACTORS).find((d) => d.kinds.some((k) => k in inner))
    return def?.interrupts ? def.interrupts(inner) : true
  },
  init(props) {
    if (typeof props?.actor !== 'string' || !props.actor) fail('props.actor 要寫被包覆演員的名稱')
    if (props.props !== undefined && (typeof props.props !== 'object' || !props.props || Array.isArray(props.props))) fail('props.props 要是物件')
    const def = wrapped(props.actor)
    return { actor: props.actor, inner: def.init ? def.init(props.props ?? {}) : undefined }
  },
  apply(st, _kind, step) {
    const def = wrapped(st.actor)
    const inner = innerOf(step)
    return { actor: st.actor, inner: def.apply ? def.apply(st.inner, kindOf(def, inner), inner) : undefined }
  },
  duration(_kind, step, props, prev) {
    const def = wrapped(props.actor)
    const inner = innerOf(step)
    return typeof inner.ms === 'number' ? inner.ms : def.duration(kindOf(def, inner), inner, props.props ?? {}, prev?.inner)
  },
  autoFocus: () => undefined,
  cursor(_kind, step, prev): CursorPlan | null {
    if (!prev) return null
    const def = wrapped(prev.actor)
    const inner = innerOf(step)
    return def.cursor?.(kindOf(def, inner), inner, prev.inner) ?? null
  },
  mount(root, props) {
    const def = wrapped(props.actor)
    root.classList.add('A-phone-frame')
    root.innerHTML = `<div class="pfa-phone"><div class="pfa-screen">${PHONE_STATUS}<div class="pfa-content"></div>${PHONE_HOME}</div></div>`
    const phone = root.querySelector<HTMLElement>('.pfa-phone')!
    const screen = root.querySelector<HTMLElement>('.pfa-screen')!
    const host = root.querySelector<HTMLElement>('.pfa-content')!
    const inst = def.mount(host, props.props ?? {}) as ActorInstance<unknown>
    const result: ActorInstance<PhoneFrameState> = {
      render(frame: ActorFrame<PhoneFrameState>, ms) {
        const v = frame.view as ActorView<PhoneFrameState> | null
        inst.render(
          { events: frame.events.map((e) => innerEvent(def, e)), view: v ? { state: v.state.inner, prev: v.prev.inner, ev: v.ev ? innerEvent(def, v.ev) : null } : null },
          ms,
        )
      },
      target(name, view) {
        if (name === 'frame') return phone
        if (name === 'screen') return screen
        return inst.target(name, view ? { state: view.state.inner, prev: view.prev.inner, ev: view.ev ? innerEvent(def, view.ev) : null } : null)
      },
    }
    if (inst.press) result.press = (name) => inst.press!(name)?.map((s) => ({ inner: s }) as ScriptStep) ?? null
    return result
  },
})

export default actor

// 開發時引擎的程式一改就整頁重新載入(同其他演員)。
if (import.meta.hot) import.meta.hot.accept(() => location.reload())
