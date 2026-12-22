// 轉場與效果(模擬):卡片 hover 時以 CSS 小動畫預覽
import { useState } from 'react'
import s from './panels.module.css'

const FX: { name: string; anim: string }[] = [
  { name: '淡入淡出', anim: 'fxFade' }, { name: '推移', anim: 'fxPush' }, { name: '縮放', anim: 'fxZoom' }, { name: '閃白', anim: 'fxFlash' },
  { name: '旋轉', anim: 'fxSpin' }, { name: '擦除', anim: 'fxWipe' }, { name: '模糊', anim: 'fxBlur' }, { name: '彈跳', anim: 'fxBounce' },
]

export function TransitionsPanel() {
  const [added, setAdded] = useState<string | null>(null)
  return (
    <div className={s.root}>
      <style>{`
        .fxbox { width: 100%; height: 100%; background: linear-gradient(135deg,#7a82ff,#c07aff); border-radius: 4px; }
        .fxcard:hover .fxfxFade { animation: fxFade 0.9s infinite alternate; }
        .fxcard:hover .fxfxPush { animation: fxPush 0.9s infinite alternate; }
        .fxcard:hover .fxfxZoom { animation: fxZoom 0.9s infinite alternate; }
        .fxcard:hover .fxfxFlash { animation: fxFlash 0.7s infinite; }
        .fxcard:hover .fxfxSpin { animation: fxSpin 1.2s infinite linear; }
        .fxcard:hover .fxfxWipe { animation: fxWipe 0.9s infinite alternate; }
        .fxcard:hover .fxfxBlur { animation: fxBlur 0.9s infinite alternate; }
        .fxcard:hover .fxfxBounce { animation: fxBounce 0.7s infinite alternate ease-in; }
        @keyframes fxFade { from { opacity: 0 } to { opacity: 1 } }
        @keyframes fxPush { from { transform: translateX(-100%) } to { transform: translateX(0) } }
        @keyframes fxZoom { from { transform: scale(0.2) } to { transform: scale(1) } }
        @keyframes fxFlash { 0%,100% { filter: brightness(1) } 40% { filter: brightness(4) } }
        @keyframes fxSpin { from { transform: rotate(0) } to { transform: rotate(360deg) } }
        @keyframes fxWipe { from { clip-path: inset(0 100% 0 0) } to { clip-path: inset(0 0 0 0) } }
        @keyframes fxBlur { from { filter: blur(8px) } to { filter: blur(0) } }
        @keyframes fxBounce { from { transform: translateY(-60%) } to { transform: translateY(0) } }
      `}</style>
      <span className={s.mockBadge}>模擬</span>
      <div className={s.h}>轉場與效果</div>
      <div className={s.grid}>
        {FX.map((f) => (
          <button key={f.name} className={`fxcard ${s.card} ${added === f.name ? s.cardOn : ''}`} onClick={() => setAdded(f.name)}>
            <div className={s.thumb} style={{ background: '#12131a', padding: 8, overflow: 'hidden' }}><div className={`fxbox fxfx${f.anim.slice(2)}`} /></div>
            <span>{f.name}</span>
          </button>
        ))}
      </div>
      {added && <div className={s.ok}>已加入「{added}」(模擬)</div>}
    </div>
  )
}
