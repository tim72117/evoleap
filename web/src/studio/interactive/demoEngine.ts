// 互動點的旁白示範(腳本的 "demo",格式見 live/README.md):一條扁平的項目清單。
// 載入時併進主時間軸(demoTimeline.ts),播放、暫停、拖曳、速度都是播放器的;這裡是純函式,不認得演員、畫面與瀏覽器:
// 清單的檢查,以及「示範裡的第幾毫秒,演員該做過哪些動作」。
import { CARRY_KINDS, type CarryKind } from '../../live/stageVerbs'
import { mergeSpec, type LayoutSpec } from '../../live/stageLayout'
import { YIELD_OFF, yieldStep, type YieldState } from '../../live/stageYield'
import type { ScriptStep } from '../../live/types'
import type { GuidePanel, GuideTask } from '../../gitPractice/courseGuide'
export type DemoAction = ScriptStep & { at?: number }
/**
 * 場景(scene):示範時間線上的一段區間,從 from 項目開頭到 to 項目結尾(含)。
 * interact: true 的場景是互動模式的互動區間(播到開頭停下進入互動,互動中旁白播到結尾停);沒寫就只是分段,不會停。
 * initial:場景開場——進入場景(播放走進、拖進度落入、進入互動)那一刻舞台上該有的狀態(動作清單,at 不用寫),蓋在時間軸算出來的狀態上,
 * 之後才接場景內項目的動作(含 at 0);每個場景都該寫(不管有沒有互動),不要假設前面場景留下什麼。沒寫會警告、退回時間軸的狀態;
 * 寫 `[]` 表示「明確確認開場不用額外動作」,不警告。
 * trigger:互動區間裡「第一個觸發互動的按鈕」(CSS 選擇器,或選擇器清單,任一個被點到就算):互動中只有點到它才會讓旁白、進度條接著播,
 * 點其他互動按鈕照常做它自己的事,但不影響音訊與旁白;進入互動時的提示圈也優先圈它。寫 `[]` 表示「這個場景沒有按鈕會觸發旁白」(只能靠播放鍵/下一段鍵);
 * interact: true 的場景沒寫 trigger 會警告,行為退回「任何互動按鈕都會讓旁白接著播」(相容舊課)。
 */
export type DemoScene = {
  /** 展開章節格式時填的分段名稱,不寫在腳本裡 */
  mark?: string
 id: string; title?: string; from: string; to: string; interact?: boolean; initial?: DemoAction | DemoAction[]; trigger?: string | string[]; entry?: SceneEntry }
/**
 * 互動場景的進場啟動流程(entry,live/README.md「場景進場流程」):
 * flow = 進場時依序套用的動作(語彙同 initial,另有舞台層的 `show`、`focus`),寫絕對狀態;每次進場都重跑(同 initial 路徑)。
 * target = 提示呼吸停在哪:"<演員代號>:<目標名>"(演員的 target(),例如 "as:ask:changes")、"css:<選擇器>",或這些的陣列(全部到齊才算)。
 */
export type SceneEntry = { flow?: DemoAction | DemoAction[]; target: string | string[] }
/** 解析後的進場目標;legacy = 由舊腳本的 trigger 自動遷移來的(找不到時仍退回共用 TARGETS,行為同舊版) */
export type PlanEntry = { target: string[]; legacy: boolean }
/** 展開後的場景:時間軸上的起訖(相對示範開頭的毫秒)與起始動作 */
export type PlanScene = { id: string; title?: string; /** 章節格式:這一場開始一個章節就是章節名稱,否則空字串 */ mark?: string; from: number; to: number; interact: boolean; initial: ScriptStep[]; /** 腳本有寫 initial(含 `[]`);沒寫為 false */ declared: boolean; /** 觸發互動的按鈕選擇器;沒寫為 undefined(任何互動按鈕都算),`[]` = 沒有按鈕會觸發 */ trigger?: string[]; /** 進場目標;沒寫 entry 的舊場景由 trigger 遷移(legacy),trigger 也沒有則 undefined */ entry?: PlanEntry }
export type DemoItem = {
  /** 固定的代號(學員看到哪裡靠它記) */
  id: string
  /** 從這一項起是哪一個大段;沒寫沿用前面的 */
  segment?: string
  /** 從這一項起是哪一階段(可以一次好幾個);沒寫沿用前面的,換大段時清掉 */
  section?: number | number[]
  /** 互動模式:主幹走到這個代號("sql"、或 AI 做到一半的 "sql:ask")時,從這一項接著念(live/README.md「兩種模式」) */
  cue?: string
  /** 互動模式走到這個代號:這段沒有要學員做的事,照腳本播,播到下一個代號再交給學員 */
  watch?: boolean
  /** 寫了 segment 的項目,演員的狀態預設重新開始;false 接著前面的 */
  reset?: boolean
  /** 這一項念的一句(字幕;voice.json 有同一句就有聲音) */
  say?: string
  /** false:這一句旁白只有字幕,不配音 */
  voice?: boolean
  /** 由台詞 lines 降下來的:額外要配音的句子(voice:true)與開始時間 */
  spoken?: { text: string; at: number; who?: string }[]
  /** 明寫不配音的角色台詞 */
  muted?: string[]
  /** 這一項至少多長(毫秒);旁白更長就等旁白念完 */
  ms?: number
  /** 觸發的動作;at 是這一項開始後的毫秒(不寫就是一開始) */
  do?: DemoAction | DemoAction[]
  /** 以下三個只用在帶著做的互動點("keep": true,gitPractice/GuideLayer.tsx):小區塊(false 收起)、演員身上要框起來的目標、段尾的小任務 */
  panel?: GuidePanel | false
  mark?: string
  try?: GuideTask
}

