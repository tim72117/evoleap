import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { loadScript, loadVoice } from '../live/scripts'
import { stageSize } from '../live/place'
import { createStage } from '../live/stage'
import type { Aspect } from '../live/types'
// 宣傳片專用演員只登記給這一頁,不進公開 bundle
import './registerActors'
import { PromoPlayer, promoHook } from './PromoPlayer'
import styles from './RecordPage.module.css'

// 宣傳影片的錄影掛鉤頁(路徑 /record,沒有任何導覽介面,只有管理員能開、noindex)。
// 網址 ?script=tech-news/xxx.json 指定腳本(任何腳本路徑都行);&aspect=portrait 用直式(1080×1920),預設橫式(1920×1080)。
// 加 &record=1 只顯示舞台,給 scripts/record-live.mjs 逐格截圖;載入完成後 window.__promoReady = true,
// 並提供 window.__promo = { renderAt(ms), duration, fps, narrations, captions }。
// 沒有 record=1 時顯示極簡的完整播放器。

export default function RecordPage() {
  const [params] = useSearchParams()
  const script = params.get('script')
  const aspect: Aspect = params.get('aspect') === 'portrait' ? 'portrait' : 'landscape'
  if (!script) return <p className={styles.hint}>網址要帶 ?script=腳本路徑(例如 tech-news/print3d-reel.json),直式再加 &amp;aspect=portrait。</p>
  if (params.get('record') === '1') return <RecordStage script={script} aspect={aspect} />
  return (
    <div className={styles.page}>
      <PromoPlayer key={`${script}|${aspect}`} script={script} aspect={aspect} />
    </div>
  )
}

/** record=1:只有舞台(橫式 1920×1080、直式 1080×1920),沒有外殼;時間完全由 window.__promo.renderAt 決定 */
function RecordStage({ script, aspect }: { script: string; aspect: Aspect }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let cancelled = false
    const stage = createStage(host, { aspect })
    window.__promoReady = false
    Promise.all([loadScript(script), loadVoice(script).catch(() => null)])
      .then(async ([data, voice]) => {
        await document.fonts.ready
        if (cancelled) return
        await stage.load(data, { voice: voice?.durations, aspect })
        if (cancelled) return
        stage.renderAt(0)
        window.__promo = promoHook(stage)
        window.__promoReady = true
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(String(e instanceof Error ? e.message : e))
      })
    return () => {
      cancelled = true
    }
  }, [script, aspect])
  const { w, h } = stageSize(aspect)
  return (
    <div className={styles.record}>
      <div ref={hostRef} className={styles['record-stage']} style={aspect === 'portrait' ? { width: w, height: h } : undefined} />
      {error && <p role="alert">無法載入：{error}</p>}
    </div>
  )
}
