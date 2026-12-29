#!/usr/bin/env node
// 產生 Go 腳本檢查(server/internal/scriptcheck)用的介面規範:把各演員 INTERFACE.md 的 interface-spec 區塊
// 與檢查共用的常數(已移除演員、browser 區域、舞台步驟欄位…)彙整成一份 JSON,go:embed 進伺服器(Docker 映像不一定有 web/)。
//
//   node web/scripts/gen-interface-spec.mjs            寫入 server/internal/scriptcheck/ifacespec/spec.json
//   node web/scripts/gen-interface-spec.mjs --check    只比對:已提交的 spec.json 與重新產生的是否完全一致(不一致結束碼 1)
//   node web/scripts/gen-interface-spec.mjs --stdout   印到標準輸出(Go 的一致性測試用)
// 改了任何演員的 INTERFACE.md(interface-spec 區塊)或 lib/interfaceSpec.mjs、browserRegions.mjs 的常數後,要重跑一次並一起提交。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { BROWSER_REGIONS, MERGED_INTO_BROWSER } from './lib/browserRegions.mjs'
import { COMMON, STAGE, STAGE_FIELDS, STAGE_PRESENCE, STAGE_OPEN_FIELDS, LAYOUT_KEYS, REMOVED_ACTORS, WRAPPERS, PROP_ENUMS, loadSpecs, loadActorNames } from './lib/interfaceSpec.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const OUT = path.resolve(HERE, '../../server/internal/scriptcheck/ifacespec/spec.json')

export function buildSpec() {
  const { specs, warnings } = loadSpecs()
  if (warnings.length) throw new Error(warnings.join('\n'))
  const sorted = Object.fromEntries(Object.keys(specs).sort().map((k) => [k, specs[k]]))
  return {
    _generated: '由 web/scripts/gen-interface-spec.mjs 產生,不要手改;改演員的 INTERFACE.md 後重跑(node web/scripts/gen-interface-spec.mjs)',
    knownActors: loadActorNames(),
    removedActors: REMOVED_ACTORS,
    browserRegions: BROWSER_REGIONS,
    mergedIntoBrowser: MERGED_INTO_BROWSER,
    wrappers: WRAPPERS,
    propEnums: PROP_ENUMS,
    common: COMMON,
    stage: STAGE,
    stageFields: STAGE_FIELDS,
    stagePresence: STAGE_PRESENCE,
    stageOpenFields: STAGE_OPEN_FIELDS,
    layoutKeys: LAYOUT_KEYS,
    specs: sorted,
  }
}
export const render = () => JSON.stringify(buildSpec(), null, 1) + '\n'

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const text = render()
  if (process.argv.includes('--stdout')) process.stdout.write(text)
  else if (process.argv.includes('--check')) {
    const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : ''
    if (cur !== text) { console.error('spec.json 過期:請執行 node web/scripts/gen-interface-spec.mjs 重新產生並提交'); process.exit(1) }
    console.log('spec.json 與各演員 INTERFACE.md 一致')
  } else {
    fs.mkdirSync(path.dirname(OUT), { recursive: true })
    fs.writeFileSync(OUT, text)
    console.log(`已寫入 ${path.relative(process.cwd(), OUT)}`)
  }
}
