// browser 演員的「多區域」模式:props.regions 一寫,同一個演員就同時開好幾個區域(網頁視窗 + 開發者工具面板等),
// 沒寫 regions 的 browser 完全照舊(下面每個函式第一行都先判斷,沒有就直接交給原本的 browser)。
//
//   props: { "regions": { "page": { site, … }, "devtools": { … } }, "layout": "auto", "weights": { "page": 3, "devtools": 2 } }
//   區域名稱同 browserRegions.ts 的 region:page(網頁視窗,就是 browser 自己)、tabs(env-tabs)、devtools、console(ads-console);
//   每個區域的 props 就是它對應演員的 props。devtools 預設 look: "panel"(只畫面板,網頁由 page 區域畫)。
//   regions 也可以寫成陣列 ["page","devtools"](每個區域都用預設 props,只有不需要 props 的區域才能這樣寫)。
//
//   動作:沒有 in 的動作(site、click、fill…)一律是 page 區域的;要動別的區域寫 { "in": "<區域>", "do": { …該區域演員的動作… } }。
//   目標:page 區域的目標原樣(例如 window、sel:…);其他區域寫「<區域>/<目標>」(例如 devtools/panel、devtools/tab:network)。
//   整合:時間 = 該動作的區域演員自己算的時間;滑鼠、鏡頭建議、互動點、可操作性(interrupts、pressClass)都轉給那個區域演員。
import type { ActorFrame, ActorInstance, ActorView, AnyActor, CursorPlan, Hotspot, ScriptStep } from '../../types'
import { ACTORS } from '../index'
import { ensureActors } from '../lazy'
import { BROWSER_REGIONS, type BrowserRegion } from '../../browserRegions'

const WHO = 'browser'
const REGION_KEYS = Object.keys(BROWSER_REGIONS) as BrowserRegion[]
const LAYOUTS = ['auto', 'row', 'column'] as const
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const fail = (m: string): never => {
  throw new Error(`${WHO}:${m}`)
}

interface RegionsProps {
  regions?: unknown
  layout?: unknown
  weights?: unknown
}
/** 複合狀態:每個區域各自的狀態 */
interface RegionsState {
  __regions: true
  inner: Record<string, unknown>
}
const isRegionsState = (s: unknown): s is RegionsState => isObject(s) && (s as { __regions?: unknown }).__regions === true

/** props.regions 正規化成 { 區域: 該區域演員的 props };沒寫 regions 回傳 null */
export function regionProps(props: RegionsProps | undefined): Record<string, Record<string, unknown>> | null {
  if (!props || !('regions' in props)) return null
  const r = props.regions
  let entries: [string, unknown][]
  if (Array.isArray(r)) entries = r.map((k) => [String(k), {}])
  else if (isObject(r)) entries = Object.entries(r)
  else return fail('regions 要寫成物件({ page: {…}, devtools: {…} })或區域名稱的陣列')
  if (!entries.length) fail('regions 至少要有一個區域')
  const out: Record<string, Record<string, unknown>> = {}
  for (const [k, v] of entries) {
    if (!REGION_KEYS.includes(k as BrowserRegion)) fail(`regions 的區域只能是 ${REGION_KEYS.join('、')}(收到「${k}」)`)
    if (k in out) fail(`區域「${k}」重複`)
    if (!isObject(v)) fail(`regions.${k} 要寫成該區域的 props(物件,沒有設定寫 {})`)
    out[k] = k === 'devtools' && !('look' in (v as object)) ? { look: 'panel', ...(v as object) } : { ...(v as object) }
  }
  return out
}

/** 其他最上層的 props 只有 layout、weights 可以和 regions 並存(網頁的設定要寫進 regions.page) */
function checkTop(props: RegionsProps & Record<string, unknown>, regs: Record<string, unknown>): void {
  for (const k of Object.keys(props)) if (k !== 'regions' && k !== 'layout' && k !== 'weights') fail(`有 regions 時 props.${k} 要寫進對應區域(例如 regions.page.${k})`)
  if (props.layout !== undefined && !(LAYOUTS as readonly unknown[]).includes(props.layout)) fail(`layout 要是 ${LAYOUTS.join('、')}`)
  if (props.weights !== undefined) {
    if (!isObject(props.weights)) fail('weights 要寫成 { 區域: 比重 }')
    for (const [k, w] of Object.entries(props.weights as object)) {
      if (!(k in regs)) fail(`weights 的區域「${k}」不在 regions 裡`)
      if (typeof w !== 'number' || !(w > 0)) fail(`weights.${k} 要是大於 0 的數字`)
    }
  }
}

