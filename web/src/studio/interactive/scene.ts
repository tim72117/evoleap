// 互動教學場景的資料處理(純函式,頁面在 InteractiveScenePage.tsx)。
//
// 互動點寫在腳本的 checkpoint 步驟上(id、options、free);舞台只把它當一般的練習點。
// 學員回答後,把對應的步驟插到互動點後面、重新載入舞台:回答就是時間軸的一部分,
// 所以畫面仍是時間的純函式(README 第 1 節),拖曳、倒轉、演員狀態都不用另外處理。
import { ACTOR_KINDS, STATIC_DROPPED_KINDS } from '../../live/stageVerbs'
import { usesFlatStage } from '../../live/flatStage'
import { checkPlace, type Placement } from '../../live/stageLayout'
import type { ScriptStep, StageScript } from '../../live/types'
import { checkDemo, checkScenes, doneSteps, type DemoItem, type DemoPlan, type DemoScene } from './demoEngine'
import { collectSetRefs } from '../../live/sceneryRegistry'

/** 「互動」標籤的圖示(游標點擊):課程清單用 */
export const INTERACTIVE_ICON = 'M14 4.1 12 6M5.1 8l-2.9-.8M6 12l-1.9 2M7.2 2.2 8 5.1M9.037 9.69a.498.498 0 0 1 .653-.653l11 4.5a.5.5 0 0 1-.074.949l-4.349 1.041a1 1 0 0 0-.74.739l-1.04 4.35a.5.5 0 0 1-.95.074z'

/** target:這個選項對應演員身上的哪個目標(把演員推到主畫面互動時,學員直接點它) */
export type MomentOption = { label: string; steps: ScriptStep[]; target?: string }
export type Moment = {
  id: string
  title: string
  body: string
  options: MomentOption[]
  /** 學員自己打字時演出的步驟,字串裡的 {{text}} 換成學員打的內容 */
  free?: { placeholder: string; steps: ScriptStep[] }
  /** 略過時的按鈕文字與演出的步驟(例如看示範);不寫就是單純略過。還沒回答就直接播放時也演這段,所以後面的內容可以接著它 */
  skip?: { label: string; steps: ScriptStep[] }
  /** 腳本寫 "skip": false:沒有略過鈕,一定要選一個選項才往下(還沒回答就直接播放時,照樣接著播、不演任何步驟) */
  noSkip?: boolean
  /** 腳本寫 "live": true:互動點出現時不暫停,旁白與時間軸照常播,學員邊播邊操作舞台;作答後從回應接著播 */
  live?: boolean
  /** 有 demo 的 live 互動點一律是這樣(不用寫參數,腳本寫的 "keep" 不再有作用):整段都在演員身上上課,demo 的動作接在目前狀態上、學員做過的不重置,
   * 走到結尾也留在演員上、不收回影片舞台(gitPractice/GuideLayer.tsx)。例外:env-tabs 的畫面只看播放位置(往回拖跟著回去),見 StaticActor 的 guided */
  keep?: boolean
  /** 腳本寫 "hideTitle": true:互動點的標題不顯示在畫面上(只留給螢幕閱讀器),標題還是用在進度紀錄 */
  hideTitle?: boolean
  /** 這個互動點回答過(或有示範)才會出現(後面的演出要接著前面的結果時用,例如先下指令才有確認提示) */
  requires?: string
  /**
   * 把演員推到主畫面互動時要聚焦的目標;choices 是沒有 target 的選項要放在哪個區域(例如輸入框裡);
   * zone 是互動區:演員的區塊(parts 的名稱),靜態互動時舞台太小也不收合,例如要學員點 Claude 的側欄時寫 ["sidebar"]
   * toggles 是學員可以自由點的東西(不是回答):每點一次,就直接點一下這位演員網頁上的元素(sel 是 CSS 選擇器),
   * 由網頁自己的 script.js 決定點了之後顯示或隱藏什麼;點完按選項(例如「看完了，繼續」)才往下。
   * 靜態互動(StaticActor)與推到主畫面(ActorPush,正式課程頁)都支援;推到主畫面時,離開互動點會把點過的還原
   * drag:學員可以拖演員身上的東西(目前是 kid-tree 的節點,拖放的位置見 kids/drag.ts),放下去就多演一步(例如 put);只用在靜態互動
   * split:靜態互動時把演員分成兩張卡片,排法和互動腳本的 cast 一樣:中間放網頁(only: "page")、旁邊的卡片放樹(only: "tree");
   *   拖曳在旁邊卡片的樹上,放下去兩張卡片一起演那一步(舞台的 react,不重新載入)。目前用在 kid-tree(網頁怎麼運作 1.2)
   * panel:寫 false 時停在這裡不自動打開側欄,學員只看到演員(靜態互動的操作點;作答的按鈕要放在演員上)
   * with:同一個靜態舞台再多載入這幾位頂層演員(cast 的代號):他們各自是舞台排位的單位(layout.place 排位置、大小、前後、顯示),
   *   示範動作用 on 指定演員;沒被排位時照 cast 的 hidden(寫 hidden: true 就不出現);學員操作(互動)期間只有 focus 演員可操作,with 的演員回到預設(通常是藏著)。不寫 = 只有 focus 一位
   * place: 動手時的初始排版,格式同 layout.place(演員代號或「演員:層」→ slot 或百分比矩形、z、show);只能排 focus 與 with 的演員,
   *   只用在靜態互動的乾淨舞台。學員開的工具面板、dock 照舊;不寫 = 原行為(全部鋪滿)
   */
  stage?: { focus: string; with?: string[]; operable?: string[]; choices?: string; zone?: string[]; toggles?: { sel: string; label: string }[]; drag?: boolean; split?: boolean; place?: Record<string, Placement> }
  /** 示範時間線:旁白一段接一段,到點觸發演員動作(demoEngine.ts、live/README.md) */
  demo?: DemoItem[]
  /** 場景:影片分段(章節)與互動區間的共通機制,範圍用 demo 項目 id 指定(demoEngine.ts DemoScene、live/README.md「場景」) */
  scenes?: DemoScene[]
  /** 互動腳本(live/README.md 第 2A.7 節):學員操作時演員怎麼回應;目前只用在靜態互動 */
  interact?: Interact
}

