// wrapActor.ts — 「包覆另一位演員」的外框演員(ipad、device)共用的轉發邏輯,寫法與 actors/phone-frame 一致:
// 狀態 { actor, inner },動作只有一種 { "inner": { …被包覆演員的動作… } },init/apply/duration/cursor/interrupts 全部轉給被包覆的演員。
// (phone-frame 本身不用這支,維持原樣;三者的狀態與動作格式相同,所以 device 可以把畫面原封不動交給 phone-frame/ipad 去畫。)
import type { ActorEvent, ActorFrame, ActorInstance, ActorView, AnyActor, CursorPlan, ScriptStep } from './types'
import { ACTORS } from './actors/index'

export interface WrapProps {
  actor: string
  props?: Record<string, unknown>
}
export interface WrapState {
  /** 被包覆演員的名稱(cursor 只拿得到狀態,靠它找回被包覆的演員) */
  actor: string
  inner: unknown
}
export type WrapStep = { inner: Record<string, unknown> }

export const failAs = (who: string, m: string): never => {
  throw new Error(`${who}:${m}`)
}
export const wrappedDef = (who: string, name: string): AnyActor =>
  (Object.hasOwn(ACTORS, name) && ACTORS[name]) || failAs(who, `找不到被包覆的演員「${name}」(還沒載入或名稱打錯)`)
export const kindOf = (who: string, def: AnyActor, step: object): string =>
  def.kinds.find((k) => k in step) ?? failAs(who, `被包覆的演員「${def.name}」沒有這個動作:${JSON.stringify(step).slice(0, 80)}`)
export const innerOf = (who: string, step: object): Record<string, unknown> => {
  const v = (step as WrapStep).inner
  return typeof v === 'object' && v && !Array.isArray(v) ? v : failAs(who, 'inner 要寫成被包覆演員的動作(物件)')
}

/** props.actor / props.props 的格式檢查(三種外框共用) */
export function checkWrapProps(who: string, props: Partial<WrapProps> | undefined): asserts props is WrapProps {
  if (!props || typeof props.actor !== 'string' || !props.actor) return failAs(who, 'props.actor 要寫被包覆演員的名稱')
  if (props.props !== undefined && (typeof props.props !== 'object' || !props.props || Array.isArray(props.props))) return failAs(who, 'props.props 要是物件')
}

/** 腳本裡所有 `wrapper` 演員要包覆的演員(cast 與其他演員的 props 裡都找,例如另一位演員 props 裡內嵌的演員);
 *  key 有寫時,被包覆的演員寫在 props[key]({ actor, props },例如 player 的 base),沒寫就是 props 本身(device、ipad) */
export function wrappedNamesOf(script: unknown, wrapper: string, key?: string): string[] {
  const out = new Set<string>()
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) return v.forEach(walk)
    if (typeof v !== 'object' || !v) return
    const o = v as Record<string, unknown>
    const spec = (key ? (o.props as Record<string, unknown> | undefined)?.[key] : o.props) as Partial<WrapProps> | undefined
    if (o.actor === wrapper && typeof spec?.actor === 'string') out.add(spec.actor)
    Object.values(o).forEach(walk)
  }
  walk(script)
  return [...out]
}

/** 外層的事件轉成被包覆演員的事件(kind、step 換成它自己的) */
export function innerEvent(who: string, def: AnyActor, ev: ActorEvent): ActorEvent {
  const step = innerOf(who, ev.step)
  return { ...ev, kind: kindOf(who, def, step), step }
}

