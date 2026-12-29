// 風格選擇視窗:MCP 送 control {op:'styles', ids?} 或使用者按「選擇風格」就開;挑一個風格後 POST /api/live-script/style-choice,
// MCP 之後讀到這個選擇。一律掛在 VideoEditorPage,不開時只顯示確認後的短提示。
import { useEffect, useRef, useState } from 'react'
import { liveApi } from '../../live/liveScript'
import { editorStore, useEditor } from './editorStore'
import { pickStyles } from './styleCatalog'
import { STYLE_PREVIEWS } from './stylePreviews'
import styles from './StylePicker.module.css'

const TOAST_MS = 3500

async function postChoice(body: { id: string; name: string; guide: string; palette: string[] }): Promise<void> {
  const res = await fetch(liveApi('/api/live-script/style-choice'), {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    let msg = `送出失敗(${res.status})`
    try {
      const j = (await res.json()) as { message?: string }
      if (j.message) msg = j.message
    } catch {
      // 保持預設訊息
    }
    throw new Error(msg)
  }
}

export function StylePicker() {
  const { open, ids } = useEditor((s) => s.ui.stylePicker)
  const [picked, setPicked] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const timer = useRef<number>(0)
  const list = pickStyles(ids)
  const notice = useEditor((s) => s.projectNotice)

  // 每次打開都重新開始
  useEffect(() => {
    if (open) {
      setPicked(null)
      setError(null)
      setBusy(false)
    }
  }, [open, ids])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') editorStore.closeStylePicker()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])
  useEffect(() => () => window.clearTimeout(timer.current), [])
  // 專案檔被 MCP(或別處)改了:顯示短提示
  useEffect(() => {
    if (!notice) return
    setToast(notice.text)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToast(null), TOAST_MS)
  }, [notice])

  const confirm = async () => {
    const s = list.find((x) => x.id === picked)
    if (!s || busy) return
    setBusy(true)
    setError(null)
    try {
      await postChoice({ id: s.id, name: s.name, guide: s.guide, palette: s.palette })
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setBusy(false)
      return
    }
    setBusy(false)
    editorStore.closeStylePicker()
    setToast(`已選擇「${s.name}」風格,AI 會依這個風格繪製`)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToast(null), TOAST_MS)
  }

  return (
    <>
      {toast && (
        <div className={styles.toast} role="status">
          {toast}
        </div>
      )}
      {open && (
        <div className={styles.backdrop} onMouseDown={(e) => e.target === e.currentTarget && editorStore.closeStylePicker()}>
          <div className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="style-picker-title">
            <header className={styles.head}>
              <div>
                <h2 id="style-picker-title">選擇美術風格</h2>
                <p>挑一個風格,AI 之後會用它來畫這支影片的圖形與場景。</p>
              </div>
              <button className={styles.close} onClick={() => editorStore.closeStylePicker()} aria-label="關閉">
                ✕
              </button>
            </header>
            <div className={styles.grid} role="radiogroup" aria-label="風格">
              {list.map((s) => {
                const Preview = STYLE_PREVIEWS[s.id]
                const on = picked === s.id
                return (
                  <button key={s.id} role="radio" aria-checked={on} className={`${styles.card} ${on ? styles.cardOn : ''}`} onClick={() => setPicked(s.id)} onDoubleClick={() => setPicked(s.id)}>
                    <span className={styles.thumb}>{Preview ? <Preview /> : null}</span>
                    <span className={styles.name}>
                      {s.name}
                      {on && <i className={styles.check}>已選</i>}
                    </span>
                    <span className={styles.tag}>{s.tagline}</span>
                    <span className={styles.aud}>適合:{s.audience}</span>
                    <span className={styles.palette} aria-hidden="true">
                      {s.palette.map((c) => (
                        <i key={c} style={{ background: c }} />
                      ))}
                    </span>
                  </button>
                )
              })}
            </div>
            <footer className={styles.foot}>
              {error && (
                <span className={styles.err} role="alert">
                  {error}
                </span>
              )}
              <span className={styles.spacer} />
              <button className={styles.cancel} onClick={() => editorStore.closeStylePicker()}>
                取消
              </button>
              <button className={styles.ok} disabled={!picked || busy} onClick={() => void confirm()}>
                {busy ? '送出中…' : '就用這個風格'}
              </button>
            </footer>
          </div>
        </div>
      )}
    </>
  )
}