/**
 * 互動腳本的觸發點:點 target(「演員:目標」)就觸發 steps,從演員目前的狀態演起(舞台的 react)。
 * 寫了 again 時,同一個觸發點第偶數次點演 again(用來收回,例如框再點一次就消失);id 相同的觸發點算同一個
 */
export type InteractSpot = { target: string; id?: string; label: string; steps: ScriptStep[]; again?: ScriptStep[] }
/**
 * 互動腳本:cast 第一位是主要演員(放在中間),第二位放在旁邊的卡片(目前最多兩位);
 * until.picked:點過幾個不同的觸發點就觸發 done,選項在那之後才能按(沒寫 until 一開始就能按);
 * until.spot:點過這一個觸發點(id)才算完成(例如要補對那個符號),和 picked 擇一
 */
export type Interact = { cast: string[]; spots: InteractSpot[]; until?: { picked: number } | { spot: string }; done?: ScriptStep[] }

/** 觸發點的 id(沒寫就用 target) */
export const spotId = (spot: InteractSpot): string => spot.id ?? spot.target

/** 檢查互動腳本的寫法;不對就丟錯(載入時就知道) */
export function checkInteract(it: Interact, castIds: string[], where: string): void {
  if (!it.cast?.length || it.cast.length > 2) throw new Error(`${where}:interact.cast 要寫一到兩位演員`)
  for (const id of it.cast) if (!castIds.includes(id)) throw new Error(`${where}:interact.cast 的「${id}」不在演員表裡`)
  if (!it.spots?.length) throw new Error(`${where}:interact.spots 至少要有一個觸發點`)
  for (const spot of it.spots) {
    const owner = spot.target?.split(':')[0]
    if (!it.cast.includes(owner)) throw new Error(`${where}:觸發點「${spot.target}」的演員不在 interact.cast 裡`)
    if (!spot.label) throw new Error(`${where}:觸發點「${spot.target}」要寫 label(按鈕的名稱)`)
    if (!spot.steps?.length) throw new Error(`${where}:觸發點「${spot.target}」要寫 steps`)
    for (const st of [...spot.steps, ...(spot.again ?? [])]) {
      const on = (st as { on?: string }).on
      if (on && !it.cast.includes(on)) throw new Error(`${where}:觸發點「${spot.target}」的步驟用到不在 interact.cast 裡的「${on}」`)
    }
  }
  const ids = new Set(it.spots.map(spotId))
  if (it.until && 'spot' in it.until) {
    if (!ids.has(it.until.spot)) throw new Error(`${where}:until.spot 的「${it.until.spot}」不是觸發點的 id`)
  } else if (it.until && !(it.until.picked >= 1 && it.until.picked <= ids.size)) throw new Error(`${where}:until.picked 要在 1 到 ${ids.size} 之間`)
}

