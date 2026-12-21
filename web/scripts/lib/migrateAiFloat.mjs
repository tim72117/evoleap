// 舊 ai-float(與舊 devtools)課程腳本 → 新舞台寫法的轉換邏輯(純函式,只吃/吐 JSON,不讀寫檔、不呼叫 API)。
// 對照規則見 web/src/live/FLAT-STAGE-DESIGN.md 7.5~7.9、actors/ai-assistant/INTERFACE.md。
// 缺口(不能確定怎麼轉)整份拒絕,不產生半成品;旁白與頂層步驟數不變(自我檢查,不符當缺口)。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { BROWSER_REGIONS } from './browserRegions.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ACTORS_DIR = path.resolve(HERE, '../../src/live/actors')

export const AI_DEFAULT_CODE = 'as'
const TOOL_ICONS = ['spark', 'terminal', 'code', 'devtools', 'box', 'folder']
const TOOL_FIELDS_OLD = ['pane', 'label', 'icon', 'bar', 'when', 'show', 'panelShow', 'actor', 'dock', 'props', 'sync']
const PROP_FIELDS_OLD = ['ai', 'asks', 'base', 'toolbar', 'tools', 'place']
const CAST_FIELDS_OLD = ['actor', 'place', 'hidden', 'props']
// claude-desktop 的 props(去掉被展示員強制的 look)+ ai 專屬的 button、looks
const AI_FIELDS = ['button', 'looks', 'title', 'folder', 'branch', 'mode', 'model', 'sessions', 'lang', 'labels', 'cps', 'dark', 'noframe', 'plain', 'chat', 'try']
// 舊 ai-float 轉給 claude-desktop 的目標(claude-desktop INTERFACE 的 targets)
const CLAUDE_TARGETS = ['composer', 'input', 'mode', 'model', 'head', 'sidebar', 'log', 'latest', 'ask', 'user', 'say', 'tool', 'edit', 'todos', 'new', 'sessions', 'menu', 'panelbtn', 'remote', 'sent', 'inbox']
const CLAUDE_TARGET_GLOBS = ['option:', 'session:', 'more:', 'menuitem:']
const AI_OWN_TARGETS = ['fab', 'bar', 'panel', 'prompt', 'send', 'apply']
const STAGE_KEYS = ['card', 'callout', 'show', 'hide', 'move', 'checkpoint', 'wait', 'parts', 'layout', 'spotlight']
const REMOVED_STEP_KEYS = ['spot', 'shell', 'toolbar']
const isObj = (v) => typeof v === 'object' && v !== null && !Array.isArray(v)
const clone = (v) => JSON.parse(JSON.stringify(v))

export function loadActorNames() {
  return new Set(fs.readdirSync(ACTORS_DIR, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name))
}

/** 舊 devtools → browser region(純機械);深度改寫任何 { actor: 'devtools' } */
function fixDevtools(v, counter) {
  if (Array.isArray(v)) return v.map((x) => fixDevtools(x, counter))
  if (!isObj(v)) return v
  const o = {}
  for (const [k, x] of Object.entries(v)) o[k] = fixDevtools(x, counter)
  if (o.actor === 'devtools') {
    counter.n++
    const { actor, props, ...rest } = o
    void actor
    return { actor: 'browser', ...rest, props: { region: 'devtools', ...(isObj(props) ? props : {}) } }
  }
  return o
}

const effectiveActor = (spec) => (spec.actor === 'browser' && isObj(spec.props) && typeof spec.props.region === 'string' ? BROWSER_REGIONS[spec.props.region] ?? 'browser' : spec.actor)

function collectTexts(steps) {
  const out = []
  const walk = (o) => {
    if (Array.isArray(o)) return o.forEach(walk)
    if (!isObj(o)) return
    for (const [k, v] of Object.entries(o)) {
      if ((k === 'narration' || k === 'say' || k === 'line') && typeof v === 'string') out.push(v)
      walk(v)
    }
  }
  walk(steps)
  return out
}

/**
 * 轉換一份腳本。
 * @returns {{ status: 'migrated'|'rejected'|'already-new', script?: object, gaps: {code,where,msg}[], notes: {where,msg}[], stats: object }}
 */
