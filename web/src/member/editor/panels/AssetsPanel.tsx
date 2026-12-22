// 素材庫(模擬;「網頁素材」分頁是真資料)
import { useState } from 'react'
import { useEditor } from '../editorStore'
import s from './panels.module.css'

type Cat = 'actor' | 'image' | 'sfx' | 'music' | 'web'
const CATS: { id: Cat; label: string }[] = [
  { id: 'actor', label: '演員' }, { id: 'image', label: '圖片' }, { id: 'sfx', label: '音效' }, { id: 'music', label: '音樂' }, { id: 'web', label: '網頁素材' },
]
const grad = (a: string, b: string) => `linear-gradient(135deg, ${a}, ${b})`
const FAKE: Record<Exclude<Cat, 'web'>, { name: string; icon: string; bg: string }[]> = {
  actor: [
    { name: '瀏覽器', icon: '🌐', bg: grad('#2b4a8f', '#4a78d0') }, { name: '終端機', icon: '⌨️', bg: grad('#1b1b1b', '#3a3a3a') },
    { name: '氣炸鍋 3D', icon: '🍟', bg: grad('#a0522d', '#e0a060') }, { name: '架構圖', icon: '🧩', bg: grad('#3a2b6f', '#7a62c8') },
    { name: '象鼻', icon: '🐘', bg: grad('#4a5a6a', '#8aa0b4') }, { name: '字幕卡', icon: '💬', bg: grad('#2f6f5a', '#58c0a0') },
  ],
  image: [
    { name: '封面 A', icon: '🖼️', bg: grad('#ff7a7a', '#ffb86b') }, { name: '背景藍', icon: '🌌', bg: grad('#1f2f6f', '#5a8aff') },
    { name: '照片牆', icon: '📷', bg: grad('#6f4f8f', '#d08ad0') }, { name: '圖示組', icon: '✨', bg: grad('#2f8f6f', '#9affc8') },
  ],
  sfx: [
    { name: '點擊', icon: '🔔', bg: grad('#5a4a2a', '#c8a050') }, { name: '成功', icon: '✅', bg: grad('#2a5a3a', '#50c880') },
    { name: '轉場嗖', icon: '💨', bg: grad('#2a4a5a', '#50a8c8') }, { name: '打字聲', icon: '⌨️', bg: grad('#3a3a4a', '#7a7a9a') },
  ],
  music: [
    { name: '輕快片頭', icon: '🎵', bg: grad('#8f2f6f', '#ff7ac8') }, { name: '科技感背景', icon: '🎧', bg: grad('#2f2f8f', '#7a7aff') }, { name: '溫暖鋼琴', icon: '🎹', bg: grad('#6f4f2f', '#d8a870') },
  ],
}

export function AssetsPanel() {
  const [cat, setCat] = useState<Cat>('actor')
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState<string | null>(null)
  const [uploaded, setUploaded] = useState<string[]>([])
  const assets = useEditor((x) => x.assets)
  const match = (t: string) => t.toLowerCase().includes(q.trim().toLowerCase())
  const web = Object.entries(assets).filter(([id, a]) => match(id) || match(a.title ?? ''))
  const fake = cat === 'web' ? [] : FAKE[cat].concat(uploaded.map((n) => ({ name: n, icon: '📄', bg: grad('#444', '#666') }))).filter((a) => match(a.name))

  return (
    <div className={s.root}>
      <span className={s.mockBadge}>模擬</span>
      <div className={s.chips}>
        {CATS.map((c) => <button key={c.id} className={cat === c.id ? s.chipOn : s.chip} onClick={() => { setCat(c.id); setPicked(null) }}>{c.label}</button>)}
      </div>
      <div className={s.row}>
        <input className={s.input} placeholder="搜尋素材…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className={s.btn} onClick={() => setUploaded((u) => [...u, `上傳檔案 ${u.length + 1}`])}>上傳</button>
      </div>
      <div className={s.grid}>
        {cat === 'web'
          ? web.map(([id, a]) => (
            <button key={id} className={`${s.card} ${picked === id ? s.cardOn : ''}`} title="拖曳到預覽(模擬)" onClick={() => setPicked(id)}>
              <div className={s.thumb} style={{ background: grad('#2a2c45', '#4a4f8f') }}>🧱</div>
              <span className={s.ellipsis}>{a.title || id}</span>
            </button>
          ))
          : fake.map((a) => (
            <button key={a.name} className={`${s.card} ${picked === a.name ? s.cardOn : ''}`} title="拖曳到預覽(模擬)" onClick={() => setPicked(a.name)}>
              <div className={s.thumb} style={{ background: a.bg }}>{a.icon}</div>
              <span className={s.ellipsis}>{a.name}</span>
            </button>
          ))}
      </div>
      {cat === 'web' && web.length === 0 && <div className={s.muted}>還沒有網頁素材。可由 MCP 新增(live assets)。</div>}
      {picked && <div className={s.ok}>已選取「{picked}」:拖到預覽即可加入(模擬)</div>}
    </div>
  )
}
