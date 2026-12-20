#!/usr/bin/env node
// 把用舊 ai-float(與舊 devtools)演員寫的課程腳本 JSON 轉成新舞台寫法。只讀 --in、只寫 --out(與 --report),不呼叫 API、不推送。
//   node web/scripts/migrate-ai-float.mjs --in <檔案或資料夾> --out <輸出資料夾> [--report <報告檔(.md 或 .json)>]
// 能完整轉才輸出;遇到缺口整份拒絕(不產生半成品),原因列在報告。規則與限制見 scripts/lib/migrateAiFloat.mjs。
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { migrateScript, loadActorNames, assertSafePaths } from './lib/migrateAiFloat.mjs'

const args = process.argv.slice(2)
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined }
const input = opt('--in'), out = opt('--out'), reportPath = opt('--report')
if (!input || !out) { console.error('用法:node web/scripts/migrate-ai-float.mjs --in <檔案或資料夾> --out <輸出資料夾> [--report <報告檔>]'); process.exit(2) }

try { assertSafePaths(input, out) } catch (e) { console.error(e.message); process.exit(2) }

const walk = (d, o = []) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); f.isDirectory() ? walk(p, o) : o.push(p) } return o }
const inAbs = path.resolve(input), outAbs = path.resolve(out)
const isDir = fs.statSync(inAbs).isDirectory()
const files = (isDir ? walk(inAbs) : [inAbs]).filter((f) => f.endsWith('.json') && !/\.(voice|mix)\.json$/.test(f))
const rel = (f) => (isDir ? path.relative(inAbs, f) : path.basename(f)).replaceAll('\\', '/')
const actorNames = loadActorNames()

const results = []
for (const f of files) {
  let s
  try { s = JSON.parse(fs.readFileSync(f, 'utf8')) } catch { results.push({ file: rel(f), status: 'skipped', gaps: [], notes: [], stats: {}, reason: '不是合法 JSON' }); continue }
  const r = migrateScript(s, { actorNames })
  results.push({ file: rel(f), ...r })
}

// 轉完整批先跑一次介面檢查(--json,讀機器可讀結果,含 demo-actor-outside-stage 等規則):有違規就當缺口、不輸出
const migratedNow = results.filter((r) => r.status === 'migrated')
if (migratedNow.length) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'migrate-check-'))
  try {
    for (const r of migratedNow) { const o = path.join(tmp, r.file); fs.mkdirSync(path.dirname(o), { recursive: true }); fs.writeFileSync(o, JSON.stringify(r.script)) }
    const c = spawnSync(process.execPath, [fileURLToPath(new URL('./check-script-interface.mjs', import.meta.url)), '--dir', tmp, '--json', '--limit', '100000'], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
    let parsed
    try { parsed = JSON.parse((c.stdout || '').trim().split('\n').pop() || '') } catch { parsed = null }
    // 檢查器沒給機器可讀結果(壞掉/崩潰)一律當整批沒過,不放行
    if (!parsed) for (const r of migratedNow) { r.status = 'rejected'; r.gaps.push({ code: 'interface-check', where: 'output', msg: `介面檢查沒有輸出可讀結果:${(c.stderr || '').split('\n')[0] || '未知原因'}` }) }
    else for (const v of parsed.violations) {
      const r = migratedNow.find((x) => x.file === v.file)
      if (!r) continue
      if (r.status !== 'rejected') { r.status = 'rejected' }
      r.gaps.push({ code: 'interface-check', where: v.where || 'output', msg: `[${v.rule}] ${v.msg}` })
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
}
for (const r of results) {
  if (r.status === 'migrated') {
    const o = path.join(outAbs, r.file)
    fs.mkdirSync(path.dirname(o), { recursive: true })
    fs.writeFileSync(o, JSON.stringify(r.script, null, 2) + '\n')
  }
  r.script = undefined
}

const by = (st) => results.filter((r) => r.status === st)
const migrated = by('migrated'), rejected = by('rejected'), already = by('already-new')
const gapDist = {}
for (const r of rejected) for (const c of new Set(r.gaps.map((g) => g.code))) (gapDist[c] ??= []).push(r.file)

function markdown() {
  const L = []
  L.push('# ai-float 腳本遷移報告', '')
  L.push(`輸入:${inAbs}(${files.length} 份);輸出:${outAbs}`, '')
  L.push(`- 轉換成功:${migrated.length}`, `- 拒絕:${rejected.length}`, `- 已是新寫法 / 不相關:${already.length}`, '')
  if (rejected.length) {
    L.push('## 拒絕原因分布(各缺口幾份)', '', '| 缺口 | 份數 | 腳本 |', '|---|---|---|')
    for (const [c, fl] of Object.entries(gapDist).sort((a, b) => b[1].length - a[1].length)) L.push(`| ${c} | ${fl.length} | ${fl.join('、')} |`)
    L.push('')
  }
  L.push('## 總表', '', '| 腳本 | 結果 | 說明 |', '|---|---|---|')
  for (const r of results) {
    const why = r.status === 'rejected' ? [...new Set(r.gaps.map((g) => g.code))].join('、') : r.status === 'already-new' ? '已是新寫法' : r.status === 'migrated' ? `cast:基底${r.stats.castCreated.base}/AI${r.stats.castCreated.ai}/工具${r.stats.castCreated.tools}/浮動分頁${r.stats.castCreated.floatPanes};需確認 ${r.notes.length} 處` : r.reason ?? ''
    L.push(`| ${r.file} | ${{ migrated: '成功', rejected: '拒絕', 'already-new': '已是新寫法', skipped: '略過' }[r.status]} | ${why} |`)
  }
  L.push('', '## 細節', '')
  for (const r of results.filter((x) => x.status === 'migrated' || x.status === 'rejected')) {
    L.push(`### ${r.file}(${r.status === 'migrated' ? '成功' : '拒絕'})`, '')
    if (r.status === 'migrated') {
      const s = r.stats
      L.push(`- ai-float cast ${s.aiFloatCasts} 個 → 基底 ${s.castCreated.base}、AI 助手 ${s.castCreated.ai}、工具 ${s.castCreated.tools}、浮動分頁 ${s.castCreated.floatPanes};listens ${s.listens};devtools→browser ${s.devtoolsToBrowser}`)
      L.push(`- 動作:base ${s.actions.base}、tool ${s.actions.tool}(補 layout ${s.actions.toolLayout})、toolOpen/Close/Dock/Float ${s.actions.toolOpenClose}、AI 類 ${s.actions.ai}、第一個 layout ${s.actions.layoutAdded};目標改寫 ${s.targets};result 項目 ${s.results};stage ${s.stages}`)
    }
    for (const g of r.gaps) L.push(`- 缺口 \`${g.code}\` @ ${g.where}:${g.msg}`)
    for (const n of r.notes) L.push(`- 需人工確認 @ ${n.where}:${n.msg}`)
    L.push('')
  }
  return L.join('\n')
}
if (reportPath) {
  fs.mkdirSync(path.dirname(path.resolve(reportPath)), { recursive: true })
  fs.writeFileSync(reportPath, reportPath.endsWith('.json') ? JSON.stringify({ results, gapDist }, null, 2) : markdown())
}
console.log(`共 ${files.length} 份:成功 ${migrated.length}、拒絕 ${rejected.length}、已是新寫法/不相關 ${already.length}${reportPath ? `;報告 ${reportPath}` : ''}`)
for (const [c, fl] of Object.entries(gapDist).sort((a, b) => b[1].length - a[1].length)) console.log(`  ${c}: ${fl.length}`)
