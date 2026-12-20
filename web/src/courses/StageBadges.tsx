import { isAiActor } from '../live/aiActors'
import { useEffect, useRef, useState } from 'react'
import { castActorNames, ensureActors } from '../live/actors/lazy'
import { resolveBrowserScript } from '../live/browserRegions'
import { usesFlatStage } from '../live/flatStage'
import type { StageScript } from '../live/stage'
import styles from './StageBadges.module.css'

// 管理者模式:課程清單每一課下方的膠囊標籤——這一課目前用哪種舞台(乾淨 / 縮放)、AI 是不是浮動工具(ai-assistant)。
// 看卡片進到畫面才讀腳本(草稿課讀草稿,其餘讀已發布版本,也就是學員現在看到的),同時最多 4 個請求,結果記在記憶體。

type Kind = { flat: boolean; ai: 'float' | 'old' | 'none' }

const cache = new Map<string, Promise<Kind | null>>()
let running = 0
const waiting: (() => void)[] = []
const MAX_PARALLEL = 4

function slot(): Promise<void> {
  if (running < MAX_PARALLEL) {
    running++
    return Promise.resolve()
  }
  return new Promise((resolve) => waiting.push(() => { running++; resolve() }))
}
function release(): void {
  running--
  waiting.shift()?.()
}

/** 腳本裡的 AI 畫面:ai-assistant 是浮動工具;Claude 桌面視窗直接當演員、env-tabs 的 AI 分頁、帶 assistant 的演員都算舊版 */
export function aiKind(s: StageScript): Kind['ai'] {
  const acts = Object.values(s.cast ?? {})
  if (acts.some((c) => isAiActor(c.actor))) return 'float'
  const old = acts.some((c) => {
    if (c.actor === 'claude-desktop') return true
    const p = (c.props ?? {}) as { assistant?: unknown; tabs?: { id?: string }[] }
    return !!p.assistant || (c.actor === 'env-tabs' && !!p.tabs?.some((t) => t.id === 'ai'))
  })
  return old ? 'old' : 'none'
}

function classify(path: string, draft: boolean): Promise<Kind | null> {
  const key = `${path}|${draft ? 'd' : 'p'}`
  let p = cache.get(key)
  if (!p) {
    p = slot().then(async () => {
      try {
        const res = await fetch(`/api/scripts/${path}${draft ? '?draft=1' : ''}`)
        if (!res.ok) return null
        const s = resolveBrowserScript((await res.json()) as StageScript)
        await ensureActors(castActorNames(s), s)
        return { flat: usesFlatStage(s), ai: aiKind(s) }
      } catch {
        return null
      } finally {
        release()
      }
    })
    cache.set(key, p)
  }
  return p
}

export function StageBadges({ script, draft }: { script?: string; draft: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [seen, setSeen] = useState(false)
  const [kind, setKind] = useState<Kind | null | undefined>(undefined)
  useEffect(() => {
    const el = ref.current
    if (!el || !script) return
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && (setSeen(true), io.disconnect()), { rootMargin: '300px' })
    io.observe(el)
    return () => io.disconnect()
  }, [script])
  useEffect(() => {
    if (!seen || !script) return
    let cancelled = false
    void classify(script, draft).then((k) => !cancelled && setKind(k))
    return () => {
      cancelled = true
    }
  }, [seen, script, draft])
  if (!script) return null
  return (
    <div ref={ref} className={styles.row} aria-label="舞台與工具(管理者)">
      {kind === undefined && <span className={`${styles.pill} ${styles.wait}`}>…</span>}
      {kind === null && <span className={`${styles.pill} ${styles.wait}`}>讀不到</span>}
      {kind && (
        <>
          <span className={`${styles.pill} ${kind.flat ? styles.flat : styles.scaled}`}>{kind.flat ? '乾淨舞台' : '縮放舞台'}</span>
          {kind.ai === 'float' && <span className={`${styles.pill} ${styles.float}`}>浮動工具</span>}
          {kind.ai === 'old' && <span className={`${styles.pill} ${styles.old}`}>舊版 AI</span>}
        </>
      )}
    </div>
  )
}