/** 互動腳本的 until 達成了沒:counts 是每個觸發點(依 id)點了幾次;沒寫 until 一律算達成 */
export function untilReached(until: Interact['until'], counts: Record<string, number>): boolean {
  if (!until) return true
  if ('spot' in until) return (counts[until.spot] ?? 0) > 0
  return Object.values(counts).filter((n) => n > 0).length >= until.picked
}

/** 互動點能不能直接在演員身上回答:有對應的演員才行,要自己打字的也還是用詢問框 */
export const answersOnActor = (moment: Moment): boolean => !!moment.stage && !moment.free

/** 學員的回答:選了第幾個選項、自己打字,或略過(之後不再停下來) */
export type Answer = { option: number } | { text: string } | { skipped: true }
export type Answers = Record<string, Answer>

type CheckpointFields = { checkpoint?: string; keep?: boolean; hideTitle?: boolean; live?: boolean; body?: string; id?: string; options?: MomentOption[]; free?: Moment['free']; skip?: Moment['skip'] | false; requires?: string; stage?: Moment['stage']; interact?: Interact; demo?: unknown; scenes?: unknown }

/** 檢查 stage.with:演員代號清單,每位都在演員表裡、不重複、不是 focus */
export function checkWith(stage: NonNullable<Moment['stage']>, castIds: string[], where: string): void {
  const list = stage.with
  if (!Array.isArray(list) || !list.length || !list.every((x) => typeof x === 'string')) throw new Error(`${where}:stage.with 要寫演員代號的清單(至少一位)`)
  if (new Set(list).size !== list.length) throw new Error(`${where}:stage.with 有重複的演員`)
  for (const id of list) {
    if (id === stage.focus.split(':')[0]) throw new Error(`${where}:stage.with 不能包含 stage.focus 的演員「${id}」`)
    if (!castIds.includes(id)) throw new Error(`${where}:stage.with 的「${id}」不在演員表裡`)
  }
  checkOperable(stage, where)
}

/** 檢查 stage.place(初始排版):格式同 layout.place(不能寫 null),只能排這個靜態舞台載入的演員(actor = 主角,加 stage.with);層存不存在由舞台載入時檢查 */
export function checkStagePlace(stage: NonNullable<Moment['stage']>, actor: string, castIds: string[], where: string): void {
  if (stage.place === undefined) return
  if (stage.split) throw new Error(`${where}:stage.place 不能和 stage.split 一起寫`)
  let place: Record<string, Placement | null>
  try {
    place = checkPlace(stage.place)
  } catch (e) {
    throw new Error(`${where}:${(e as Error).message.replace('layout.place', 'stage.place')}`)
  }
  for (const [ref, p] of Object.entries(place)) {
    const id = ref.split(':')[0]
    if (!p) throw new Error(`${where}:stage.place.${ref} 要寫成物件(初始排版不用 null)`)
    if (p.initial) throw new Error(`${where}:stage.place.${ref} 不認得「initial」`)
    if (!castIds.includes(id)) throw new Error(`${where}:stage.place 的「${id}」不在演員表裡`)
    if (id !== actor && !stage.with?.includes(id)) throw new Error(`${where}:stage.place 的「${id}」要是 stage.focus 的演員或列在 stage.with 裡`)
  }
}

/** 點擊屬於誰:focus 演員自己、stage.operable 列的 with 演員;其他 with 演員(背景)回傳 undefined,不處理。點不到演員的位置(沒有 slot)算 focus */
export function pressOwner(cast: string | undefined, focus: string, operable?: readonly string[]): string | undefined {
  if (!cast || cast === focus) return focus
  return operable?.includes(cast) ? cast : undefined
}

