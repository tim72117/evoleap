#!/usr/bin/env node
// 只讀:時間軸探針 + 事件表。不開瀏覽器、不起伺服器;用 rolldown 即時打包真正的 planDemo / sceneScreen / workShare / yield 函式(scripts/lib/probeEntry.ts)。
//   node scripts/probe-script.mjs <腳本.json> --ms <全域ms | kN+local> [--width 390] [--step N]
//   node scripts/probe-script.mjs <腳本.json> --table [--from 16000] [--to 29000] [--item k5]   (ms 同 --ms 的格式;--item 限定某一項)
// 限制:旁白長度用字數估(800+字數×190,沒有語音檔);面板動作長度用 step.ms 或 300;面板左緣/寬度手機以 12px 間隙估;不跑 DOM。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { rolldown } from 'rolldown'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const argv = process.argv.slice(2)
const flag = (n) => { const i = argv.indexOf(n); return i < 0 ? undefined : argv[i + 1] }
const die = (m) => { console.error(`probe-script:${m}`); process.exit(1) }
const file = argv.find((a, i) => !a.startsWith('--') && !['--ms', '--width', '--step', '--from', '--to', '--item'].includes(argv[i - 1]))
if (!file) die('用法:probe-script.mjs <腳本.json> --ms <全域ms|kN+local> [--width 390] [--table]')
let script
try { script = JSON.parse(fs.readFileSync(file, 'utf8')) } catch (e) { die(`讀不到或不是 JSON:${file}(${e.message})`) }

// 即時打包真函式(.css 當空模組)
const bundle = await rolldown({
  input: path.join(HERE, 'lib/probeEntry.ts'),
  logLevel: 'silent',
  plugins: [{ name: 'css-stub', resolveId: (id) => (id.endsWith('.css') ? '\0css-stub' : null), load: (id) => (id === '\0css-stub' ? { code: 'export default {}', moduleType: 'js' } : null) }],
})
const out = await bundle.generate({ format: 'esm' })
const code = out.output[0].code
const L = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)

const stepIdx = flag('--step') !== undefined ? Number(flag('--step')) : script.steps?.findIndex((s) => Array.isArray(s.demo))
const st = script.steps?.[stepIdx]
if (!st || !Array.isArray(st.demo)) die('腳本裡找不到 demo 步驟(用 --step N 指定)')
const captionMs = (t) => 800 + t.length * 190
for (const m of ['warn', 'info']) { const orig = console[m]; console[m] = (...a) => { if (!/沒有寫 entry/.test(String(a[0]))) orig(...a) } }
try { L.checkDemo(st.demo, 'probe') } catch (e) { die(`demo 檢查失敗:${e.message}`) }
const plan = L.planDemo(st.demo, captionMs)
if (st.scenes) plan.scenes = L.planScenes(plan, L.checkScenes(st.scenes, st.demo, 'probe'))
const ids = st.demo.map((x) => x.id)
const parseMs = (s) => {
  const m = /^([A-Za-z0-9_-]+)\+(-?\d+)$/.exec(s ?? '')
  if (m) {
    const i = ids.indexOf(m[1])
    if (i < 0) die(`找不到項目 ${m[1]}(有:${ids.join(', ')})`)
    return plan.starts[i] + Number(m[2])
  }
  if (/^\d+$/.test(s ?? '')) return Number(s)
  die(`--ms 要是全域毫秒或 kN+local(例 k6+3500),收到「${s}」`)
}
const where = (ms) => { const { index, offsetMs } = (() => { for (let i = 0; i < ids.length; i++) if (ms < plan.starts[i] + plan.lengths[i]) return { index: i, offsetMs: ms - plan.starts[i] }; return { index: ids.length - 1, offsetMs: ms - plan.starts[ids.length - 1] } })(); return { id: ids[index], local: offsetMs, index } }
const castOf = (on) => script.cast?.[on]?.actor
const isPanel = (on) => L.isAiActor(castOf(on))
const kindOf = (s) => Object.keys(s).find((k) => !['on', 'ms', 'at', 'replay', 'roster', 'who', 'point', 'afterPrev'].includes(k)) ?? '?'

