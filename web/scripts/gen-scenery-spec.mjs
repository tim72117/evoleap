#!/usr/bin/env node
// 產生 Go 端用的佈景(scenery)規格(server/internal/scriptcheck/scenespec/spec.json):場景組、色調、欄位與範圍、objects/scatter 欄位,
// go:embed 進伺服器給 scriptcheck 的 scenery-valid 規則與即時腳本工具用。來源(web/src/anim、web/src/live/sceneryModel.ts)只讀不改。
//
//   node web/scripts/gen-scenery-spec.mjs            寫入 spec.json
//   node web/scripts/gen-scenery-spec.mjs --check    只比對(不一致結束碼 1)
//   node web/scripts/gen-scenery-spec.mjs --stdout   印到標準輸出(Go 的一致性測試用)
// 改了場景組(anim/data/sets)、色調、欄位常數後要重跑一次並一起提交。需要能直接 import .ts 的 node(22.18+)。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { MOODS, SETS } from '../src/anim/sets.ts'
import { MAX_COUNT, MIN_EVERY, MOTION_KEYS, OBJECT_KEYS, RULE_KEYS, sceneryErrors } from '../src/anim/scenery.ts'
import { DEFAULT_BLUR, DEFAULT_FADE, SCENERY_FIELDS, SVG_ATTRS, SVG_FUNCS, SVG_STYLE_PROPS, SVG_TAGS } from '../src/live/sceneryModel.ts'
import { MIN_DEPTH } from '../src/parallax/parallax.ts'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const OUT = path.resolve(HERE, '../../server/internal/scriptcheck/scenespec/spec.json')

export function buildSpec() {
  const sets = Object.entries(SETS).map(([name, set]) => {
    const errors = sceneryErrors(set)
    if (errors.length) throw new Error(`場景組 ${name}:${errors.join(';')}`)
    // svg 內容檢查用不到,只留名稱與動法
    const objects = Object.fromEntries(Object.entries(set.objects ?? {}).map(([k, o]) => [k, { ...o, svg: '(內建)' }]))
    return { name, moods: Object.keys(set.moods ?? {}), objects, scatter: set.scatter ?? [] }
  })
  return {
    _generated: '由 web/scripts/gen-scenery-spec.mjs 產生,不要手改;改佈景來源後重跑(node web/scripts/gen-scenery-spec.mjs)',
    sets,
    moods: Object.keys(MOODS),
    fields: SCENERY_FIELDS,
    defaultFade: DEFAULT_FADE,
    defaultBlur: DEFAULT_BLUR,
    svgTags: SVG_TAGS,
    svgAttrs: SVG_ATTRS,
    svgStyleProps: SVG_STYLE_PROPS,
    svgFuncs: SVG_FUNCS,
    objectKeys: OBJECT_KEYS,
    ruleKeys: RULE_KEYS,
    motionKeys: MOTION_KEYS,
    maxCount: MAX_COUNT,
    minEvery: MIN_EVERY,
    minDepth: MIN_DEPTH,
  }
}
export const render = () => JSON.stringify(buildSpec(), null, 1) + '\n'

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const text = render()
  if (process.argv.includes('--stdout')) process.stdout.write(text)
  else if (process.argv.includes('--check')) {
    const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : ''
    if (cur !== text) { console.error('佈景 spec.json 過期:請執行 node web/scripts/gen-scenery-spec.mjs 重新產生並提交'); process.exit(1) }
    console.log('佈景 spec.json 與來源一致')
  } else {
    fs.mkdirSync(path.dirname(OUT), { recursive: true })
    fs.writeFileSync(OUT, text)
    console.log(`已寫入 ${path.relative(process.cwd(), OUT)}`)
  }
}
