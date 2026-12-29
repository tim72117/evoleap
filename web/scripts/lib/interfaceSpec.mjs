// 腳本介面規範的單一來源:各演員 INTERFACE.md 的 interface-spec 區塊 + 腳本檢查共用的常數。
// check-script-interface.mjs(node 檢查工具)與 gen-interface-spec.mjs(產生 Go 用的 spec.json)都從這裡取,避免兩份漂移。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { OPEN_FIELD_KINDS, PRESENCE_KINDS, STAGE_KINDS, STAGE_VERBS } from '../../src/live/stageVerbs.ts'

const HERE = path.dirname(fileURLToPath(import.meta.url))
export const SRC_DIR = path.resolve(HERE, '../../src')
export const ACTORS_DIR = path.resolve(SRC_DIR, 'live/actors')

// 已移除的演員 → 取代寫法(和 src/live/aiActors.ts 的 REMOVED_ACTORS 同一份;mjs 不能 import ts,aiActors.test.ts 檢查兩邊一致)
export const REMOVED_ACTORS = {
  'ai-float': '演員 ai-float 已移除:基底、工具內容、展示的 AI 畫面都改成舞台頂層演員(各自寫在 cast,用 stage.with 載入、layout.place 排位、動作用 on 指定演員);AI 助手改用 ai-assistant(見 web/src/live/actors/ai-assistant/INTERFACE.md)',
}
// 所有演員動作都能帶的共通欄位
export const COMMON = ['narration', 'chapter', 'lessonStep', 'ms', 'pause', 'selectable', 'focus', 'on', 'foreground', 'shot', 'transition']
// 舞台層級的動作(步驟的鍵),以及各自可帶的欄位:由舞台動詞登記表推導
export const STAGE = STAGE_KINDS
export const STAGE_FIELDS = Object.fromEntries(STAGE_KINDS.map((k) => [k, [...STAGE_VERBS[k].fields]]))
export const STAGE_PRESENCE = PRESENCE_KINDS
export const STAGE_OPEN_FIELDS = OPEN_FIELD_KINDS
// layout 步驟的鍵(規則同 src/live/stageLayout.ts)
export const LAYOUT_KEYS = ['rail', 'toolbar', 'inset', 'ms', 'place', 'beside', 'yield']
// 包覆演員:device、ipad、phone-frame 包覆 props.actor,player 的基底是 props.base
export const WRAPPERS = { player: 'base', device: 'props', ipad: 'props', 'phone-frame': 'props' }
// 有固定選項的 props(演員 → 欄位 → 可用值;值要與 actor 程式的常數一致):檢查器報不合法的值
export const PROP_ENUMS = { device: { device: ['auto', 'mac', 'ipad', 'iphone'] } }

const SPEC_RE = /```interface-spec\n([\s\S]*?)\n```/

/** 讀全部演員的 interface-spec(含 browser 的區域實作);回傳 { specs, warnings } */
export function loadSpecs(actorsDir = ACTORS_DIR) {
  const specs = {}
  const warnings = []
  const read = (f, label, fallback) => {
    if (!fs.existsSync(f)) return
    const m = fs.readFileSync(f, 'utf8').replace(/\r/g, '').match(SPEC_RE)
    if (!m) { warnings.push(`${label}/INTERFACE.md 沒有 interface-spec 區塊`); return }
    try { const s = JSON.parse(m[1]); specs[s.actor || fallback] = s } catch (e) { warnings.push(`${label}/INTERFACE.md 的 interface-spec 不是合法 JSON:${e.message}`) }
  }
  for (const d of fs.readdirSync(actorsDir).sort()) read(path.join(actorsDir, d, 'INTERFACE.md'), d, d)
  const regionsDir = path.join(actorsDir, 'browser')
  for (const d of fs.readdirSync(regionsDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (d.isDirectory()) read(path.join(regionsDir, d.name, 'INTERFACE.md'), `browser/${d.name}`, d.name)
  }
  return { specs, warnings }
}

/** 全部「會被登記」的演員名稱:src 底下用 defineActor 宣告的檔案裡第一個 name: '…'(live/actors、研發基地、宣傳片) */
export function loadActorNames(srcDir = SRC_DIR) {
  const names = new Set()
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name)
      if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p) }
      else if (e.name.endsWith('.ts') && !e.name.endsWith('.test.ts')) {
        const t = fs.readFileSync(p, 'utf8')
        if (!t.includes('defineActor')) continue
        // name 可直接寫字串,或寫常數(name: WHO,上面有 const WHO = 'xxx')
        const m = t.match(/^ {2}name: '([a-z0-9-]+)'/m)
        if (m) { names.add(m[1]); continue }
        const v = t.match(/^ {2}name: ([A-Za-z_]\w*),/m)
        const c = v && t.match(new RegExp(`^const ${v[1]} = '([a-z0-9-]+)'`, 'm'))
        if (c) names.add(c[1])
      }
    }
  }
  walk(srcDir)
  return [...names].sort()
}