const FIELDS = ['id', 'segment', 'section', 'cue', 'watch', 'reset', 'say', 'voice', 'spoken', 'muted', 'ms', 'do', 'panel', 'mark', 'try']
const isMs = (v: unknown): boolean => typeof v === 'number' && Number.isFinite(v) && v >= 0
const isText = (v: unknown): boolean => typeof v === 'string' && !!v.trim()

/** 一個動作:at 幾毫秒、step 給舞台演的內容;point 是示範游標要指的地方(cursor.ts),舞台看不到 */
export const actionsOf = (item: DemoItem): { at: number; step: ScriptStep; point?: string | false }[] =>
  [item.do ?? []]
    .flat()
    .map((a) => {
      const { at = 0, point, ...step } = a as DemoAction & { point?: string | false }
      return { at, step: step as ScriptStep, ...(point !== undefined ? { point } : {}) }
    })
    .sort((a, b) => a.at - b.at)

/**
 * 「送出」類動作(AI 浮動面板的 aiSend / aiChoose):演出的頭一格就是「正在送」(輸入框被腳本佔著、送出鈕收起),學員按不了。
 * 互動凍結在區間開場時(settle),落在這一刻開始的送出類動作還沒開始:停在送出之前的穩定畫面,學員自己點選、送出。
 */
export const isSendStep = (step: ScriptStep): boolean => !!step && typeof step === 'object' && ('aiSend' in step || 'aiChoose' in step)

/**
 * 凍結在區間開場時,這一刻開始的「場景擺設」類動作(演員自己的 base、開關 AI 面板、換可挑的提示詞)直接演完:
 * 停在第 0 格會是演到一半的畫面(例如基底的成效報表還在載入、面板還沒滑出來),提示和按鈕就不成立。
 * 其他動作(工具、AI 回覆、套用…)維持第 0 格,留給學員自己做。
 */
const isStageSetStep = (step: ScriptStep): boolean => !!step && typeof step === 'object' && ('base' in step || 'aiOpen' in step || 'aiClose' in step || 'asksOn' in step)

/** 同一刻開始的動作一起演:front 是前面已經做完的(各 1ms),group 是這一刻才開始的;settle 時這一刻的送出不算、擺設類直接演完 */
function layout(done: { start: number; step: ScriptStep }[], now: number, settle: boolean): { front: ScriptStep[]; group: ScriptStep[]; lead: number } {
  const last = done.at(-1)!
  const gi = done.findIndex((a) => a.start === last.start)
  const front = done.slice(0, gi).map((a) => a.step)
  const group = done.slice(gi).map((a) => a.step)
  if (settle && last.start === now) {
    return { front: [...front, ...group.filter(isStageSetStep)], group: group.filter((x) => !isStageSetStep(x)), lead: 0 }
  }
  return { front, group, lead: now - last.start }
}

