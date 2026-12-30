import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { loadScript, loadVoice } from '../live/scripts'
import { stageSize } from '../live/place'
import { createStage } from '../live/stage'
import type { Aspect, StageScript } from '../live/types'
import { isAiActor } from '../live/aiActors'
import { usesFlatStage, watchSafeArea } from '../live/flatStage'
import { mountShell } from '../live/shell'
import '../live/shell.css'
import { momentsOf } from '../studio/interactive/scene'
import { flattenDemos } from '../studio/interactive/demoTimeline'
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
  const [flat, setFlat] = useState(false)
  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let cancelled = false
    let destroy = (): void => {}
    window.__promoReady = false
    Promise.all([loadScript(script), loadVoice(script).catch(() => null)])
      .then(async ([data, voice]) => {
        await document.fonts.ready
        if (cancelled) return
        // 腳本有互動點的 demo(課程腳本):把示範清單併進時間軸,和課程播放器同一份算法;沒有 demo 的腳本(宣傳片)原樣
        const hasDemo = (data.steps as { demo?: unknown }[]).some((x) => Array.isArray(x.demo))
        const script2: StageScript = hasDemo ? flattenDemos(data, momentsOf(data), voice?.durations) : data
        // 舞台種類照腳本原本的設定(usesFlatStage;直式一律縮放舞台,和 record-live.mjs 的 FLAT 一致);只有帶 demo、用 ai-assistant 或明寫 flat 的課程腳本才走 flat,其餘(宣傳片)維持縮放舞台、流程不變
        const isFlat = aspect === 'landscape' && usesFlatStage(data) && (data.stage === 'flat' || hasDemo || Object.values(data.cast ?? {}).some((c) => isAiActor(c.actor)))
        setFlat(isFlat)
        let stage: ReturnType<typeof createStage>
        let lastMs = 0
        if (isFlat) {
          // 和課程頁一樣:外殼不縮放,影片舞台區是安全區(右側浮動 AI 面板由演員自己排);控制列、字幕等外殼介面用 CSS 藏起來
          const stageEl = document.createElement('div')
          stage = createStage(stageEl, { aspect: 'landscape' })
          const shell = mountShell(host, { stage: stageEl, title: '', layout: 'capsule', flat: true, aspect: 'landscape', globalKeys: false })
          const safe = host.querySelector<HTMLElement>('.vp-stage')
          let stopWatch = (): void => {}
          if (safe) {
            safe.classList.add('fs-safe')
            safe.dataset.fsSafe = ''
            stopWatch = watchSafeArea(host, safe, () => stage.renderAt(lastMs))
          }
          destroy = () => {
            stopWatch()
            shell.destroy()
          }
        } else {
          stage = createStage(host, { aspect })
          destroy = () => {}
        }
        await stage.load(script2, { voice: voice?.durations, levels: voice?.levels, aspect: isFlat ? 'landscape' : aspect, strictScenery: true })
        if (cancelled) return
        stage.renderAt(0)
        window.__promo = { ...promoHook(stage), flat: isFlat, renderAt: (ms) => { lastMs = ms; stage.renderAt(ms) } }
        window.__promoReady = true
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(String(e instanceof Error ? e.message : e))
      })
    return () => {
      cancelled = true
      destroy()
    }
  }, [script, aspect])
  const { w, h } = stageSize(aspect)
  return (
    <div className={flat ? `${styles.record} fs-root ${styles['record-flat']}` : styles.record}>
      <div ref={hostRef} className={flat ? styles['record-flat-host'] : styles['record-stage']} style={!flat && aspect === 'portrait' ? { width: w, height: h } : undefined} />
      {error && <p role="alert">無法載入：{error}</p>}
    </div>
  )
}
