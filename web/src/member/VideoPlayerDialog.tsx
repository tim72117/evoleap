import { useEffect, useRef, useState } from 'react'
import { setLiveSites } from '../live/actors/browser/actor'
import { mountShell } from '../live/shell'
import { createStage } from '../live/stage'
import '../live/shell.css'
import { useT } from '../i18n/I18nProvider'
import { expandDemos } from './editor/previewDemos'
import { readProject } from './editor/liveDoc'
import styles from './VideosSection.module.css'

// 影片播放視窗:唯讀讀取專案的腳本,用和編輯器預覽相同的舞台即時畫出;不切換目前開啟的專案。
export function VideoPlayerDialog({ id, name, onClose }: { id: string; name: string; onClose: () => void }) {
  const m = useT().member.videos
  const dialogRef = useRef<HTMLDialogElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])

  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    let dead = false
    const stageEl = document.createElement('div')
    box.appendChild(stageEl)
    const stage = createStage(stageEl, { aspect: 'landscape' })
    const shell = mountShell(box, { stage: stageEl, title: name, aspect: 'landscape', globalKeys: false })
    void (async () => {
      try {
        const doc = await readProject(id)
        await document.fonts.ready
        if (dead) return
        setLiveSites(doc.assets ?? {})
        const duration = await stage.load(expandDemos(doc.script, undefined)?.script ?? doc.script)
        if (dead) return
        shell.update({ title: doc.script.title || name, duration, renderAt: (ms) => stage.renderAt(ms), chapters: stage.chapters, stops: stage.stops })
        stage.renderAt(0)
        shell.play()
      } catch (e) {
        if (!dead) setError(e instanceof Error ? e.message : String(e))
      }
    })()
    return () => {
      dead = true
      shell.destroy()
      stage.destroy()
      box.replaceChildren()
    }
  }, [id, name])

  return (
    <dialog ref={dialogRef} className={styles.dialog} onClose={onClose} aria-label={name}>
      <div className={styles.dialogHead}>
        <strong>{name}</strong>
        <button type="button" className={styles.action} onClick={() => dialogRef.current?.close()}>{m.close}</button>
      </div>
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      <div ref={boxRef} className={styles.player} />
    </dialog>
  )
}