/** 檢查寫法;不對就丟錯,訊息指出是哪一項(id) */
export function checkDemo(demo: unknown, where: string): DemoItem[] {
  if (!Array.isArray(demo) || !demo.length) throw new Error(`${where}:demo 要是至少一項的清單`)
  const ids = new Set<string>()
  const segments = new Set<string>()
  demo.forEach((raw, i) => {
    const item = raw as DemoItem
    const fail = (why: string): never => {
      throw new Error(`${where}:demo ${isText(item?.id) ? `項目「${item.id}」` : `第 ${i + 1} 項`}${why}`)
    }
    if (!item || typeof item !== 'object') fail('要是物件')
    const unknown = Object.keys(item).filter((k) => !FIELDS.includes(k))
    if (unknown.length) fail(`有不認得的欄位 ${unknown.join('、')}`)
    if (!isText(item.id)) fail('要寫 id')
    if (ids.has(item.id)) fail('的 id 重複')
    ids.add(item.id)
    if (item.segment !== undefined) {
      if (!isText(item.segment)) fail('的 segment 要是文字')
      if (segments.has(item.segment)) fail(`的 segment「${item.segment}」前面開始過了(每個大段只能寫一次)`)
      segments.add(item.segment)
    } else if (i === 0) fail('是第一項,要寫 segment')
    if (item.section !== undefined && ![item.section].flat().every((n) => Number.isInteger(n) && n >= 1)) fail('的 section 要是 1 以上的整數(或整數清單)')
    if (item.watch !== undefined && (typeof item.watch !== 'boolean' || item.cue === undefined)) fail('的 watch 要是 true 或 false,而且只能寫在有 cue 的項目')
    if (item.reset !== undefined && (typeof item.reset !== 'boolean' || item.segment === undefined)) fail('的 reset 要是 true 或 false,而且只能寫在有 segment 的項目')
    if (item.say !== undefined && !isText(item.say)) fail('的 say 要是一句話')
    if (item.ms !== undefined && !isMs(item.ms)) fail('的 ms 要是 0 以上的毫秒數')
    if (item.try !== undefined && !isText(item.try?.task)) fail('的 try 要寫 task')
    if (item.try?.until !== undefined && !(['ignored-one', 'ignored-all', 'committed', 'retitled', 'found'].includes(item.try.until) || String(item.try.until).startsWith('ask:'))) fail('的 try.until 不認得')
    if (item.mark !== undefined && !isText(item.mark)) fail('的 mark 要是目標名稱')
    if (item.panel && !item.panel.kind && !isText(item.panel.text)) fail('的 panel 要寫 kind 或 text')
    for (const a of [item.do ?? []].flat() as DemoAction[]) {
      if (!a || typeof a !== 'object') fail('的 do 要是動作(或動作清單)')
      if (a.at !== undefined && !isMs(a.at)) fail('的 do.at 要是 0 以上的毫秒數')
    }
  })
  return demo as DemoItem[]
}

const SCENE_FIELDS = ['id', 'title', 'from', 'to', 'interact', 'initial', 'trigger', 'entry', 'mark']

const asList = <T>(v: T | T[] | undefined): T[] => (v === undefined ? [] : Array.isArray(v) ? v : [v])

/** 進場目標的寫法:`css:<選擇器>` 或 `<演員代號>:<目標名>` */
export const isEntryTarget = (t: unknown): t is string => typeof t === 'string' && /^[^\s:]+:\S/.test(t)

/**
 * 場景載入時的等價轉換(純函式):entry 有寫 → flow(沒寫用 initial)、target;沒寫 entry 的舊場景 → flow = initial,
 * target 由 trigger 遷移(每個選擇器變 `css:<選擇器>`,legacy);trigger 也沒有則沒有進場目標。
 * 沒寫 trigger 時,有 entry 的場景預設 trigger = target 裡 `css:` 與 `<演員>:ask:<id>` 能換算成選擇器的部分(換算不出來就維持「任何互動按鈕都算」);
 * 舊場景的 trigger 語意不變。
 */
export function normalizeEntry(sc: DemoScene): { flow: DemoAction[]; entry?: PlanEntry; trigger?: string[] } {
  if (sc.entry) {
    const target = asList(sc.entry.target)
    const flow = asList(sc.entry.flow ?? sc.initial)
    const derived = target.flatMap((t) => (t.startsWith('css:') ? [t.slice(4)] : /^[^\s:]+:ask:(\S+)$/.exec(t) ? [`[data-t$=":ask:${t.replace(/^[^:]+:ask:/, '')}"]`] : []))
    const trigger = sc.trigger !== undefined ? asList(sc.trigger) : derived.length === target.length && derived.length ? derived : undefined
    return { flow, entry: { target, legacy: false }, ...(trigger ? { trigger } : {}) }
  }
  const trigger = sc.trigger !== undefined ? asList(sc.trigger) : undefined
  return { flow: asList(sc.initial), ...(trigger?.length ? { entry: { target: trigger.map((x) => `css:${x}`), legacy: true } } : {}), ...(trigger ? { trigger } : {}) }
}

