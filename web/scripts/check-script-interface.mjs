#!/usr/bin/env node
// 只讀:檢查腳本用到的演員 props / 動作 / 目標是否在各演員 INTERFACE.md 的 interface-spec 區塊內。
// 規則見 web/src/live/actors/INTERFACE-POLICY.md 第 6 節。不連資料庫、不改腳本;--fetch 只寫到你指定的本機資料夾。
//
//   node web/scripts/check-script-interface.mjs --fetch <資料夾> --api http://127.0.0.1:8190   抓全部腳本(已發布 + 草稿;草稿同路徑時覆蓋)
//   node web/scripts/check-script-interface.mjs --dir <資料夾> [--limit N] [--stats] [--find 演員.動作或props鍵]
//   node web/scripts/check-script-interface.mjs --file 腳本.json
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { resolveBrowserScript } from './lib/browserRegions.mjs'
import { demoSpeakerLines, narrationLines } from './lib/narrationLines.mjs'
import { TOOL_ICON_NAMES, TOOL_FIELDS, SLOTS, parsePlaceNames } from './lib/interfaceLists.mjs'

// 已移除的演員 → 取代寫法(和 src/live/aiActors.ts 的 REMOVED_ACTORS 同一份;mjs 不能 import ts,test 檢查兩邊一致)
const REMOVED_ACTORS = {
  'ai-float': '演員 ai-float 已移除:基底、工具內容、展示的 AI 畫面都改成舞台頂層演員(各自寫在 cast,用 stage.with 載入、layout.place 排位、動作用 on 指定演員);AI 助手改用 ai-assistant(見 web/src/live/actors/ai-assistant/INTERFACE.md)',
}
const HERE = path.dirname(fileURLToPath(import.meta.url))
const ACTORS_DIR = path.resolve(HERE, '../src/live/actors')
const COMMON = new Set(['narration', 'chapter', 'lessonStep', 'ms', 'pause', 'selectable', 'focus', 'on', 'foreground', 'shot', 'transition'])
const STAGE = ['card', 'callout', 'show', 'hide', 'move', 'checkpoint', 'wait', 'parts', 'layout', 'spotlight']
const STAGE_FIELDS = { card: ['eyebrow', 'sub', 'fx'], callout: ['text'], show: [], hide: [], move: ['to'], checkpoint: ['body', 'options'], wait: [], parts: ['set'], layout: [], spotlight: [] }

const args = process.argv.slice(2)
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined }
const flag = (n) => args.includes(n)

// ---------- 規範 ----------
function loadSpecs() {
  const specs = {}
  for (const d of fs.readdirSync(ACTORS_DIR)) {
    const f = path.join(ACTORS_DIR, d, 'INTERFACE.md')
    if (!fs.existsSync(f)) continue
    const m = fs.readFileSync(f, 'utf8').replace(/\r/g, '').match(/```interface-spec\n([\s\S]*?)\n```/)
    if (!m) { console.error(`警告:${d}/INTERFACE.md 沒有 interface-spec 區塊`); continue }
    try { const s = JSON.parse(m[1]); specs[s.actor || d] = s } catch (e) { console.error(`警告:${d}/INTERFACE.md 的 interface-spec 不是合法 JSON:${e.message}`) }
  }
  // browser 的區域實作(actors/browser/<區域>/INTERFACE.md,例如 devtools):腳本寫 browser + region,改寫後用區域的規範檢查
  const regionsDir = path.join(ACTORS_DIR, 'browser')
  for (const d of fs.readdirSync(regionsDir, { withFileTypes: true })) {
    const f = path.join(regionsDir, d.name, 'INTERFACE.md')
    if (!d.isDirectory() || !fs.existsSync(f)) continue
    const m = fs.readFileSync(f, 'utf8').replace(/\r/g, '').match(/```interface-spec\n([\s\S]*?)\n```/)
    if (!m) { console.error(`警告:browser/${d.name}/INTERFACE.md 沒有 interface-spec 區塊`); continue }
    try { const s = JSON.parse(m[1]); specs[s.actor || d.name] = s } catch (e) { console.error(`警告:browser/${d.name}/INTERFACE.md 的 interface-spec 不是合法 JSON:${e.message}`) }
  }
  return specs
}
// cast.place / move 的語意位置名稱:直接讀 src/live/place.ts 的 PLACES.landscape 表的鍵(mjs 不能 import ts,也不複製名單)
const PLACE_NAMES = (() => {
  const src = fs.readFileSync(path.resolve(HERE, '../src/live/place.ts'), 'utf8')
  const names = parsePlaceNames(src)
  if (!names) console.error('警告:讀不到 src/live/place.ts 的 PLACES 表(格式變了?),語意位置名稱不檢查;請更新 scripts/lib/interfaceLists.mjs 的 parsePlaceNames')
  return names ?? []
})()
const globRe = (p) => new RegExp('^' + p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$')

// ---------- 抓腳本 ----------
if (opt('--fetch')) {
  const dir = path.resolve(opt('--fetch'))
  const api = opt('--api')
  if (!api) { console.error('--fetch 必須明確給 --api(例如 http://127.0.0.1:8190),避免誤連正式機'); process.exit(2) }
  const server = path.resolve(HERE, '../../server')
  const evo = (a) => execFileSync('go', ['run', './cmd/evoleap', '-api', api, ...a], { cwd: server, maxBuffer: 1 << 28 })
  const list = JSON.parse(evo(['script', 'list'])).paths
  const drafts = JSON.parse(evo(['script', 'drafts'])).drafts.map((d) => d.path)
  const put = (p, body) => { const o = path.join(dir, p); fs.mkdirSync(path.dirname(o), { recursive: true }); fs.writeFileSync(o, body) }
  let n = 0
  for (const p of list) { put(p, evo(['script', 'get', '-path', p])); n++ }
  for (const p of drafts) { put(p, evo(['script', 'draft-get', '-path', p])); n++ }
  console.log(`已抓 ${n} 份(已發布 ${list.length}、草稿 ${drafts.length}) → ${dir}`)
  process.exit(0)
}

// ---------- 取得要檢查的檔案 ----------
const walk = (d, o = []) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); f.isDirectory() ? walk(p, o) : o.push(p) } return o }
let files = []
if (opt('--file')) files = [path.resolve(opt('--file'))]
else if (opt('--dir')) files = walk(path.resolve(opt('--dir'))).filter((f) => f.endsWith('.json') && !/\.(voice|mix)\.json$/.test(f))
else { console.error('用法見檔案開頭註解:--fetch / --dir / --file'); process.exit(2) }
const base = opt('--dir') ? path.resolve(opt('--dir')) : path.dirname(files[0])

