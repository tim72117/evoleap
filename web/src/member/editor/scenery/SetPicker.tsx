// 場景組挑選:官方、我的兩組(縮圖、名稱、色調);自己建的可以改名、封存,管理員可以設為官方。
// 腳本寫的是舊版本時顯示「有新版」,按了才升級。
import { useState } from 'react'
import { MOODS } from '../../../anim/setHelpers'
import { BUILTIN_SETS, ensureSets, getSet, parseSetRef } from '../../../live/sceneryRegistry'
import { useAuth } from '../../../auth/AuthContext'
import panel from '../panels/panels.module.css'
import { patchSet, useSceneryList, type SetItem } from './sceneryApi'
import { moodName, setName } from './sceneryNames'
import { SetThumb } from './SetThumb'
import s from './scenery.module.css'

/** 腳本裡要寫的引用:內建的第 1 版寫名字(和舊腳本一樣),其他寫 id@版本 */
export const refOf = (item: { id: string; latestVersion: number }): string =>
  item.latestVersion === 1 && BUILTIN_SETS.includes(item.id) ? item.id : `${item.id}@${item.latestVersion}`

export const moodsOf = (ref: string): string[] => Object.keys({ ...MOODS, ...getSet(ref)?.moods })

export function SetPicker({ current, mood, onPick }: { /** 目前畫面上的場景組引用 */ current?: string; mood: string; onPick: (ref: string) => void }) {
  const { sets, error, reload } = useSceneryList()
  const admin = !!useAuth().real.user?.isAdmin
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const now = parseSetRef(current)
  const listed = sets?.some((x) => x.id === now?.id)

  /** 選之前先載好內容,之後的驗證與預覽是同步的 */
  const pick = (ref: string) => {
    setActionError('')
    ensureSets([ref]).then(
      () => onPick(ref),
      (e: unknown) => setActionError(e instanceof Error ? e.message : String(e)),
    )
  }
  const act = async (id: string, body: Parameters<typeof patchSet>[1]) => {
    setBusy(true)
    setActionError('')
    try {
      await patchSet(id, body)
      await reload()
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const group = (title: string, list: SetItem[], empty: string) => (
    <div role="group" aria-label={`${title}場景組`}>
      <div className={s.group}>{title}</div>
      {!list.length && <div className={panel.muted}>{empty}</div>}
      <div className={s.sets}>
        {list.map((x) => (
          <SetCard key={x.id} item={x} selected={x.id === now?.id} mood={mood} admin={admin} busy={busy} onPick={() => x.id !== now?.id && pick(refOf(x))} outdated={x.id === now?.id && now.version < x.latestVersion ? now.version : undefined} onUpgrade={() => pick(refOf(x))} onAct={(body) => void act(x.id, body)} />
        ))}
      </div>
    </div>
  )

  return (
    <>
      {error && (
        <div className={panel.err}>
          讀不到場景組清單:{error} <button className={s.reset} onClick={() => void reload()}>重試</button>
        </div>
      )}
      {!sets && !error && <div className={panel.muted}>載入場景組清單中…</div>}
      {sets && now && !listed && <div className={panel.muted}>目前使用「{current}」,不在清單裡(已封存或沒有權限)。</div>}
      {sets && (
        <>
          {group('官方', sets.filter((x) => x.visibility === 'official'), '還沒有官方場景組。')}
          {group('我的', sets.filter((x) => x.mine && x.visibility !== 'official'), '還沒有自己的場景組。可以請 AI 助手(MCP)建立。')}
          <button className={s.reset} onClick={() => void reload()}>重新整理清單</button>
        </>
      )}
      {actionError && <div className={panel.err}>{actionError}</div>}
    </>
  )
}

function SetCard({ item, selected, mood, admin, busy, outdated, onPick, onUpgrade, onAct }: { item: SetItem; selected: boolean; mood: string; admin: boolean; busy: boolean; /** 腳本寫的是舊版本時,那個版本號 */ outdated?: number; onPick: () => void; onUpgrade: () => void; onAct: (body: Parameters<typeof patchSet>[1]) => void }) {
  const [name, setNameDraft] = useState<string | null>(null)
  const [moods, setMoods] = useState<string[] | null>(null)
  const ref = refOf(item)
  const title = setName(item.id) === item.id ? item.title : setName(item.id)
  const manage = !BUILTIN_SETS.includes(item.id) && item.mine && (item.visibility === 'private' || admin)
  const save = () => {
    const next = name?.trim()
    setNameDraft(null)
    if (next && next !== item.title) onAct({ title: next })
  }
  return (
    <div className={s.card}>
      <button className={`${s.set} ${selected ? s.setOn : ''}`} aria-pressed={selected} aria-label={title} title={item.description || undefined} onClick={onPick}>
        <SetThumb set={ref} mood={mood} onReady={() => setMoods(moodsOf(ref))} />
        <span>{title}</span>
        {moods && <small>{moods.map(moodName).join('、')}</small>}
      </button>
      {outdated !== undefined && (
        <div className={s.update}>
          有新版(目前第 {outdated} 版,最新第 {item.latestVersion} 版)
          <button className={panel.btn} onClick={onUpgrade}>升級到新版</button>
        </div>
      )}
      {manage && name === null && (
        <div className={s.actions}>
          <button className={s.reset} disabled={busy} onClick={() => setNameDraft(item.title)}>改名</button>
          <button
            className={s.reset}
            disabled={busy}
            onClick={() => window.confirm(`封存「${item.title}」?清單不再顯示;已經使用它的影片照常播放。`) && onAct({ archived: true })}
          >
            封存
          </button>
          {admin && item.visibility === 'private' && (
            <button
              className={s.reset}
              disabled={busy}
              onClick={() => window.confirm(`把「${item.title}」設為官方?所有人都能使用,之後不能改回私人。`) && onAct({ visibility: 'official' })}
            >
              設為官方
            </button>
          )}
        </div>
      )}
      {name !== null && (
        <form
          className={s.rename}
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <input autoFocus aria-label="場景組名稱" value={name} maxLength={100} onChange={(e) => setNameDraft(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setNameDraft(null)} />
          <button type="submit" className={s.reset}>儲存</button>
          <button type="button" className={s.reset} onClick={() => setNameDraft(null)}>取消</button>
        </form>
      )}
    </div>
  )
}