/** 檢查場景寫法:欄位、id 不重複、from/to 指到存在的展示項目、from 不在 to 後面、場景之間不重疊;不對就丟錯 */
export function checkScenes(scenes: unknown, demo: DemoItem[], where: string): DemoScene[] {
  if (!Array.isArray(scenes) || !scenes.length) throw new Error(`${where}:scenes 要是至少一項的清單`)
  const index = new Map(demo.map((x, i) => [x.id, i]))
  const ids = new Set<string>()
  const spans: { id: string; from: number; to: number }[] = []
  scenes.forEach((raw, i) => {
    const sc = raw as DemoScene
    const name = isText(sc?.id) ? `場景「${sc.id}」` : `第 ${i + 1} 個場景`
    const fail = (why: string): never => {
      throw new Error(`${where}:scenes ${name}${why}`)
    }
    if (!sc || typeof sc !== 'object' || Array.isArray(sc)) fail('要是物件')
    const unknown = Object.keys(sc).filter((k) => !SCENE_FIELDS.includes(k))
    if (unknown.length) fail(`有不認得的欄位 ${unknown.join('、')}`)
    if (!isText(sc.id)) fail('要寫 id')
    if (ids.has(sc.id)) fail('的 id 重複')
    ids.add(sc.id)
    if (sc.title !== undefined && !isText(sc.title)) fail('的 title 要是一句話')
    for (const key of ['from', 'to'] as const) {
      if (!isText(sc[key])) fail(`要寫 ${key}(展示項目的 id)`)
      if (!index.has(sc[key])) fail(`的 ${key}「${sc[key]}」不是這個互動點 demo 裡的項目`)
    }
    const from = index.get(sc.from)!
    const to = index.get(sc.to)!
    if (from > to) fail(`的 from「${sc.from}」在 to「${sc.to}」後面`)
    if (sc.interact !== undefined && typeof sc.interact !== 'boolean') fail('的 interact 要是 true 或 false')
    if (sc.initial !== undefined) {
      if (sc.initial === null || typeof sc.initial !== 'object') fail('的 initial 要是動作(或動作清單)')
      for (const a of [sc.initial].flat() as DemoAction[]) if (!a || typeof a !== 'object' || Array.isArray(a)) fail('的 initial 要是動作(或動作清單)')
    }
    if (sc.trigger !== undefined) {
      const list = Array.isArray(sc.trigger) ? sc.trigger : [sc.trigger]
      if (!list.every((x) => isText(x))) fail('的 trigger 要是 CSS 選擇器(或選擇器清單),不能是空字串')
      for (const sel of list) {
        try {
          if (typeof document !== 'undefined') document.createDocumentFragment().querySelector(sel)
        } catch {
          fail(`的 trigger「${sel}」不是合法的 CSS 選擇器`)
        }
      }
    }
    if (sc.entry !== undefined) {
      const en = sc.entry as SceneEntry
      if (!en || typeof en !== 'object' || Array.isArray(en)) fail('的 entry 要是 { flow, target }')
      const extra = Object.keys(en).filter((k) => k !== 'flow' && k !== 'target')
      if (extra.length) fail(`的 entry 有不認得的欄位 ${extra.join('、')}`)
      if (en.flow !== undefined) for (const a of [en.flow].flat() as DemoAction[]) if (!a || typeof a !== 'object' || Array.isArray(a)) fail('的 entry.flow 要是動作(或動作清單)')
      const targets = asList(en.target)
      if (!targets.length || !targets.every(isEntryTarget)) fail('的 entry.target 要是 "<演員代號>:<目標名>"、"css:<選擇器>"(或這些的清單)')
      for (const t of targets) {
        if (!t.startsWith('css:')) continue
        try {
          if (typeof document !== 'undefined') document.createDocumentFragment().querySelector(t.slice(4))
        } catch {
          fail(`的 entry.target「${t}」不是合法的 CSS 選擇器`)
        }
      }
    }
    const clash = spans.find((x) => from <= x.to && x.from <= to)
    if (clash) fail(`和場景「${clash.id}」的範圍重疊`)
    spans.push({ id: sc.id, from, to })
  })
  const missing = (scenes as DemoScene[]).filter((s) => s.initial === undefined && s.entry?.flow === undefined).map((s) => s.id)
  const legacy = (scenes as DemoScene[]).filter((s) => s.interact === true && !s.entry).map((s) => s.id)
  if (legacy.length) console.info(`${where}:scenes 互動場景 ${legacy.map((m) => `「${m}」`).join('、')} 沒有寫 entry(進場啟動流程:flow + target);目前由 initial/trigger 自動遷移,行為不變,請逐課補上`)
  if (missing.length) console.warn(`${where}:scenes 場景 ${missing.map((m) => `「${m}」`).join('、')} 沒有寫 initial(場景開場);每個場景都該定義開場,不寫就用時間軸的狀態`)
  return scenes as DemoScene[]
}