const specs = loadSpecs()
const viol = []   // { sev, rule, file, where, msg }
const noSpec = {} // actor → 腳本數
const stats = {}  // actor → { scripts:Set, cast, kinds:{}, props:{} }
const finds = []
const find = opt('--find')
const TEACHER = JSON.parse(fs.readFileSync(path.resolve(HERE, '../src/live/teacher.json'), 'utf8'))

for (const f of files) {
  const rel = path.relative(base, f).replaceAll('\\', '/')
  let s
  try { s = JSON.parse(fs.readFileSync(f, 'utf8')) } catch { viol.push({ sev: '違規', rule: 'bad-json', file: rel, where: '', msg: '不是合法 JSON' }); continue }
  if (!s || typeof s.cast !== 'object' || !Array.isArray(s.steps)) continue
  // browser + region 先改寫成實際演員(規則見 src/live/browserRegions.ts),之後照實際演員的規範檢查;region 寫錯算違規;直接寫已併入 browser 的演員(devtools)算違規 merged-actor
  try { s = resolveBrowserScript(s) } catch (e) { viol.push({ sev: '違規', rule: e.message.includes('已經併入 browser') ? 'merged-actor' : 'bad-browser-region', file: rel, where: 'cast', msg: e.message }); continue }
  const cast = s.cast
  // 和 voice.mjs 同一來源的旁白文字集合(台詞不能與旁白同文字)
  const narrationTexts = new Set(s.voice?.speakers ? narrationLines(s, { kids: rel.startsWith('kids/'), teacher: TEACHER }) : [])
  const add = (sev, rule, where, msg, actor) => {
    const sp = actor && specs[actor]
    if (sp?.status === 'pending' && sev === '違規') { sev = '提示'; rule = 'pending-' + rule }
    viol.push({ sev, rule, file: rel, where, msg })
  }
  // 頂層 stage / safeArea(乾淨無縮放的舞台,src/live/flatStage.ts 的 checkFlatSpec)
  if ('stage' in s && s.stage !== 'flat' && s.stage !== 'scaled') add('違規', 'bad-stage', 'stage', `stage 只能寫 "flat" 或 "scaled"`)
  // ai-assistant 一律用乾淨舞台(版位 rail/panel/dock 由舞台配置),不支援縮放舞台
  if (s.stage === 'scaled' && Object.values(cast).some((c) => c.actor === 'ai-assistant')) add('違規', 'ai-assistant-needs-flat', 'stage', 'ai-assistant 不能寫 "stage": "scaled"(它的右側工具列與面板版位由乾淨舞台配置)')
  // 已移除的演員(src/live/aiActors.ts 的 REMOVED_ACTORS):整份腳本任何位置寫到都違規,每一處各報一筆、where 帶位置(cast 代號或 props 內的路徑)
  const walkRemoved = (o, where) => {
    if (!o || typeof o !== 'object') return
    if (!Array.isArray(o) && typeof o.actor === 'string' && Object.hasOwn(REMOVED_ACTORS, o.actor)) add('違規', 'removed-actor', where, REMOVED_ACTORS[o.actor])
    for (const [k, v] of Object.entries(o)) walkRemoved(v, where === 'cast' ? `cast.${k}` : `${where}.${k}`)
  }
  walkRemoved(cast, 'cast')
  if ('safeArea' in s) {
    const a = s.safeArea
    if (s.stage !== 'flat') add('違規', 'safe-area-needs-flat', 'safeArea', 'safeArea 只有 "stage": "flat" 才用得到')
    else if (!a || typeof a !== 'object' || Array.isArray(a)) add('違規', 'bad-safe-area', 'safeArea', 'safeArea 要寫成物件 { maxWidth?, inset?, reserve? }')
    else {
      for (const k of Object.keys(a)) if (k !== 'maxWidth' && k !== 'inset' && k !== 'reserve') add('違規', 'bad-safe-area', `safeArea.${k}`, '不認得的欄位(只有 maxWidth、inset、reserve)')
      if (a.reserve !== undefined) {
        if (!a.reserve || typeof a.reserve !== 'object' || Array.isArray(a.reserve)) add('違規', 'bad-safe-area', 'safeArea.reserve', '要寫成 { tools?: "auto" | "none" }')
        else for (const [k, v] of Object.entries(a.reserve)) if (k !== 'tools' || (v !== 'auto' && v !== 'none')) add('違規', 'bad-safe-area', `safeArea.reserve.${k}`, '只有 tools,值是 "auto" 或 "none"')
      }
      if (a.maxWidth !== undefined && a.maxWidth !== 'none' && !(typeof a.maxWidth === 'number' && a.maxWidth > 0)) add('違規', 'bad-safe-area', 'safeArea.maxWidth', '要是正數(px)或 "none"')
      for (const [k, v] of Object.entries(a.inset ?? {})) if (!['top', 'right', 'bottom', 'left'].includes(k) || typeof v !== 'number' || v < 0) add('違規', 'bad-safe-area', `safeArea.inset.${k}`, '只有 top/right/bottom/left,值是 0 以上的數字(px)')
    }
  }
  // cast.<代號>.tool:右側浮動工具列的按鈕(規則同 src/live/stageToolbar.ts 的 checkToolSpec):物件(一顆)、物件清單(多顆,每顆要 label 與 pane、pane 不重複)、false
  const checkOneTool = (t, where, inList) => {
    if (!t || typeof t !== 'object' || Array.isArray(t)) { add('違規', 'bad-tool', where, '要寫成物件(例如 { "label": "編輯器", "icon": "code" })'); return }
    for (const [k, v] of Object.entries(t)) {
      if (!TOOL_FIELDS.includes(k)) add('違規', 'bad-tool', `${where}.${k}`, `不認得的欄位(只有 ${TOOL_FIELDS.join('、')})`)
      else if (k === 'label' && !(typeof v === 'string' && v.trim())) add('違規', 'bad-tool', `${where}.label`, '要寫文字')
      else if (k === 'icon' && !TOOL_ICON_NAMES.includes(v)) add('違規', 'bad-tool', `${where}.icon`, `要寫 ${TOOL_ICON_NAMES.join('、')} 其中一個`)
      else if (k === 'bar' && typeof v !== 'boolean') add('違規', 'bad-tool', `${where}.bar`, '要寫 true 或 false')
      else if (k === 'pane' && !(typeof v === 'string' && /^[A-Za-z0-9_-]+$/.test(v))) add('違規', 'bad-tool', `${where}.pane`, '要寫演員的分頁/面板代號(英數、底線、連字號)')
      else if (['when', 'show', 'panelShow'].includes(k) && !(typeof v === 'string' && v.trim())) add('違規', 'bad-tool', `${where}.${k}`, '要寫 CSS 選擇器(字串)')
    }
    if (inList && !t.pane) add('違規', 'bad-tool', where, '清單裡每顆按鈕要寫 pane(開關演員的哪個分頁/面板)')
    if (inList && !t.label) add('違規', 'bad-tool', where, '清單裡每顆按鈕要寫 label')
  }
  for (const [id, c] of Object.entries(cast)) {
    if (!('tool' in c) || c.tool === false) continue
    const t = c.tool
    if (Array.isArray(t)) {
      if (!t.length) add('違規', 'bad-tool', `cast.${id}.tool`, 'tool 清單不能是空的(不要按鈕寫 false)')
      const seen = new Set()
      t.forEach((x, i) => {
        checkOneTool(x, `cast.${id}.tool[${i}]`, true)
        if (x && typeof x.pane === 'string') {
          if (seen.has(x.pane)) add('違規', 'bad-tool', `cast.${id}.tool[${i}].pane`, `pane「${x.pane}」重複`)
          seen.add(x.pane)
        }
      })
    } else if (!t || typeof t !== 'object') add('違規', 'bad-tool', `cast.${id}.tool`, 'tool 要寫成物件(一顆按鈕)、物件清單(多顆)或 false(關掉預設按鈕)')
    else checkOneTool(t, `cast.${id}.tool`, false)
  }
  // cast.<代號>.listens:這位演員聽誰的訊號(規則同 src/live/stageBridge.ts 的 checkListens):來源演員代號(字串或字串陣列),要在 cast 裡、不能聽自己
  for (const [id, c] of Object.entries(cast)) {
    if (!('listens' in c)) continue
    const list = typeof c.listens === 'string' ? [c.listens] : c.listens
    if (!Array.isArray(list) || !list.length || !list.every((x) => typeof x === 'string' && x)) { add('違規', 'bad-listens', `cast.${id}.listens`, '要寫來源演員的代號(字串),或代號的字串陣列'); continue }
    for (const from of list) {
      if (from === id) add('違規', 'bad-listens', `cast.${id}.listens`, '不能聽自己')
      else if (!Object.hasOwn(cast, from)) add('違規', 'bad-listens', `cast.${id}.listens`, `「${from}」不在演員表裡`)
    }
  }
  // missing-listens:基底(ads-console)會發 'base:ask'(問的項目),AI 助手要在 cast 寫 listens 才收得到;
  // 兩位都在演員表、卻沒有任何一條 listens 連起來 → AI 助手永遠收不到提示詞,面板會『沒反應』(舞台不報錯,所以這裡提醒)
  {
    const ents = Object.entries(cast)
    const asks = ents.filter(([, c]) => c && c.actor === 'ai-assistant')
    for (const [bid, b] of ents) {
      if (!b || b.actor !== 'ads-console' || !asks.length) continue
      const heard = asks.some(([, a]) => [].concat(a.listens ?? []).includes(bid))
      if (!heard) add('警告', 'missing-listens', `cast.${bid}`, `基底「${bid}」會發 base:ask,但沒有任何 ai-assistant 的 listens 寫 "${bid}"(${asks.map(([i]) => i).join('、')}):AI 面板收不到基底問的提示詞`)
    }
  }
  // 位置寫法(cast.<代號>.place、move 的位置;規則同 src/live/place.ts 的 placeOf):語意名稱、矩形 { x, y, w, h }(可只寫一部分)、{ landscape, portrait } 各寫一種
  const PX = /^-?\d+(\.\d+)?%$/
  const placeBaseWhy = (p) => {
    if (typeof p === 'string') return !PLACE_NAMES.length || PLACE_NAMES.includes(p) ? null : `不認得的位置「${p}」(只認 ${PLACE_NAMES.join('、')};base、panel、rail、dock、overlay 是舞台版位 slot,要寫在 layout.place 的 { "slot": "${p}" })`
    if (!p || typeof p !== 'object' || Array.isArray(p)) return '位置要寫語意名稱、矩形 { x, y, w, h } 或 { landscape, portrait }'
    for (const [k, v] of Object.entries(p)) {
      if (!['x', 'y', 'w', 'h'].includes(k)) return `矩形不認得「${k}」(只有 x、y、w、h)`
      if (k === 'h' && v === null) continue
      if (!((typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && PX.test(v)))) return `${k} 要寫 px 數字或 "50%" 這種百分比`
    }
    return null
  }
  const placeSpecWhy = (p) => {
    if (p && typeof p === 'object' && !Array.isArray(p) && ('landscape' in p || 'portrait' in p)) {
      for (const k of Object.keys(p)) if (k !== 'landscape' && k !== 'portrait') return `{ landscape, portrait } 裡不能混別的欄位「${k}」`
      for (const k of ['landscape', 'portrait']) if (k in p) { const w = placeBaseWhy(p[k]); if (w) return `${k}:${w}` }
      return null
    }
    return placeBaseWhy(p)
  }
  for (const [id, c] of Object.entries(cast)) {
    if (c.place === undefined) continue
    const w = placeSpecWhy(c.place)
    if (w) add('違規', 'bad-place', `cast.${id}.place`, w)
  }
  for (const [id, c] of Object.entries(cast)) {
    const a = c.actor
    const st = (stats[a] ??= { scripts: new Set(), cast: 0, kinds: {}, props: {} })
    st.scripts.add(rel); st.cast++
    const sp = specs[a]
    if (!sp) { (noSpec[a] ??= new Set()).add(rel); continue }
    for (const k of Object.keys(c.props || {})) {
      st.props[k] = (st.props[k] || 0) + 1
      if (find && find === `${a}.${k}`) finds.push(`${rel}  cast.${id}.props.${k}`)
      if (sp.propsOpen) continue
      const status = sp.props?.[k]
      if (!status) add('違規', 'unknown-prop', `cast.${id}.props`, `${a} 沒有 props「${k}」`, a)
      else if (status === 'deprecated') add('警告', 'deprecated-prop', `cast.${id}.props`, `${a} 的 props「${k}」已棄用`, a)
    }
  }
  const ids = Object.keys(cast)
  // layout.place:{ "演員代號:層": { slot | x,y,w,h, z, show } | null }(規則同 src/live/stageLayout.ts 的 checkPlace)
  const PCT = /^-?\d+(\.\d+)?%$/
  const checkPlace = (pl, where) => {
    if (!pl || typeof pl !== 'object' || Array.isArray(pl)) return add('違規', 'bad-layout', where, 'layout.place 要寫成物件,例如 { "ws:player": { "slot": "base", "z": 10 } }')
    for (const [ref, p] of Object.entries(pl)) {
      const w = `${where}.place.${ref}`
      if (!/^[A-Za-z0-9_-]+(:[A-Za-z0-9_-]+)?$/.test(ref)) { add('違規', 'bad-layout', w, '要寫「演員代號」或「演員代號:層」,例如 "pl"、"ws:player"'); continue }
      const [castId] = ref.split(':')
      if (!cast[castId]) add('違規', 'unknown-cast-ref', w, `排位指到不存在的 cast 代號「${castId}」`)
      if (p === null) continue
      if (!p || typeof p !== 'object' || Array.isArray(p)) { add('違規', 'bad-layout', w, '要寫成物件(或 null 回到預設)'); continue }
      for (const [k, x] of Object.entries(p)) {
        if (!['slot', 'x', 'y', 'w', 'h', 'z', 'show'].includes(k)) add('違規', 'unknown-field', w, `不認得「${k}」(只有 slot、x、y、w、h、z、show)`)
        else if (k === 'slot' && !SLOTS.includes(x)) add('違規', 'bad-layout', w, `slot 要寫 ${SLOTS.join('、')} 其中一個`)
        else if (k === 'z' && !(Number.isInteger(x) && Math.abs(x) <= 50)) add('違規', 'bad-layout', w, 'z 要寫 -50 到 50 的整數')
        else if (k === 'show' && typeof x !== 'boolean') add('違規', 'bad-layout', w, 'show 要寫 true 或 false')
        else if (['x', 'y', 'w', 'h'].includes(k) && !((typeof x === 'number' && Number.isFinite(x) && Math.abs(x) <= 5000 && (k === 'x' || k === 'y' || x >= 0)) || (typeof x === 'string' && PCT.test(x) && (k === 'x' || k === 'y' || !x.startsWith('-'))))) add('違規', 'bad-layout', w, `${k} 要寫 px 數字(w、h 不可為負)或 "50%" 這種百分比`)
      }
      const rect = ['x', 'y', 'w', 'h'].filter((k) => p[k] !== undefined)
      if (p.slot !== undefined && rect.length) add('違規', 'bad-layout', w, 'slot 與矩形(x、y、w、h)只能擇一')
      else if (rect.length && rect.length !== 4) add('違規', 'bad-layout', w, '矩形要 x、y、w、h 四個都寫')
    }
  }
  const checkRef = (ref, where) => {
    if (typeof ref === 'object' && ref) ref = ref.target
    if (typeof ref !== 'string') return
    const [id, ...t] = ref.split(':')
    if (!cast[id]) return add('違規', 'unknown-cast-ref', where, `目標「${ref}」指到不存在的 cast 代號「${id}」`)
    const a = cast[id].actor, sp = specs[a]
    const name = t.join(':')
    if (!name || !sp || sp.targetsOpen) return
    if (!(sp.targets || []).some((p) => globRe(p).test(name))) add('違規', 'unknown-target', where, `${a} 沒有目標「${name}」(${ref})`, a)
  }
  // 包覆演員的 inner 動作:device、ipad、phone-frame 包覆 props.actor,player 的基底是 props.base(都是 { actor, props });
  // 被包覆的演員的動作照它自己的規範檢查,它又是包覆演員(device 包 player、player 的基底)就往下檢查
  const wrappedOf = (a, props) => (a === 'player' ? props?.base : ['device', 'ipad', 'phone-frame'].includes(a) ? props : undefined)
  const checkInner = (inner, wrapped, where) => {
    if (!inner || typeof inner !== 'object' || Array.isArray(inner)) return add('違規', 'bad-inner', where, 'inner 要寫成被包覆(或基底)演員的動作(物件)')
    const w = wrapped?.actor, sp = typeof w === 'string' && specs[w]
    if (!sp) return
    const kinds = Object.keys(sp.kinds || {}).filter((k) => k in inner)
    if (!kinds.length) return add('違規', 'unknown-kind', where, `${w} 沒有這個動作(欄位:${Object.keys(inner).filter((k) => !COMMON.has(k)).join('、')})`, w)
    const allowed = new Set([...COMMON, ...(sp.stepFields || []), ...Object.keys(sp.kinds)])
    for (const k of kinds) for (const x of sp.kinds[k].fields || []) allowed.add(x)
    for (const k of Object.keys(inner)) if (!allowed.has(k)) add('違規', 'unknown-field', where, `${w}.${kinds[0]} 沒有欄位「${k}」`, w)
    if (kinds.includes('inner')) checkInner(inner.inner, wrappedOf(w, wrapped.props), `${where}.inner`)
  }
  // 回應步驟(demo[].do[]、互動腳本的 do、場景 initial)可以寫 afterPrev(stageBridge.ts 的 startAt):檢查型別後拿掉,不當成演員欄位
  const takeAfterPrev = (step, where) => {
    if (!('afterPrev' in step)) return
    if (typeof step.afterPrev !== 'boolean') add('違規', 'bad-after-prev', where, 'afterPrev 要寫 true 或 false')
    delete step.afterPrev
  }
  // 互動點(checkpoint 且有 stage / demo / scenes):stage.focus、stage.with 的演員要在 cast、不重複、with 不含 focus;
  // demo 項目與場景 initial 裡的動作(每項 { at, …步驟 })照一般步驟的規則檢查;沒寫 on 的演員動作屬於 stage.focus 的演員,on 只能是 focus 或 stage.with 的演員
  const checkMoment = (st, where) => {
    const sg = st.stage
    let focus = null
    const withIds = []
    if (sg && typeof sg === 'object' && !Array.isArray(sg)) {
      if (typeof sg.focus === 'string') { focus = sg.focus.split(':')[0]; checkRef(sg.focus, `${where}.stage.focus`) }
      if ('with' in sg) {
        const list = sg.with
        if (!Array.isArray(list) || !list.length || !list.every((x) => typeof x === 'string')) add('違規', 'bad-stage-with', `${where}.stage.with`, 'stage.with 要寫演員代號的清單(至少一位)')
        else {
          if (new Set(list).size !== list.length) add('違規', 'bad-stage-with', `${where}.stage.with`, 'stage.with 有重複的演員')
          for (const id of list) {
            if (id === focus) add('違規', 'bad-stage-with', `${where}.stage.with`, `stage.with 不能包含 stage.focus 的演員「${id}」`)
            else if (!cast[id]) add('違規', 'unknown-cast-ref', `${where}.stage.with`, `stage.with 的「${id}」不在 cast`)
            else withIds.push(id)
          }
        }
      }
      if ('operable' in sg) {
        const op = sg.operable
        if (!Array.isArray(op) || !op.length || !op.every((x) => typeof x === 'string')) add('違規', 'bad-stage-operable', `${where}.stage.operable`, 'stage.operable 要寫演員代號的清單(至少一位)')
        else {
          if (new Set(op).size !== op.length) add('違規', 'bad-stage-operable', `${where}.stage.operable`, 'stage.operable 有重複的演員')
          for (const id of op) if (!withIds.includes(id)) add('違規', 'bad-stage-operable', `${where}.stage.operable`, `stage.operable 的「${id}」不在 stage.with 裡(可操作的演員要先用 stage.with 載入)`)
        }
      }
      // 初始排版(src/studio/interactive/scene.ts 的 checkStagePlace):格式同 layout.place、不能寫 null,只能排主角與 stage.with 的演員
      if ('place' in sg) {
        const at = `${where}.stage.place`
        if (sg.split) add('違規', 'bad-stage-place', at, 'stage.place 不能和 stage.split 一起寫')
        if (s.stage === 'scaled') add('違規', 'bad-stage-place', at, 'stage.place 只能用在乾淨舞台("stage": "flat")')
        checkPlace(sg.place, `${where}.stage`)
        const main = st.interact?.cast?.[0] ?? focus
        for (const [ref, p] of Object.entries(sg.place && typeof sg.place === 'object' ? sg.place : {})) {
          const id = ref.split(':')[0]
          if (p === null) add('違規', 'bad-stage-place', `${at}.${ref}`, '要寫成物件(初始排版不用 null)')
          if (cast[id] && id !== main && !withIds.includes(id)) add('違規', 'bad-stage-place', `${at}.${ref}`, `「${id}」要是 stage.focus 的演員或列在 stage.with 裡`)
        }
      }
    }
    const doSteps = (list, w) => {
      for (const [i, raw] of [list ?? []].flat().entries()) {
        if (!raw || typeof raw !== 'object') continue
        const { at: _at, ...x } = raw
        takeAfterPrev(x, `${w}[${i}]`)
        if ('asksOn' in x) continue
        const stageStep = STAGE.some((k) => k in x)
        if (!stageStep && focus) {
          if (x.on === undefined) x.on = focus
          else if (x.on !== focus && !withIds.includes(x.on)) { add('違規', 'bad-demo-on', `${w}[${i}]`, `on「${x.on}」不是 stage.focus「${focus}」也不在 stage.with(${withIds.join('、') || '沒有'})`); continue }
        }
        if (focus) {
          // 靜態層只載入 stage.focus + stage.with 的演員:步驟引用其他演員(排位、show/hide、move、callout/spotlight、on)載入時整份失敗
          const inStage = new Set([focus, ...withIds])
          const refs = []
          if (typeof x.show === 'string') refs.push(x.show)
          if (typeof x.hide === 'string') refs.push(x.hide)
          if (typeof x.move === 'string') refs.push(x.move)
          else if (x.move && typeof x.move === 'object') refs.push(...Object.keys(x.move))
          if (x.layout?.place && typeof x.layout.place === 'object') refs.push(...Object.keys(x.layout.place))
          if (typeof x.callout === 'string') refs.push(x.callout)
          if (typeof x.spotlight === 'string') refs.push(x.spotlight)
          if (stageStep && typeof x.on === 'string') refs.push(x.on)
          for (const ref of refs) {
            const id = String(ref).split(':')[0]
            if (cast[id] && !inStage.has(id)) add('違規', 'demo-actor-outside-stage', `${w}[${i}]`, `步驟引用演員「${id}」,但它不在這個互動點的 stage.focus「${focus}」或 stage.with(${withIds.join('、') || '沒有'});請把「${id}」加到 stage.with,或移除這個引用`)
          }
        }
        checkStep(x, `${w}[${i}]`)
      }
    }
    if (Array.isArray(st.demo)) st.demo.forEach((it, i) => doSteps(it?.do, `${where}.demo[${it?.id ?? i}].do`))
    // 角色配音(voice.speakers):demo[].do 裡的 say 要知道是誰說的(on,沒寫就是 stage.focus)、不能和旁白同文字(和 voice.mjs 同一套規則)
    if (Array.isArray(st.demo)) {
      for (const p of demoSpeakerLines({ voice: s.voice, cast: s.cast, steps: [st] }, narrationTexts).problems) add('違規', 'bad-demo-line', where, p.msg)
    }
    if (Array.isArray(st.scenes)) st.scenes.forEach((sc, i) => doSteps(sc?.initial, `${where}.scenes[${sc?.id ?? i}].initial`))
  }
  const checkStep = (st, where) => {
    if (!st || typeof st !== 'object') return
    if (st.focus) checkRef(st.focus, where + '.focus')
    if (typeof st.callout === 'string') checkRef(st.callout, where + '.callout')
    if (st.on && !cast[st.on]) add('違規', 'unknown-cast-ref', where, `on「${st.on}」不在 cast`)
    const stageKind = STAGE.find((k) => k in st)
    const cand = (stageKind === 'show' || stageKind === 'hide' ? [st[stageKind]] : st.on ? [st.on] : ids).filter((i) => cast[i])
    const withKind = (i) => (specs[cast[i].actor]?.kinds ? Object.keys(specs[cast[i].actor].kinds).filter((k) => k in st) : [])
    const known = cand.filter((i) => withKind(i).length)
    if (stageKind === 'show' || stageKind === 'hide') {
      if (typeof st[stageKind] !== 'string' || !cast[st[stageKind]]) add('違規', 'unknown-cast-ref', where, `${stageKind} 指到不存在的 cast 代號「${String(st[stageKind])}」`)
    }
    if (stageKind === 'move') {
      const mv = st.move
      let list = []
      if (typeof mv === 'string') { if (st.to == null) add('違規', 'bad-move', where, 'move 只寫一位演員時要有 "to"'); else list = [[mv, st.to]] }
      else if (!mv || typeof mv !== 'object' || Array.isArray(mv)) add('違規', 'bad-move', where, 'move 要寫演員代號,或 { 演員代號: 位置 }')
      else if (st.to != null) add('違規', 'bad-move', where, 'move 一次移動好幾位演員時,位置寫在各自的演員後面,不用 "to"')
      else if (!Object.keys(mv).length) add('違規', 'bad-move', where, 'move 至少要有一位演員')
      else list = Object.entries(mv)
      for (const [who, to] of list) {
        if (!cast[who]) add('違規', 'unknown-cast-ref', where, `move 指到不存在的 cast 代號「${who}」`)
        const w = placeSpecWhy(to)
        if (w) add('違規', 'bad-place', `${where}.move.${who}`, w)
      }
    }
    if (stageKind === 'spotlight') {
      const sp = st.spotlight
      if (sp !== null && (typeof sp !== 'string' || !sp.trim())) add('違規', 'bad-spotlight', where, 'spotlight 要寫「演員代號:目標」,或 null(收起)')
      else if (typeof sp === 'string') checkRef(sp.trim(), where + '.spotlight')
    }
    if (stageKind === 'layout') {
      const ly = st.layout
      if (!ly || typeof ly !== 'object' || Array.isArray(ly)) add('違規', 'bad-layout', where, 'layout 要寫成物件,例如 { "rail": false } 或 { "inset": { "bottom": 120 } }')
      else for (const [k, v] of Object.entries(ly)) {
        if (!['rail', 'toolbar', 'inset', 'ms', 'place', 'beside', 'yield'].includes(k)) add('違規', 'unknown-field', where, `layout 不認得「${k}」(只有 rail、toolbar、inset、ms、place、beside、yield)`)
        else if (k === 'beside' && typeof v !== 'boolean') add('違規', 'bad-layout', where, 'layout.beside 要寫 true 或 false')
        else if (k === 'yield' && typeof v !== 'boolean') add('違規', 'bad-layout', where, 'layout.yield 要寫 true(浮動工具退避)或 false(還原)')
        else if (k === 'rail' && typeof v !== 'boolean') add('違規', 'bad-layout', where, 'layout.rail 要寫 true 或 false')
        else if (k === 'toolbar' && typeof v !== 'boolean' && v !== 'used') add('違規', 'bad-layout', where, 'layout.toolbar 要寫 true、false 或 "used"')
        else if (k === 'ms' && !(typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 5000)) add('違規', 'bad-layout', where, 'layout.ms 要寫 0 到 5000 的毫秒數')
        else if (k === 'place') checkPlace(v, where)
        else if (k === 'inset') {
          if (!v || typeof v !== 'object' || Array.isArray(v)) add('違規', 'bad-layout', where, 'layout.inset 要寫成物件,例如 { "bottom": 120 }(top、right、bottom、left,px)')
          else for (const [side, n] of Object.entries(v)) {
            if (!['top', 'right', 'bottom', 'left'].includes(side)) add('違規', 'unknown-field', where, `layout.inset 不認得「${side}」(只有 top、right、bottom、left)`)
            else if (!(typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 2000)) add('違規', 'bad-layout', where, `layout.inset.${side} 要寫 0 到 2000 的數字(px)`)
          }
        }
      }
    }
    if (stageKind && !(stageKind === 'show' || stageKind === 'hide')) {
      const allowed = new Set([...COMMON, ...STAGE_FIELDS[stageKind], stageKind])
      if (stageKind === 'checkpoint' && Array.isArray(st.scenes)) {
        for (const sc of st.scenes) if (sc && sc.initial === undefined) add('警告', 'scene-no-initial', `${where}.scenes[${sc.id}]`, '場景沒有寫 initial(開場);每個場景都該定義開場(`[]` 表示確認不用額外動作)')
        for (const sc of st.scenes) if (sc && sc.interact === true && sc.trigger === undefined) add('警告', 'scene-no-trigger', `${where}.scenes[${sc.id}]`, '互動場景沒有寫 trigger(觸發互動的按鈕);沒寫時任何互動按鈕都會讓旁白接著播(`[]` 表示沒有按鈕會觸發)')
      }
      if (stageKind === 'checkpoint') {
        (st.options || []).forEach((o, j) => (o.steps || []).forEach((x, k) => checkStep(x, `${where}.options[${j}].steps[${k}]`)))
        checkMoment(st, where)
      }
      return
    }
    // 沒有規範的演員全略過;有規範的演員:找出這步屬於誰
    const owners = known
    if (owners.length > 1) return add('違規', 'ambiguous-kind', where, `${owners.map((i) => cast[i].actor).join('、')} 都會這個動作,需要 on`)
    if (!owners.length) {
      const anyNoSpec = cand.some((i) => !specs[cast[i].actor])
      if (stageKind || anyNoSpec) return
      const extra = Object.keys(st).filter((k) => !COMMON.has(k))
      return add('違規', 'unknown-kind', where, `沒有演員會這個動作(欄位:${extra.join('、')})`)
    }
    const id = owners[0], a = cast[id].actor, sp = specs[a]
    const kinds = withKind(id)
    const stt = stats[a]
    for (const k of kinds) {
      stt.kinds[k] = (stt.kinds[k] || 0) + 1
      if (find && (find === `${a}.${k}`)) finds.push(`${rel}  ${where}`)
      if (sp.kinds[k]?.status === 'deprecated') add('警告', 'deprecated-kind', where, `${a} 的動作「${k}」已棄用${sp.kinds[k].use ? `,改用 ${sp.kinds[k].use}` : ''}`, a)
    }
    const allowed = new Set([...COMMON, ...STAGE, ...(sp.stepFields || []), ...Object.keys(sp.kinds)])
    for (const k of kinds) for (const x of sp.kinds[k].fields || []) allowed.add(x)
    for (const k of Object.keys(st)) {
      if (!allowed.has(k)) add('違規', 'unknown-field', where, `${a}.${kinds[0]} 沒有欄位「${k}」`, a)
    }
    if (kinds.includes('inner')) checkInner(st.inner, wrappedOf(a, cast[id].props), `${where}.inner`)
  }
  s.steps.forEach((st, i) => checkStep(st, `steps[${i}]`))
  // 互動腳本的巢狀步驟:interact / demo 的 do 陣列(結構以實際腳本為準,找不到就略過)
  const nested = (o, p, depth) => {
    if (!o || typeof o !== 'object' || depth > 6) return
    if (Array.isArray(o)) return o.forEach((x, i) => nested(x, `${p}[${i}]`, depth + 1))
    if (!Array.isArray(o) && Array.isArray(o.scenes) && o.scenes.every((x) => x && typeof x === 'object' && 'from' in x && 'to' in x)) {
      for (const sc of o.scenes) if (sc.initial === undefined) add('警告', 'scene-no-initial', `${p}.scenes[${sc.id}]`, '場景沒有寫 initial(開場);每個場景都該定義開場(`[]` 表示確認不用額外動作)')
      for (const sc of o.scenes) if (sc.interact === true && sc.trigger === undefined) add('警告', 'scene-no-trigger', `${p}.scenes[${sc.id}]`, '互動場景沒有寫 trigger(觸發互動的按鈕);沒寫時任何互動按鈕都會讓旁白接著播(`[]` 表示沒有按鈕會觸發)')
    }
    for (const [k, v] of Object.entries(o)) {
      if ((k === 'do' || k === 'initial') && Array.isArray(v)) v.forEach((x, i) => {
        const step = x && typeof x === 'object' ? { ...x } : x
        if (step) takeAfterPrev(step, `${p}.${k}[${i}]`)
        checkStep(step, `${p}.${k}[${i}]`)
      })
      else if (k !== 'cast' && k !== 'steps' && k !== 'props') nested(v, `${p}.${k}`, depth + 1)
    }
  }
  for (const id of Object.keys(s.voice?.speakers || {})) if (!cast[id]) add('違規', 'bad-speaker', `voice.speakers.${id}`, `角色配音的演員「${id}」不在 cast`)
  for (const k of Object.keys(s)) if (!['cast', 'steps', 'title', 'lesson'].includes(k)) nested(s[k], k, 0)
}

