import { useT } from '../i18n/I18nProvider'
import { draftHref } from './scriptDraft'
import styles from './DraftSwitch.module.css'

type Props = {
  /** 網址帶著 ?draft=1 */
  viewing: boolean
  /** 這一課有草稿 */
  hasDraft: boolean
  /** 還沒有已發布版本 */
  onlyDraft: boolean
}

/**
 * 單課頁的「已發布 / 草稿」切換,只有管理員看得到(LessonGate 決定)。
 * 切換是改網址後整頁重新載入:腳本重讀,分享、重整後看到的一樣。
 */
export function DraftSwitch({ viewing, hasDraft, onlyDraft }: Props) {
  const t = useT().courses.draftSwitch
  const showingDraft = viewing && hasDraft
  const note = onlyDraft ? t.onlyDraft : showingDraft ? t.viewing : viewing ? t.noDraft : null
  const go = (draft: boolean) => window.location.assign(draftHref(window.location.href, draft))
  return (
    <>
      {showingDraft && <div className={styles.strip} aria-hidden="true" />}
      <div className={styles.box} data-draft={showingDraft || undefined} data-testid="draft-switch">
        <div className={styles.options} role="group" aria-label={t.label}>
          <button type="button" aria-pressed={!showingDraft} disabled={onlyDraft} onClick={() => viewing && go(false)}>
            {t.published}
          </button>
          <button type="button" aria-pressed={showingDraft} disabled={!hasDraft} onClick={() => !viewing && go(true)}>
            {t.draft}
          </button>
        </div>
        {note && (
          <span className={styles.note} role="status">
            {note}
          </span>
        )}
      </div>
    </>
  )
}