/** 把場景換算成時間軸上的區間(依時間排序);場景已通過 checkScenes */
export function planScenes(plan: DemoPlan, scenes: readonly DemoScene[]): PlanScene[] {
  const at = (id: string): number => plan.items.findIndex((x) => x.id === id)
  return scenes
    .map((sc) => {
      const to = at(sc.to)
      const norm = normalizeEntry(sc)
      return {
        id: sc.id,
        ...(sc.title !== undefined ? { title: sc.title } : {}),
        ...(sc.mark !== undefined ? { mark: sc.mark } : {}),
        from: plan.starts[at(sc.from)],
        to: plan.starts[to] + plan.lengths[to],
        interact: sc.interact === true,
        declared: sc.initial !== undefined || sc.entry?.flow !== undefined,
        ...(norm.trigger ? { trigger: norm.trigger } : {}),
        ...(norm.entry ? { entry: norm.entry } : {}),
        initial: norm.flow.map((a) => {
          const { at: _at, ...step } = a as DemoAction
          return step as ScriptStep
        }),
      }
    })
    .sort((a, b) => a.from - b.from)
}

/**
 * 主幹畫面:和 screenOf 一樣由時間 ms 算出,差別是落在場景裡時,場景開頭的狀態是「時間軸狀態 + 場景 initial」(initial 蓋在上面),
 * 場景內的動作再從那裡接著做;所以播放走進場景、拖進度落進場景、進入互動凍結在場景開頭,畫面一致。場景沒寫 initial 就和 screenOf 相同。
 */
export function sceneScreen(plan: DemoPlan, ms: number, settle = false): { key: string; steps: ScriptStep[]; from: number } {
  const base = screenOf(plan, ms, null, settle)
  const scene = (plan.scenes ?? []).find((x) => x.initial.length && ms >= x.from && ms < x.to)
  if (!scene) return base
  const first = plan.starts.findIndex((st, i) => st + plan.lengths[i] > scene.from)
  const { index, offsetMs } = locate(plan, ms)
  // 場景中間又重設了(segment 的 reset):重設優先,不套 initial
  if (plan.resetAt[index] > first) return base
  const instant = (list: ScriptStep[]) => list.map(instantStep)
  const pre = []
  for (let i = plan.resetAt[first]; i < first; i++) for (const a of actionsOf(plan.items[i])) pre.push(a.step)
  const now = plan.starts[index] + offsetMs
  const during: { start: number; step: ScriptStep }[] = []
  for (let i = first; i <= index; i++) for (const a of actionsOf(plan.items[i])) if (plan.starts[i] + a.at <= now && !(settle && plan.starts[i] + a.at === now && isSendStep(a.step))) during.push({ start: plan.starts[i] + a.at, step: a.step })
  const head = [...stageCarry(plan, plan.resetAt[first]), ...instant(pre), ...instant(scene.initial)]
  if (!during.length) return { key: `scene:${scene.id}:0`, steps: head, from: head.length }
  const { front, group, lead } = layout(during, now, settle)
  return {
    key: `scene:${scene.id}:${during.length}${settle ? ':s' : ''}`,
    steps: [...head, ...instant(front), ...group],
    from: head.length + front.length + lead,
  }
}

/** 播放條的章節:章節格式用章節名稱(mark);否則有場景以場景(有 title 的)為準,沒有場景退回 segment;at 是示範開頭加上起點(毫秒) */
export function chaptersOfPlan(plan: DemoPlan, at: number): { at: number; label: string }[] {
  if (plan.scenes?.length) return plan.scenes.flatMap((sc) => {
    const label = sc.mark ?? sc.title
    return label ? [{ at: at + sc.from, label }] : []
  })
  return plan.items.flatMap((item, i) => (item.segment ? [{ at: at + plan.starts[i], label: item.segment }] : []))
}

/** 照播放時的狀態把每一段從它的起點走一遍(重設的地方重新 init);動作不會、順序不對時丟錯,訊息指出項目 id */
export function simulateDemo<S>(items: DemoItem[], init: () => S, apply: (state: S, step: ScriptStep) => S, where: string): void {
  let state = init()
  for (const item of items) {
    if (item.segment !== undefined && item.reset !== false) state = init()
    for (const { step } of actionsOf(item)) {
      try {
        state = apply(state, step)
      } catch (e) {
        throw new Error(`${where}:demo 項目「${item.id}」${JSON.stringify(step)}:${e instanceof Error ? e.message : e}`)
      }
    }
  }
}

