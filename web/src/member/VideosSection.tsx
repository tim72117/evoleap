import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useT } from '../i18n/I18nProvider'
import type { DocItem } from './editor/contract'
import { createProject, deleteProject, listProjects, openProject, renameProject, type ProjectList } from './editor/liveDoc'
import { MEMBER_PATH } from './paths'
import { VideoPlayerDialog } from './VideoPlayerDialog'
import styles from './member.module.css'
import own from './VideosSection.module.css'

const NAME_MAX = 60

// 我的影片:一個專案 = 一支影片,和影片編輯器、MCP 共用同一份 /api/live-projects(目前只開給管理員)。
export function VideosSection() {
  const m = useT().member.videos
  const navigate = useNavigate()
  const [list, setList] = useState<ProjectList | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [query, setQuery] = useState('')
  const [newName, setNewName] = useState('')
  const [playing, setPlaying] = useState<DocItem | null>(null)
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null)

  const run = useCallback(async (call: () => Promise<ProjectList>): Promise<boolean> => {
    setBusy(true)
    setError(null)
    try {
      setList(await call())
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      return false
    } finally {
      setBusy(false)
    }
  }, [])

  useEffect(() => {
    void run(listProjects)
  }, [run])

  const open = async (id: string) => {
    if (await run(() => openProject(id))) navigate(`${MEMBER_PATH}/editor`)
  }
  const create = async (e: FormEvent) => {
    e.preventDefault()
    if (await run(() => createProject(newName.trim() || undefined, true))) setNewName('')
  }
  const rename = async (e: FormEvent) => {
    e.preventDefault()
    if (!renaming?.name.trim()) return
    if (await run(() => renameProject(renaming.id, renaming.name.trim()))) setRenaming(null)
  }
  const remove = (item: DocItem) => {
    if (window.confirm(m.confirmDelete(item.name))) void run(() => deleteProject(item.id))
  }

  const items = [...(list?.items ?? [])]
    .filter((i) => i.name.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))

  return (
    <div className={styles.panel}>
      <h2 className={styles.panelTitle}>{m.title}</h2>
      <form className={own.bar} onSubmit={create}>
        <input className={own.input} value={newName} maxLength={NAME_MAX} placeholder={m.newPlaceholder} aria-label={m.newPlaceholder} onChange={(e) => setNewName(e.target.value)} />
        <button type="submit" className={styles.primary} disabled={busy}>{m.create}</button>
      </form>
      <input className={own.input} type="search" value={query} placeholder={m.search} aria-label={m.search} onChange={(e) => setQuery(e.target.value)} />
      {error ? <p className={own.error} role="alert">{error}</p> : null}
      {!list ? (
        error ? <button type="button" className={styles.secondary} onClick={() => void run(listProjects)}>{m.retry}</button> : <p className={styles.muted}>{m.loading}</p>
      ) : items.length === 0 ? (
        <p className={styles.muted}>{m.empty}</p>
      ) : (
        <ul className={own.grid}>
          {items.map((i) => (
            <li key={i.id} className={`${own.card} ${i.id === list.current ? own.cardCurrent : ''}`}>
              {renaming?.id === i.id ? (
                <form className={own.bar} onSubmit={rename}>
                  <input className={own.input} value={renaming.name} maxLength={NAME_MAX} autoFocus aria-label={m.rename} onChange={(e) => setRenaming({ id: i.id, name: e.target.value })} onKeyDown={(e) => { if (e.key === 'Escape') setRenaming(null) }} />
                  <button type="submit" className={own.action} disabled={busy}>{m.save}</button>
                </form>
              ) : (
                <strong className={own.name}>
                  {i.id === list.current ? <span className={own.badge}>{m.current}</span> : null}
                  {i.name}
                </strong>
              )}
              <span className={own.meta}>
                {[m.steps(i.steps ?? 0), i.styleName].filter(Boolean).join(' · ')}
                {i.updatedAt ? <><br />{new Date(i.updatedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</> : null}
              </span>
              <span className={own.actions}>
                <button type="button" className={`${own.action} ${own.actionMain}`} disabled={busy} onClick={() => void open(i.id)}>{m.open}</button>
                <button type="button" className={own.action} disabled={!i.steps} onClick={() => setPlaying(i)}>{m.play}</button>
                <span className={own.spacer} />
                <button type="button" className={`${own.action} ${own.actionQuiet}`} disabled={busy} onClick={() => setRenaming({ id: i.id, name: i.name })}>{m.rename}</button>
                <button type="button" className={`${own.action} ${own.actionQuiet} ${own.actionDanger}`} disabled={busy} onClick={() => remove(i)}>{m.remove}</button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {playing ? <VideoPlayerDialog id={playing.id} name={playing.name} onClose={() => setPlaying(null)} /> : null}
    </div>
  )
}
