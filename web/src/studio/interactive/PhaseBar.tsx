// 頂列下方的段落進度:腳本宣告 phases([{ label, from: 互動點 id }])的課才有。浮在舞台上,只展開目前那一段、其餘縮成數字;游標移上去或鍵盤聚焦才全部展開,點了跳到那一段的開頭。
import { useLayoutEffect, useRef, type RefObject } from 'react'
import styles from './PhaseBar.module.css'

export type PhaseAt = { label: string; at: number }

/** 目前在第幾段(開頭有一點誤差也算進去了) */
export const phaseAt = (phases: readonly PhaseAt[], t: number): number => Math.max(0, phases.reduce((found, p, i) => (t >= p.at - 200 ? i : found), 0))

export function PhaseBar({ page, phases, now, onPick }: { page: RefObject<HTMLDivElement | null>; phases: readonly PhaseAt[]; now: number; onPick: (at: number) => void }) {
  const ref = useRef<HTMLElement>(null)
  // 排在標題列與右上角按鈕下面(手機上右上角是上下排,高度不固定,所以用量的);浮動不佔版面:舞台只讓到標題列下緣(--phase-bottom),進度膠囊疊在舞台上方(InteractiveScenePage.module.css 的 .phased)
  useLayoutEffect(() => {
    const root = page.current
    const bar = ref.current
    if (!root || !bar) return
    const above = [...root.querySelectorAll<HTMLElement>('[data-page-top]')]
    const place = (): void => {
      const from = root.getBoundingClientRect().top
      const top = Math.max(0, ...above.map((el) => el.getBoundingClientRect().bottom - from)) + 6
      root.style.setProperty('--phase-top', `${Math.round(top)}px`)
      root.style.setProperty('--phase-bottom', `${Math.round(top - 2)}px`)
    }
    const observer = new ResizeObserver(place)
    for (const el of [root, bar, ...above]) observer.observe(el)
    place()
    return () => observer.disconnect()
  }, [page])
  const current = phaseAt(phases, now)
  return (
    <nav ref={ref} className={styles.row} aria-label="課程進度">
      <ol className={styles.capsule}>
        {phases.map((p, i) => (
          <li key={p.label}>
            <button type="button" className={i < current ? styles.done : undefined} title={p.label} aria-current={i === current ? 'step' : undefined} onClick={() => onPick(p.at)}>
              <span className={styles.num} aria-hidden="true">{i + 1}</span>
              <span className={styles.label}>{p.label}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  )
}
