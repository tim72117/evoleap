// 場景面板(唯讀):「腳本場景」(頂層 scenes)群組 + 互動點 → 場景樹,剛被異動的場景高亮 6 秒(新增綠、修改黃、刪除紅幽靈列),下方是最近異動清單。
import { useEffect, useMemo, useState } from 'react'
import type { SceneChange } from '../contract'
import { chaptersOf } from '../chaptersModel'
import { editorStore, useEditor } from '../editorStore'
import { ChapterList } from './ChapterList'
import { describeChange, locationLabel, sceneKey, sceneOutline, type OutlineScene } from '../sceneDiff'
import s from './panels.module.css'

const FLASH_MS = 6000

const fmtTime = (t: number): string => new Date(t).toLocaleTimeString('zh-TW', { hour12: false })
const KIND_CLASS = { added: s.scAdded, changed: s.scChanged, removed: s.scRemoved } as const

export function ScenesPanel() {
  const script = useEditor((x) => x.script)
  const entries = useEditor((x) => x.sceneChanges)
  const flash = useEditor((x) => x.sceneFlash)
  const blocks = useEditor((x) => x.timeline.blocks)
  const timelineScenes = useEditor((x) => x.timeline.scenes)
  const selStep = useEditor((x) => x.selection.step)
  const full = useMemo(() => sceneOutline(script), [script])
  const outline = full.checkpoints
  const topScenes = full.top
  const [now, setNow] = useState(() => Date.now())

  // 有高亮或幽靈列時每半秒更新一次,到期自動消失
  const active = Object.values(flash).some((t) => now - t < FLASH_MS) || entries.some((e) => now - e.at < FLASH_MS)
  useEffect(() => {
    setNow(Date.now())
    if (!active) return
    const id = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(id)
  }, [active, entries])

  // 最近 6 秒內的各場景異動種類(同一場景取最新);刪除的是幽靈列
  const recent = new Map<string, SceneChange>()
  for (const e of [...entries].reverse()) {
    if (now - e.at >= FLASH_MS) continue
    for (const c of e.changes) recent.set(sceneKey(c.checkpoint, c.step, c.scene, c.location === 'top'), c)
  }
  const allGhosts = [...recent.values()].filter((c) => c.kind === 'removed')
  const topGhosts = allGhosts.filter((c) => c.location === 'top')
  const ghosts = allGhosts.filter((c) => c.location !== 'top')
  const ghostsFor = (checkpoint: string, step: number) => ghosts.filter((c) => (checkpoint ? c.checkpoint === checkpoint : !c.checkpoint && c.step === step))
  const orphan = ghosts.filter((g) => !outline.some((o) => (g.checkpoint ? o.checkpoint === g.checkpoint : !o.checkpoint && o.step === g.step)))

  const goto = (step1: number) => {
    const i = step1 - 1
    editorStore.select({ step: i })
    const b = blocks.find((x) => x.index === i)
    if (b) editorStore.seek(b.start)
  }
  // 場景在時間軸上的真實起訖(預覽展開 demo 後才有);點場景 seek 到場景起點並選中該互動點那一步
  const timeOf = (step1: number, id: string) => timelineScenes.find((t) => t.step === step1 && t.id === id)
  const gotoScene = (step1: number, id: string) => {
    const t = timeOf(step1, id)
    if (!t) return goto(step1)
    editorStore.select({ step: step1 - 1 })
    editorStore.seek(t.start)
  }
  const fmtMs = (ms: number): string => {
    const sec = Math.max(0, Math.round(ms / 1000))
    return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`
  }
  const sceneRow = (sc: OutlineScene) => {
    const key = sceneKey(sc.checkpoint, sc.step, sc.id, sc.location === 'top')
    const kind = recent.get(key)?.kind
    const on = kind && kind !== 'removed' && now - (flash[key] ?? 0) < FLASH_MS
    const t = timeOf(sc.step, sc.id)
    return (
      <button key={`${sc.location}-${sc.id}`} className={`${s.scRow} ${on && kind ? KIND_CLASS[kind] : ''}`} onClick={() => gotoScene(sc.step, sc.id)}>
        <span className={s.scMain}>
          <span className={s.scTop}>
            <span className={s.scId}>{sc.id}</span>
            <span className={s.ellipsis}>{sc.title || <i className={s.muted}>(無標題)</i>}</span>
            {sc.interact && <span className={s.pill}>互動</span>}
            <span className={s.pill}>{locationLabel(sc.location)}</span>
          </span>
          <span className={s.scSub}>
            <span className={sc.invalid ? s.scBad : undefined}>
              {sc.from}→{sc.to}
              {sc.invalid ? ' 範圍無效' : ` · ${sc.demoCount} 項`}
            </span>
            {t && (
              <span>
                {fmtMs(t.start)}–{fmtMs(t.end)}
              </span>
            )}
          </span>
        </span>
      </button>
    )
  }
  const ghostRow = (g: SceneChange) => (
    <div key={`g-${g.checkpoint}-${g.step}-${g.scene}`} className={`${s.scRow} ${s.scRemoved} ${s.scGhost}`}>
      <span className={s.scId}>{g.scene}</span>
      <span className={s.ellipsis}>{g.title ?? ''}</span>
      <span className={s.pill}>已刪除</span>
    </div>
  )

  // 章節格式:清單就是「章節 → 場景」,點場景在右邊編輯
  if (chaptersOf(script)) return <div className={s.root}><ChapterList /></div>

  return (
    <div className={s.root}>
      <div className={s.h}>場景(唯讀)</div>
      {full.error && <div className={s.scBad}>場景設定有誤:{full.error}</div>}
      {outline.length === 0 && topScenes.length === 0 && topGhosts.length === 0 && orphan.length === 0 && !full.error && <div className={s.muted}>腳本裡還沒有場景</div>}
      {(topScenes.length > 0 || topGhosts.length > 0) && (
        <div className={s.scGroup}>
          <div className={s.scHead}>
            <span className={s.kind}>腳本場景</span>
            <span className={s.muted}>寫在腳本頂層</span>
          </div>
          {topScenes.map(sceneRow)}
          {topGhosts.map(ghostRow)}
        </div>
      )}
      {outline.map((o) => (
        <div key={o.step} className={s.scGroup}>
          <button className={`${s.scHead} ${selStep === o.step - 1 ? s.itemOn : ''}`} onClick={() => goto(o.step)}>
            <span className={s.idx}>{o.step}</span>
            <span className={s.kind}>{o.checkpoint || '互動點'}</span>
            <span className={s.ellipsis}>{o.title}</span>
          </button>
          {o.scenes.length === 0 && <div className={`${s.muted} ${s.scEmpty}`}>沒有場景(只有 demo)</div>}
          {o.scenes.map(sceneRow)}
          {ghostsFor(o.checkpoint, o.step).map(ghostRow)}
        </div>
      ))}
      {orphan.length > 0 && (
        <div className={s.scGroup}>
          <div className={s.scHead}>
            <span className={s.kind}>已不存在的互動點</span>
          </div>
          {orphan.map(ghostRow)}
        </div>
      )}
      <div className={s.h}>最近異動</div>
      {entries.length === 0 && <div className={s.muted}>還沒有場景異動(MCP 新增、修改、刪除場景時會出現在這裡)</div>}
      {entries.map((e, i) => (
        <div key={i} className={s.scLog}>
          <div className={s.scLogHead}>
            <span>{fmtTime(e.at)}</span>
            <span className={s.pill}>{e.source === 'mcp' ? 'MCP' : '你'}</span>
            <span className={s.muted}>第 {e.version} 版</span>
          </div>
          {e.changes.map((c, k) => (
            <div key={k} className={KIND_CLASS[c.kind]}>
              {describeChange(c)}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
