// 右鍵/插入選單的狀態與選單項目。
import { useCallback, useEffect, useState, type MouseEvent as RMouseEvent } from 'react'
import type { TimelineBlock } from '../contract'
import { addChapter, addScene, chaptersOf } from '../chaptersModel'
import { editorStore } from '../editorStore'
import { insertSceneryStep } from '../scenery/SceneryPanel'
import { insertIndexAt } from '../timelineOps'
import type { MenuItem, MenuState } from './constants'

export function useTimelineMenu() {
  const [menu, setMenu] = useState<MenuState>(null)
  const closeMenu = useCallback(() => setMenu(null), [])

  const openMenu = useCallback((e: { clientX: number; clientY: number }, items: MenuItem[]) => setMenu({ x: e.clientX, y: e.clientY, items }), [])
  useEffect(() => {
    if (!menu) return
    const close = () => setMenu(null)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('pointerdown', close)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('pointerdown', close)
      window.removeEventListener('keydown', esc)
    }
  }, [menu])

  const blockMenu = useCallback((e: RMouseEvent, b: TimelineBlock) => {
    e.preventDefault()
    e.stopPropagation()
    editorStore.select({ step: b.index >= 0 ? b.index : null, actor: b.actor })
    const ro = b.index < 0
    openMenu(e, [
      {
        label: '從這裡開始播放',
        onClick: () => {
          editorStore.seek(b.start)
          editorStore.play()
        },
      },
      { sep: true, label: '' },
      { label: '複製 (Ctrl+D)', disabled: ro, onClick: () => void editorStore.duplicateStep(b.index) },
      { label: '在此步前插入空白等待 1 秒', disabled: ro, onClick: () => void editorStore.insertStep(b.index, { wait: 1000 }) },
      {
        label: '設為章節起點…',
        disabled: ro,
        onClick: () => {
          const cur = typeof b.step.chapter === 'string' ? b.step.chapter : ''
          const name = window.prompt('章節名稱(留空 = 移除章節)', cur)
          if (name !== null) void editorStore.patchStep(b.index, { chapter: name.trim() || undefined })
        },
      },
      { sep: true, label: '' },
      { label: '刪除 (Delete)', danger: true, disabled: ro, onClick: () => void editorStore.removeStep(b.index) },
    ])
  }, [openMenu])

  /** 舞台自己的動作:在播放頭位置的步驟邊界插入 */
  const insertItems = (): MenuItem[] => {
    const st = editorStore.get()
    const chapters = chaptersOf(st.script)
    // 章節格式沒有步驟:插入的是場景與章節
    if (chapters) {
      const at = st.timeline.scenes.filter((x) => x.start <= st.time).at(-1)?.id
      const chapter = chapters.find((c) => c.scenes.some((x) => x.id === at)) ?? chapters.at(-1)
      return [
        ...(chapter ? [{ label: `在章節「${chapter.title || chapter.id}」最後新增場景`, onClick: () => void editorStore.edit((d) => void addScene(d, chapter.id)) }] : []),
        { label: '新增章節(接在這一章後面)', onClick: () => void editorStore.edit((d) => void addChapter(d, chapter?.id)) },
      ]
    }
    const idx = insertIndexAt(st.timeline.blocks, st.script?.steps?.length ?? 0, st.time)
    return [
      { label: `在播放頭位置插入(第 ${idx + 1} 步前)`, disabled: true },
      { label: '換景 { scenery }', onClick: () => void insertSceneryStep(idx) },
      { label: '等待 1 秒 { wait }', onClick: () => void editorStore.insertStep(idx, { wait: 1000 }) },
      {
        label: '章節卡 { card }…',
        onClick: () => {
          const title = window.prompt('章節卡標題', '新章節')
          if (title) void editorStore.insertStep(idx, { card: title })
        },
      },
    ]
  }
  const laneMenu = (e: RMouseEvent) => {
    if (e.target !== e.currentTarget) return
    e.preventDefault()
    openMenu(e, insertItems())
  }

  return { menu, closeMenu, openMenu, blockMenu, insertItems, laneMenu }
}
