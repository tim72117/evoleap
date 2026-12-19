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

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ACTORS_DIR = path.resolve(HERE, '../src/live/actors')
const COMMON = new Set(['narration', 'chapter', 'lessonStep', 'ms', 'pause', 'selectable', 'focus', 'on', 'foreground', 'shot', 'transition'])
const STAGE = ['card', 'callout', 'show', 'hide', 'move', 'checkpoint', 'wait', 'parts']
const STAGE_FIELDS = { card: ['eyebrow', 'sub', 'fx'], callout: ['text'], show: [], hide: [], move: ['to'], checkpoint: ['body', 'options'], wait: [], parts: ['set'] }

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
  return specs
}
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

for (const f of files) {
  const rel = path.relative(base, f).replaceAll('\\', '/')
  let s
  try { s = JSON.parse(fs.readFileSync(f, 'utf8')) } catch { viol.push({ sev: '違規', rule: 'bad-json', file: rel, where: '', msg: '不是合法 JSON' }); continue }
  if (!s || typeof s.cast !== 'object' || !Array.isArray(s.steps)) continue
  // browser + region 先改寫成實際演員(規則見 src/live/browserRegions.ts),之後照實際演員的規範檢查;region 寫錯算違規
  try { s = resolveBrowserScript(s) } catch (e) { viol.push({ sev: '違規', rule: 'bad-browser-region', file: rel, where: 'cast', msg: e.message }); continue }
  const cast = s.cast
  const add = (sev, rule, where, msg, actor) => {
    const sp = actor && specs[actor]
    if (sp?.status === 'pending' && sev === '違規') { sev = '提示'; rule = 'pending-' + rule }
    viol.push({ sev, rule, file: rel, where, msg })
  }
  // 頂層 stage / safeArea(乾淨無縮放的舞台,src/live/flatStage.ts 的 checkFlatSpec)
  if ('stage' in s && s.stage !== 'flat' && s.stage !== 'scaled') add('違規', 'bad-stage', 'stage', `stage 只能寫 "flat" 或 "scaled"`)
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
  const checkStep = (st, where) => {
    if (!st || typeof st !== 'object') return
    if (st.focus) checkRef(st.focus, where + '.focus')
    if (typeof st.callout === 'string') checkRef(st.callout, where + '.callout')
    if (st.on && !cast[st.on]) add('違規', 'unknown-cast-ref', where, `on「${st.on}」不在 cast`)
    const stageKind = STAGE.find((k) => k in st)
    const cand = (stageKind === 'show' || stageKind === 'hide' ? [st[stageKind]] : st.on ? [st.on] : ids).filter((i) => cast[i])
    const withKind = (i) => (specs[cast[i].actor]?.kinds ? Object.keys(specs[cast[i].actor].kinds).filter((k) => k in st) : [])
    const known = cand.filter((i) => withKind(i).length)
    if (stageKind && !(stageKind === 'show' || stageKind === 'hide')) {
      const allowed = new Set([...COMMON, ...STAGE_FIELDS[stageKind], stageKind])
      if (stageKind === 'checkpoint' && Array.isArray(st.scenes)) {
        for (const sc of st.scenes) if (sc && sc.initial === undefined) add('警告', 'scene-no-initial', `${where}.scenes[${sc.id}]`, '場景沒有寫 initial(開場);每個場景都該定義開場(`[]` 表示確認不用額外動作)')
        for (const sc of st.scenes) if (sc && sc.interact === true && sc.trigger === undefined) add('警告', 'scene-no-trigger', `${where}.scenes[${sc.id}]`, '互動場景沒有寫 trigger(觸發互動的按鈕);沒寫時任何互動按鈕都會讓旁白接著播(`[]` 表示沒有按鈕會觸發)')
      }
      if (stageKind === 'checkpoint') (st.options || []).forEach((o, j) => (o.steps || []).forEach((x, k) => checkStep(x, `${where}.options[${j}].steps[${k}]`)))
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
      if ((k === 'do' || k === 'initial') && Array.isArray(v)) v.forEach((x, i) => checkStep(x, `${p}.${k}[${i}]`))
      else if (k !== 'cast' && k !== 'steps' && k !== 'props') nested(v, `${p}.${k}`, depth + 1)
    }
  }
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
console.log(`\n檢查 ${files.length} 份腳本;有規範的演員 ${Object.keys(specs).length} 個(${Object.keys(specs).join('、')})`)
console.log(`違規 ${bad.length}、警告 ${warn.length}、提示 ${hint.length}`)
console.log('依規則:', JSON.stringify(byRule))
console.log('沒有規範的演員(腳本數):', Object.entries(noSpec).map(([a, s]) => `${a}:${s.size}`).join(' '))
for (const v of [...bad, ...warn].slice(0, limit)) console.log(`[${v.sev}/${v.rule}] ${v.file} ${v.where} ${v.msg}`)
if (bad.length > limit) console.log(`…另有 ${bad.length - limit} 筆違規(--limit 調整)`)
process.exit(bad.length ? 1 : 0)
