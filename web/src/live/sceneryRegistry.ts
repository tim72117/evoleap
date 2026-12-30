// sceneryRegistry.ts — 舞台用的場景組:非同步只在邊界(ensureSets 向後端要),裡面一律同步(getSet)。
// 引用寫法 "id@版本";內建的四組可以只寫名字,固定指第 1 版(舊腳本不用改)。自訂場景組一定要寫版本。
// 不帶任何場景組資料;不接後端的地方(示範頁、測試、node 工具)用 defineSets 自己放進來。
import spec from '../../../server/internal/scriptcheck/scenespec/spec.json' with { type: 'json' }
import type { SetDef } from '../anim/types.ts'
import { unsafeSvg } from './svgSafety.ts'

/** 內建場景組的名稱(裸名 = 第 1 版) */
export const BUILTIN_SETS: readonly string[] = spec.builtinSets
/** 場景組內容的格式版本;controls 是保留欄位 */
export const SET_SCHEMA_VERSION = 1

const REF = /^([A-Za-z0-9_-]{1,64})(?:@([1-9][0-9]{0,8}))?$/

export interface SetRef {
  id: string
  version: number
}

/** 引用寫得不對(含自訂場景組沒寫版本)回 null */
export function parseSetRef(ref: unknown): SetRef | null {
  if (typeof ref !== 'string') return null
  const m = REF.exec(ref)
  if (!m) return null
  if (m[2]) return { id: m[1]!, version: Number(m[2]) }
  return BUILTIN_SETS.includes(m[1]!) ? { id: m[1]!, version: 1 } : null
}

/** 去掉版本(顯示名稱用) */
export const setId = (ref: string): string => ref.replace(/@.*$/, '')

/** 同一版場景組的唯一寫法:"park" → "park@1" */
export function canonicalRef(ref: unknown): string | null {
  const r = parseSetRef(ref)
  return r && `${r.id}@${r.version}`
}

export type SetLookup = (ref: string) => SetDef | undefined

const loaded = new Map<string, SetDef>()
const pending = new Map<string, Promise<void>>()

/** 目前手上有的場景組;沒載入、寫錯回 undefined */
export const getSet: SetLookup = (ref) => {
  const key = canonicalRef(ref)
  return key === null ? undefined : loaded.get(key)
}

/** 不經後端直接放進來(示範頁、測試、node 工具) */
export function defineSets(sets: Record<string, SetDef>): void {
  for (const [ref, def] of Object.entries(sets)) {
    const key = canonicalRef(ref)
    if (!key) throw new Error(`場景組引用寫法不對:${ref}`)
    loaded.set(key, def)
  }
}

/** 一次請求最久等多久;暫時性的失敗(連不上、逾時、5xx、429)再試一次 */
export const SET_FETCH_TIMEOUT = 8000
const RETRY_DELAY = 500

async function requestSet(key: string): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(`/api/scenery-sets/${key}`, { signal: AbortSignal.timeout(SET_FETCH_TIMEOUT) })
      if (attempt > 0 || (res.status < 500 && res.status !== 429)) return res
    } catch (e) {
      if (attempt > 0) throw e
    }
    await new Promise((done) => setTimeout(done, RETRY_DELAY))
  }
}

async function fetchSet(key: string): Promise<SetDef> {
  const cannot = (why: string) => new Error(`讀不到場景組「${key}」:${why}`)
  let res: Response
  try {
    res = await requestSet(key)
  } catch (e) {
    throw cannot(`連不上後端(${e instanceof Error ? e.message : e})`)
  }
  const body = (await res.json().catch(() => null)) as { content?: SetDef & { schemaVersion?: number } } | null
  if (!res.ok) {
    // 後端認得這個端點、只是沒有這一版(或不給看);其他情況(含舊版後端的 404)是環境問題
    if (res.status === 404 && JSON.stringify(body).includes('"scenery_set_not_found"')) throw new Error(`找不到場景組「${key}」(沒有這一版,或沒有權限)`)
    throw cannot(`後端回 ${res.status}(要是有 /api/scenery-sets 的版本)`)
  }
  const content = body?.content
  if (!content || !Array.isArray(content.layers)) throw cannot('回應不是場景組')
  if (content.schemaVersion !== SET_SCHEMA_VERSION) throw cannot(`格式版本 ${content.schemaVersion} 這個頁面讀不了,請重新整理`)
  // 內容在寫入時驗過了(後端 CheckSetDef),這裡信任它;只把 svg 白名單再跑一次,因為它會直接塞進頁面
  for (const item of [...content.layers, ...(content.props ?? []), ...Object.values(content.objects ?? {})]) {
    const bad = typeof item.svg === 'string' ? unsafeSvg(item.svg) : '沒有 svg'
    if (bad) throw cannot(bad)
  }
  return content
}

/** 要不到時:內建第 1 版改用打包在前端的那一份(舊版或暫時掛掉的後端,裸名照常能用);其他照樣丟錯 */
async function fetchOrBundled(key: string): Promise<SetDef> {
  try {
    return await fetchSet(key)
  } catch (e) {
    const { id, version } = parseSetRef(key)!
    if (version !== 1 || !BUILTIN_SETS.includes(id)) throw e
    console.warn(`${e instanceof Error ? e.message : e};改用內建的那一份`)
    return (await import('../anim/sets.ts')).SETS[id]!
  }
}

/** 載入這些引用;寫法不對的略過(由 resolveScenery 報錯),要不到的丟錯。失敗不記住,下次會再要 */
export async function ensureSets(refs: Iterable<string>): Promise<void> {
  const jobs: Promise<void>[] = []
  for (const ref of refs) {
    const key = canonicalRef(ref)
    if (!key || loaded.has(key)) continue
    let job = pending.get(key)
    if (!job) {
      job = fetchOrBundled(key)
        .then((def) => void loaded.set(key, def))
        .finally(() => pending.delete(key))
      pending.set(key, job)
    }
    jobs.push(job)
  }
  await Promise.all(jobs)
}

/** 腳本裡所有 scenery 用到的場景組(頂層、步驟、示範、回應、章節場景),加上腳本另外註記的 sceneryRefs */
export function collectSetRefs(script: unknown): string[] {
  const out = new Set<string>()
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) return v.forEach(walk)
    if (!v || typeof v !== 'object') return
    for (const [k, x] of Object.entries(v)) {
      const set = k === 'scenery' ? (x as { set?: unknown } | null)?.set : undefined
      if (typeof set === 'string') out.add(set)
      if (k === 'sceneryRefs' && Array.isArray(x)) for (const r of x) if (typeof r === 'string') out.add(r)
      walk(x)
    }
  }
  walk(script)
  return [...out]
}