/** 靜態層要不要接收點擊(不疊透明按鈕):focus 演員、或 stage.operable 列的演員,任一位有 selfPress 就接收;其他 with 演員(背景)不算 */
export function staticSelfPress(focus: string, operable: readonly string[] | undefined, hasSelfPress: (id: string) => boolean): boolean {
  return [focus, ...(operable ?? [])].some(hasSelfPress)
}

/** 檢查 stage.operable:stage.with 裡學員接手時也能操作的演員(清單,每位都在 stage.with、不重複) */
export function checkOperable(stage: NonNullable<Moment['stage']>, where: string): void {
  const list = stage.operable
  if (list === undefined) return
  if (!Array.isArray(list) || !list.length || !list.every((x) => typeof x === 'string')) throw new Error(`${where}:stage.operable 要寫演員代號的清單(至少一位)`)
  if (new Set(list).size !== list.length) throw new Error(`${where}:stage.operable 有重複的演員`)
  for (const id of list) if (!stage.with?.includes(id)) throw new Error(`${where}:stage.operable 的「${id}」不在 stage.with 裡`)
}

/** 列出腳本裡的互動點;id 或標題重複、沒有選項、requires 不是前面的互動點時丟錯(標題用來對應舞台的 stops) */
export function momentsOf(script: StageScript): Moment[] {
  const moments: Moment[] = []
  for (const raw of script.steps) {
    const s = raw as CheckpointFields
    if (!s.id || !s.checkpoint) continue
    if (!s.options?.length) throw new Error(`互動點「${s.id}」沒有選項`)
    if (moments.some((m) => m.id === s.id || m.title === s.checkpoint)) throw new Error(`互動點「${s.id}」的 id 或標題重複`)
    if (s.requires && !moments.some((m) => m.id === s.requires)) throw new Error(`互動點「${s.id}」的 requires 要指向前面的互動點`)
    if (s.interact) checkInteract(s.interact, Object.keys(script.cast ?? {}), `互動點「${s.id}」`)
    if (s.demo !== undefined && !s.live) throw new Error(`互動點「${s.id}」寫了 demo,要同時寫 "live": true`)
    if (s.demo !== undefined && !s.stage?.focus) throw new Error(`互動點「${s.id}」寫了 demo,要寫 stage.focus 指出示範的演員`)
    if (s.stage?.with !== undefined) checkWith(s.stage, Object.keys(script.cast ?? {}), `互動點「${s.id}」`)
    else if (s.stage?.operable !== undefined) throw new Error(`互動點「${s.id}」:stage.operable 要搭配 stage.with`)
    if (s.stage?.place !== undefined) {
      checkStagePlace(s.stage, s.interact?.cast[0] ?? s.stage.focus?.split(':')[0], Object.keys(script.cast ?? {}), `互動點「${s.id}」`)
      if (!usesFlatStage(script)) throw new Error(`互動點「${s.id}」:stage.place 只能用在乾淨舞台(腳本寫 "stage": "flat")`)
    }
    if (s.scenes !== undefined && s.demo === undefined) throw new Error(`互動點「${s.id}」寫了 scenes,要同時寫 demo`)
    const demo = s.demo === undefined ? undefined : checkDemo(s.demo, `互動點「${s.id}」`)
    const scenes = s.scenes === undefined || !demo ? undefined : checkScenes(s.scenes, demo, `互動點「${s.id}」`)
    moments.push({ demo, scenes, interact: s.interact, id: s.id, title: s.checkpoint, body: s.body ?? '', options: s.options, free: s.free, skip: s.skip || undefined, noSkip: s.skip === false || undefined, live: s.live || undefined, keep: (s.live && s.demo !== undefined) || undefined, hideTitle: s.hideTitle || undefined, requires: s.requires, stage: s.stage })
  }
  return moments
}

/** 收回一個回答;接在它後面的回答也一起收回,因為那些演出是接著這個結果的 */
export function withoutAnswer(moments: Moment[], answers: Answers, id: string): Answers {
  let next = { ...answers }
  delete next[id]
  for (const m of moments) if (m.requires === id) next = withoutAnswer(moments, next, m.id)
  return next
}

const fillText = (step: ScriptStep, text: string): ScriptStep =>
  Object.fromEntries(Object.entries(step).map(([k, v]) => [k, typeof v === 'string' ? v.split('{{text}}').join(text) : v])) as ScriptStep