export function migrateScript(input, opts = {}) {
  const actorNames = opts.actorNames ?? loadActorNames()
  const gaps = []
  const notes = []
  const stats = { aiFloatCasts: 0, castCreated: { base: 0, ai: 0, tools: 0, floatPanes: 0 }, devtoolsToBrowser: 0, actions: { base: 0, tool: 0, toolLayout: 0, ai: 0, toolOpenClose: 0, layoutAdded: 0 }, targets: 0, results: 0, stages: 0, listens: 0 }
  const gap = (code, where, msg) => gaps.push({ code, where, msg })
  const note = (where, msg) => notes.push({ where, msg })
  const reject = () => ({ status: 'rejected', gaps, notes, stats })

  if (!isObj(input) || !isObj(input.cast) || !Array.isArray(input.steps)) return { status: 'already-new', gaps, notes, stats }
  const oldCodes = Object.keys(input.cast).filter((k) => isObj(input.cast[k]) && input.cast[k].actor === 'ai-float')
  const hasDevtools = JSON.stringify(input.cast).includes('"actor":"devtools"')
  if (!oldCodes.length && !hasDevtools) return { status: 'already-new', gaps, notes, stats }

  const script = clone(input)
  const dt = { n: 0 }
  const inserted = new WeakSet()   // 頂層新補的 layout 步驟(ms:0,不佔時間軸、不帶旁白)

  if (!oldCodes.length) {
    script.cast = fixDevtools(script.cast, dt)
    stats.devtoolsToBrowser = dt.n
    return { status: 'migrated', script, gaps, notes, stats }
  }

  if ('sessions' in script) gap('script-sessions', 'sessions', '頂層 sessions 不支援')
  stats.aiFloatCasts = oldCodes.length

  // ---------- 1. cast 拆解 ----------
  const used = new Set(Object.keys(script.cast))
  const info = {}   // 舊代號 → { base, ai, tools: {pane: {code, actor, props, dock}}, floatPanes, toolbar }
  const newCast = {}
  const reserve = (want) => { let c = want, i = 2; while (used.has(c)) c = `${want}${typeof want === 'string' && /[0-9]$/.test(want) ? '-' : ''}${i++}`; used.add(c); return c }
  const toolCodeFor = (pane) => { let c = pane, i = 0; while (used.has(c)) { c = i === 0 ? `${pane}-tool` : `${pane}-tool${i + 1}`; i++ } used.add(c); return c }
  const layoutBits = {}   // 舊代號 → { toolbar?, place }
  const castOf = {}

  for (const oc of oldCodes) {
    const c = script.cast[oc]
    const w = `cast.${oc}`
    for (const k of Object.keys(c)) if (!CAST_FIELDS_OLD.includes(k)) gap('cast-unknown-field', w, `ai-float 的 cast 欄位「${k}」無法判定怎麼轉`)
    const props = isObj(c.props) ? c.props : {}
    for (const k of Object.keys(props)) if (!PROP_FIELDS_OLD.includes(k)) gap(k === 'sessions' ? 'prop-sessions' : k === 'triggers' ? 'prop-triggers' : 'prop-unknown', `${w}.props.${k}`, `ai-float 的 props「${k}」${k === 'sessions' || k === 'triggers' ? '不支援(刻意不做)' : '無法判定怎麼轉'}`)
    const tools = Array.isArray(props.tools) ? props.tools : props.tools === undefined ? [] : (gap('tools-bad', `${w}.props.tools`, 'tools 要是清單'), [])
    const base = props.base === undefined ? {} : props.base
    if (!isObj(base)) { gap('base-bad', `${w}.props.base`, 'base 要是物件'); continue }
    for (const k of Object.keys(base)) if (k !== 'actor' && k !== 'props') gap('base-bad', `${w}.props.base.${k}`, `base 沒有欄位「${k}」`)
    let baseSpec = { actor: base.actor ?? 'mac-screen', ...(base.props !== undefined ? { props: clone(base.props) } : {}) }
    if (typeof baseSpec.actor !== 'string' || baseSpec.actor === 'ai-float' || !(actorNames.has(baseSpec.actor) || baseSpec.actor === 'devtools')) { gap('unknown-actor', `${w}.props.base.actor`, `基底演員「${String(baseSpec.actor)}」不存在或不能當基底`); continue }
    if (baseSpec.props !== undefined && !isObj(baseSpec.props)) { gap('base-bad', `${w}.props.base.props`, 'base.props 要是物件'); continue }
    baseSpec = fixDevtools(baseSpec, dt)
    const baseEff = effectiveActor(baseSpec)

    const inf = { base: oc, ai: null, tools: {}, floatPanes: [], toolbar: null, baseEff, dockTool: null, soleTool: null }
    info[oc] = inf
    // 工具
    const seenPane = new Set()
    const floatItems = []
    tools.forEach((t, i) => {
      const tw = `${w}.props.tools[${i}]`
      if (!isObj(t)) return gap('tools-bad', tw, '工具要是物件')
      for (const k of Object.keys(t)) if (!TOOL_FIELDS_OLD.includes(k)) gap('tool-unknown-field', `${tw}.${k}`, `工具欄位「${k}」無法判定怎麼轉`)
      if ('sync' in t) gap('tool-sync', `${tw}.sync`, '工具 sync 刻意不做(腳本改成直接對演員寫動作)')
      if (typeof t.pane !== 'string' || !/^[A-Za-z0-9_-]+$/.test(t.pane)) return gap('tools-bad', `${tw}.pane`, 'pane 要寫英數/底線/連字號')
      if (typeof t.label !== 'string' || !t.label.trim()) return gap('tools-bad', `${tw}.label`, 'label 必填')
      if (seenPane.has(t.pane)) gap('tools-bad', `${tw}.pane`, `pane「${t.pane}」重複`)
      seenPane.add(t.pane)
      const toolSpec = { label: t.label }
      if (typeof t.icon === 'string' && TOOL_ICONS.includes(t.icon) && t.icon !== 'box') toolSpec.icon = t.icon
      if (t.bar !== undefined) { if (typeof t.bar !== 'boolean') gap('tools-bad', `${tw}.bar`, 'bar 要是布林'); else if (t.bar === false) toolSpec.bar = false }
      for (const k of ['when', 'show', 'panelShow']) if (t[k] !== undefined) { if (typeof t[k] !== 'string' || !t[k].trim()) gap('tools-bad', `${tw}.${k}`, `${k} 要是 CSS 選擇器`); else toolSpec[k] = t[k] }
      if (t.actor === undefined) {
        if (t.dock !== undefined || t.props !== undefined) gap('tools-bad', tw, '沒有 actor 的工具不能有 dock/props')
        floatItems.push({ ...toolSpec, ...{ pane: t.pane } })
        inf.floatPanes.push(t.pane)
        return
      }
      if (typeof t.actor !== 'string' || !(actorNames.has(t.actor) || t.actor === 'devtools') || t.actor === 'ai-float') return gap('unknown-actor', `${tw}.actor`, `工具演員「${String(t.actor)}」不存在`)
      if (t.dock !== undefined && typeof t.dock !== 'boolean') gap('tools-bad', `${tw}.dock`, 'dock 要是布林')
      if (t.props !== undefined && !isObj(t.props)) gap('tools-bad', `${tw}.props`, 'props 要是物件')
      const code = toolCodeFor(t.pane)
      const spec = fixDevtools({ actor: t.actor, ...(t.props !== undefined ? { props: clone(t.props) } : {}) }, dt)
      inf.tools[t.pane] = { code, spec, toolSpec, dock: t.dock === true }
    })
    const docks = Object.values(inf.tools).filter((t) => t.dock)
    if (docks.length > 1) gap('tools-bad', `${w}.props.tools`, 'dock:true 最多一個')
    inf.dockTool = docks[0]?.code ?? null
    const actorTools = Object.values(inf.tools)
    inf.soleTool = actorTools.length === 1 ? actorTools[0].code : null
    if (floatItems.length) {
      if (baseEff !== 'env-tabs') gap('float-base-not-env-tabs', `${w}.props.tools`, `沒有 actor 的工具(基底分頁浮動)要基底是 env-tabs,現在是 ${baseEff}`)
      else {
        baseSpec.props = baseSpec.props ?? {}
        const ex = Array.isArray(baseSpec.props.float) ? baseSpec.props.float : []
        baseSpec.props.float = [...ex, ...inf.floatPanes]
        stats.castCreated.floatPanes += floatItems.length
      }
    }
    // toolbar / place / ai
    if (props.toolbar !== undefined && props.toolbar !== null) { if (props.toolbar === 'used') inf.toolbar = 'used'; else gap('toolbar-value', `${w}.props.toolbar`, `toolbar 值「${JSON.stringify(props.toolbar)}」無法判定`) }
    let aiPlace
    if (props.place !== undefined) { if (props.place === 'center') aiPlace = 'center'; else if (props.place !== 'right') gap('place-value', `${w}.props.place`, `place 值「${JSON.stringify(props.place)}」只認 right/center`) }
    const ai = props.ai === undefined ? undefined : props.ai
    if (ai !== undefined) {
      if (!isObj(ai)) gap('ai-unknown-field', `${w}.props.ai`, 'ai 要是物件')
      else {
        for (const k of Object.keys(ai)) if (!AI_FIELDS.includes(k)) gap('ai-unknown-field', `${w}.props.ai.${k}`, `ai 欄位「${k}」不是 AI 助手認得的外觀欄位${k === 'look' ? '(look 舊版就被強制為 card)' : ''}`)
        if (isObj(ai.looks)) for (const [ln, lv] of Object.entries(ai.looks)) {
          if (!isObj(lv)) { gap('ai-unknown-field', `${w}.props.ai.looks.${ln}`, 'looks 每項要是物件'); continue }
          for (const k of Object.keys(lv)) if (!AI_FIELDS.includes(k) || k === 'looks' || k === 'button') gap('ai-unknown-field', `${w}.props.ai.looks.${ln}.${k}`, `looks 內欄位「${k}」無法判定`)
        }
      }
    }
    // 代號
    inf.ai = reserve(AI_DEFAULT_CODE)
    const hidden = c.hidden === true
    if (c.place !== undefined && c.place !== 'full') note(w, `ai-float 原 place=${JSON.stringify(c.place)};拆出的基底/AI/工具一律 place:"full"(版位由 layout 決定)`)
    // 結果(asks.*.result)轉換
    let asks = props.asks === undefined ? undefined : clone(props.asks)
    if (asks !== undefined) {
      if (!isObj(asks)) { gap('asks-bad', `${w}.props.asks`, 'asks 要是物件'); asks = undefined } else {
        for (const [id, a] of Object.entries(asks)) {
          if (!isObj(a) || !('result' in a)) continue
          const rw = `${w}.props.asks.${id}.result`
          if (!Array.isArray(a.result)) { gap('result-bad', rw, 'result 要是清單'); continue }
          a.result = a.result.map((it, i) => convertResultItem(it, inf, `${rw}[${i}]`, gap, stats)).filter((x) => x !== undefined)
        }
      }
    }
    // 組新 cast
    const baseEntry = { actor: baseSpec.actor, place: 'full', ...(hidden ? { hidden: true } : {}), ...(baseSpec.props !== undefined ? { props: baseSpec.props } : {}) }
    if (baseEff === 'env-tabs') { baseEntry.listens = inf.ai; stats.listens++ }
    if (floatItems.length) baseEntry.tool = floatItems
    const aiProps = {}
    if (ai !== undefined) aiProps.ai = clone(ai)
    if (asks !== undefined) aiProps.asks = asks
    if (aiPlace) aiProps.place = aiPlace
    const aiEntry = { actor: 'ai-assistant', place: 'full', ...(hidden ? { hidden: true } : {}), ...(Object.keys(aiProps).length ? { props: aiProps } : {}) }
    if (baseEff === 'ads-console') { aiEntry.listens = oc; stats.listens++ }
    else if (baseEff !== 'env-tabs') note(w, `基底是 ${baseEff}:沒有 ai:state / base:ask 事件橋接要宣告(listens)`)
    castOf[oc] = { base: baseEntry, ai: aiEntry, tools: Object.values(inf.tools) }
    stats.castCreated.base++
    stats.castCreated.ai++
    stats.castCreated.tools += actorTools.length
    // layout 片段
    const place = { [oc]: { slot: 'base', z: 0 }, [inf.ai]: { show: true, z: 20 } }
    if (inf.dockTool) place[inf.dockTool] = { slot: 'dock', show: true }
    layoutBits[oc] = { ...(inf.toolbar ? { toolbar: inf.toolbar } : {}), place }
    inf.hidden = hidden
  }
  // 依舊順序組新 cast(舊 ai-float 原位換成 基底→AI→工具)
  for (const [k, v] of Object.entries(script.cast)) {
    if (castOf[k]) {
      newCast[k] = castOf[k].base
      newCast[info[k].ai] = castOf[k].ai
      for (const t of castOf[k].tools) newCast[t.code] = { actor: t.spec.actor, place: 'full', hidden: true, ...(t.spec.props !== undefined ? { props: t.spec.props } : {}), tool: t.toolSpec }
    } else if (!(k in info)) newCast[k] = v
  }
  if (gaps.length) return reject()

  // ---------- 2. 步驟改寫 ----------
  const castIds = new Set(Object.keys(script.cast))
  const mir = Object.fromEntries(oldCodes.map((oc) => [oc, { panel: info[oc].dockTool, docked: new Set(info[oc].dockTool ? [info[oc].dockTool] : []) }]))
  const soleOld = oldCodes.length === 1 ? oldCodes[0] : null
  const withOf = (oc) => [info[oc].ai, ...Object.values(info[oc].tools).map((t) => t.code)]

  const rewriteTarget = (s, where, rel, focusOld) => {
    let oc = null, rest
    if (rel) { if (!focusOld) return s; oc = focusOld; rest = s; const head = s.split(':')[0]; if (castIds.has(head) && !oldCodes.includes(head)) return s }
    else { oc = oldCodes.find((c) => s === c || s.startsWith(c + ':')) ?? null; if (!oc) return s; if (s === oc) return s; rest = s.slice(oc.length + 1) }
    const inf = info[oc]
    let out
    if (rest.startsWith('base:')) out = `${inf.base}:${rest.slice(5)}`
    else if (rest.startsWith('tool:')) {
      const [, pane, ...more] = rest.split(':')
      const t = inf.tools[pane]
      if (!t) { gap('tool-target-no-actor', where, `目標「${s}」指到沒有 actor 的工具分頁「${pane}」(舊版也解析不到,無法判定)`); return s }
      out = more.length ? `${t.code}:${more.join(':')}` : t.code
    } else if (AI_OWN_TARGETS.includes(rest)) out = `${inf.ai}:${rest}`
    else if (rest === 'window') { gap('target-window', where, `目標「${s}」的 window(舊容器根)無法判定是基底還是 AI`); return s }
    else if (CLAUDE_TARGETS.includes(rest) || CLAUDE_TARGET_GLOBS.some((g) => rest.startsWith(g))) out = `${inf.ai}:${rest}`
    else { out = `${inf.base}:${rest}`; note(where, `目標「${s}」的「${rest}」不是 AI 的目標,當作基底的目標改成「${out}」(基底的按鈕/控制項),請確認`) }
    stats.targets++
    return out
  }

  const OLD_ACTION = {
    base: (v) => isObj(v), tool: (v) => isObj(v), ai: (v) => isObj(v),
    toolOpen: (v) => typeof v === 'string', toolClose: (v) => v === true, toolDock: (v) => typeof v === 'string', toolFloat: (v) => typeof v === 'string',
    aiOpen: (v) => v === true || typeof v === 'string' || isObj(v), aiClose: (v) => v === true, aiSend: (v) => v === true || typeof v === 'string' || isObj(v),
    aiChoose: (v) => typeof v === 'number', asksOn: (v) => Array.isArray(v), aiApply: (v) => typeof v === 'boolean' || typeof v === 'string', aiLook: (v) => typeof v === 'string', chatMode: (v) => typeof v === 'boolean',
  }
  const AI_KINDS = ['ai', 'aiOpen', 'aiClose', 'aiSend', 'aiChoose', 'asksOn', 'aiApply', 'aiLook', 'chatMode']

  // 轉一步(回傳要放進清單的步驟們)
  const processStep = (el, ctx, where) => {
    if (!isObj(el)) return [el]
    const keys = Object.keys(el)
    for (const k of REMOVED_STEP_KEYS) if (k in el && !STAGE_KEYS.some((s) => s in el)) { gap('removed-action', where, `步驟用到舊版已移除的動作「${k}」`); return [el] }
    const actionKeys = keys.filter((k) => k in OLD_ACTION && OLD_ACTION[k](el[k]))
    const onOld = typeof el.on === 'string' && oldCodes.includes(el.on)
    const foreignOn = typeof el.on === 'string' && !onOld
    if (!actionKeys.length || foreignOn) {
      if (onOld && !STAGE_KEYS.some((s) => s in el)) gap('unknown-old-step', where, `on 指到舊 ai-float「${el.on}」但不是舊 ai-float 的動作(${keys.join('、')})`)
      return [recurseObject(el, ctx, where)]
    }
    if (actionKeys.length > 1) { gap('multi-action', where, `一步裡有多個 ai-float 動作:${actionKeys.join('、')}`); return [el] }
    const ak = actionKeys[0]
    const oc = onOld ? el.on : ctx.focusOld ?? soleOld
    if (!oc) { gap('ambiguous-owner', where, `「${ak}」不知道是哪個 ai-float(有多個,步驟沒寫 on、也不在 stage.focus 的互動點內)`); return [el] }
    const inf = info[oc]
    const m = (ctx.mir ?? mir)[oc]
    const track = true
    const rest = {}
    for (const k of keys) if (k !== ak && !(k === 'on' && onOld)) rest[k] = el[k]
    const out = []
    const at = 'at' in el ? { at: el.at } : {}
    const merge = (code, inner) => {
      const o = { on: code }
      for (const [k, v] of Object.entries(inner)) {
        if (k === 'on') { gap('merge-conflict', where, '內層動作自己帶 on,無法合併'); continue }
        o[k] = v
      }
      for (const [k, v] of Object.entries(rest)) {
        if (k in o && JSON.stringify(o[k]) !== JSON.stringify(v)) gap('merge-conflict', where, `外層與內層動作都有「${k}」且值不同`)
        else o[k] = v
      }
      return o
    }
    const layoutStep = (place, extra) => {
      // 頂層(影片段)補的 layout 步驟:ms:0 不佔時間軸,旁白/音檔對齊不受影響
      if (ctx.top) { const o = { layout: { ...(extra ?? {}), place }, ms: 0 }; inserted.add(o); return o }
      return { layout: { ...(extra ?? {}), place }, ...at }
    }
    const ownRest = (o) => o
    void ownRest
    if (AI_KINDS.includes(ak)) {
      const o = {}
      for (const k of keys) { if (k === 'on' && onOld) continue; o[k] = el[k]; if (k === ak) o.on = inf.ai }
      if (['ai', 'aiOpen', 'aiSend'].includes(ak)) { /* 繼續 */ }
      if (track && ['ai', 'aiOpen', 'aiSend', 'aiChoose'].includes(ak) && m.panel && !m.docked.has(m.panel)) m.panel = null
      stats.actions.ai++
      return [o]
    }
    if (ak === 'base') {
      stats.actions.base++
      return [merge(inf.base, el.base)]
    }
    const tcode = (pane, what) => { const t = inf.tools[pane]; if (!t) { gap('tool-not-actor', where, `${what}「${pane}」不是有 actor 的工具`); return null } return t.code }
    if (ak === 'tool') {
      const ents = Object.entries(el.tool)
      if (ents.length !== 1 || !isObj(ents[0][1])) { gap('tool-bad', where, 'tool 要是 { 工具代號: 動作 }(只能一個鍵)'); return [el] }
      const code = tcode(ents[0][0], 'tool 的工具')
      if (!code) return [el]
      const needPre = !(m.docked.has(code) || (track && m.panel === code))
      if (needPre) {
        out.push(layoutStep({ [code]: { slot: 'panel', show: true } }))
        stats.actions.toolLayout++
      }
      if (track) m.panel = code
      out.push(merge(code, ents[0][1]))
      stats.actions.tool++
      return out
    }
    // toolOpen / toolClose / toolDock / toolFloat → 取代原步驟為 layout 步驟(外層其餘欄位保留)
    const keep = { ...rest }
    // 頂層:舊 toolOpen/toolClose 固定 400ms(TOGGLE_MS),layout 只佔 1ms,補 ms 讓時間軸長度不變(旁白對齊)
    const mk = (layout) => ({ layout, ...(ctx.top && !('ms' in keep) && (ak === 'toolOpen' || ak === 'toolClose') ? { ms: 400 } : {}), ...keep })
    stats.actions.toolOpenClose++
    if (ak === 'toolOpen') {
      const code = tcode(el.toolOpen, 'toolOpen 的工具'); if (!code) return [el]
      const docked = m.docked.has(code)
      if (track) m.panel = code
      return [mk({ place: { [code]: docked ? { show: true } : { slot: 'panel', show: true } } })]
    }
    if (ak === 'toolClose') {
      const code = track ? m.panel ?? inf.soleTool : inf.soleTool
      if (!code) { gap('tool-close-unknown', where, 'toolClose 不知道要關哪個工具(目前沒有打開的、也不只一個工具)'); return [el] }
      if (track) { m.panel = null; m.docked.delete(code) }
      return [mk({ place: { [code]: { slot: 'panel', show: false } } })]
    }
    const code = tcode(el[ak], `${ak} 的工具`); if (!code) return [el]
    let ms
    if ('ms' in rest) { ms = rest.ms; delete keep.ms; if (!(typeof ms === 'number' && ms >= 0 && ms <= 5000)) { gap('tool-dock-ms', where, `${ak} 的 ms 要是 0~5000 的數字`); return [el] } }
    const isDock = ak === 'toolDock'
    const wasOpen = m.panel === code || m.docked.has(code)
    const place = { slot: isDock ? 'dock' : 'panel', ...(!wasOpen || !track ? { show: true } : {}) }
    if (track) { m.panel = code; if (isDock) m.docked.add(code); else m.docked.delete(code) }
    return [mk({ ...(ms !== undefined ? { ms } : {}), place: { [code]: place } })]
  }

  const recurseObject = (o, ctx, where) => {
    // stage 與焦點
    let ctx2 = ctx
    const out = {}
    const f = isObj(o.stage) ? o.stage.focus : undefined
    if (typeof f === 'string' && oldCodes.includes(f)) ctx2 = { ...ctx, focusOld: f }
    for (const [k, v] of Object.entries(o)) {
      const w = `${where}.${k}`
      if (k === 'stage' && isObj(v)) out[k] = convertStage(v, w)
      else if (typeof v === 'string' && (k === 'callout' || k === 'spotlight' || k === 'target' || k === 'focus')) out[k] = rewriteTarget(v, w, false)
      else if (k === 'focus' && isObj(v) && typeof v.target === 'string') out[k] = { ...v, target: rewriteTarget(v.target, w + '.target', false) }
      else if (k === 'mark' && typeof v === 'string') out[k] = rewriteTarget(v, w, true, ctx2.focusOld)
      else out[k] = walkValue(v, k, ctx2, w)
    }
    return out
  }

  const convertStage = (st, where) => {
    const fo = st.focus
    const touches = (typeof fo === 'string' && oldCodes.includes(fo)) || (Array.isArray(st.with) && st.with.some((x) => oldCodes.includes(x)))
    if (typeof fo === 'string' && !oldCodes.includes(fo) && oldCodes.some((c) => fo.startsWith(c + ':'))) { gap('stage-focus-target', where + '.focus', `stage.focus「${fo}」是目標寫法,無法判定`); return st }
    if (!touches) return st
    stats.stages++
    const out = {}
    const expand = (list) => { const r = []; for (const x of list) { if (oldCodes.includes(x)) r.push(info[x].base, ...withOf(x)); else r.push(x) } return r }
    const allNew = typeof fo === 'string' && oldCodes.includes(fo) ? withOf(fo) : []
    const uniq = (l, exclude) => [...new Set(l)].filter((x) => x !== exclude)
    const newFocus = oldCodes.includes(fo) ? info[fo].base : fo
    for (const [k, v] of Object.entries(st)) {
      if (k === 'focus') {
        out.focus = newFocus
        const w = uniq([...(Array.isArray(st.with) ? expand(st.with) : []), ...allNew], newFocus)
        if (w.length) out.with = w
        const op = uniq([...(Array.isArray(st.operable) ? expand(st.operable) : []), ...allNew], newFocus)
        if (op.length) out.operable = op
      } else if (k === 'with' || k === 'operable') { if (!('focus' in st)) out[k] = uniq(expand(v), null) } else out[k] = v
    }
    return out
  }

  const walkValue = (v, key, ctx, where) => {
    if (Array.isArray(v)) {
      const c2 = { ...ctx, top: key === 'steps' && where === 'steps' ? true : false, branch: ctx.branch || key === 'options' || key === 'skip' || key === 'scenes' }
      // 分支(options/skip/scenes)裡的清單各自從「不知道」開始追蹤面板狀態,不沿用主線的
      if (c2.branch) c2.mir = Object.fromEntries(oldCodes.map((oc) => [oc, { panel: null, docked: new Set() }]))
      const out = []
      v.forEach((x, i) => { for (const y of processStep(x, c2, `${where}[${i}]`)) out.push(y) })
      return out
    }
    if (isObj(v)) {
      const branch = ctx.branch || key === 'skip' || key === 'scenes'
      return processStep(v, { ...ctx, top: false, branch }, where)[0]
    }
    return v
  }

  const newScript = {}
  for (const [k, v] of Object.entries(script)) {
    if (k === 'cast') newScript.cast = fixDevtools(newCast, dt)
    else if (k === 'steps') newScript.steps = walkValue(v, 'steps', { top: true, branch: false, focusOld: null }, 'steps')
    else if (k === 'blocking' && isObj(v) && Array.isArray(v.cast) && v.cast.some((x) => oldCodes.includes(x))) { newScript[k] = v; note('blocking.cast', '調度(blocking)的 cast 仍列舊代號(現在只是基底);AI/工具演員沒加進調度,請確認') }
    else newScript[k] = walkValue(v, k, { top: false, branch: false, focusOld: null }, k)
  }
  // show/hide/move 只作用在基底的提醒
  script.steps.forEach((st, i) => {
    if (!isObj(st)) return
    for (const k of ['show', 'hide']) if (typeof st[k] === 'string' && oldCodes.includes(st[k])) note(`steps[${i}]`, `${k}「${st[k]}」現在只${k === 'show' ? '出場' : '退場'}基底,AI 助手/工具演員不跟著(它們的 hidden 沿用舊值)`)
    if ('move' in st) note(`steps[${i}]`, 'move 在舊版移動整個容器;現在只移動基底,請確認')
  })

  // ---------- 3. 第一個 layout 步驟 ----------
  const bits = { toolbar: undefined, place: {} }
  for (const oc of oldCodes) { if (layoutBits[oc].toolbar) bits.toolbar = layoutBits[oc].toolbar; Object.assign(bits.place, layoutBits[oc].place) }
  // 每個互動點(有 demo 的 checkpoint)的第一個示範 do[] 開頭補一個 layout 步驟:排位只放該點 stage.focus + stage.with 裡的演員
  // (互動點的 do[] 在靜態層執行,靜態層演員表只有這些;引用其他演員會載入失敗)
  let placed = 0
  newScript.steps.forEach((st, i) => {
    if (!isObj(st) || !Array.isArray(st.demo)) return
    const di = st.demo.findIndex((d) => isObj(d))
    if (di < 0) return
    const stg = isObj(st.stage) ? st.stage : {}
    const inStage = new Set([stg.focus, ...(Array.isArray(stg.with) ? stg.with : [])].filter((x) => typeof x === 'string'))
    const place = inStage.size ? Object.fromEntries(Object.entries(bits.place).filter(([code]) => inStage.has(code))) : { ...bits.place }
    if (!Object.keys(place).length) { note(`steps[${i}]`, '互動點 stage 內沒有基底/AI 演員,沒補 layout 步驟'); return }
    const d = st.demo[di]
    d.do = [{ layout: { ...(bits.toolbar ? { toolbar: bits.toolbar } : {}), place }, at: 0 }, ...(Array.isArray(d.do) ? d.do : [])]
    placed++
    stats.actions.layoutAdded++
  })
  let topInserted = false
  if (!placed) {
    // 沒有互動點可放:在頂層補一個 ms:0 的 layout 步驟(基底出場後立刻排位;不佔時間軸)
    const first = {}
    const lay = { ...(bits.toolbar ? { toolbar: bits.toolbar } : {}), place: { ...bits.place } }
    const step = { layout: lay, ms: 0 }
    void first
    inserted.add(step)
    const showAt = newScript.steps.findIndex((st) => isObj(st) && typeof st.show === 'string' && oldCodes.includes(st.show))
    newScript.steps.splice(showAt >= 0 ? showAt + 1 : 0, 0, step)
    topInserted = true
    stats.actions.layoutAdded++
    note('steps', '沒有互動點,在頂層補了 ms:0 的 layout 步驟(基底/AI 排位;不佔時間軸)')
  }
  // 頂層(影片段)出現 AI 動作、但 AI 助手本來是 hidden:影片段沒有版面步驟能讓它出場(不能新增頂層步驟),列進報告
  newScript.steps.forEach((st, i) => {
    if (!isObj(st) || !isObj(newCast)) return
    for (const oc of oldCodes) {
      const ai = info[oc].ai
      if (!topInserted && newCast[ai]?.hidden && st.on === ai && ['aiOpen', 'aiSend', 'aiClose', 'ai'].some((k) => k in st)) note(`steps[${i}]`, `頂層 AI 動作作用在 hidden 的「${ai}」,影片段沒有版面步驟讓它出場,這段沒有 AI 按鈕(請手動處理:不要 hidden 或改用互動點)`)
    }
  })
  if (gaps.length) return reject()

  // ---------- 4. 自我檢查 ----------
  const kept = newScript.steps.filter((st) => !(isObj(st) && inserted.has(st)))
  if (kept.length !== script.steps.length) gap('internal', 'steps', '頂層步驟數改變(除了補的 ms:0 layout 步驟)')
  script.steps.forEach((st, i) => { if (isObj(st) && st.narration !== kept[i]?.narration) gap('internal', `steps[${i}]`, '旁白改變') })
  const addedMs = newScript.steps.filter((st) => isObj(st) && inserted.has(st) && (st.ms !== 0 || st.narration !== undefined))
  if (addedMs.length) gap('internal', 'steps', '補的頂層步驟必須是 ms:0 且不帶旁白')
  const ta = collectTexts(script.steps).sort(), tb = collectTexts(newScript.steps).sort()
  if (JSON.stringify(ta) !== JSON.stringify(tb)) gap('internal', 'steps', '文字內容(narration/say/line)改變')
  const residual = []
  const scan = (o, p) => { if (Array.isArray(o)) o.forEach((x, i) => scan(x, `${p}[${i}]`)); else if (isObj(o)) for (const [k, v] of Object.entries(o)) { if (k === 'actor' && (v === 'ai-float' || v === 'devtools')) residual.push(p); scan(v, `${p}.${k}`) } }
  scan(newScript, '')
  if (residual.length) gap('internal', residual[0], '輸出仍含舊演員名稱')
  if (gaps.length) return reject()
  stats.devtoolsToBrowser = dt.n
  return { status: 'migrated', script: newScript, gaps, notes, stats }
}

