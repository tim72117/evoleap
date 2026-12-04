import { useT } from '../i18n/I18nProvider'
import styles from './ResumeButton.module.css'

/** 學員自己動手、影片停著時,浮在下方控制列上面的「恢復播放」膠囊 */
export function ResumeButton({ onClick, className, start = false, label: own, disabled }: { onClick: () => void; className?: string; /** 還沒開始播:寫「開始播放」 */ start?: boolean; /** 同一顆膠囊的其他用途(互動點的「繼續」)寫的字 */ label?: string; disabled?: boolean }) {
  const L = useT().player.scene
  const label = own ?? (start ? L.start : L.resume)
  return (
    <button type="button" disabled={disabled} className={className ? `${styles.resume} ${className}` : styles.resume} onClick={onClick}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M8 5v14l11-7z" />
      </svg>
      {label}
    </button>
  )
}