const prefixed = (region: string, name: string | false | undefined): string | false | undefined => (typeof name === 'string' && region !== 'page' ? `${region}/${name}` : name)
const splitTarget = (name: string): { region: string; name: string } => {
  const i = name.indexOf('/')
  if (i > 0 && REGION_KEYS.includes(name.slice(0, i) as BrowserRegion) && name.slice(0, i) !== 'page') return { region: name.slice(0, i), name: name.slice(i + 1) }
  return { region: 'page', name }
}

/** 一個步驟屬於哪個區域與它自己的動作:有 in 看 in/do,沒有 in 就是 page 區域的動作(原樣) */
function route(step: Record<string, unknown>): { region: string; step: Record<string, unknown> } {
  if (!('in' in step)) return { region: 'page', step }
  const region = step.in
  if (typeof region !== 'string' || !REGION_KEYS.includes(region as BrowserRegion)) return fail(`in 要是 ${REGION_KEYS.join('、')}(收到 ${JSON.stringify(region)})`)
  if (!isObject(step.do)) return fail('in 要搭配 do(該區域演員的動作,物件)')
  const { in: _in, do: inner, ...common } = step
  // ms、narration、chapter 這類共通欄位留在外層,動作本身在 do 裡
  return { region, step: { ...(inner as object), ...(typeof common.ms === 'number' ? { ms: common.ms } : {}) } }
}

