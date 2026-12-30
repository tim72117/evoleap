#!/usr/bin/env node
// 把內建場景組(web/src/anim/data/sets/*.json)原樣複製到 server/internal/scriptcheck/scenespec/seed/:
// 後端啟動時寫進資料庫(見 server/internal/store/scenerysets.go)。白名單與上限在 scenespec/spec.json,手寫、不由這裡產生。
//
//   node web/scripts/gen-scenery-spec.mjs            寫入
//   node web/scripts/gen-scenery-spec.mjs --check    只比對(不一致結束碼 1)
// 改了內建場景組後要重跑一次並一起提交。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const SPEC = path.resolve(HERE, '../../server/internal/scriptcheck/scenespec/spec.json')
const SRC = path.resolve(HERE, '../src/anim/data/sets')
const OUT = path.resolve(HERE, '../../server/internal/scriptcheck/scenespec/seed')

const seeds = JSON.parse(fs.readFileSync(SPEC, 'utf8')).builtinSets.map((name) => [path.join(OUT, `${name}.json`), fs.readFileSync(path.join(SRC, `${name}.json`), 'utf8')])

if (process.argv.includes('--check')) {
  if (seeds.some(([file, src]) => !fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== src)) {
    console.error('場景組種子過期:請執行 node web/scripts/gen-scenery-spec.mjs 重新產生並提交')
    process.exit(1)
  }
  console.log('場景組種子與來源一致')
} else {
  fs.mkdirSync(OUT, { recursive: true })
  for (const [file, src] of seeds) fs.writeFileSync(file, src)
  console.log(`已寫入 ${seeds.length} 個種子`)
}
