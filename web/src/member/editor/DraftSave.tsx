// 頂列的「寫入草稿」:把目前專案寫回腳本草稿。有來源就寫回來源路徑;沒有來源時讓使用者輸入路徑。
// 409(草稿在載入後被改過)要確認:重新載入或強制覆寫。
import { useEffect, useRef, useState } from 'react'
import { DraftApiError, loadFromDraft, saveDraft, sourceLabel } from './draftApi'
import { editorStore, useEditor } from './editorStore'
import styles from './ProjectSwitcher.module.css'

type Panel = null | { kind: 'path' } | { kind: 'conflict'; path?: string; message: string }

export function DraftSave() {
  const docId = useEditor((s) => s.docId)
  const docItems = useEditor((s) => s.docItems)
  const source = docItems?.find((d) => d.id === docId)?.source
  const [busy, setBusy] = useState(false)
  const [panel, setPanel] = useState<Panel>(null)
  const [pathText, setPathText] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const timer = useRef<number>(0)

  // 換專案:重抓來源、清掉提示
  useEffect(() => {
    setPanel(null)
    setError('')
    setDone('')
    if (docId) void editorStore.loadDocItems()
  }, [docId])
  useEffect(() => () => window.clearTimeout(timer.current), [])
  useEffect(() => {
    if (!panel) return
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setPanel(null)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [panel])

  const run = async (req: { path?: string; force?: boolean }) => {
    if (!docId || busy) return
    setBusy(true)
    setError('')
    setDone('')
    try {
      const r = await saveDraft(docId, req)
      setPanel(null)
      setDone(`已寫入草稿:${r.path}`)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setDone(''), 5000)
      void editorStore.loadDocItems()
    } catch (e) {
      if (e instanceof DraftApiError && e.isConflict) setPanel({ kind: 'conflict', path: req.path, message: e.message })
      else if (e instanceof DraftApiError && e.status === 400 && e.code !== 'invalid_script' && !req.path && !source?.path) {
        setPanel({ kind: 'path' })
        setError(e.message)
      } else setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const click = () => {
    if (source?.path) void run({})
    else {
      setError('')
      setPanel({ kind: 'path' })
    }
  }
  const reload = async (path?: string) => {
    const p = path || source?.path
    if (!p || busy) return
    setBusy(true)
    try {
      const r = await loadFromDraft({ path: p, source: 'draft' })
      setPanel(null)
      void editorStore.loadDocItems()
      editorStore.showCreated(r.id)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={styles.saveRoot} ref={rootRef}>
      <button className={styles.saveBtn} disabled={busy || !docId} onClick={click} title={source?.path ? `寫入${sourceLabel(source)}` : '把目前專案寫入腳本草稿(需輸入路徑)'}>
        {busy ? '寫入中…' : '寫入草稿'}
      </button>
      {done && (
        <span className={styles.saveDone} role="status">
          {done}
        </span>
      )}
      {error && !panel && (
        <span className={styles.saveErr} role="alert" title={error}>
          {error}
        </span>
      )}
      {panel && (
        <div className={styles.savePop} role="dialog" aria-label={panel.kind === 'path' ? '輸入草稿路徑' : '草稿已被修改'}>
          {panel.kind === 'path' ? (
            <>
              <label className={styles.saveLabel}>
                草稿路徑
                <input
                  autoFocus
                  className={styles.input}
                  value={pathText}
                  placeholder="例如 profit/1.15-ai.json"
                  aria-label="草稿路徑"
                  onChange={(e) => setPathText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && pathText.trim()) void run({ path: pathText.trim() })
                    else if (e.key === 'Escape') setPanel(null)
                  }}
                />
              </label>
              {error && (
                <div className={styles.error} role="alert">
                  {error}
                </div>
              )}
              <div className={styles.formBtns}>
                <button className={styles.primary} disabled={busy || !pathText.trim()} onClick={() => void run({ path: pathText.trim() })}>
                  寫入
                </button>
                <button onClick={() => setPanel(null)}>取消</button>
              </div>
            </>
          ) : (
            <>
              <div className={styles.saveMsg}>{panel.message || '草稿在載入之後被改過了。'}</div>
              {error && (
                <div className={styles.error} role="alert">
                  {error}
                </div>
              )}
              <div className={styles.formBtns}>
                <button disabled={busy} onClick={() => void reload(panel.path)}>
                  重新載入
                </button>
                <button className={styles.danger} disabled={busy} onClick={() => void run({ path: panel.path, force: true })}>
                  強制覆寫
                </button>
                <button onClick={() => setPanel(null)}>取消</button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
