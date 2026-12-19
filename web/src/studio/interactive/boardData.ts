// 管理用場景控制條的資料:把互動點的示範時間表(DemoPlan)轉成「場景/項目/動作」三條軌道。
// 時間全部取自既有的 plan(starts/lengths/scenes)加上互動點在時間軸上的起點(momentAt),不另算一套。
import type { DemoAction, DemoPlan } from './demoEngine'
import { captionMs } from './demoTimeline'

export type BoardScene = { id: string; title?: string; from: number; to: number; interact: boolean; hasInitial: boolean; initialSteps?: number; /** 觸發互動的按鈕選擇器(沒寫 = 任何互動按鈕都算;空陣列 = 沒有按鈕會觸發) */ trigger?: readonly string[]; /** 沒寫場景、由 segment 湊出來的分段(沒有開場可言) */ legacy?: boolean }
export type BoardItem = { id: string; from: number; to: number; say: string; segmentStart?: string }
export type BoardAction = { at: number; item: string; label: string; detail: string }
/** 旁白音訊區塊:長度是語音檔的實際長度;沒有語音檔就用估算(estimate) */
export type BoardAudio = { item: string; from: number; to: number; text: string; estimate: boolean }
/** 演員一軌:動作所屬演員(steps 的 on;沒寫就是互動點的示範演員 stage.focus;都沒有放「舞台」) */
export type BoardActorTrack = { key: string; label: string; actions: BoardAction[] }
export type BoardChapter = { name: string; from: number; to: number }
export type Board = { momentId: string; /** 有示範內容的互動點(依時間軸起點排序,第一個就是 momentId) */ moments: string[]; base: number; total: number; scenes: BoardScene[]; items: BoardItem[]; audio: BoardAudio[]; chapters: BoardChapter[]; actors: BoardActorTrack[]; fromScenes: boolean }
export type BoardOpts = {
  /** 旁白文字 → 語音長度(voice 檔的 durations) */
  durations?: Record<string, number>
  /** 互動點 id → 示範的演員代號(stage.focus 的演員) */
  owners?: Record<string, string | undefined>
  /** 演員代號 → 演員種類名稱(顯示在軌道標籤) */
  kinds?: Record<string, string | undefined>
}

const KEYS_HIDDEN = new Set(['at'])

/** 動作的簡短名稱與完整內容(hover 用) */
export function describeAction(a: DemoAction): { label: string; detail: string } {
  const keys = Object.keys(a).filter((k) => !KEYS_HIDDEN.has(k))
  const label = keys[0] ?? '動作'
  return { label, detail: JSON.stringify(Object.fromEntries(keys.map((k) => [k, (a as Record<string, unknown>)[k]]))) }
}

/** 一個互動點的軌道內容(時間已加上互動點的起點) */
function momentBoard(id: string, plan: DemoPlan, base: number, opts: BoardOpts): Omit<Board, 'momentId' | 'moments' | 'total'> {
  const items: BoardItem[] = plan.items.map((it, i) => ({
    id: it.id,
    from: base + plan.starts[i],
    to: base + plan.starts[i] + plan.lengths[i],
    say: it.say ?? '',
    ...(it.segment !== undefined ? { segmentStart: it.segment } : {}),
  }))
  const audio: BoardAudio[] = []
  plan.items.forEach((it, i) => {
    if (!it.say) return
    const real = opts.durations?.[it.say]
    const len = Math.min(plan.lengths[i], real ?? captionMs(it.say))
    audio.push({ item: it.id, from: items[i].from, to: items[i].from + len, text: it.say, estimate: real === undefined })
  })
  const tracks = new Map<string, BoardActorTrack>()
  const owner = opts.owners?.[id]
  plan.items.forEach((it, i) => {
    for (const a of [it.do ?? []].flat()) {
      const who = (a as { on?: string }).on ?? owner
      const key = who ?? '__stage'
      if (!tracks.has(key)) tracks.set(key, { key, label: who ? `${who}${opts.kinds?.[who] && opts.kinds[who] !== who ? `(${opts.kinds[who]})` : ''}` : '舞台', actions: [] })
      tracks.get(key)!.actions.push({ at: base + plan.starts[i] + (a.at ?? 0), item: it.id, ...describeAction(a) })
    }
  })
  const chapters: BoardChapter[] = []
  plan.items.forEach((_, i) => {
    const name = plan.segment[i]
    const last = chapters[chapters.length - 1]
    if (last && last.name === name) last.to = items[i].to
    else chapters.push({ name, from: items[i].from, to: items[i].to })
  })
  let scenes: BoardScene[]
  const fromScenes = !!plan.scenes?.length
  if (fromScenes) {
    scenes = plan.scenes!.map((s) => ({ id: s.id, ...(s.title !== undefined ? { title: s.title } : {}), from: base + s.from, to: base + s.to, interact: s.interact, hasInitial: s.declared, initialSteps: s.initial.length, ...(s.trigger ? { trigger: s.trigger } : {}) }))
  } else {
    // 沒寫場景:用大段(segment)當分段,都不可互動
    scenes = []
    plan.items.forEach((_, i) => {
      const seg = plan.segment[i]
      const last = scenes[scenes.length - 1]
      if (last && last.id === seg) last.to = items[i].to
      else scenes.push({ id: seg, from: items[i].from, to: items[i].to, interact: false, hasInitial: false, legacy: true })
    })
  }
  return { base, scenes, items, audio, chapters, actors: [...tracks.values()], fromScenes }
}

