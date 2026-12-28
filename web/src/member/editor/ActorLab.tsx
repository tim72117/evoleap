// 角色預覽:挑一位演員,單獨預覽、編輯它的動作(暫存步驟),再加進主時間軸(或把時間軸上的一步載進來改)。
// 自己建一個小舞台(createStage,不用主預覽播放器),時間用 stage.renderAt 配 rAF 推進。
// 子元件與 hook 在 ./actorlab/。
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { AnyActor } from '../../live/types'
import { catalogEntry, defaultProps, kindsOf, listActors, loadActorDef, sampleStep } from './actorCatalog'
import type { Step } from './contract'
import { useEditor } from './editorStore'
import { ActorList, labIdOf } from './actorlab/ActorList'
import { PropsForm } from './actorlab/PropsForm'
import { StagePreview } from './actorlab/StagePreview'
import { StepEditor } from './actorlab/StepEditor'
import { TargetsPanel } from './actorlab/TargetsPanel'
import { errMsg, parseObj, pretty, type Row } from './actorlab/helpers'
import { useStagePreview } from './actorlab/useStagePreview'
import { useTimelineLink } from './actorlab/useTimelineLink'
import css from './ActorLab.module.css'

export function ActorLab() {
  const script = useEditor((s) => s.script)
  const selStep = useEditor((s) => s.selection.step)

  const [query, setQuery] = useState('')
  const [actorName, setActorName] = useState<string | null>(null)
  const [labId, setLabId] = useState('a')
  const [propsText, setPropsText] = useState('{}')
  const [rows, setRows] = useState<Row[]>([])
  const [selRow, setSelRow] = useState<number | null>(null)
  const [soloId, setSoloId] = useState<number | null>(null)
  const [origin, setOrigin] = useState<number | null>(null)
  const [def, setDef] = useState<AnyActor | null>(null)
  const [defErr, setDefErr] = useState<string | null>(null)
  const [newKind, setNewKind] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const seq = useRef(1)
  // 從腳本演員表挑出來的演員:腳本裡它的 props 被改(例如 MCP 改了畫面)時,還沒手動改過的預覽跟著更新
  const syncRef = useRef<{ castId: string; text: string } | null>(null)

  const flash = useCallback((m: string) => {
    setNotice(m)
    window.setTimeout(() => setNotice((cur) => (cur === m ? null : cur)), 2800)
  }, [])

  // ----- 目錄 -----
  const all = useMemo(() => listActors(), [])
  const inScript = useMemo(() => Object.entries(script?.cast ?? {}).map(([id, c]) => ({ id, actor: c.actor, props: c.props })), [script])
  const q = query.trim().toLowerCase()
  const match = (name: string, summary = ''): boolean => !q || name.toLowerCase().includes(q) || summary.toLowerCase().includes(q)
  const scriptActors = new Set(inScript.map((c) => c.actor))
  const others = all.filter((e) => !scriptActors.has(e.name) && match(e.name, e.summary))
  const used = inScript.filter((c) => match(c.actor, catalogEntry(c.actor).summary) || match(c.id))

  // ----- 解析編輯中的 props / 步驟 -----
  const parsed = useMemo(() => {
    const p = parseObj(propsText)
    const stepErrs: Record<number, string> = {}
    const steps: { id: number; step: Step }[] = []
    for (const r of rows) {
      const s = parseObj(r.text)
      if (s.err) stepErrs[r.id] = s.err
      else steps.push({ id: r.id, step: s.v as Step })
    }
    return { props: p.v, propsErr: p.err, steps, stepErrs, bad: !!p.err || Object.keys(stepErrs).length > 0 }
  }, [propsText, rows])

  const preview = useStagePreview({ actorName, labId, propsText, rows, soloId, parsed })
  const { setLoadErr } = preview

  // ----- 挑演員 -----
  const pick = useCallback(
    (name: string, opts: { castId?: string; props?: Record<string, unknown>; rows?: Step[]; origin?: number | null } = {}) => {
      setActorName(name)
      setLabId(opts.castId ?? labIdOf(name))
      const text = pretty(opts.props ?? defaultProps(null))
      setPropsText(text)
      syncRef.current = opts.castId && opts.props ? { castId: opts.castId, text } : null
      const rs = (opts.rows ?? []).map((s) => ({ id: seq.current++, text: pretty(s) }))
      setRows(rs)
      setSelRow(rs.length ? 0 : null)
      setSoloId(null)
      setOrigin(opts.origin ?? null)
      setDef(null)
      setDefErr(null)
      setLoadErr(null)
    },
    [setLoadErr],
  )

  useEffect(() => {
    const sync = syncRef.current
    if (!sync) return
    const cur = script?.cast?.[sync.castId]
    if (!cur) return
    const next = pretty((cur.props ?? {}) as Record<string, unknown>)
    if (next === sync.text) return
    // 使用者在預覽裡手動改過 props 就不覆蓋
    setPropsText((t) => {
      if (t !== sync.text) return t
      syncRef.current = { castId: sync.castId, text: next }
      return next
    })
  }, [script])

  useEffect(() => {
    if (!actorName) return
    let dead = false
    loadActorDef(actorName).then(
      (d) => {
        if (dead) return
        setDef(d)
        setNewKind((k) => (d.kinds.includes(k) ? k : d.kinds[0] ?? ''))
      },
      (e) => !dead && setDefErr(errMsg(e)),
    )
    return () => {
      dead = true
    }
  }, [actorName])

  const kinds = actorName ? kindsOf(def, actorName) : []
  const entry = actorName ? catalogEntry(actorName) : null

  // ----- 步驟編輯 -----
  const updateRow = (id: number, text: string): void => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, text } : r)))
  const addRow = (): void => {
    if (!newKind) return
    const step = sampleStep(newKind, script, actorName ?? undefined)
    const row = { id: seq.current++, text: pretty(step) }
    const at = selRow == null ? rows.length : selRow + 1
    setRows((rs) => [...rs.slice(0, at), row, ...rs.slice(at)])
    setSelRow(at)
  }
  const moveRow = (i: number, d: number): void => {
    const j = i + d
    if (j < 0 || j >= rows.length) return
    setRows((rs) => {
      const c = [...rs]
      ;[c[i], c[j]] = [c[j], c[i]]
      return c
    })
    setSelRow(j)
  }
  const dupRow = (i: number): void => {
    setRows((rs) => [...rs.slice(0, i + 1), { id: seq.current++, text: rs[i].text }, ...rs.slice(i + 1)])
    setSelRow(i + 1)
  }
  const delRow = (i: number): void => {
    const gone = rows[i]
    setRows((rs) => rs.filter((_, k) => k !== i))
    setSelRow((s) => (s == null ? null : Math.min(s, rows.length - 2) < 0 ? null : Math.min(s, rows.length - 2)))
    if (gone && soloId === gone.id) setSoloId(null)
  }
  const focusTarget = (t: string): void => {
    if (selRow == null || !rows[selRow]) return flash('先選一個步驟再指定 focus')
    const p = parseObj(rows[selRow].text)
    if (!p.v) return
    updateRow(rows[selRow].id, pretty({ ...p.v, focus: `${labId}:${t}` }))
  }

  // ----- 與主時間軸連動 -----
  const { addToTimeline, rowStep, loadFromTimeline, applyBack } = useTimelineLink({ actorName, labId, parsed, rows, selRow, origin, flash, pick })

  return (
    <div className={css.root}>
      <ActorList
        query={query}
        onQuery={setQuery}
        used={used}
        others={others}
        actorName={actorName}
        labId={labId}
        onPickUsed={(c) => pick(c.actor, { castId: c.id, props: c.props })}
        onPickOther={(name) => pick(name)}
      />

      {!actorName ? (
        <div className={css.empty}>從上面挑一位演員開始預覽</div>
      ) : (
        <>
          <div className={css.head}>
            <b>{actorName}</b>
            <span className={css.dim}>代號 {labId} · {kinds.length} 種動作</span>
          </div>
          {entry?.summary && <div className={css.dim}>{entry.summary}</div>}
          {defErr && <div className={css.err}>{defErr}</div>}

          <StagePreview
            frameRef={preview.frameRef}
            hostRef={preview.hostRef}
            ctl={preview.ctl}
            loadErr={preview.loadErr}
            bad={parsed.bad}
            playing={preview.playing}
            ms={preview.ms}
            dur={preview.dur}
            soloId={soloId}
            onClearSolo={() => setSoloId(null)}
          />

          <PropsForm text={propsText} err={parsed.propsErr} onChange={setPropsText} />

          <StepEditor
            rows={rows}
            kinds={kinds}
            newKind={newKind}
            onNewKind={setNewKind}
            selRow={selRow}
            onSelRow={setSelRow}
            parsed={parsed}
            onAdd={addRow}
            onUpdate={updateRow}
            onMove={moveRow}
            onDup={dupRow}
            onDel={delRow}
            onSolo={setSoloId}
            onAddOne={(i) => {
              const s = rowStep(i)
              if (s) void addToTimeline([s])
            }}
          />

          <div className={css.actions}>
            <button className={css.primary} disabled={!rows.length || parsed.bad} onClick={() => void addToTimeline(parsed.steps.map((s) => s.step))}>全部加入時間軸</button>
            <button className={css.btn} onClick={() => void loadFromTimeline()} disabled={selStep == null}>載入選中的一步</button>
            <button className={css.btn} onClick={() => void applyBack()} disabled={origin == null || !rows.length}>套用回第 {origin == null ? '–' : origin + 1} 步</button>
          </div>
          {notice && <div className={css.notice}>{notice}</div>}

          <TargetsPanel targets={entry?.targets ?? []} kinds={kinds} onFocus={focusTarget} />
        </>
      )}
      {!actorName && selStep != null && (
        <button className={css.btn} onClick={() => void loadFromTimeline()}>載入主時間軸選中的一步</button>
      )}
    </div>
  )
}