export function wrapInit(who: string, props: Partial<WrapProps> | undefined): WrapState {
  checkWrapProps(who, props)
  const def = wrappedDef(who, props.actor)
  return { actor: props.actor, inner: def.init ? def.init(props.props ?? {}) : undefined }
}
export function wrapApply(who: string, st: WrapState, step: object): WrapState {
  const def = wrappedDef(who, st.actor)
  const inner = innerOf(who, step)
  return { actor: st.actor, inner: def.apply ? def.apply(st.inner, kindOf(who, def, inner), inner) : undefined }
}
export function wrapDuration(who: string, step: object, props: WrapProps, prev: WrapState | undefined): number {
  const def = wrappedDef(who, props.actor)
  const inner = innerOf(who, step)
  return typeof inner.ms === 'number' ? inner.ms : def.duration(kindOf(who, def, inner), inner, props.props ?? {}, prev?.inner)
}
export function wrapCursor(who: string, step: object, prev: WrapState | undefined): CursorPlan | null {
  if (!prev) return null
  const def = wrappedDef(who, prev.actor)
  const inner = innerOf(who, step)
  return def.cursor?.(kindOf(who, def, inner), inner, prev.inner) ?? null
}
export function wrapInterrupts(step: object): boolean {
  const inner = (step as WrapStep).inner as ScriptStep
  // inner 不是物件(腳本寫錯):不丟 TypeError,視為可打斷;訊息由 apply 的 innerOf 負責
  if (typeof inner !== 'object' || inner === null) return true
  const def = Object.values(ACTORS).find((d) => d.kinds.some((k) => k in inner))
  return def?.interrupts ? def.interrupts(inner) : true
}

/** 外層的畫面(frame.view)換成被包覆演員的 view(舞台自己的 show/hide 事件沒有 inner,不轉給被包覆的演員) */
export function innerView(who: string, def: AnyActor, view: ActorView<WrapState> | null): ActorView<unknown> | null {
  return view ? { state: view.state.inner, prev: view.prev.inner, ev: view.ev?.kind === 'inner' ? innerEvent(who, def, view.ev) : null } : null
}

/** 把被包覆演員掛進 host,回傳轉發 render/target/press 的實例(外框的特別目標由 extraTarget 先處理) */
export function mountWrapped(who: string, host: HTMLElement, props: WrapProps, extraTarget: (name: string) => HTMLElement | null | undefined): ActorInstance<WrapState> {
  const def = wrappedDef(who, props.actor)
  const inst = def.mount(host, props.props ?? {}) as ActorInstance<unknown>
  const result: ActorInstance<WrapState> = {
    render(frame, ms) {
      inst.render({ events: frame.events.filter((e) => e.kind === 'inner').map((e) => innerEvent(who, def, e)), view: innerView(who, def, frame.view as ActorView<WrapState> | null) }, ms)
    },
    target(name, view) {
      const own = extraTarget(name)
      if (own) return own
      return inst.target(name, innerView(who, def, view))
    },
  }
  if (inst.press) result.press = (name) => inst.press!(name)?.map((s) => ({ inner: s }) as ScriptStep) ?? null
  return result
}

/**
 * 被包覆的演員內嵌在另一位演員的畫面裡(例如假播放器的基底):外層狀態裡 pick 出它的 WrapState,
 * 動作只有 kind 是 inner 的才轉給它(外層自己的動作不交給它)。目標名稱由外層先處理,找不到再問被包覆的演員。
 */
export function mountEmbedded<St>(who: string, host: HTMLElement, props: WrapProps, pick: (st: St) => WrapState | null | undefined) {
  const def = wrappedDef(who, props.actor)
  const inst = def.mount(host, props.props ?? {}) as ActorInstance<unknown>
  const viewOf = (view: ActorView<St> | null): ActorView<unknown> | null => {
    const state = view && pick(view.state)
    const prev = view && pick(view.prev)
    if (!view || !state || !prev) return null
    return { state: state.inner, prev: prev.inner, ev: view.ev?.kind === 'inner' ? innerEvent(who, def, view.ev) : null }
  }
  return {
    render(frame: ActorFrame<St>, ms: number): void {
      inst.render({ events: frame.events.filter((e) => e.kind === 'inner').map((e) => innerEvent(who, def, e)), view: viewOf(frame.view) }, ms)
    },
    target: (name: string, view: ActorView<St> | null): HTMLElement | null => inst.target(name, viewOf(view)),
  }
}