export type DemoPlan = {
  items: DemoItem[]
  /** 每一項的長度、起點與總長(毫秒) */
  lengths: number[]
  starts: number[]
  total: number
  /** 每一項屬於哪個大段、哪些階段(沿用之後的結果) */
  segment: string[]
  sections: number[][]
  /** 每一項的畫面要從哪一項開始算(最近一個重設的地方) */
  resetAt: number[]
  /** 場景(腳本的 scenes 換算過的);沒寫場景是 undefined */
  scenes?: PlanScene[]
  /** 每一項裡有配音的角色台詞(沒配音設定或沒音檔的是空清單) */
  lines: PlanLine[][]
}

/** 瞬間重播一步(ms: 1);layout 步驟多帶 replay: true,舞台據此判斷「這是舊 layout 重送」(不靠 ms,腳本作者自己寫 ms:0/1 的硬切 layout 仍要淡) */
export const instantStep = (step: ScriptStep): ScriptStep => ({ ...step, ms: 1, ...('layout' in step ? { replay: true } : {}) }) as ScriptStep

/** 角色台詞的配音在動作開始後多久出現(毫秒;和舞台 stage.ts 的 LINE_DELAY 同值) */
export const LINE_DELAY = 300
/** 旁白字幕與語音在這一項開始後多久出現(和 stage.ts 的 NARRATION_DELAY 同值) */
const NARRATION_DELAY = 150
/** 台詞與前一段聲音之間至少留多久 */
const LINE_GAP = 200
/** 台詞念完後動作再多留多久(和舞台一致) */
const LINE_TAIL = 300

/** 角色自己的聲音(腳本 voice.speakers):speakers 有列的演員、而且 ms 查得到音檔長度的 do.say 才是有配音的台詞;focus 是 do 沒寫 on 時的演員 */
export type DemoSpeech = { speakers: Record<string, unknown>; focus?: string; ms: (text: string) => number | undefined }
/** k:這句台詞是 actionsOf(item) 的第幾個動作;text:台詞;at:項目開始後幾毫秒開始念;ms:音檔長度 */
export type PlanLine = { k: number; text: string; at: number; ms: number }

/**
 * 一項裡的角色台詞排進時間:台詞在動作的 at 之後 LINE_DELAY 念;旁白有語音時,台詞排在旁白念完之後(旁白與台詞、台詞與台詞都不重疊,
 * 旁白不暫停,是台詞往後讓);台詞沒音檔就不排(只當一般動作,不延長項目)
 */
export function planLines(item: DemoItem, speech?: DemoSpeech, sayMs: (line: string) => number = () => 0): PlanLine[] {
  if (!speech) return []
  // 旁白長度:有語音用語音,沒有就退回字幕時間(和 planDemo 的 sayMs 一致),不然 free=0、台詞會壓在字幕上
  const narr = item.say ? ((item.voice === false ? undefined : speech.ms(item.say)) ?? sayMs(item.say)) : undefined
  let free = narr != null ? NARRATION_DELAY + narr + LINE_GAP : 0
  const out: PlanLine[] = []
  actionsOf(item).forEach((a, k) => {
    const { say, on } = a.step as { say?: unknown; on?: unknown }
    const who = typeof on === 'string' ? on : speech.focus
    if (typeof say !== 'string' || !who || !speech.speakers[who] || item.muted?.includes(say)) return
    const ms = speech.ms(say)
    if (ms == null) return
    const at = Math.max(a.at + LINE_DELAY, free)
    out.push({ k, text: say, at, ms })
    free = at + ms + LINE_GAP
  })
  // voice:true 的台詞(不是 voice.speakers 本來就配的)
  for (const l of item.spoken ?? []) {
    const ms = speech.ms(l.text)
    if (ms == null || out.some((x) => x.text === l.text)) continue
    const at = Math.max(l.at + LINE_DELAY, free)
    out.push({ k: -1, text: l.text, at, ms })
    free = at + ms + LINE_GAP
  }
  return out
}