/**
 * 取所有有示範項目的互動點(依在時間軸上的起點排序),全部畫在同一條時間軸上;沒有就回 undefined。
 * 只有一個互動點時和以前完全一樣;多個時 momentId 是第一個,moments 是全部。
 * 項目、場景 id 在不同互動點重複時,後面的加上互動點 id 當前綴(「互動點:id」),避免 React key 與選取衝突。
 */
export function buildBoard(plans: Record<string, DemoPlan> | undefined, momentAt: Record<string, number>, opts: BoardOpts = {}): Board | undefined {
  if (!plans) return undefined
  const ids = Object.keys(plans)
    .filter((k) => plans[k].items.length > 0 && momentAt[k] !== undefined)
    .sort((a, b) => momentAt[a] - momentAt[b])
  if (!ids.length) return undefined
  const parts = ids.map((id) => ({ id, ...momentBoard(id, plans[id], momentAt[id], opts) }))
  if (parts.length === 1) {
    const [p] = parts
    return { momentId: p.id, moments: [p.id], base: p.base, total: plans[p.id].total, scenes: p.scenes, items: p.items, audio: p.audio, chapters: p.chapters, actors: p.actors, fromScenes: p.fromScenes }
  }
  const seenItems = new Set<string>()
  const seenScenes = new Set<string>()
  const scenes: BoardScene[] = []
  const items: BoardItem[] = []
  const audio: BoardAudio[] = []
  const chapters: BoardChapter[] = []
  const actors = new Map<string, BoardActorTrack>()
  for (const p of parts) {
    const itemId = (id: string): string => (seenItems.has(id) ? `${p.id}:${id}` : id)
    const renamed = new Map(p.items.map((it) => [it.id, itemId(it.id)]))
    for (const it of p.items) {
      const id = renamed.get(it.id)!
      seenItems.add(id)
      items.push({ ...it, id })
    }
    for (const a of p.audio) audio.push({ ...a, item: renamed.get(a.item) ?? a.item })
    for (const sc of p.scenes) {
      const id = seenScenes.has(sc.id) ? `${p.id}:${sc.id}` : sc.id
      seenScenes.add(id)
      scenes.push({ ...sc, id })
    }
    chapters.push(...p.chapters)
    for (const tr of p.actors) {
      const have = actors.get(tr.key)
      const acts = tr.actions.map((a) => ({ ...a, item: renamed.get(a.item) ?? a.item }))
      if (have) have.actions.push(...acts)
      else actors.set(tr.key, { ...tr, actions: acts })
    }
  }
  const total = Math.max(...parts.map((p) => p.base + plans[p.id].total))
  return { momentId: parts[0].id, moments: parts.map((p) => p.id), base: parts[0].base, total, scenes, items, audio, chapters, actors: [...actors.values()], fromScenes: parts.some((p) => p.fromScenes) }
}

/** 時間尺刻度:依總長挑 5/10/15/30/60 秒 */
export function rulerTicks(duration: number): number[] {
  const step = [5, 10, 15, 30, 60, 120].find((s) => duration / (s * 1000) <= 14) ?? 120
  const out: number[] = []
  for (let t = 0; t <= duration; t += step * 1000) out.push(t)
  return out
}
