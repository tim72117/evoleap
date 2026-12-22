// 腳本面板:整份腳本 JSON 編輯 + 步驟清單 + 後端版本/載入結果。
import { useEffect, useRef, useState } from 'react'
import type { StageScript } from '../../../live/stage'
import type { Step } from '../contract'
import { editorStore, useEditor } from '../editorStore'
import { ScriptErrorCard } from '../ScriptErrorCard'
import { useScriptError } from '../scriptError'
import s from './panels.module.css'

/** 介面上先不顯示整份腳本 JSON 編輯框(要看或改請用步驟清單、屬性面板與 MCP);要打開把它改成 true */
const SHOW_SCRIPT_JSON = false

const KNOWN = ['narration', 'chapter', 'ms', 'pause', 'on']

/** 找 JSON 錯誤的行號(由錯誤訊息的 position 推算) */
function parseError(text: string, e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e)
  const m = /position (\d+)/.exec(msg)
  if (m) {
    const line = text.slice(0, Number(m[1])).split('\n').length
    return `第 ${line} 行:${msg}`
  }
  return msg
}

export function ScriptPanel() {
  const script = useEditor((x) => x.script)
  const version = useEditor((x) => x.version)
  const loaded = useEditor((x) => x.loaded)
  const saveError = useEditor((x) => x.saveError)
  const blocks = useEditor((x) => x.timeline.blocks)
  const selStep = useEditor((x) => x.selection.step)
  const errStep = useScriptError()?.step
  const [text, setText] = useState('')
  const [dirty, setDirty] = useState(false)
  const [err, setErr] = useState('')
  const dirtyRef = useRef(false)
  dirtyRef.current = dirty

  // 後端版本變了且沒有未存的編輯 → 同步文字
  useEffect(() => {
    if (script && !dirtyRef.current) setText(JSON.stringify(script, null, 2))
  }, [script, version])

  const format = () => {
    try { setText(JSON.stringify(JSON.parse(text), null, 2)); setErr('') } catch (e) { setErr(parseError(text, e)) }
  }
  const save = async () => {
    let v: StageScript
    try { v = JSON.parse(text) as StageScript } catch (e) { setErr(parseError(text, e)); return }
    if (!v || typeof v !== 'object' || !Array.isArray(v.steps) || typeof v.cast !== 'object') { setErr('腳本需要 cast 物件與 steps 陣列'); return }
    setErr('')
    if (await editorStore.replaceScript(v)) setDirty(false)
  }
  const goto = (i: number) => {
    editorStore.select({ step: i })
    const b = blocks.find((x) => x.index === i)
    if (b) editorStore.seek(b.start)
  }
  const steps = (script?.steps ?? []) as unknown as Step[]

  return (
    <div className={s.root}>
      <div className={s.row}>
        <span className={s.pill}>後端版本 v{version}</span>
        {loaded && (loaded.error ? <span className={s.err}>載入失敗</span> : <span className={s.pill}>已載入 · {(loaded.duration ?? 0) / 1000 | 0} 秒</span>)}
      </div>
      {loaded?.error && <ScriptErrorCard error={loaded.error} script={script} variant="full" />}
      {SHOW_SCRIPT_JSON && (
        <>
      <div className={s.h}>腳本 JSON{dirty ? '(未套用)' : ''}</div>
      <textarea className={`${s.textarea} ${s.mono}`} style={{ minHeight: 260, whiteSpace: 'pre', overflow: 'auto' }} spellCheck={false} wrap="off"
        value={text} onChange={(e) => { setText(e.target.value); setDirty(true) }} />
      {err && <div className={s.err}>{err}</div>}
      {saveError && <div className={s.err}>存檔失敗:{saveError}</div>}
      <div className={s.row} style={{ marginTop: 6 }}>
        <button className={s.btn} onClick={format}>格式化</button>
        <button className={s.btnPrimary} disabled={!dirty} onClick={() => void save()}>套用到後端</button>
        <button className={s.btn} disabled={!dirty} onClick={() => { if (script) setText(JSON.stringify(script, null, 2)); setDirty(false); setErr('') }}>還原</button>
      </div>
        </>
      )}
      <div className={s.h}>步驟({steps.length})</div>
      <div className={s.list}>
        {steps.map((st, i) => {
          const kind = Object.keys(st).find((k) => !KNOWN.includes(k)) ?? '—'
          const nar = typeof st.narration === 'string' ? st.narration : ''
          return (
            <button key={i} className={`${s.item} ${selStep === i ? s.itemOn : ''} ${errStep === i + 1 ? s.itemErr : ''}`} onClick={() => goto(i)}>
              <span className={s.idx}>{errStep === i + 1 ? '⚠' : i + 1}</span><span className={s.kind}>{kind}</span>
              <span className={s.ellipsis}>{nar.length > 20 ? nar.slice(0, 20) + '…' : nar}</span>
            </button>
          )
        })}
        {steps.length === 0 && <div className={s.muted} style={{ padding: 8 }}>沒有步驟</div>}
      </div>
    </div>
  )
}