// ---------- 輸出 ----------
if (flag('--stats')) {
  console.log('演員 | 腳本數 | cast 項數 | 規範')
  for (const [a, st] of Object.entries(stats).sort((x, y) => y[1].scripts.size - x[1].scripts.size))
    console.log(`${a.padEnd(18)} ${String(st.scripts.size).padStart(4)} ${String(st.cast).padStart(4)}  ${specs[a] ? '有' : '無'}`)
}
if (find) { console.log(`--find ${find}:${finds.length} 處`); finds.slice(0, 200).forEach((x) => console.log('  ' + x)) }
const limit = Number(opt('--limit') || 20)
const bad = viol.filter((v) => v.sev === '違規')
const warn = viol.filter((v) => v.sev === '警告')
const hint = viol.filter((v) => v.sev === '提示')
const byRule = {}
for (const v of viol) byRule[`${v.sev}/${v.rule}`] = (byRule[`${v.sev}/${v.rule}`] || 0) + 1
// --json:只輸出機器可讀結果(給 migrate-ai-float 等工具用,不看文字格式)
if (args.includes('--json')) {
  console.log(JSON.stringify({ files: files.length, violations: bad, warnings: warn, hints: hint.length }))
  process.exit(bad.length ? 1 : 0)
}
console.log(`\n檢查 ${files.length} 份腳本;有規範的演員 ${Object.keys(specs).length} 個(${Object.keys(specs).join('、')})`)
console.log(`違規 ${bad.length}、警告 ${warn.length}、提示 ${hint.length}`)
console.log('依規則:', JSON.stringify(byRule))
console.log('沒有規範的演員(腳本數):', Object.entries(noSpec).map(([a, s]) => `${a}:${s.size}`).join(' '))
for (const v of [...bad, ...warn].slice(0, limit)) console.log(`[${v.sev}/${v.rule}] ${v.file} ${v.where} ${v.msg}`)
if (bad.length > limit) console.log(`…另有 ${bad.length - limit} 筆違規(--limit 調整)`)
process.exit(bad.length ? 1 : 0)
