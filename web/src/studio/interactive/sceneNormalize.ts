// 腳本頂層 scenes(通用場景)的正規化。對應 Go 端 server/internal/scriptscene/scene.go 的 Normalize,行為與錯誤訊息要一致。
//
// 格式:腳本最上層可以有 scenes[],每項 {id,title,from,to,interact,initial,entry,trigger…},
// from/to 是 demo 項目的 id(整份腳本內不可重複)。舊格式(互動點步驟底下的 scenes[])仍然有效。
// 執行端一律讀「互動點底下的 scenes」,所以載入時先把頂層場景分配回包住 from 的那個步驟。
// 限制:一個場景的 from、to 必須在同一個步驟的 demo 裡。

import { applyBlocking, blockLayout, finishLines, lowerItem, newLowered, openScene, openingCast } from './sceneLines.mjs'

type Obj = Record<string, unknown>

const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x)
const str = (x: unknown): string => (typeof x === 'string' ? x : '')

/**
 * 回傳淺拷貝的腳本:頂層 scenes 依 from 所在步驟分配進該步驟的 scenes[](接在舊的後面),頂層 scenes 欄位不保留。
 * 沒有頂層 scenes 就原樣回傳同一個物件。場景缺 id、id 重複、from/to 找不到或不在同一個步驟、demo 項目 id 重複,throw Error。
 * 不改動輸入。
 */
export function normalizeScenes(script: unknown): unknown {
  if (isObj(script) && 'chapters' in script) return expandChapters(script)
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

/**
 * 章節格式(chapters[] → scenes[] → content[],檔案裡沒有 steps、demo)展開成內部結構:一個有 demo 與 scenes 的步驟。
 * 對應 Go 端 server/internal/scriptscene/chapters.go,行為與錯誤訊息要一致。不改動輸入。
 */
export function expandChapters(script: Obj): Obj {
  const chapters = script.chapters
  if (!Array.isArray(chapters) || !chapters.length) throw new Error('chapters 必須是非空陣列')
  for (const k of ['steps', 'scenes']) if (k in script) throw new Error(`章節格式(chapters)不能同時寫頂層 ${k}`)
  const demo: Obj[] = []
  const scenes: Obj[] = []
  const sceneIds = new Set<string>()
  const itemIds = new Set<string>()
  const lined = newLowered(script.speakers, script)
  let opening: Obj | undefined
  chapters.forEach((ch: unknown, ci) => {
    if (!isObj(ch)) throw new Error(`第 ${ci + 1} 章必須是物件`)
    const chId = str(ch.id)
    if (!chId) throw new Error(`第 ${ci + 1} 章缺 id`)
    if (!Array.isArray(ch.scenes) || !ch.scenes.length) throw new Error(`章節「${chId}」要有 scenes(非空陣列)`)
    for (const [si, sc] of (ch.scenes as unknown[]).entries()) {
      if (!isObj(sc)) throw new Error(`章節「${chId}」的場景必須是物件`)
      const id = str(sc.id)
      if (!id) throw new Error(`章節「${chId}」有場景缺 id`)
      if (sceneIds.has(id)) throw new Error(`場景 id「${id}」重複`)
      sceneIds.add(id)
      const content = sc.content
      if (!Array.isArray(content) || !content.length) throw new Error(`場景「${id}」要有 content(非空陣列)`)
      // scenery:這個場景開始時換佈景(部分覆寫或 false),展開成開場步驟
      const { content: _, blocking, scenery, ...rest } = sc
      const change = 'scenery' in sc ? [{ scenery }] : []
      const stateActs = blocking === undefined ? [] : applyBlocking(lined.block, blocking, lined.cast, `場景「${id}」`)
      const start = lined.block.declared ? blockLayout(lined.block) : null
      let head: Obj | undefined
      if (start && !demo.length) opening = openingCast(lined.block, lined.cast)
      content.forEach((it: unknown, i) => {
        if (!isObj(it)) throw new Error(`場景「${id}」的 content 第 ${i + 1} 項必須是物件`)
        const iid = str(it.id)
        if (!iid) throw new Error(`場景「${id}」的 content 第 ${i + 1} 項缺 id`)
        if (itemIds.has(iid)) throw new Error(`content 項目 id「${iid}」重複`)
        itemIds.add(iid)
        const item = lowerItem(it, id, lined)
        if (i === 0 && (start || change.length)) demo.push((head = { ...item }))
        else demo.push(item)
      })
      // mark:播放條與時間軸的分段點,只有每章第一場有(章節名稱),其他場景空字串
      const scene: Obj = { ...rest, mark: si === 0 ? str(ch.title) || chId : '', from: str((content[0] as Obj).id), to: str((content[content.length - 1] as Obj).id) }
      if (head) openScene(scene, head, [...change, ...(start ? [start, ...stateActs] : [])])
      scenes.push(scene)
    }
  })
  const player = script.player
  if (player !== undefined && !isObj(player)) throw new Error('player 必須是物件')
  const { title, ...playback } = (player ?? {}) as Obj
  const step: Obj = {
    checkpoint: title ?? str(script.title),
    id: 'lesson',
    live: true,
    options: [{ label: '完成了', steps: [] }],
    ...playback,
    demo,
    scenes,
  }
  const out: Obj = {}
  for (const [k, v] of Object.entries(script)) if (k !== 'chapters' && k !== 'player') out[k] = v
  out.steps = [step]
  if (opening) out.cast = opening
  finishLines(out, scenes, lined)
  return out
}
