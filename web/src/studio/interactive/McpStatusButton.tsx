import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { loginHref, MCP_CONNECT_PATH } from '../../auth/paths'
import type { McpLink } from '../../courses/useMcpLink'
import { useT } from '../../i18n/I18nProvider'
import styles from './McpStatusButton.module.css'

// 播放器控制列的 MCP 圖示:按下不換頁,在圖示上方開一個對話框顯示連接狀態
// (已連線、還沒連接、沒登入);要連接或登入,從對話框裡的按鈕走。
const MARGIN = 8

/** 控制列(vp-btn)與手機底部工具列(自帶樣式)共用;state 是 off 時不畫 */
export function McpStatusButton({ state, className }: { state: McpLink; className: string }) {
  const L = useT().player.scene
  const { user } = useAuth()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<{ left: number; bottom: number } | null>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const id = useId()

  const place = (): void => {
    const r = btn.current?.getBoundingClientRect()
    if (!r) return
    const width = Math.min(320, window.innerWidth - MARGIN * 2)
    const left = Math.min(Math.max(MARGIN, r.left + r.width / 2 - width / 2), window.innerWidth - width - MARGIN)
    setPos({ left, bottom: window.innerHeight - r.top + MARGIN })
  }
  useEffect(() => {
    if (!open) return
    place()
    const out = (e: PointerEvent): void => {
      const t = e.target as Node
      if (!box.current?.contains(t) && !btn.current?.contains(t)) setOpen(false)
    }
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        setOpen(false)
        btn.current?.focus()
      }
    }
    document.addEventListener('pointerdown', out, true)
    document.addEventListener('keydown', key)
    window.addEventListener('resize', place)
    return () => {
      document.removeEventListener('pointerdown', out, true)
      document.removeEventListener('keydown', key)
      window.removeEventListener('resize', place)
    }
  }, [open])
  if (state === 'off') return null

  const on = state === 'on'
  const label = on ? L.mcpOn : L.mcpOff
  const loggedIn = !!user
  return (
    <>
      <button ref={btn} type="button" className={`${className} ${on ? styles.on : styles.off}`} aria-label={label} title={label} aria-expanded={open} aria-controls={open ? id : undefined} aria-haspopup="dialog" onClick={() => setOpen((v) => !v)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 3v5M15 3v5M7 8h10v3a5 5 0 0 1-10 0zM12 16v5" />
          {on ? <path d="m17.500 3.500 1.500 1.500 3-3" /> : <path d="M3 3l18 18" />}
        </svg>
      </button>
      {open &&
        pos &&
        createPortal(
          <div ref={box} id={id} className={styles.dialog} role="dialog" aria-label={label} style={{ left: pos.left, bottom: pos.bottom }}>
            <p className={on ? styles.statusOn : styles.statusOff} role="status">
              <i aria-hidden="true" />
              {on ? L.mcpDialogOn : loggedIn ? L.mcpDialogIdle : L.mcpDialogLogin}
            </p>
            {on && user?.email && <p className={styles.mail}>{user.email}</p>}
            <div className={styles.actions}>
              {on ? (
                <Link to={MCP_CONNECT_PATH}>{L.mcpManage}</Link>
              ) : loggedIn ? (
                <Link to={MCP_CONNECT_PATH}>{L.mcpConnect}</Link>
              ) : (
                <Link to={loginHref(pathname)}>{L.mcpSignIn}</Link>
              )}
              <button type="button" onClick={() => setOpen(false)}>
                {L.mcpClose}
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
