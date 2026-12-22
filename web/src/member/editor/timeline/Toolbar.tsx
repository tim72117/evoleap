// 時間軸上方工具列:插入、時間、吸附、適應寬度、縮放滑桿。
import { editorStore, useEditor } from '../editorStore'
import { formatTime } from '../timelineOps'
import styles from '../Timeline.module.css'
import type { MenuItem } from './constants'

export function Toolbar({ total, pps, snapOn, onSnap, onFit, onInsert, insertItems }: {
  total: number
  pps: number
  snapOn: boolean
  onSnap: (v: boolean) => void
  onFit: () => void
  onInsert: (at: { clientX: number; clientY: number }, items: MenuItem[]) => void
  insertItems: () => MenuItem[]
}) {
  const time = useEditor((s) => s.time)
  return (
    <div className={styles.bar}>
      <button onClick={(e) => onInsert({ clientX: e.currentTarget.getBoundingClientRect().left, clientY: e.currentTarget.getBoundingClientRect().bottom }, insertItems())} title="在播放頭位置插入舞台動作">
        ＋ 插入
      </button>
      <span className={styles.clock}>
        {formatTime(time)} <i>/ {formatTime(total)}</i>
      </span>
      <span className={styles.spacer} />
      <span className={styles.hint}>Ctrl+滾輪縮放 · Alt 不吸附 · 拖右緣調長度</span>
      <label title="吸附到播放頭與其他區塊邊界">
        <input type="checkbox" checked={snapOn} onChange={(e) => onSnap(e.target.checked)} />
        吸附
      </label>
      <button onClick={onFit}>適應寬度</button>
      <input type="range" min={8} max={400} step={1} value={pps} onChange={(e) => editorStore.setPxPerSec(Number(e.target.value))} title="縮放" />
    </div>
  )
}
