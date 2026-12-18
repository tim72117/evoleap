import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useT } from '../i18n/I18nProvider'
import styles from './ResumeButton.module.css'

/**
 * 學員自己動手、影片停著時,浮在下方控制列上面的「恢復播放」膠囊。
 * 播放頁有「下方浮動工具列」([data-fs-dock],見 live/flatStage.ts 的 dockHost)時,這顆鈕放進那條工具列,
 * 和演員放進來的按鈕是同一條膠囊,不另外浮一顆。
 */
export function ResumeButton({ onClick, className, start = false, label: own, disabled }: { onClick: () => void; className?: string; /** 還沒開始播:寫「開始播放」 */ start?: boolean; /** 同一顆膠囊的其他用途(互動點的「繼續」)寫的字 */ label?: string; disabled?: boolean }) {
  const L = useT().player.scene
  const label = own ?? (start ? L.start : L.resume)
  const [slot, setSlot] = useState<Element | null>(null)
  useEffect(() => {
    const found = document.querySelector('[data-fs-dock]')
    const visible = found && found.getClientRects().length > 0 ? found : null
    if (visible !== slot) setSlot(visible)
    // 工具列是空的時候隱藏(量不到),演員之後才放按鈕進去:盯著它的子節點,有變動就再判斷一次
    if (!found || typeof MutationObserver !== 'function') return
    const watch = new MutationObserver(() => {
      const now = found.getClientRects().length > 0 ? found : null
      setSlot((cur) => (cur === now ? cur : now))
    })
    watch.observe(found, { childList: true })
    return () => watch.disconnect()
  })
  const icon = (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8 5v14l11-7z" />
    </svg>
  )
  if (slot) {
    return createPortal(
      <button type="button" data-resume disabled={disabled} onClick={onClick}>
        {icon}
        {label}
      </button>,
      slot,
    )
  }
  return (
    <button type="button" disabled={disabled} className={className ? `${styles.resume} ${className}` : styles.resume} onClick={onClick}>
      {icon}
      {label}
    </button>
  )
}