function stepsOf(moment: CheckpointFields, answer: Answer | undefined): ScriptStep[] {
  if (!answer || 'skipped' in answer) return (moment.skip || undefined)?.steps ?? []
  if ('text' in answer) {
    if (!moment.free) throw new Error(`互動點「${moment.id}」不能自己打字`)
    return moment.free.steps.map((s) => fillText(s, answer.text))
  }
  const option = moment.options?.[answer.option]
  if (!option) throw new Error(`互動點「${moment.id}」沒有第 ${answer.option} 個選項`)
  return option.steps
}

/** 依學員的回答展開成舞台可以載入的腳本:回答的第一步標成章節,時間軸看得到;沒回答時演出示範;前置的互動點沒回答也沒示範時先拿掉 */
export function expandAnswers(script: StageScript, answers: Answers): StageScript {
  /** 前置的互動點有演出可以接:回答了選項或打字,或是有示範(沒回答、略過都會演示範) */
  const hasPerformance = (id: string): boolean => {
    const answer = answers[id]
    if (answer && !('skipped' in answer)) return true
    return script.steps.some((raw) => (raw as CheckpointFields).id === id && !!(raw as CheckpointFields).skip)
  }
  return {
    ...script,
    steps: script.steps.flatMap((raw) => {
      const s = raw as CheckpointFields
      if (s.id && s.requires && !hasPerformance(s.requires)) return []
      const answer = s.id ? answers[s.id] : undefined
      const chapter = answer && ('skipped' in answer ? (s.skip || undefined)?.label : '你的回答')
      const inserted = s.id ? stepsOf(s, answer) : []
      // 答過的 live 互動點不再念它自己的旁白(邊播邊互動時已經念過,回答後從這裡接著播會重講一次)
      let point = raw
      if (answer && s.live && 'narration' in raw) {
        const { narration: _heard, ...rest } = raw as Record<string, unknown>
        point = rest as typeof raw
      }
      return [point, ...inserted.map((x, i) => (i === 0 && chapter ? { ...x, chapter } : x))]
    }),
  }
}

/**
 * 示範之後的互動點(測驗)換一個靜態演員時用的腳本:在前面的示範互動點後面補上示範做完的動作,演員才不會回到示範前。
 * 只有網頁版課的演員(env-tabs):其他帶著做的演員,動作不一定能原樣重做。
 */
export function withDemosDone(script: StageScript, moments: Moment[], plans: Record<string, DemoPlan> | undefined, currentId: string): StageScript {
  const before = moments.slice(0, moments.findIndex((m) => m.id === currentId))
  const steps = (script.steps as Record<string, unknown>[]).flatMap((s) => {
    const m = before.find((x) => x.keep && x.id === s.id)
    const plan = m && plans?.[m.id]
    if (!plan || script.cast[(m.stage?.focus ?? '').split(':')[0]]?.actor !== 'env-tabs') return [s]
    return [s, ...(doneSteps(plan) as unknown as Record<string, unknown>[])]
  })
  return { ...script, steps: steps as unknown as ScriptStep[] }
}

/**
 * 靜態演員的舞台要載入的腳本:只留這位演員與他自己的動作,從頭演到互動點之前,沒有鏡頭、旁白與其他舞台效果。
 * 演員鋪滿舞台(這個舞台不縮放,大小就是畫面上的大小)。其他演員的動作整個拿掉(不能只拿掉出場):他們的狀態要連續才推算得出來。
 * kinds 是這位演員會的動作(演員定義的 kinds),用來判斷沒寫 on 的步驟是不是他的。
 * withActors:同一個舞台多載入的頂層演員(stage.with),他們自己的動作也留著;focus 演員之外的演員不可操作。
 * place:互動點的初始排版(stage.place),在最前面補一個 layout 步驟;沒寫就不補。
 */
