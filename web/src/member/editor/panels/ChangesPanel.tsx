// 異動頁籤:腳本被改動的紀錄(場景、角色、步驟數),標出是 MCP 還是你改的,新的在最上面。
import { useEditor } from '../editorStore'
import s from './panels.module.css'

const fmtTime = (t: number): string => new Date(t).toLocaleTimeString('zh-TW', { hour12: false })
const OP_CLASS = { added: s.scAdded, changed: s.scChanged, removed: s.scRemoved } as const
const KIND_LABEL = { scene: '場景', character: '角色', steps: '步驟', project: '影片設定' } as const

export function ChangesPanel() {
  const log = useEditor((x) => x.changeLog)
  return (
    <div className={s.root}>
      <div className={s.h}>異動紀錄</div>
      {log.length === 0 && <div className={s.muted}>還沒有異動(MCP 或你改了場景、角色、步驟時會記在這裡)</div>}
      {log.map((e, i) => (
        <div key={`${e.at}-${i}`} className={s.scLog}>
          <div className={s.scLogHead}>
            <span>{fmtTime(e.at)}</span>
            <span className={s.pill}>{e.source === 'mcp' ? 'MCP' : '你'}</span>
            <span className={s.muted}>第 {e.version} 版</span>
          </div>
          {e.items.map((it, k) => (
            <div key={k} className={OP_CLASS[it.op]}>
              <span className={s.muted}>[{KIND_LABEL[it.kind]}] </span>
              {it.text}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
