import { useEffect, useRef, useState } from 'react'
import { messages } from '../i18n/current'
import { narrationClips } from '../live/mixPlan'
import { mountShell } from '../live/shell'
import { loadMix, loadScript, loadVoice } from '../live/scripts'
import { createStage } from '../live/stage'
import type { Aspect } from '../live/types'
import '../live/shell.css'
import styles from './PromoPlayer.module.css'

// 宣傳影片的完整播放器外殼(/record 頁與 PictureBookPage 共用),不記會員播放進度。
// window.__promoReady／window.__promo 是給 scripts/record-live.mjs 逐格截圖用的掛鉤。

export const FPS = 30

declare global {
  interface Window {
    __promoReady?: boolean
    __promo?: {
      renderAt: (ms: number) => void
      duration: number
      fps: number
      /** 旁白的開始時間與文字(錄製時依此混音) */
      narrations: { at: number; text: string }[]
      /** 字幕(輸出 .srt 用) */
      captions: { from: number; to: number; text: string }[]
      /** 錄影頁用乾淨(flat)舞台:錄影工具要用 1280×720、2 倍像素以外的視窗 */
      flat?: boolean
    }
  }
}

export function promoHook(stage: ReturnType<typeof createStage>): NonNullable<Window['__promo']> {
  return {
    renderAt: (ms) => stage.renderAt(ms),
    duration: stage.duration,
    fps: FPS,
    narrations: stage.narrations.map((n) => ({ at: n.at, text: n.text })),
    captions: stage.captions.map((c) => ({ from: c.from, to: c.to, text: c.text })),
  }
}

/** 完整播放器外殼:旁白語音與章節音軌照 courses/LivePlayer.tsx,但不記進度、不用登入狀態 */
export function PromoPlayer({ script, aspect }: { script: string; aspect: Aspect }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    let cancelled = false
    const stageEl = document.createElement('div')
    const stage = createStage(stageEl, { aspect })
    const vp = mountShell(box, { stage: stageEl, title: messages().player.promoTitle, globalKeys: false, aspect })
    setError(null)
    window.__promoReady = false
    Promise.all([loadScript(script), loadVoice(script).catch(() => null), loadMix(script).catch(() => null)])
      .then(async ([data, voice, mix]) => {
        await document.fonts.ready
        if (cancelled) return
        await stage.load(data, { voice: voice?.durations, levels: voice?.levels, aspect })
        if (cancelled) return
        const caps = stage.captions
        vp.update({
          title: data.title,
          duration: stage.duration,
          renderAt: (ms) => stage.renderAt(ms),
          chapters: stage.chapters,
          stops: stage.stops,
          captions: (ms) => caps.find((c) => ms >= c.from && ms < c.to)?.text || '',
          clips: narrationClips(stage.narrations, voice, mix),
        })
        window.__promo = promoHook(stage)
        window.__promoReady = true
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(String(e instanceof Error ? e.message : e))
      })
    return () => {
      cancelled = true
      window.__promoReady = false
      window.__promo = undefined
      vp.destroy()
    }
  }, [script, aspect])

  return (
    <div className={aspect === 'portrait' ? `${styles.player} ${styles['player-portrait']}` : styles.player}>
      <div ref={boxRef} className={aspect === 'portrait' ? `${styles.box} ${styles['box-portrait']}` : styles.box} data-testid="promo-player" data-aspect={aspect} />
      {error && <p role="alert">{messages().player.promoFailed(error)}</p>}
    </div>
  )
}