export function staticScript(script: StageScript, answers: Answers, momentId: string, actor: string, kinds: readonly string[], withActors: readonly { id: string; kinds: readonly string[] }[] = [], place?: Record<string, Placement>): StageScript {
  const expanded = expandAnswers(script, answers).steps as Record<string, unknown>[]
  const end = expanded.findIndex((s) => s.id === momentId)
  if (end < 0) throw new Error(`腳本裡沒有互動點「${momentId}」`)
  const mine = [{ id: actor, kinds }, ...withActors]
  const steps = expanded.slice(0, end).flatMap((s) => {
    // 佈景不屬於任何演員:直接換到那一景(靜態舞台不淡化)
    if ('scenery' in s) return [{ scenery: s.scenery, ms: 1, pause: 0 }]
    if (STATIC_DROPPED_KINDS.some((k) => k in s)) return []
    const owner = ACTOR_KINDS.map((k) => s[k]).reduceRight((rest, v) => v ?? rest, s.on)
    if (owner !== undefined ? !mine.some((m) => m.id === owner) : !mine.some((m) => m.kinds.some((k) => k in s))) return []
    const { narration: _narration, chapter: _chapter, lessonStep: _lessonStep, focus: _focus, ...rest } = s
    // focus 通常是鏡頭要看哪裡(靜態舞台沒有鏡頭,拿掉);但演員本身有 focus 動作、這一步又沒有其他動作時,focus 就是動作本身,要留著
    if ('focus' in s && kinds.includes('focus') && !kinds.some((k) => k !== 'focus' && k in s)) return [{ ...rest, focus: s.focus }]
    return [rest]
  })
  // 靜態舞台只有這一位演員:不用鏡頭,也不用調度(blocking 的其他演員不在這份演員表裡)
  // with 的演員:一樣鋪滿(排位由 layout.place 決定),沒被排位時照腳本寫的 hidden;演員表的順序就是預設前後,focus(可操作的)排最後 = 最上層,不被 with 的演員蓋住(要不同順序用 layout.place 的 z)
  const extras = Object.fromEntries(withActors.map((w) => [w.id, { ...script.cast[w.id], place: 'full' as const }]))
  const initial = place && { layout: { place: Object.fromEntries(Object.entries(place).map(([ref, p]) => [ref, { ...p, initial: p }])) } }
  const usesScenery = JSON.stringify(script).includes('"scenery"')
  return { ...script, ...(usesScenery && { usesScenery, sceneryRefs: collectSetRefs(script) }), camera: undefined, blocking: undefined, cast: { ...extras, [actor]: { ...script.cast[actor], place: 'full', hidden: false } }, steps: (initial ? [initial, ...steps] : steps) as unknown as ScriptStep[] }
}

/** 靜態舞台依寬度要關掉哪些區塊:演員宣告可以收合、舞台比門檻窄、又不在互動區的 */
export function collapsedParts(collapsible: Readonly<Record<string, number>> | undefined, zone: string[] | undefined, width: number): Record<string, boolean> {
  return Object.fromEntries(
    Object.entries(collapsible ?? {})
      .filter(([part, below]) => width < below && !zone?.includes(part))
      .map(([part]) => [part, false]),
  )
}

/** 在課程原本的腳本裡找步驟:原本的腳本調整順序或改文字時,找不到就直接丟錯,提醒要一起更新互動版 */
export function stepFinder(steps: Record<string, unknown>[], file: string) {
  return (label: string, match: (s: Record<string, unknown>) => boolean, from = 0): number => {
    const i = steps.findIndex((s, k) => k >= from && match(s))
    if (i < 0) throw new Error(`課程腳本找不到「${label}」,要一起更新 ${file}`)
    return i
  }
}

/**
 * 點一下演員網頁裡真正的元素(stage.toggles 用)。stage.element('<演員>:sel:…') 拿到的是定位用的替身(量位置、鏡頭用),
 * 點它不會觸發網頁的程式,所以從網頁畫面(viewport,Shadow DOM 的宿主)裡找到真正的元素再點
 */
export function clickInPage(stage: { element(ref: string): HTMLElement | null }, actor: string, sel: string): void {
  const root = stage.element(`${actor}:viewport`)?.shadowRoot
  let el: HTMLElement | null = null
  try {
    el = root?.querySelector<HTMLElement>(sel) ?? null
  } catch {
    el = null // 選擇器不合法
  }
  if (el) el.click()
  else console.warn(`toggles:演員「${actor}」的網頁裡找不到「${sel}」`)
}


/** 演員網頁裡這個元素(或它外面的容器)有沒有被藏起來(帶 gone class) */
export function goneInPage(stage: { element(ref: string): HTMLElement | null }, actor: string, sel: string): boolean {
  try {
    return !!stage.element(`${actor}:viewport`)?.shadowRoot?.querySelector<HTMLElement>(sel)?.closest('.gone')
  } catch {
    return false
  }
}
