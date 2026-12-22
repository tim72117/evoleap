// 場景異動通知:疊在預覽畫面上方,有場景被新增/修改/刪除時顯示約 4 秒後淡出;短時間內多筆合併成一則。
import { useEffect, useRef, useState } from 'react'
import type { SceneChange, SceneChangeEntry } from './contract'
import { editorStore, useEditor } from './editorStore'
import { describeChange } from './sceneDiff'
import styles from './SceneChangeToast.module.css'

const SHOW_MS = 4000
const FADE_MS = 500

type Line = { source: SceneChangeEntry['source']; change: SceneChange }

export function SceneChangeToast() {
  const entries = useEditor((s) => s.sceneChanges)
  const [lines, setLines] = useState<Line[]>([])
  const [fading, setFading] = useState(false)
  const seen = useRef<SceneChangeEntry | null>(entries[0] ?? null)
  const timers = useRef<number[]>([])

  useEffect(() => {
    const top = entries[0]
    if (!top || top === seen.current) return
    seen.current = top
    for (const t of timers.current) window.clearTimeout(t)
    setFading(false)
    setLines((cur) => [...(fading || cur.length === 0 ? [] : cur), ...top.changes.map((change) => ({ source: top.source, change }))])
    timers.current = [window.setTimeout(() => setFading(true), SHOW_MS), window.setTimeout(() => setLines([]), SHOW_MS + FADE_MS)]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries])
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), [])

  if (!lines.length) return null
  const shown = lines.slice(-4)
  return (
    <div className={`${styles.toast} ${fading ? styles.out : ''}`} role="status">
      <div className={styles.lines}>
        {shown.map((l, i) => (
          <div key={i} className={`${styles.line} ${styles[l.change.kind]}`}>
            <span className={styles.src}>{l.source === 'mcp' ? 'MCP' : '你'}</span>
            {describeChange(l.change)}
          </div>
        ))}
        {lines.length > shown.length && <div className={styles.line}>…還有 {lines.length - shown.length} 筆</div>}
      </div>
      <button
        className={styles.go}
        onClick={() => {
          const c = lines[lines.length - 1].change
          if (c.kind !== 'removed') editorStore.select({ step: c.step - 1 })
          editorStore.openScenesTab()
        }}
      >
        看場景
      </button>
    </div>
  )
}