/** sayMs:一句旁白多長(語音長度;沒語音依字數)。項目長度取 ms、旁白、最晚的 do.at、角色台詞念完 裡最長的;speech 見 DemoSpeech */
export function planDemo(items: DemoItem[], sayMs: (line: string) => number, speech?: DemoSpeech): DemoPlan {
  const plan: DemoPlan = { items, lengths: [], starts: [], total: 0, segment: [], sections: [], resetAt: [], lines: [] }
  let segment = ''
  let sections: number[] = []
  let reset = 0
  items.forEach((item, i) => {
    if (item.segment !== undefined) {
      segment = item.segment
      sections = []
      if (item.reset !== false) reset = i
    }
    if (item.section !== undefined) sections = [item.section].flat()
    const lines = planLines(item, speech, sayMs)
    const length = Math.max(item.ms ?? 0, item.say ? sayMs(item.say) : 0, ...actionsOf(item).map((a) => a.at), ...lines.map((l) => l.at + l.ms + LINE_TAIL))
    plan.lines.push(lines)
    plan.segment.push(segment)
    plan.sections.push(sections)
    plan.resetAt.push(reset)
    plan.lengths.push(length)
    plan.starts.push(plan.total)
    plan.total += length
  })
  return plan
}

/** 示範裡會改變畫面位置的操作:點擊、主幹訊號;sel 是畫面上被點的元素。互動模式用它把「學員做到哪」換算回時間軸 */
export const placesOf = (plan: DemoPlan): { index: number; ms: number; sel: string }[] =>
  plan.items.flatMap((item, index) =>
    actionsOf(item).flatMap((a) => {
      const step = a.step as { click?: unknown; signal?: unknown; base?: { click?: unknown; signal?: unknown } }
      const click = step.click ?? step.base?.click
      const signal = step.signal ?? step.base?.signal
      const sel = typeof click === 'string' ? click : typeof signal === 'string' ? `[data-bw-signal="${signal}"]` : null
      // 做完那一下再多一點(看得到結果),但不跨到下一項
      const ms = Math.max(plan.starts[index], Math.min(plan.starts[index] + a.at + 600, (plan.starts[index + 1] ?? plan.total) - 100))
      return sel ? [{ index, ms, sel }] : []
    }),
  )

export type Position = { index: number; offsetMs: number }

/** 示範的第 ms 毫秒落在哪一項(開頭之前算第一項,超過結尾停在最後一項的結尾) */
export function locate(plan: DemoPlan, ms: number): Position {
  const at = Math.max(0, ms)
  for (let index = 0; index < plan.items.length; index++) if (at < plan.starts[index] + plan.lengths[index]) return { index, offsetMs: at - plan.starts[index] }
  const index = plan.items.length - 1
  return { index, offsetMs: plan.lengths[index] }
}

/** 某個大段(的某一階段)從哪一項開始;沒有是 -1 */
export const startOf = (plan: DemoPlan, segment: string, section?: number): number =>
  plan.items.findIndex((_, i) => plan.segment[i] === segment && (section === undefined || plan.sections[i].includes(section)))

/** 示範走完後,時間軸上同一位演員的動作;at 從示範開頭起算(毫秒) */
export type DemoTail = { at: number; step: ScriptStep }[]

/** 示範做完的樣子要做哪些動作(都是瞬間完成) */
export const doneSteps = (plan: DemoPlan): ScriptStep[] => screenOf(plan, plan.total).steps.map(instantStep)

/** 示範走完、又輪到後面的動作時的畫面(寫法同 screenOf);還沒有後面的動作是 null */
export function screenAfter(plan: DemoPlan, ms: number, tail: DemoTail = []): { key: string; steps: ScriptStep[]; from: number } | null {
  const done = tail.filter((x) => x.at <= ms)
  const last = done.at(-1)
  if (ms < plan.total || !last) return null
  const before = [...doneSteps(plan), ...done.slice(0, -1).map((x) => instantStep(x.step))]
  return { key: `after:${done.length}`, steps: [...before, last.step], from: before.length + (ms - last.at) }
}

/** 學員正在看另一個大段(影片停著,只是另一個檢視位置);section 是從那一段的哪一階段看起 */
export type DemoView = { segment: string; section?: number; offsetMs: number }

/**
 * 舞台層級的狀態(layout 的 rail 與 inset、spotlight)不是演員的狀態:演員在大段重設(reset)時從頭來,舞台的版位與聚光不跟著重設,
 * 和影片時間軸一樣一路保留到下一個 layout / spotlight 步驟。回傳 upto 項之前(不含)最後的 layout 與非空 spotlight,瞬間套用(ms: 1)。
 */
