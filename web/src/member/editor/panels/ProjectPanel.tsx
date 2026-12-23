// 影片設定面板(後端稱專案檔):影片的製作設定(風格、對象、品牌、備註)。存在後端的專案檔,不屬於腳本;MCP 和這裡改的是同一份。
import { useEffect, useRef, useState } from 'react'
import type { ProjectFile } from '../contract'
import { editorStore, useEditor } from '../editorStore'
import s from './panels.module.css'

type Audience = NonNullable<ProjectFile['audience']>
type Brand = NonNullable<ProjectFile['brand']>

const LEVELS: { id: NonNullable<Audience['level']>; label: string }[] = [
  { id: 'beginner', label: '入門' },
  { id: 'intermediate', label: '進階' },
  { id: 'advanced', label: '高階' },
]
const AGES: { id: NonNullable<Audience['age']>; label: string }[] = [
  { id: 'kids', label: '兒童' },
  { id: 'teen', label: '青少年' },
  { id: 'adult', label: '成人' },
  { id: 'senior', label: '長者' },
]
const BRAND_TOGGLES: { key: 'watermark' | 'intro' | 'outro'; label: string }[] = [
  { key: 'watermark', label: '浮水印' },
  { key: 'intro', label: '片頭' },
  { key: 'outro', label: '片尾' },
]
const NOTES_DEBOUNCE_MS = 600

function Seg<T extends string>({ label, items, value, onPick }: { label: string; items: { id: T; label: string }[]; value: T | undefined; onPick: (v: T | undefined) => void }) {
  return (
    <>
      <div className={s.muted} style={{ marginBottom: 3 }}>{label}</div>
      <div className={s.pjSeg} role="radiogroup" aria-label={label}>
        {items.map((it) => (
          <button key={it.id} role="radio" aria-checked={value === it.id} className={value === it.id ? s.pjSegOn : s.pjSegBtn} onClick={() => onPick(value === it.id ? undefined : it.id)}>
            {it.label}
          </button>
        ))}
      </div>
    </>
  )
}

export function ProjectPanel() {
  const project = useEditor((x) => x.project)
  const projectVersion = useEditor((x) => x.projectVersion)
  const projectError = useEditor((x) => x.projectError)
  const style = project.style
  const audience: Audience = project.audience ?? {}
  const brand: Brand = project.brand ?? {}
  const storeNotes = project.notes ?? ''
  const storeLocale = audience.locale ?? ''

  const saveAudience = (patch: Partial<Audience>) => {
    const next: Record<string, unknown> = { ...audience, ...patch }
    for (const k of Object.keys(next)) if (next[k] === undefined || next[k] === '') delete next[k]
    void editorStore.saveProject({ audience: Object.keys(next).length ? next : null })
  }

  // 語系:失焦或 Enter 才送
  const [locale, setLocale] = useState(storeLocale)
  const localeFocus = useRef(false)
  useEffect(() => {
    if (!localeFocus.current) setLocale(storeLocale)
  }, [storeLocale])
  const commitLocale = () => {
    localeFocus.current = false
    const v = locale.trim()
    if (v === storeLocale) return setLocale(storeLocale)
    saveAudience({ locale: v || undefined })
  }

  // 備註:停止輸入 600ms 或失焦就存;輸入框聚焦時不用 store 的值蓋掉輸入中的文字
  const [notes, setNotes] = useState(storeNotes)
  const notesFocus = useRef(false)
  const notesRef = useRef(notes)
  const storeNotesRef = useRef(storeNotes)
  const timer = useRef<number>(0)
  storeNotesRef.current = storeNotes
  notesRef.current = notes
  useEffect(() => {
    if (!notesFocus.current) setNotes(storeNotes)
  }, [storeNotes])
  const flushNotes = () => {
    window.clearTimeout(timer.current)
    if (notesRef.current === storeNotesRef.current) return
    void editorStore.saveProject({ notes: notesRef.current === '' ? null : notesRef.current })
  }
  useEffect(() => () => window.clearTimeout(timer.current), [])

  return (
    <div className={s.root}>
      <p className={s.pjNote}>影片設定是製作資訊,不會進影片腳本;AI 作畫與寫旁白時會先讀它。</p>

      <div className={s.h}>風格</div>
      <button className={s.pjStyle} onClick={() => editorStore.openStylePicker()}>
        {style ? (
          <>
            <span className={s.pjStyleName}>
              {style.name ?? style.id}
              {style.palette && style.palette.length > 0 && (
                <span className={s.pjDots} aria-hidden="true">
                  {style.palette.map((c) => (
                    <i key={c} style={{ background: c }} />
                  ))}
                </span>
              )}
              <span className={s.muted}>更換</span>
            </span>
            {style.guide && <span className={s.pjGuide}>{style.guide.split('\n').filter(Boolean).slice(0, 2).join('\n')}</span>}
          </>
        ) : (
          <span className={s.pjStyleName}>
            <span className={s.muted}>尚未選擇</span>
            <span className={s.muted}>選擇風格</span>
          </span>
        )}
      </button>

      <div className={s.h}>對象</div>
      <Seg label="程度" items={LEVELS} value={audience.level} onPick={(v) => saveAudience({ level: v })} />
      <Seg label="年齡層" items={AGES} value={audience.age} onPick={(v) => saveAudience({ age: v })} />
      <label className={s.field}>
        語系(例如 zh-TW)
        <input
          className={s.input}
          value={locale}
          onFocus={() => (localeFocus.current = true)}
          onChange={(e) => setLocale(e.target.value)}
          onBlur={commitLocale}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
      </label>

      <div className={s.h}>品牌</div>
      {BRAND_TOGGLES.map((t) => (
        <label key={t.key} className={s.pjToggle}>
          <input type="checkbox" checked={brand[t.key] === true} onChange={(e) => void editorStore.saveProject({ brand: { ...brand, [t.key]: e.target.checked } })} />
          {t.label}
        </label>
      ))}

      <div className={s.h}>備註</div>
      <textarea
        className={s.textarea}
        aria-label="備註"
        maxLength={4000}
        value={notes}
        placeholder="給 AI 與自己的製作備註(例如口吻、禁忌、參考資料)"
        onFocus={() => (notesFocus.current = true)}
        onChange={(e) => {
          setNotes(e.target.value)
          notesRef.current = e.target.value
          window.clearTimeout(timer.current)
          timer.current = window.setTimeout(flushNotes, NOTES_DEBOUNCE_MS)
        }}
        onBlur={() => {
          notesFocus.current = false
          flushNotes()
          if (notesRef.current === storeNotesRef.current) setNotes(storeNotesRef.current)
        }}
      />

      <div className={`${s.muted} ${s.pjFoot}`}>影片設定版本:{projectVersion > 0 ? `第 ${projectVersion} 版` : '尚未載入'}</div>
      {projectError && (
        <div className={s.err} role="alert">
          {projectError}
        </div>
      )}
    </div>
  )
}
