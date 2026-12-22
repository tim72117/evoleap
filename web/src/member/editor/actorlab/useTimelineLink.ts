// 與主時間軸連動:加入步驟、載入選中步驟、套用回原步驟。
import { ACTORS } from '../../../live/actors'
import { ensureActors } from '../../../live/actors/lazy'
import type { Step } from '../contract'
import { editorStore } from '../editorStore'
import { errMsg, parseObj, type Parsed, type Row } from './helpers'

interface Args {
  actorName: string | null
  labId: string
  parsed: Parsed
  rows: Row[]
  selRow: number | null
  origin: number | null
  flash: (m: string) => void
  pick: (name: string, opts: { castId?: string; props?: Record<string, unknown>; rows?: Step[]; origin?: number | null }) => void
}

export function useTimelineLink({ actorName, labId, parsed, rows, selRow, origin, flash, pick }: Args) {
  const addToTimeline = async (steps: Step[]): Promise<void> => {
    const st = editorStore.get()
    if (!st.script || !actorName) return flash('腳本尚未載入')
    if (!steps.length) return flash('沒有可加入的步驟')
    if (parsed.bad || !parsed.props) return flash('有 JSON 錯誤,先修正')
    const props = parsed.props
    const at = st.timeline.blocks.find((b) => b.index >= 0 && b.start >= st.time)
    const index = at ? at.index : st.script.steps.length
    const ok = await editorStore.edit((d) => {
      const cast = d.cast ?? (d.cast = {})
      let cid = cast[labId]?.actor === actorName ? labId : Object.keys(cast).find((k) => cast[k].actor === actorName)
      const add: Step[] = []
      if (!cid) {
        cid = labId
        for (let n = 2; cast[cid]; n++) cid = `${labId}${n}`
        cast[cid] = { actor: actorName, props, place: 'full' }
        add.push({ show: cid })
      }
      const mine = cid
      const others = Object.entries(cast).filter(([k]) => k !== mine)
      for (const s of steps) {
        const keys = Object.keys(s)
        const clash = others.some(([, c]) => c.actor === actorName || ACTORS[c.actor]?.kinds.some((k) => keys.includes(k)))
        add.push(clash && s.on === undefined ? { ...s, on: mine } : s)
      }
      d.steps.splice(index, 0, ...(add as never[]))
    })
    flash(ok ? `已加入 ${steps.length} 步(第 ${index + 1} 步起)` : '加入失敗,見頂列錯誤')
  }
  const rowStep = (i: number): Step | null => parseObj(rows[i]?.text ?? '').v ?? null

  const loadFromTimeline = async (): Promise<void> => {
    const sc = editorStore.get().script
    const idx = editorStore.get().selection.step
    if (!sc || idx == null || !sc.steps[idx]) return flash('主時間軸沒有選中的步驟')
    const step = sc.steps[idx] as Step
    const cast = sc.cast ?? {}
    try {
      await ensureActors(Object.values(cast).map((c) => c.actor))
    } catch (e) {
      return flash(errMsg(e))
    }
    const keys = Object.keys(step)
    const id =
      typeof step.on === 'string' && cast[step.on]
        ? step.on
        : Object.keys(cast).find((k) => ACTORS[cast[k].actor]?.kinds.some((kd) => keys.includes(kd)))
    if (!id) return flash('這一步不是演員的動作(舞台自己的動作不能在這裡編輯)')
    pick(cast[id].actor, { castId: id, props: cast[id].props, rows: [step], origin: idx })
    flash(`已載入第 ${idx + 1} 步`)
  }
  const applyBack = async (): Promise<void> => {
    if (origin == null) return
    const i = selRow ?? 0
    const s = rowStep(i)
    if (!s) return flash('該步驟 JSON 有錯')
    const ok = await editorStore.replaceStep(origin, s)
    flash(ok ? `已套用到第 ${origin + 1} 步` : '套用失敗,見頂列錯誤')
  }
  return { addToTimeline, rowStep, loadFromTimeline, applyBack }
}
