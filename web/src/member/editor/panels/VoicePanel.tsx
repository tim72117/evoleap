// 旁白(模擬;旁白段落清單是真資料)
import { useEffect, useRef, useState } from 'react'
import { editorStore, useEditor } from '../editorStore'
import s from './panels.module.css'

const VOICES = ['Leda', 'Puck', 'Kore', 'Charon', 'Aoede', 'Fenrir']
const fmt = (ms: number) => { const t = Math.round(ms / 1000); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` }

export function VoicePanel() {
  const narrations = useEditor((x) => x.timeline.narrations)
  const [playing, setPlaying] = useState<number | null>(null)
  const [voice, setVoice] = useState('Leda')
  const [speed, setSpeed] = useState(1)
  const [tone, setTone] = useState(50)
  const [prog, setProg] = useState<number | null>(null)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearInterval(timer.current), [])

  const regen = () => {
    window.clearInterval(timer.current)
    setProg(0)
    timer.current = window.setInterval(() => setProg((p) => {
      if (p == null) return p
      if (p >= 100) { window.clearInterval(timer.current); return 100 }
      return p + 4
    }), 120)
  }
  const listen = (i: number) => {
    if (playing === i) { setPlaying(null); return }
    setPlaying(i)
    window.setTimeout(() => setPlaying((p) => (p === i ? null : p)), 2500)
  }

  return (
    <div className={s.root}>
      <span className={s.mockBadge}>模擬</span>
      <div className={s.h}>聲線設定</div>
      <label className={s.field}>聲線
        <select className={s.select} value={voice} onChange={(e) => setVoice(e.target.value)}>{VOICES.map((v) => <option key={v}>{v}</option>)}</select>
      </label>
      <label className={s.field}>語速 {speed.toFixed(2)}×
        <input className={s.range} type="range" min={0.6} max={1.6} step={0.05} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} />
      </label>
      <label className={s.field}>語氣 {tone < 34 ? '平穩' : tone < 67 ? '自然' : '活潑'}
        <input className={s.range} type="range" min={0} max={100} value={tone} onChange={(e) => setTone(Number(e.target.value))} />
      </label>
      <div className={s.row}>
        <button className={s.btnPrimary} onClick={regen}>全部重新產生語音</button>
        {prog != null && <span className={s.muted}>{prog >= 100 ? '完成(模擬)' : `${prog}%`}</span>}
      </div>
      {prog != null && <div className={s.bar}><div className={s.barFill} style={{ width: `${prog}%` }} /></div>}
      <div className={s.h}>旁白段落({narrations.length})</div>
      <div className={s.list}>
        {narrations.map((n, i) => (
          <div key={i} className={s.item} style={{ cursor: 'default' }}>
            <button className={s.btn} style={{ padding: '2px 8px' }} onClick={() => listen(i)}>{playing === i ? '■ 停止' : '▶ 試聽'}</button>
            <button className={s.kind} style={{ background: 'none', border: 0, cursor: 'pointer', minWidth: 36 }} title="跳到這段" onClick={() => editorStore.seek(n.start)}>{fmt(n.start)}</button>
            <span className={s.ellipsis} style={{ whiteSpace: 'normal', color: playing === i ? '#fff' : undefined }}>{n.text}</span>
          </div>
        ))}
        {narrations.length === 0 && <div className={s.muted} style={{ padding: 8 }}>目前沒有旁白</div>}
      </div>
    </div>
  )
}