export function composeRegions(base: AnyActor): AnyActor {
  const defOf = (region: string): AnyActor => {
    if (region === 'page') return base
    const name = BROWSER_REGIONS[region as BrowserRegion]
    return (Object.hasOwn(ACTORS, name) && ACTORS[name]) || fail(`區域「${region}」要用的演員「${name}」還沒載入`)
  }
  const kindOf = (def: AnyActor, step: object, region: string): string => def.kinds.find((k) => k in step) ?? fail(`區域「${region}」的演員「${def.name}」沒有這個動作:${JSON.stringify(step).slice(0, 80)}`)
  const stateOf = (st: unknown, region: string): unknown => (isRegionsState(st) ? st.inner[region] : undefined)
  const has = (st: RegionsState, region: string): void => {
    if (!(region in st.inner)) fail(`這個 browser 沒有開「${region}」區域(regions 裡要有)`)
  }
  /** 把外層事件轉成某區域演員的事件;不是這個區域的回傳 null */
  const eventFor = (ev: ActorFrame['events'][number], region: string): ActorFrame['events'][number] | null => {
    // show / hide 等舞台動作(帶不帶動作都一樣)不是任何區域的動作:不是 in、也不是 page 的動作就略過
    if (ev.kind !== 'in' && !base.kinds.includes(ev.kind)) return null
    const r = route(ev.step as Record<string, unknown>)
    if (r.region !== region) return null
    return { ...ev, kind: kindOf(defOf(region), r.step, region), step: r.step }
  }
  const viewFor = (view: ActorView<unknown> | null, region: string): ActorView<unknown> | null =>
    view && isRegionsState(view.state) ? { state: stateOf(view.state, region), prev: stateOf(view.prev, region), ev: view.ev ? eventFor(view.ev, region) : null } : null

  return {
    ...base,
    kinds: [...base.kinds, 'in'],
    // 腳本裡的區域演員也要先載入(連同它們自己的素材)
    async load(script) {
      const names = new Set<string>()
      const walk = (v: unknown): void => {
        if (Array.isArray(v)) return v.forEach(walk)
        if (!isObject(v)) return
        if (v.actor === 'browser' && isObject(v.props) && 'regions' in v.props) {
          for (const k of Object.keys(regionProps(v.props as RegionsProps) ?? {})) if (k !== 'page') names.add(BROWSER_REGIONS[k as BrowserRegion])
        }
        Object.values(v).forEach(walk)
      }
      walk(script)
      await Promise.all([base.load?.(script), names.size ? ensureActors(names, script) : undefined])
    },
    interrupts(step) {
      if (!('in' in step)) return base.interrupts ? base.interrupts(step) : true
      const r = route(step as Record<string, unknown>)
      const d = defOf(r.region)
      return d.interrupts ? d.interrupts(r.step) : true
    },
    pressClass(name) {
      const t = splitTarget(name)
      const d = defOf(t.region)
      return d.pressClass ? d.pressClass(t.name) : 'advance'
    },
    init(props) {
      const regs = regionProps(props as RegionsProps)
      if (!regs) return base.init!(props)
      checkTop(props as RegionsProps & Record<string, unknown>, regs)
      const inner: Record<string, unknown> = {}
      for (const [k, p] of Object.entries(regs)) {
        const d = defOf(k)
        inner[k] = d.init ? d.init(p) : undefined
      }
      return { __regions: true, inner } satisfies RegionsState
    },
    apply(st, kind, step) {
      if (!isRegionsState(st)) return base.apply!(st, kind, step)
      const r = route(step as Record<string, unknown>)
      has(st, r.region)
      const d = defOf(r.region)
      const k = kind === 'in' ? kindOf(d, r.step, r.region) : kind
      return { __regions: true, inner: { ...st.inner, [r.region]: d.apply ? d.apply(st.inner[r.region], k, r.step) : undefined } } satisfies RegionsState
    },
    duration(kind, step, props, prev) {
      const regs = regionProps(props as RegionsProps)
      if (!regs) return base.duration(kind, step, props, prev)
      const r = route(step as Record<string, unknown>)
      if (!(r.region in regs)) fail(`這個 browser 沒有開「${r.region}」區域(regions 裡要有)`)
      if (typeof (step as { ms?: unknown }).ms === 'number') return (step as { ms: number }).ms
      const d = defOf(r.region)
      return d.duration(kind === 'in' ? kindOf(d, r.step, r.region) : kind, r.step, regs[r.region], stateOf(prev, r.region))
    },
    autoFocus(kind, step) {
      if (kind !== 'in') return base.autoFocus?.(kind, step)
      const r = route(step as Record<string, unknown>)
      const d = defOf(r.region)
      const f = d.autoFocus?.(kindOf(d, r.step, r.region), r.step)
      return prefixed(r.region, f as string | false | undefined)
    },
    cues(kind, step) {
      if (kind !== 'in') return base.cues ? base.cues(kind, step) : []
      const r = route(step as Record<string, unknown>)
      const d = defOf(r.region)
      return (d.cues?.(kindOf(d, r.step, r.region), r.step) ?? []).map((c) => ({ ...c, target: prefixed(r.region, c.target as string | false | undefined) }))
    },
    hotspots(state, props) {
      if (!isRegionsState(state)) return base.hotspots ? base.hotspots(state, props) : []
      const regs = regionProps(props as RegionsProps) ?? {}
      const out: Hotspot<ScriptStep>[] = []
      for (const k of Object.keys(regs)) {
        const hs = defOf(k).hotspots?.(state.inner[k], regs[k]) ?? []
        for (const h of hs) {
          const wrap = (s: ScriptStep): ScriptStep => (k === 'page' ? s : ({ in: k, do: s } as ScriptStep))
          out.push({ ...h, target: prefixed(k, h.target) as string, step: h.step ? wrap(h.step as ScriptStep) : undefined, input: h.input ? { ...h.input, step: (t: string) => wrap(h.input!.step(t) as ScriptStep) } : undefined })
        }
      }
      return out as Hotspot<never>[]
    },
    cursor(kind, step, prev): CursorPlan | null {
      if (!isRegionsState(prev)) return base.cursor ? base.cursor(kind, step, prev) : null
      const r = route(step as Record<string, unknown>)
      const d = defOf(r.region)
      const plan = d.cursor?.(kind === 'in' ? kindOf(d, r.step, r.region) : kind, r.step, prev.inner[r.region])
      return plan ? { ...plan, moves: plan.moves.map((m) => ({ ...m, target: prefixed(r.region, m.target) as string })) } : null
    },
    mount(root, props) {
      const regs = regionProps(props as RegionsProps)
      if (!regs) return base.mount(root, props)
      checkTop(props as RegionsProps & Record<string, unknown>, regs)
      const weights = ((props as RegionsProps).weights ?? {}) as Record<string, number>
      root.classList.add('A-browser-regions')
      root.dataset.layout = String((props as RegionsProps).layout ?? 'auto')
      root.innerHTML = ''
      const insts: Record<string, ActorInstance<unknown>> = {}
      for (const [k, p] of Object.entries(regs)) {
        const cell = document.createElement('div')
        cell.className = 'br-cell'
        cell.dataset.region = k
        cell.style.flex = `${weights[k] ?? (k === 'page' ? 3 : 2)} 1 0`
        root.appendChild(cell)
        insts[k] = defOf(k).mount(cell, p) as ActorInstance<unknown>
      }
      const result: ActorInstance<unknown> = {
        render(frame, ms) {
          for (const k of Object.keys(insts)) {
            const events = frame.events.map((e) => eventFor(e, k)).filter((e): e is NonNullable<typeof e> => !!e)
            insts[k].render({ events, view: viewFor(frame.view as ActorView<unknown> | null, k) }, ms)
          }
        },
        target(name, view) {
          const t = splitTarget(name)
          return insts[t.region]?.target(t.name, viewFor(view, t.region)) ?? null
        },
      }
      if (Object.values(insts).some((i) => i.press)) {
        result.press = (name) => {
          const t = splitTarget(name)
          const steps = insts[t.region]?.press?.(t.name)
          return steps ? steps.map((s) => (t.region === 'page' ? s : ({ in: t.region, do: s } as ScriptStep))) : null
        }
      }
      return result
    },
  }
}
