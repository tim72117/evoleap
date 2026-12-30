#!/usr/bin/env node
// 只讀:用前端真正的 resolveScenery(web/src/live/sceneryModel.ts)檢查一批 scenery。需要能直接 import .ts 的 node(22.18+)。
// stdin:JSON 陣列(每項是一份 scenery);stdout:JSON 陣列(通過是空字串,否則是錯誤訊息)。Go 的一致性測試用(rule_scenery_test.go)。
import fs from 'node:fs'
import { SETS } from '../src/anim/sets.ts'
import { resolveScenery } from '../src/live/sceneryModel.ts'
import { defineSets } from '../src/live/sceneryRegistry.ts'

defineSets(SETS)

const cases = JSON.parse(fs.readFileSync(0, 'utf8'))
process.stdout.write(JSON.stringify(cases.map((spec) => { try { resolveScenery(spec); return '' } catch (e) { return e.message } })))
