// AI · MCP:連線狀態是真資料,其餘(對話、工具清單)為模擬/靜態說明
import { useState } from 'react'
import { editorStore, useEditor } from '../editorStore'
import { useMcpParts } from '../mcpActivity'
import s from './panels.module.css'

const CMD = 'claude mcp add evoleap -- evoleap -api http://localhost:8190 mcp'
const TOOLS: [string, string][] = [
  ['live_get_script', '讀取目前的即時腳本'], ['live_set_script', '整份取代即時腳本'], ['live_add_step', '在指定位置新增一步'],
  ['live_update_step', '修改指定的一步'], ['live_remove_step', '刪除指定的一步'], ['live_move_step', '移動步驟順序'],
  ['live_get_timeline', '取得排好時間的時間表'], ['live_screenshot', '截取預覽畫面'], ['live_seek', '跳到指定時間'], ['live_play', '播放 / 暫停預覽'],
]
const CONN_TEXT = { open: '已連線', connecting: '連線中…', retrying: '重新連線中…' } as const

export function AiMcpPanel() {
  const conn = useEditor((x) => x.conn)
  const version = useEditor((x) => x.version)
  const parts = useMcpParts()
  const [copied, setCopied] = useState(false)
  const [input, setInput] = useState('')
  const [msgs, setMsgs] = useState<{ me: boolean; text: string }[]>([{ me: false, text: '嗨!告訴我想怎麼改這支影片,例如「把第二段旁白縮短」。(模擬)' }])

  const copy = () => { void navigator.clipboard?.writeText(CMD); setCopied(true); window.setTimeout(() => setCopied(false), 1500) }
  const send = () => {
    const t = input.trim()
    if (!t) return
    setInput('')
    setMsgs((m) => [...m, { me: true, text: t }])
    window.setTimeout(() => setMsgs((m) => [...m, { me: false, text: `好的,我會先呼叫 live_get_script 讀取腳本,再用 live_update_step 處理:「${t}」。(模擬回覆,尚未真的修改)` }]), 600)
  }

  return (
    <div className={s.root}>
      <span className={s.mockBadge}>部分模擬</span>
      <div className={s.row}>
        <span className={`${s.dot} ${conn === 'open' ? s.dotOpen : conn === 'connecting' ? s.dotConn : s.dotRetry}`} />
        <span>{CONN_TEXT[conn]}</span><span className={s.pill}>版本 v{version}</span>
      </div>
      {parts.length > 0 && <div className={s.row} style={{ color: '#c9ccff' }}>正在製作:{parts.join('、')}</div>}
      <div className={s.h}>加入 Claude Code</div>
      <code className={s.code}>{CMD}</code>
      <div className={s.row} style={{ marginTop: 6 }}><button className={s.btn} onClick={copy}>{copied ? '已複製' : '複製指令'}</button></div>
      <div className={s.row} style={{ marginTop: 6 }}><button className={s.btn} onClick={() => editorStore.openStylePicker()}>選擇風格</button></div>
      <div className={s.h}>AI 對話(模擬)</div>
      <div style={{ maxHeight: 220, overflowY: 'auto', marginBottom: 6 }}>
        {msgs.map((m, i) => <div key={i} className={m.me ? s.bubbleMe : s.bubbleAi}>{m.text}</div>)}
      </div>
      <div className={s.row}>
        <input className={s.input} placeholder="輸入想做的修改…" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) send() }} />
        <button className={s.btnPrimary} onClick={send}>送出</button>
      </div>
      <div className={s.h}>MCP 工具</div>
      <table className={s.tbl}><tbody>{TOOLS.map(([n, d]) => <tr key={n}><td>{n}</td><td>{d}</td></tr>)}</tbody></table>
    </div>
  )
}
