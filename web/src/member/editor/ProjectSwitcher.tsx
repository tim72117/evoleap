// 頂列的「專案」切換器:一個專案 = 一支影片(各自有腳本、素材、影片設定)。清單、切換、改名、刪除、新增。
// 切換的結果靠後端 SSE(docId 變)驅動,這裡只送請求;見 editorStore.createDoc / openDoc / renameDoc / deleteDoc。
import { useEffect, useRef, useState } from 'react'
import { DraftSave } from './DraftSave'
import { filterDrafts, listDrafts, loadFromDraft, sourceLabel, type DraftItem } from './draftApi'
import { editorStore, useEditor } from './editorStore'
import { useMcpGlow } from './mcpActivity'
import styles from './ProjectSwitcher.module.css'

const NAME_MAX = 60

export function ProjectSwitcher() {
  const docId = useEditor((s) => s.docId)
  const docName = useEditor((s) => s.docName)
  const docs = useEditor((s) => s.docs)
  const docItems = useEditor((s) => s.docItems)
  const error = useEditor((s) => s.projectsError)
  const busy = useEditor((s) => s.projectsBusy)
  const [open, setOpen] = useState(false)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [renameText, setRenameText] = useState('')
  const [confirmDel, setConfirmDel] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [newName, setNewName] = useState('')
  const [inherit, setInherit] = useState(true)
  const [picking, setPicking] = useState(false)
  const [drafts, setDrafts] = useState<DraftItem[] | null>(null)
  const [draftQuery, setDraftQuery] = useState('')
  const [asPublished, setAsPublished] = useState(false)
  const [draftBusy, setDraftBusy] = useState('')
  const [draftError, setDraftError] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const glow = useMcpGlow('switcher')

  const close = () => {
    setOpen(false)
    setRenaming(null)
    setConfirmDel(null)
    setAdding(false)
    setPicking(false)
    setDraftError('')
  }

  // 打開時重抓清單(步驟數、風格名稱);點外面或 Esc 關閉
  useEffect(() => {
    if (!open) return
    void editorStore.loadDocItems()
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) close()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // 改名輸入框自己處理 Esc(只取消改名)
      if ((e.target as HTMLElement | null)?.dataset.pjRename) return
      close()
    }
    document.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  // 換專案了(docId 變)就收起面板
  useEffect(() => {
    close()
  }, [docId])

  const rows = docs.map((d) => ({
    ...d,
    item: docItems?.find((x) => x.id === d.id),
  }))
  const only = docs.length <= 1

  const pick = async (id: string) => {
    if (id === docId) return close()
    await editorStore.openDoc(id)
  }
  const commitRename = async (id: string) => {
    const v = renameText.trim()
    const cur = docs.find((d) => d.id === id)?.name ?? ''
    setRenaming(null)
    if (!v || v === cur) return
    await editorStore.renameDoc(id, v)
  }
  const openPicker = async () => {
    setPicking(true)
    setDraftError('')
    setDraftQuery('')
    if (drafts) return
    setDraftBusy('list')
    try {
      setDrafts(await listDrafts())
    } catch (e) {
      setDraftError(e instanceof Error ? e.message : String(e))
    } finally {
      setDraftBusy('')
    }
  }
  const loadDraft = async (d: DraftItem) => {
    if (draftBusy) return
    setDraftBusy(d.path)
    setDraftError('')
    try {
      await loadFromDraft({
        path: d.path,
        source: asPublished ? 'published' : 'draft',
      })
      await editorStore.loadDocItems()
      close()
    } catch (e) {
      setDraftError(e instanceof Error ? e.message : String(e))
    } finally {
      setDraftBusy('')
    }
  }
  const shownDrafts = drafts ? filterDrafts(drafts, draftQuery) : []
  const create = async () => {
    const ok = await editorStore.createDoc(newName, inherit)
    if (ok) {
      setNewName('')
      setAdding(false)
    }
  }

  return (
    <>
      <div className={styles.root} ref={rootRef}>
        <button className={`${styles.trigger} ${glow}`} aria-haspopup="listbox" aria-expanded={open} onClick={() => (open ? close() : setOpen(true))} title="切換專案(一個專案 = 一支影片)">
          <span className={styles.label}>專案</span>
          <strong className={styles.cur}>{docName || '載入中…'}</strong>
          <span aria-hidden="true">▾</span>
        </button>
        {open && (
          <div className={styles.pop} role="dialog" aria-label="專案清單">
            <div className={styles.list} role="listbox" aria-label="專案">
              {rows.map((d) => {
                const on = d.id === docId
                if (confirmDel === d.id) {
                  return (
                    <div key={d.id} className={styles.confirm}>
                      <span>確定刪除「{d.name}」?</span>
                      <button className={styles.danger} disabled={busy} onClick={() => void editorStore.deleteDoc(d.id).then(() => setConfirmDel(null))}>
                        刪除
                      </button>
                      <button disabled={busy} onClick={() => setConfirmDel(null)}>
                        取消
                      </button>
                    </div>
                  )
                }
                if (renaming === d.id) {
                  return (
                    <div key={d.id} className={styles.rowEdit}>
                      <input
                        autoFocus
                        data-pj-rename="1"
                        className={styles.input}
                        value={renameText}
                        maxLength={NAME_MAX}
                        aria-label="專案名稱"
                        onChange={(e) => setRenameText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') void commitRename(d.id)
                          else if (e.key === 'Escape') {
                            e.stopPropagation()
                            setRenaming(null)
                          }
                        }}
                      />
                      <button disabled={busy} onClick={() => void commitRename(d.id)}>
                        儲存
                      </button>
                      <button onClick={() => setRenaming(null)}>取消</button>
                    </div>
                  )
                }
                return (
                  <div key={d.id} className={on ? styles.rowOn : styles.row}>
                    <button role="option" aria-selected={on} className={styles.pick} disabled={busy} onClick={() => void pick(d.id)}>
                      <span className={styles.name}>
                        {d.name}
                        {on && <i className={styles.now}>目前</i>}
                      </span>
                      {d.item?.source && <span className={styles.src}>{sourceLabel(d.item.source)}</span>}
                      {d.item && (
                        <span className={styles.meta}>
                          {typeof d.item.steps === 'number' ? `${d.item.steps} 步` : ''}
                          {typeof d.item.steps === 'number' && d.item.styleName ? ' · ' : ''}
                          {d.item.styleName ?? ''}
                        </span>
                      )}
                    </button>
                    <button
                      className={styles.mini}
                      title="改名"
                      aria-label={`改名:${d.name}`}
                      onClick={() => {
                        setRenameText(d.name)
                        setRenaming(d.id)
                      }}
                    >
                      改名
                    </button>
                    {!only && (
                      <button className={styles.mini} title="刪除" aria-label={`刪除:${d.name}`} onClick={() => setConfirmDel(d.id)}>
                        刪除
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
            {picking ? (
              <div className={styles.form}>
                <input
                  autoFocus
                  className={styles.input}
                  value={draftQuery}
                  placeholder="搜尋路徑或標題"
                  aria-label="搜尋草稿"
                  onChange={(e) => setDraftQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.stopPropagation()
                      setPicking(false)
                    }
                  }}
                />
                <label className={styles.check}>
                  <input type="checkbox" checked={asPublished} onChange={(e) => setAsPublished(e.target.checked)} />
                  載入已發布版本的複本
                </label>
                <div className={styles.draftList} role="listbox" aria-label="草稿">
                  {draftBusy === 'list' && <div className={styles.meta}>載入草稿清單…</div>}
                  {drafts && !shownDrafts.length && <div className={styles.meta}>沒有符合的草稿</div>}
                  {shownDrafts.map((d) => (
                    <button key={d.scriptId || d.path} role="option" aria-selected={false} className={styles.draftRow} disabled={!!draftBusy} onClick={() => void loadDraft(d)}>
                      <span className={styles.name}>{d.title || d.path}</span>
                      <span className={styles.meta}>{draftBusy === d.path ? '載入中…' : d.title ? d.path : ''}</span>
                    </button>
                  ))}
                </div>
                <div className={styles.formBtns}>
                  <button onClick={() => setPicking(false)}>返回</button>
                </div>
              </div>
            ) : adding ? (
              <div className={styles.form}>
                <input
                  autoFocus
                  className={styles.input}
                  value={newName}
                  maxLength={NAME_MAX}
                  placeholder="專案名稱(可留空)"
                  aria-label="新專案名稱"
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void create()
                    else if (e.key === 'Escape') {
                      e.stopPropagation()
                      setAdding(false)
                    }
                  }}
                />
                <label className={styles.check}>
                  <input type="checkbox" checked={inherit} onChange={(e) => setInherit(e.target.checked)} />
                  沿用目前風格
                </label>
                <div className={styles.formBtns}>
                  <button className={styles.primary} disabled={busy} onClick={() => void create()}>
                    建立
                  </button>
                  <button onClick={() => setAdding(false)}>取消</button>
                </div>
              </div>
            ) : (
              <>
                <button className={styles.add} onClick={() => setAdding(true)}>
                  ＋ 新專案
                </button>
                <button className={styles.add} onClick={() => void openPicker()}>
                  從草稿載入…
                </button>
              </>
            )}
            {(error || draftError) && (
              <div className={styles.error} role="alert">
                {draftError || error}
              </div>
            )}
          </div>
        )}
      </div>
      <DraftSave />
    </>
  )
}
