// 腳本頂層 scenes(通用場景)的正規化。對應 Go 端 server/internal/scriptscene/scene.go 的 Normalize,行為與錯誤訊息要一致。
//
// 格式:腳本最上層可以有 scenes[],每項 {id,title,from,to,interact,initial,entry,trigger…},
// from/to 是 demo 項目的 id(整份腳本內不可重複)。舊格式(互動點步驟底下的 scenes[])仍然有效。
// 執行端一律讀「互動點底下的 scenes」,所以載入時先把頂層場景分配回包住 from 的那個步驟。
// 限制:一個場景的 from、to 必須在同一個步驟的 demo 裡。

type Obj = Record<string, unknown>

const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x)
const str = (x: unknown): string => (typeof x === 'string' ? x : '')

/**
 * 回傳淺拷貝的腳本:頂層 scenes 依 from 所在步驟分配進該步驟的 scenes[](接在舊的後面),頂層 scenes 欄位不保留。
 * 沒有頂層 scenes 就原樣回傳同一個物件。場景缺 id、id 重複、from/to 找不到或不在同一個步驟、demo 項目 id 重複,throw Error。
 * 不改動輸入。
 */
export function normalizeScenes(script: unknown): unknown {
  if (!isObj(script) || !('scenes' in script)) return script
  const list = script.scenes
  if (!Array.isArray(list)) throw new Error('頂層 scenes 必須是陣列')
  const steps: unknown[] = Array.isArray(script.steps) ? script.steps : []
  const owner = new Map<string, number>() // demo 項目 id → 步驟索引
  const dupSteps = new Map<string, number[]>() // 跨步驟重複的 demo 項目 id → 出現的步驟索引(只有被場景指到時才算錯)
  steps.forEach((s, i) => {
    const demo = isObj(s) && Array.isArray(s.demo) ? s.demo : []
    for (const d of demo) {
      const id = isObj(d) ? str(d.id) : ''
      if (!id) continue
      const j = owner.get(id)
      if (j !== undefined && j !== i) dupSteps.set(id, [...(dupSteps.get(id) ?? [j]), i])
      if (j === undefined) owner.set(id, i)
    }
  })
  const seen = new Set<string>()
  for (const s of steps) {
    const sc = isObj(s) && Array.isArray(s.scenes) ? s.scenes : []
    for (const x of sc) {
      const id = isObj(x) ? str(x.id) : ''
      if (id) seen.add(id)
    }
  }
  const out: Obj = {}
  for (const [k, v] of Object.entries(script)) if (k !== 'scenes') out[k] = v
  const newSteps = [...steps]
  const cloned = new Set<number>()
  for (const x of list) {
    if (!isObj(x)) throw new Error('頂層 scenes 的每一項必須是物件')
    const id = str(x.id)
    const from = str(x.from)
    const to = str(x.to)
    if (!id) throw new Error('頂層場景缺 id')
    if (seen.has(id)) throw new Error(`場景 id「${id}」重複`)
    seen.add(id)
    for (const [which, ref] of [['from', from], ['to', to]] as const) {
      const d = dupSteps.get(ref)
      if (d) throw new Error(`場景「${id}」的 ${which}「${ref}」在第 ${d.map((n) => n + 1).join('、')} 步重複,無法判斷屬於哪一步`)
    }
    const fi = owner.get(from)
    const ti = owner.get(to)
    if (fi === undefined || ti === undefined) throw new Error(`場景「${id}」的 from「${from}」或 to「${to}」不是任何 demo 項目 id`)
    if (fi !== ti) throw new Error(`場景「${id}」跨了第 ${fi + 1} 步與第 ${ti + 1} 步:from、to 必須在同一個步驟的 demo 裡`)
    if (!cloned.has(fi)) {
      const old = isObj(newSteps[fi]) ? (newSteps[fi] as Obj) : {}
      newSteps[fi] = { ...old, scenes: Array.isArray(old.scenes) ? [...old.scenes] : [] }
      cloned.add(fi)
    }
    ;((newSteps[fi] as Obj).scenes as unknown[]).push(x)
  }
  out.steps = newSteps
  return out
}
