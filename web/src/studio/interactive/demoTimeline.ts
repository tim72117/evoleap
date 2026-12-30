// 示範清單併進主時間軸:互動點那一步拉長成整條示範的長度,每一項的旁白、字幕就是時間軸上的旁白與字幕。
// 所以播放條、拖曳、章節、播放暫停、速度、靜音、字幕、AI 頭像、進度紀錄全是播放器的同一個位置,沒有第二套時鐘。
import { PRESENCE_KINDS, RESPONSE_KINDS, STAGE_VERBS } from '../../live/stageVerbs'
import { ACTORS } from '../../live/actors'
import type { ScriptStep, StageCaption, StageNarration, StageScript } from '../../live/types'
import { actionsOf, LINE_DELAY, planDemo, planScenes, simulateDemo, type DemoItem, type DemoPlan, type DemoScene } from './demoEngine'

/** 沒有語音時,字幕停多久(毫秒) */
export const captionMs = (text: string): number => 800 + text.length * 190

/**
 * 把每個有 demo 的互動點那一步換成「長度 = 整條示範」(它自己的 narration 拿掉:開場白寫在 demo 第一項),
 * 下一步緊接在示範之後。腳本檔不變,只在載入舞台前換。
 */
export function withDemoTimeline(script: StageScript, demos: { id: string; demo?: DemoItem[]; scenes?: DemoScene[]; stage?: { focus?: string } }[], durations: Record<string, number> | undefined): { script: StageScript; plans: Record<string, DemoPlan> } {
  const plans: Record<string, DemoPlan> = {}
  for (const m of demos) {
    if (!m.demo) continue
    // 角色自己的聲音(voice.speakers):demo[].do 裡演員的 say 有音檔時,排進項目的時間(planLines)
    const speakers = script.voice?.speakers
    const speech = (speakers && Object.keys(speakers).length) || m.demo.some((d) => d.spoken) ? { speakers: speakers ?? {}, focus: m.stage?.focus?.split(':')[0], ms: (t: string) => durations?.[t] } : undefined
    plans[m.id] = planDemo(m.demo, (line) => durations?.[line] ?? captionMs(line), speech)
    if (m.scenes?.length) plans[m.id].scenes = planScenes(plans[m.id], m.scenes)
  }
  if (!Object.keys(plans).length) return { script, plans }
  const steps = script.steps.map((raw) => {
    const id = (raw as { id?: string }).id
    const plan = id ? plans[id] : undefined
    if (!plan) return raw
    const { narration: _opening, ...rest } = raw as Record<string, unknown>
    return { ...rest, ms: plan.total, pause: 0 } as unknown as ScriptStep
  })
  return { script: { ...script, steps }, plans }
}

/** 從時間軸的 at 開始的示範:每一句旁白與它的字幕時間 */
export function demoSpeech(plan: DemoPlan, at: number, durations: Record<string, number> | undefined): { narrations: StageNarration[]; captions: StageCaption[] } {
  const narrations: StageNarration[] = []
  const captions: StageCaption[] = []
  plan.items.forEach((item, i) => {
    if (!item.say) return
    const from = at + plan.starts[i]
    if (item.voice !== false) narrations.push({ at: from, text: item.say })
    captions.push({ from, to: from + Math.min(plan.lengths[i], durations?.[item.say] ?? captionMs(item.say)), text: item.say })
  })
  // 角色台詞的配音:不另外出字幕(畫面上有對話泡泡)
  plan.items.forEach((_item, i) => {
    for (const l of plan.lines[i] ?? []) narrations.push({ at: at + plan.starts[i] + l.at, text: l.text })
  })
  narrations.sort((a, b) => a.at - b.at)
  return { narrations, captions }
}

/** 從時間軸的 at 開始的示範裡,角色自己的台詞(demo[].do 的 say 有配音的)與它的開始時間;不含旁白。呼吸燈只跟這些的音量 */
export function demoSpeakerLines(plan: DemoPlan, at: number): StageNarration[] {
  return plan.items.flatMap((_item, i) => (plan.lines[i] ?? []).map((l) => ({ at: at + plan.starts[i] + l.at, text: l.text }))).sort((a, b) => a.at - b.at)
}

