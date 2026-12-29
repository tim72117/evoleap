// 角色預覽用的演員目錄:列出所有演員、延遲載入定義、動作種類、預設 props、範例步驟。
// 名稱來自 import.meta.glob(不載入內容);說明與目標名稱從 live/README.md 的演員表取(表格列格式:| `名稱` | 動作(說明) | 目標 |),
// 取不到就只用演員定義上拿得到的資訊。
import { ACTORS } from '../../live/actors'
import { ensureActors } from '../../live/actors/lazy'
import readme from '../../live/README.md?raw'
import type { AnyActor } from '../../live/types'
import type { Step } from './contract'

const GLOB = import.meta.glob('../../live/actors/*/actor.ts')
const nameOf = (key: string): string => key.slice('../../live/actors/'.length, -'/actor.ts'.length)

type StageScriptLike = { cast?: Record<string, { actor: string; props?: Record<string, unknown>; place?: unknown }>; steps: unknown[] }

export interface CatalogEntry {
  name: string
  /** 一句話說明(來自 README 演員表;沒有就空字串) */
  summary: string
  /** README 列出的動作種類(載入前先用來顯示數量與搜尋) */
  kinds: string[]
  /** README 列出的目標(可 focus 的目標名稱) */
  targets: string[]
}

function parseReadme(): Record<string, { summary: string; kinds: string[]; targets: string[] }> {
  const out: Record<string, { summary: string; kinds: string[]; targets: string[] }> = {}
  for (const line of readme.split('\n')) {
    const m = /^\|\s*`([a-z0-9-]+)`\s*\|(.*)\|([^|]*)\|\s*$/.exec(line)
    if (!m) continue
    const [, name, desc, tgt] = m
    // 動作種類:第一個全形括號「（」之前、用「、」分隔的英數詞
    const head = desc.split(/[（(]/)[0]
    const kinds = head
      .split(/[、,，]/)
      .map((s) => s.trim().replace(/`/g, ''))
      .filter((s) => /^[A-Za-z][\w-]*$/.test(s))
    // 說明:括號內第一段(去掉「有狀態；」之類前綴),截斷
    const inner = /[（(]([^）)]*)[）)]/.exec(desc)?.[1] ?? ''
    const parts = inner.split(/[;；]/).map((s) => s.trim()).filter(Boolean)
    const first = parts.find((p) => !/^有狀態|^無狀態|^延遲載入/.test(p)) ?? parts[0] ?? ''
    const summary = first.replace(/`/g, '').slice(0, 60)
    const targets = tgt
      .split(/[、,，]/)
      .map((s) => s.trim().replace(/`/g, ''))
      .filter((s) => s && s !== '—' && s !== '-')
    out[name] = { summary, kinds, targets }
  }
  return out
}

let readmeInfo: ReturnType<typeof parseReadme> | null = null
const info = () => (readmeInfo ??= (() => { try { return parseReadme() } catch { return {} } })())

/** 所有演員(依名稱排序) */
export function listActors(): CatalogEntry[] {
  const r = info()
  return Object.keys(GLOB)
    .map(nameOf)
    .sort()
    .map((name) => ({ name, summary: r[name]?.summary ?? '', kinds: r[name]?.kinds ?? [], targets: r[name]?.targets ?? [] }))
}

export function catalogEntry(name: string): CatalogEntry {
  return listActors().find((e) => e.name === name) ?? { name, summary: '', kinds: [], targets: [] }
}

/** 取得演員定義(延遲載入);失敗丟錯 */
export async function loadActorDef(name: string): Promise<AnyActor> {
  if (!GLOB[`../../live/actors/${name}/actor.ts`]) throw new Error(`沒有演員「${name}」`)
  await ensureActors([name])
  const def = ACTORS[name]
  if (!def) throw new Error(`演員「${name}」載入失敗`)
  return def
}

/** 動作種類:優先用定義上的 kinds */
export function kindsOf(def: AnyActor | null, name: string): string[] {
  return def ? [...def.kinds] : catalogEntry(name).kinds
}

/** 預設 props:沒有通用的預設,一律從空物件開始(必填的演員載入時會丟出清楚的錯誤訊息) */
export function defaultProps(_def: AnyActor | null): Record<string, unknown> {
  return {}
}

/** 範例步驟:先找腳本裡同種動作的步驟(去掉旁白/章節),找不到就 { kind: {} } */
export function sampleStep(kind: string, script?: StageScriptLike | null, actor?: string): Step {
  const found = script?.steps?.find((s) => {
    const st = s as Step
    if (!(kind in st)) return false
    const on = st.on
    return actor && typeof on === 'string' ? script.cast?.[on]?.actor === actor : true
  }) as Step | undefined
  if (found) {
    const c = JSON.parse(JSON.stringify(found)) as Step
    for (const k of ['narration', 'chapter', 'lessonStep', 'on', 'focus', 'pause']) delete c[k]
    return c
  }
  return { [kind]: {} }
}