export function stageCarry(plan: DemoPlan, upto: number): ScriptStep[] {
  let lay: LayoutSpec | undefined
  let yst: YieldState | undefined // yield 是狀態步驟:合併 spec 只留最後一步會丟掉 true 之後的 { fade },所以另外照步驟算,重送時拆成獨立步驟
  let spot: string | null | undefined
  let scenes: unknown[] = [] // 換景是疊加的:照順序全部重送(關掉之前的不用)
  // 要沿用哪些動詞由登記表的 carry 決定;這裡寫每一個怎麼累積
  const collect: Record<CarryKind, (value: unknown) => void> = {
    layout: (value) => {
      const l = value as LayoutSpec
      lay = mergeSpec(lay, l)
      if (l.yield !== undefined) yst = yieldStep(yst ?? YIELD_OFF, l.yield)
    },
    spotlight: (value) => void (spot = value as string | null),
    scenery: (value) => void (scenes = value === false ? [false] : [...scenes, value]),
  }
  for (const item of plan.items.slice(0, Math.max(0, upto))) {
    for (const a of actionsOf(item)) {
      const st = a.step as Record<string, unknown>
      if (!st || typeof st !== 'object') continue
      for (const k of CARRY_KINDS) if (k in st) collect[k](st[k])
    }
  }
  const out: ScriptStep[] = []
  // 重設後瞬間套用:過渡時間 0(layout.ms),不再演一次縮放動畫
  if (lay !== undefined) {
    const { yield: _y, ...rest } = lay
    out.push({ layout: { ...rest, ms: 0 }, ms: 1, replay: true } as unknown as ScriptStep)
    if (yst) {
      out.push({ layout: { yield: yst.on, ms: 0 }, ms: 1, replay: true } as unknown as ScriptStep)
      if (yst.on && yst.fade) out.push({ layout: { yield: { fade: true }, ms: 0 }, ms: 1, replay: true } as unknown as ScriptStep)
    }
  }
  if (spot) out.push({ spotlight: spot, ms: 1 } as unknown as ScriptStep)
  for (const scenery of scenes) out.push({ scenery, ms: 1 } as unknown as ScriptStep)
  return out
}

/**
 * 這一刻的畫面:演員從初始狀態依序做 steps,畫在第 from 毫秒。前面做完的動作各 1ms,所以 from = 做完幾個 + 目前這個演到第幾毫秒。
 * key 一樣代表 steps 一樣(只有時間往前走)。完全由 plan、示範裡的時間 ms 與檢視位置算出,和之前畫過什麼無關
 */
export function screenOf(plan: DemoPlan, ms: number, view?: DemoView | null, settle = false): { key: string; steps: ScriptStep[]; from: number } {
  const instant = (list: ScriptStep[]) => list.map(instantStep)
  const stepsIn = (from: number, to: number) => plan.items.slice(from, to).flatMap((item) => actionsOf(item).map((a) => a.step))
  if (view) {
    // 看別段:之前的瞬間做完,那一段的動作接連演一遍(用演員自己的速度,不照旁白的長短)
    const { segment, section, offsetMs } = view
    const first = startOf(plan, segment, section)
    const segmentStart = startOf(plan, segment)
    const end = plan.segment.lastIndexOf(segment) + 1
    const base = stepsIn(plan.resetAt[segmentStart], first)
    const shown = stepsIn(first, end).map((step) => {
      const copy = { ...step } as ScriptStep & { ms?: number }
      delete copy.ms
      return copy as ScriptStep
    })
    const carry = stageCarry(plan, plan.resetAt[segmentStart])
    return { key: `view:${segment}:${section ?? ''}${carry.length ? ':c' : ''}`, steps: [...carry, ...instant(base), ...shown], from: carry.length + base.length + offsetMs }
  }
  const { index, offsetMs } = locate(plan, ms)
  const reset = plan.resetAt[index]
  const now = plan.starts[index] + offsetMs
  const done: { start: number; step: ScriptStep }[] = []
  for (let i = reset; i <= index; i++) {
    for (const a of actionsOf(plan.items[i])) if (plan.starts[i] + a.at <= now && !(settle && plan.starts[i] + a.at === now && isSendStep(a.step))) done.push({ start: plan.starts[i] + a.at, step: a.step })
  }
  const carry = stageCarry(plan, reset)
  if (!done.length) return { key: `main:${reset}:0${carry.length ? ':c' : ''}`, steps: carry, from: carry.length }
  // 同一刻開始的動作一起演
  const { front, group, lead } = layout(done, now, settle)
  return {
    key: `main:${reset}:${done.length}${settle ? ':s' : ''}${carry.length ? ':c' : ''}`,
    steps: [...carry, ...instant(front), ...group],
    from: carry.length + front.length + lead,
  }
}
