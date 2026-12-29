// 腳本面板:步驟清單(點一步跳到那一刻)與載入失敗的錯誤卡。
import type { ReactNode } from 'react'
import type { Step } from '../contract'
import { editorStore, useEditor } from '../editorStore'
import { ScriptErrorCard } from '../ScriptErrorCard'
import { useScriptError } from '../scriptError'
import { stepKindOf } from '../stepLabel'
import { useMcpGlow } from '../mcpActivity'
import s from './panels.module.css'
import { ChapterList } from './ChapterList'
import { chaptersOf } from '../chaptersModel'

export function ScriptPanel() {
  const script = useEditor((x) => x.script)
  const loaded = useEditor((x) => x.loaded)
  const blocks = useEditor((x) => x.timeline.blocks)
  const selStep = useEditor((x) => x.selection.step)
  const errStep = useScriptError()?.step
  const goto = (i: number) => {
    editorStore.select({ step: i })
    const b = blocks.find((x) => x.index === i)
    if (b) editorStore.seek(b.start)
  }
  const steps = (script?.steps ?? []) as unknown as Step[]

  return (
    <div className={s.root}>
      {loaded?.error && <ScriptErrorCard error={loaded.error} script={script} variant="full" />}
      {chaptersOf(script) ? <ChapterList /> : (<>
      <div className={s.h}>步驟({steps.length})</div>
      <div className={s.list}>
        {steps.map((st, i) => {
          const kind = stepKindOf(i, blocks, st)
          const nar = typeof st.narration === 'string' ? st.narration : ''
          return (
            <StepItem key={i} i={i} cls={`${s.item} ${selStep === i ? s.itemOn : ''} ${errStep === i + 1 ? s.itemErr : ''}`} onClick={() => goto(i)}>
              <span className={s.idx}>{errStep === i + 1 ? '⚠' : i + 1}</span><span className={s.kind}>{kind}</span>
              <span className={s.ellipsis}>{nar.length > 20 ? nar.slice(0, 20) + '…' : nar}</span>
            </StepItem>
          )
        })}
        {steps.length === 0 && <div className={s.muted} style={{ padding: 8 }}>沒有步驟</div>}
      </div>
      </>)}
    </div>
  )
}

/** 一列步驟;MCP 正在改這一步時亮呼吸燈 */
function StepItem({ i, cls, onClick, children }: { i: number; cls: string; onClick: () => void; children: ReactNode }) {
  const glow = useMcpGlow(`step:${i}`, true)
  return (
    <button className={`${cls} ${glow}`} onClick={onClick}>
      {children}
    </button>
  )
}