if (argv.includes('--table')) {
  const from = flag('--from') !== undefined ? parseMs(flag('--from')) : 0
  const to = flag('--to') !== undefined ? parseMs(flag('--to')) : Infinity
  const only = flag('--item')
  const rows = []
  st.demo.forEach((item, i) => {
    if (only && item.id !== only) return
    for (const a of L.actionsOf(item)) rows.push({ g: plan.starts[i] + a.at, id: item.id, at: a.at, s: a.step })
  })
  rows.sort((a, b) => a.g - b.g)
  console.log('全域ms\t步驟+local\t演員\t動作\t面板/基底\t主動/被動')
  for (const r of rows) {
    if (r.g < from || r.g > to) continue
    const s = r.s, kind = kindOf(s)
    const stage = 'layout' in s || 'spotlight' in s
    const panel = !stage && isPanel(s.on)
    const attn = stage ? '-' : !L.isPanelAttention(panel, kind, s) ? '被動' : L.isPanelSoft(panel, kind) ? '只退淡化' : '主動'
    let detail = kind
    if (kind === 'ai') detail = `ai.${Object.keys(s.ai).join('+')}`
    if ('layout' in s && s.layout.yield !== undefined) detail = `layout.yield=${JSON.stringify(s.layout.yield)}`
    else if ('layout' in s) detail = 'layout'
    console.log(`${r.g}\t${r.id}+${r.at}\t${stage ? '舞台' : (s.on ?? '?')}\t${detail}\t${stage ? '舞台' : panel ? '面板' : '基底'}\t${attn}`)
  }
  process.exit(0)
}

const ms = parseMs(flag('--ms'))
const width = Number(flag('--width') ?? 1280)
const w = where(ms)
const r = L.sceneScreen(plan, ms)
const steps = r.steps
// 開頭連續 ms:1 的是瞬間重播(做完了);其餘是正在演的一組,local = from 超出重播數的部分
let inst = 0
while (inst < steps.length && steps[inst].ms === 1) inst++
const lead = Math.max(0, r.from - inst)
const cats = []
const ys = []
let state = L.YIELD_OFF
steps.forEach((s, i) => {
  const instant = i < inst
  const age = instant ? Infinity : lead
  if ('layout' in s || 'spotlight' in s) {
    if ('layout' in s && s.layout.yield !== undefined) { state = L.yieldStep(state, s.layout.yield); ys.push({ start: Math.max(-1e9, -age), on: state.on, fade: state.fade }) }
    return
  }
  const kind = kindOf(s)
  const panel = isPanel(s.on)
  cats.push({ i, on: s.on, kind, panel, local: instant ? 1e6 : lead, dur: s.ms && s.ms > 1 ? s.ms : 300, attn: L.isPanelAttention(panel, kind, s), soft: L.isPanelSoft(panel, kind) })
})
const work = L.workShare(cats), fwork = L.fadeShare(cats)
const flagP = L.yieldProgress(ys, 0), flagF = L.yieldProgress(ys, 0, false, 'fade')
const mv = L.effectiveYield(flagP, work), fd = L.effectiveYield(flagF, fwork)
const tier = L.yieldTier(width, L.FLAT.narrowPx, L.FLAT.widePx)
const look = L.yieldLook(tier, mv, fd)
const gap = L.PANEL_EXT_GAP
const shift = L.yieldShiftPx(tier, mv, tier === 'phone' ? gap : 0, tier === 'phone' ? width - 2 * gap : width * 0.4, width)
const active = cats.filter((c) => c.attn)
const lastNp = active[active.length - 1]
console.log(`ms=${ms} → ${w.id}+${w.local}  scene=${r.key}  steps=${steps.length}(重播 ${inst}, 演出中 ${steps.length - inst}, local=${lead})`)
console.log('尾端事件:' + steps.slice(-4).map((s) => `${s.on ?? '舞台'}:${'layout' in s ? 'layout' + (s.layout.yield !== undefined ? '.yield=' + JSON.stringify(s.layout.yield) : '') : kindOf(s)}`).join(' | '))
console.log(`目前:${lastNp ? (lastNp.panel ? '面板演(主動)' : '基底演') : '無動作'}(最近一個計入的動作 ${lastNp ? `${lastNp.on}.${lastNp.kind}` : '-'}) workShare(位移)=${work.toFixed(3)} fadeShare(淡化)=${fwork.toFixed(3)}`)
console.log(`退避旗標=${flagP.toFixed(3)} 淡化旗標=${flagF.toFixed(3)} → 有效move=${mv.toFixed(3)} 有效fade=${fd.toFixed(3)}`)
console.log(`寬度 ${width} → ${tier === 'phone' ? '手機' : tier === 'tablet' ? '平板' : '桌機'}:位移 ${shift.toFixed(1)}px(${tier === 'phone' ? '面板左緣估 12px' : '面板寬估 40%'})、不透明度 ${look.opacity.toFixed(3)}`)