function convertResultItem(it, inf, where, gap, stats) {
  if (!isObj(it)) { gap('result-bad', where, 'result 項目要是物件'); return undefined }
  const { tool, base, ...rest } = it
  if (tool !== undefined && base === undefined) {
    const ents = isObj(tool) ? Object.entries(tool) : []
    if (ents.length !== 1 || !isObj(ents[0][1])) { gap('result-bad', where, 'result 的 tool 要是 { 工具代號: 動作 }'); return undefined }
    const t = inf.tools[ents[0][0]]
    if (!t) { gap('result-bad', where, `result 指到不是有 actor 的工具「${ents[0][0]}」`); return undefined }
    stats.results++
    return { on: t.code, ...ents[0][1], ...rest }
  }
  if (base !== undefined && tool === undefined) {
    if (!isObj(base)) { gap('result-bad', where, 'result 的 base 要是物件'); return undefined }
    stats.results++
    return { on: inf.base, ...base, ...rest }
  }
  if (tool === undefined && base === undefined && !('on' in it)) {
    // 舊版 result 的本意是「送回基底的動作」:沒包 tool/base 的項目就是基底自己的動作
    stats.results++
    stats.bareResults = (stats.bareResults ?? 0) + 1
    return { on: inf.base, ...it }
  }
  gap('result-bad', where, 'result 項目寫法無法判定(同時有 tool 與 base、或已經帶 on)')
  return undefined
}

/**
 * 轉換工具的輸入輸出路徑防呆:--out 不得等於 --in、不得在 --in 之內(下次會把輸出當輸入再轉)、也不得包含 --in(會寫進輸入旁邊覆寫原稿)。
 * 違反丟錯,說明哪裡不行。(單檔輸入時以它所在的資料夾比較輸出。)
 */
export function assertSafePaths(input, out, pathMod = path) {
  const inAbs = pathMod.resolve(input), outAbs = pathMod.resolve(out)
  const inDir = /\.json$/i.test(inAbs) ? pathMod.dirname(inAbs) : inAbs
  const within = (child, parent) => { const r = pathMod.relative(parent, child); return r === '' || (!r.startsWith('..') && !pathMod.isAbsolute(r)) }
  if (outAbs === inAbs || outAbs === inDir) throw new Error('--out 不能和 --in 是同一個位置(會覆寫原稿)')
  if (within(outAbs, inDir)) throw new Error('--out 不能放在 --in 之內(下次執行會把輸出當輸入再轉一次)')
  if (within(inDir, outAbs)) throw new Error('--out 不能包含 --in(會寫到輸入旁邊覆寫原稿)')
}
