// 匯出(模擬)
import { useEffect, useRef, useState } from 'react'
import s from './panels.module.css'

const COURSES: Record<string, string[]> = { 'Claude Code 入門': ['1.1 安裝', '1.2 第一次對話'], '3D 列印': ['2.1 建模', '2.2 切片'] }

export function ExportPanel() {
  const [fmt, setFmt] = useState('MP4')
  const [res, setRes] = useState('1080p')
  const [quality, setQuality] = useState('高')
  const [subs, setSubs] = useState(true)
  const [mark, setMark] = useState(false)
  const [prog, setProg] = useState<number | null>(null)
  const [course, setCourse] = useState(Object.keys(COURSES)[0])
  const [unit, setUnit] = useState(COURSES[Object.keys(COURSES)[0]][0])
  const [published, setPublished] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearInterval(timer.current), [])

  const start = () => {
    window.clearInterval(timer.current)
    setProg(0)
    timer.current = window.setInterval(() => setProg((p) => {
      if (p == null) return p
      if (p >= 100) { window.clearInterval(timer.current); return 100 }
      return Math.min(100, p + 3)
    }), 150)
  }
  const Seg = ({ v, set, opts }: { v: string; set: (x: string) => void; opts: string[] }) => (
    <div className={s.chips}>{opts.map((o) => <button key={o} className={v === o ? s.chipOn : s.chip} onClick={() => set(o)}>{o}</button>)}</div>
  )

  return (
    <div className={s.root}>
      <span className={s.mockBadge}>模擬</span>
      <div className={s.h}>格式</div><Seg v={fmt} set={setFmt} opts={['MP4', 'WebM', 'GIF']} />
      <div className={s.h}>解析度</div><Seg v={res} set={setRes} opts={['720p', '1080p', '直式 1080×1920']} />
      <div className={s.h}>品質</div><Seg v={quality} set={setQuality} opts={['低', '中', '高']} />
      <label className={s.row}><input type="checkbox" checked={subs} onChange={(e) => setSubs(e.target.checked)} />燒入字幕</label>
      <label className={s.row}><input type="checkbox" checked={mark} onChange={(e) => setMark(e.target.checked)} />浮水印</label>
      <div className={s.row}>
        <button className={s.btnPrimary} onClick={start} disabled={prog != null && prog < 100}>開始匯出</button>
        {prog != null && <span className={s.muted}>{prog >= 100 ? `完成:video.${fmt.toLowerCase()}(模擬)` : `${prog}%`}</span>}
      </div>
      {prog != null && <div className={s.bar}><div className={s.barFill} style={{ width: `${prog}%` }} /></div>}
      <div className={s.h} style={{ marginTop: 20 }}>發布到課程</div>
      <label className={s.field}>課程
        <select className={s.select} value={course} onChange={(e) => { setCourse(e.target.value); setUnit(COURSES[e.target.value][0]); setPublished(false) }}>{Object.keys(COURSES).map((c) => <option key={c}>{c}</option>)}</select>
      </label>
      <label className={s.field}>單元
        <select className={s.select} value={unit} onChange={(e) => { setUnit(e.target.value); setPublished(false) }}>{COURSES[course].map((u) => <option key={u}>{u}</option>)}</select>
      </label>
      <button className={s.btn} onClick={() => setPublished(true)}>發布</button>
      {published && <div className={s.ok}>已發布到「{course} / {unit}」(模擬)</div>}
    </div>
  )
}
