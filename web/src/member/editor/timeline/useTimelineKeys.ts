// 鍵盤快捷鍵:Delete 刪除、空白鍵播放、左右方向鍵移動、Ctrl+D 複製。
import { useEffect } from 'react'
import { editorStore } from '../editorStore'
import { inTextField } from './constants'

export function useTimelineKeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (inTextField(e.target) || e.repeat) return
      const st = editorStore.get()
      const sel = st.selection.step
      const mod = e.ctrlKey || e.metaKey
      if (e.key === 'Delete' && sel !== null && !mod) {
        e.preventDefault()
        void editorStore.removeStep(sel)
      } else if (e.key === ' ' && !(e.target as HTMLElement | null)?.closest?.('button')) {
        e.preventDefault()
        editorStore.togglePlay()
      } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.altKey && !e.ctrlKey && !e.metaKey) {
        e.preventDefault()
        editorStore.seek(st.time + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1000 : 100))
      } else if (mod && e.key.toLowerCase() === 'd' && sel !== null) {
        e.preventDefault()
        void editorStore.duplicateStep(sel)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
