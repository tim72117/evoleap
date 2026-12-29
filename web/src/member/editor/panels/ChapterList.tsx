// 章節格式的清單:章節 → 場景。點場景跳到那一段,右邊屬性面板編輯;新增、刪除、搬移可用復原(Ctrl+Z)。
import { useState, type DragEvent, type KeyboardEvent } from 'react'
import { addChapter, addScene, chaptersOf, moveChapter, moveScene, removeChapter, removeScene, renameChapter, stepChapter, stepScene } from '../chaptersModel'
import { editorStore, useEditor } from '../editorStore'
import s from './panels.module.css'

const time = (ms: number): string => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`

export function ChapterList() {
  const script = useEditor((x) => x.script)
  const scenes = useEditor((x) => x.timeline.scenes)
  const selected = useEditor((x) => x.selection.scene)
  const chapters = chaptersOf(script) ?? []
  const sceneCount = chapters.reduce((n, c) => n + c.scenes.length, 0)
  // 拖曳排序:drag 是拖著的東西,drop 是目前指到的位置(列的上半 = 之前,下半 = 之後)
  const [drag, setDrag] = useState<{ kind: 'scene' | 'chapter'; id: string } | null>(null)
  const [drop, setDrop] = useState<{ id: string; after: boolean } | null>(null)
  const end = () => { setDrag(null); setDrop(null) }
  const lower = (e: DragEvent) => { const r = e.currentTarget.getBoundingClientRect(); return e.clientY > r.top + r.height / 2 }
  const start = (kind: 'scene' | 'chapter', id: string) => (e: DragEvent) => {
    e.stopPropagation()
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', id)
    setDrag({ kind, id })
  }
  const over = (id: string) => (e: DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const after = lower(e)
    if (drop?.id !== id || drop.after !== after) setDrop({ id, after })
  }
  const mark = (id: string) => (drop?.id === id ? (drop.after ? s.dropAfter : s.dropBefore) : '')
  const dropScene = (chapterId: string, beforeId: string | null) => {
    if (drag?.kind === 'scene') void editorStore.edit((d) => moveScene(d, drag.id, chapterId, beforeId))
    end()
  }
  // 鍵盤:Alt+↑/↓
  const altArrow = (move: (dir: -1 | 1) => void) => (e: KeyboardEvent) => {
    if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return
    e.preventDefault()
    e.stopPropagation()
    move(e.key === 'ArrowUp' ? -1 : 1)
  }
  const goto = (id: string) => {
    editorStore.select({ scene: id, step: null, actor: null })
    editorStore.setUi({ rightTab: 'inspector' })
    const t = scenes.find((x) => x.id === id)
    if (t) editorStore.seek(t.start)
  }
  const rename = (id: string, current: string) => {
    const title = window.prompt('章節名稱', current)
    if (title !== null) void editorStore.edit((d) => renameChapter(d, id, title.trim()))
  }
  const btn = (label: string, title: string, onClick: () => void, disabled = false, danger = false) => (
    <button type="button" className={`${s.tool} ${danger ? s.toolDanger : ''}`} title={title} aria-label={title} disabled={disabled} onClick={onClick}>{label}</button>
  )
  return (
    <>
      <div className={s.h} title="拖曳調整順序(鍵盤:Alt+↑/↓)">章節({chapters.length})</div>
      {chapters.map((c, ci) => {
        const name = c.title || c.id
        return (
          <div
            key={c.id}
            className={drag?.kind === 'chapter' ? mark(c.id) : ''}
            onDragOver={drag?.kind === 'chapter' ? over(c.id) : undefined}
            onDrop={drag?.kind === 'chapter' ? (e) => {
              e.preventDefault()
              const before = lower(e) ? chapters[ci + 1]?.id ?? null : c.id
              void editorStore.edit((d) => moveChapter(d, drag.id, before))
              end()
            } : undefined}
          >
            <div
              className={`${s.chapterHead} ${drag?.kind === 'scene' && drop?.id === c.id ? s.dropAfter : ''}`}
              draggable
              onDragStart={start('chapter', c.id)}
              onDragEnd={end}
              onDragOver={drag?.kind === 'scene' ? (e) => { e.preventDefault(); setDrop({ id: c.id, after: true }) } : undefined}
              onDrop={drag?.kind === 'scene' ? (e) => { e.preventDefault(); dropScene(c.id, c.scenes[0]?.id ?? null) } : undefined}
              onKeyDown={altArrow((dir) => void editorStore.edit((d) => stepChapter(d, c.id, dir)))}
            >
              <span className={s.chapterName} title={name} onDoubleClick={() => rename(c.id, c.title ?? '')}>{name}</span>
              <span className={s.tools}>
              {btn('✎', `章節「${name}」改名`, () => rename(c.id, c.title ?? ''))}
              {btn('✕', `刪除章節「${name}」`, () => {
                if (window.confirm(`刪除章節「${name}」和裡面的 ${c.scenes.length} 個場景?(可用 Ctrl+Z 復原)`)) void editorStore.edit((d) => removeChapter(d, c.id))
              }, chapters.length === 1, true)}
              </span>
              {btn('＋', `在「${name}」新增場景`, () => void editorStore.edit((d) => void addScene(d, c.id)))}
            </div>
            <div className={s.list}>
              {c.scenes.map((sc, si) => {
                const t = scenes.find((x) => x.id === sc.id)
                const label = sc.title || sc.id
                return (
                  <div
                    key={sc.id}
                    className={`${s.item} ${selected === sc.id ? s.itemOn : ''} ${drag?.kind === 'scene' ? mark(sc.id) : ''}`}
                    onClick={() => goto(sc.id)}
                    draggable
                    onDragStart={start('scene', sc.id)}
                    onDragEnd={end}
                    onDragOver={drag?.kind === 'scene' ? over(sc.id) : undefined}
                    onDrop={drag?.kind === 'scene' ? (e) => { e.preventDefault(); e.stopPropagation(); dropScene(c.id, lower(e) ? c.scenes[si + 1]?.id ?? null : sc.id) } : undefined}
                    onKeyDown={altArrow((dir) => void editorStore.edit((d) => stepScene(d, sc.id, dir)))}
                  >
                    <button type="button" className={`${s.ellipsis} ${s.plain}`} title={label} onClick={(e) => { e.stopPropagation(); goto(sc.id) }}>{label}</button>
                    <span className={s.meta}>
                      {sc.interact && <span className={s.pill}>互動</span>}
                      {t && <span className={s.muted}>{time(t.start)}</span>}
                    </span>
                    <span className={s.tools} onClick={(e) => e.stopPropagation()}>
                      {btn('✕', `刪除場景「${label}」`, () => {
                        if (window.confirm(`刪除場景「${label}」和裡面的內容?(可用 Ctrl+Z 復原)`)) void editorStore.edit((d) => removeScene(d, sc.id))
                      }, sceneCount === 1, true)}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}
      <div className={s.row}>{btn('＋章節', '新增章節', () => void editorStore.edit((d) => void addChapter(d)))}</div>
    </>
  )
}