/** 照清單順序把動作套到演員的狀態上,演員不會的、狀態對不上的在載入時就報出來(指出項目 id) */
export function checkDemoActions(demo: DemoItem[], script: StageScript, actor: string, where: string, keep = false, scenes: DemoScene[] = [], withIds: readonly string[] = []): void {
  const defOf = (id: string) => ACTORS[script.cast?.[id]?.actor ?? '']
  const def = defOf(actor)
  if (!script.cast?.[actor] || !def?.init || !def.apply) throw new Error(`${where}:demo 的演員「${actor}」不能示範(要有狀態)`)
  // 動作屬於誰:寫了 on 就是那一位(只能是 focus 或 stage.with 的演員),沒寫就是 focus
  const ownerOf = (step: Record<string, unknown>): string => {
    const on = step.on
    if (on === undefined) return actor
    if (typeof on !== 'string' || (on !== actor && !withIds.includes(on))) throw new Error(`「on」寫的演員「${String(on)}」不是 stage.focus「${actor}」也不在 stage.with(${withIds.join('、') || '沒有'})裡`)
    return on
  }
  for (const sc of scenes) for (const a of [sc.entry?.flow ?? sc.initial ?? []].flat()) {
    const { at: _at, ...step } = a as Record<string, unknown>
    // layout / spotlight / show / focus 是舞台層的動詞,不是演員的動作
    if ('focus' in step || [...RESPONSE_KINDS, ...PRESENCE_KINDS].some((k) => k in step)) continue
    const who = ownerOf(step)
    if (!defOf(who)?.kinds.find((k) => k in step)) throw new Error(`${where}:scenes 場景「${sc.id}」的 ${sc.entry ? 'entry.flow' : 'initial'} ${JSON.stringify(step)}:「${who}」沒有這個動作`)
  }
  // keep:動作接在學員做過的狀態上,做不到就跳過,這裡只檢查演員會不會這個動作;每位演員各自一份狀態
  const states: Record<string, unknown> = {}
  const init = (): void => {
    for (const id of [actor, ...withIds]) {
      const d = defOf(id)
      states[id] = d?.init ? d.init((script.cast[id].props ?? {}) as never) : undefined
    }
  }
  simulateDemo<void>(
    demo,
    init,
    (_state, step) => {
      // 舞台層級的 layout / spotlight(版位與聚光)不是演員的動作,由舞台演(stage.react),這裡不檢查演員
      if (RESPONSE_KINDS.some((k) => k in step)) return
      const who = ownerOf(step as Record<string, unknown>)
      const d = defOf(who)
      const kind = d?.kinds.find((k) => k in step)
      if (!kind) throw new Error(`「${who}」沒有這個動作`)
      if (!keep && d.apply) states[who] = d.apply(states[who] as never, kind as never, step as never)
    },
    where,
  )
}

/**
 * 錄影工具用:把示範清單直接展開成主時間軸上的步驟(課程播放器是另外疊一層靜態演員來演,錄影只有舞台這一層)。
 * 時間與 withDemoTimeline 完全一致:互動點那一步長度 0,後面每一項依 planDemo 的起點與長度排好,旁白在項目開頭。
 * 示範的動作寫給 stage.focus 的演員(owner);項目的 reset 在這裡不處理(狀態一路累積)。
 */
export function flattenDemos(script: StageScript, demos: { id: string; demo?: DemoItem[]; scenes?: DemoScene[]; stage?: { focus?: string } }[], durations: Record<string, number> | undefined): StageScript {
  const { script: timed, plans } = withDemoTimeline(script, demos, durations)
  if (!Object.keys(plans).length) return script
  const steps = timed.steps.flatMap((raw): ScriptStep[] => {
    const id = (raw as { id?: string }).id
    const plan = id ? plans[id] : undefined
    if (!plan) return [raw]
    const owner = (demos.find((m) => m.id === id)?.stage?.focus ?? '').split(':')[0]
    const kinds = (owner && ACTORS[script.cast?.[owner]?.actor ?? '']?.kinds) || []
    const out: ScriptStep[] = [{ ...(raw as object), ms: 0, pause: 0 } as unknown as ScriptStep]
    plan.items.forEach((item, i) => {
      const length = plan.lengths[i]
      const lines = plan.lines[i] ?? []
      // 有配音的台詞:動作挪到台詞的開始時間(扣掉舞台的 LINE_DELAY),錄影時旁白與台詞一樣不重疊;
      // 順序維持 actionsOf 的原順序(與 planLines/即時播放一致):不重排,後面的動作不早於前一個(被推後的台詞會把後面的一起帶到同一刻)
      let prev = 0
      const actions = actionsOf(item).map((a, k) => {
        const l = lines.find((x) => x.k === k)
        prev = Math.max(prev, l ? l.at - LINE_DELAY : a.at)
        return { ...a, at: prev }
      })
      const pieces: Record<string, unknown>[] = []
      if (!actions.length || actions[0].at > 0) pieces.push({ wait: actions[0]?.at ?? length, ms: actions[0]?.at ?? length, pause: 0 })
      actions.forEach((a, k) => {
        const step = { ...a.step } as Record<string, unknown>
        // mid 只在主時間軸有效(即時播放的示範不理它):錄影也拿掉,兩邊一致
        if ('scenery' in step) delete step.mid
        if (!('on' in step) && owner && kinds.some((kind) => kind in step)) step.on = owner
        const end = actions[k + 1]?.at ?? length
        // 換景的 ms 是淡化長度,展開後步驟長度是到下一個動作:淡化長度另外帶(fadeMs)
        pieces.push({ ...step, ms: step.ms ?? Math.max(1, end - a.at), pause: 0, ...('scenery' in step && { fadeMs: step.ms ?? STAGE_VERBS.scenery.ms }) })
      })
      if (item.say && pieces[0]) {
        // 第一塊本身是有配音的台詞時,同一步不能再有旁白:前面補一個極短的等待放旁白
        if (lines.some((l) => pieces[0].say === l.text)) pieces.unshift({ wait: 1, ms: 1, pause: 0 })
        pieces[0].narration = item.say
      }
      out.push(...(pieces as unknown as ScriptStep[]))
    })
    return out
  })
  return { ...timed, steps, voice: { ...script.voice, gap: 0 } as StageScript['voice'] }
}
