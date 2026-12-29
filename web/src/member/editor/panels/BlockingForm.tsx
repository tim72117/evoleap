// 場景走位(章節格式):場景的 blocking 欄位與台詞裡的走位行共用。只寫變更,空白 = 沿用前面。
// 格式見 server/internal/scriptscene/blocking.go。和腳本頂層的 blocking(前後景輪換)是兩回事。
import s from './panels.module.css'

export type Blocking = { base?: string; front?: string | null; in?: string | string[]; off?: string | string[]; state?: unknown }

const list = (v: string | string[] | undefined): string[] => (v === undefined ? [] : Array.isArray(v) ? v : [v])

/** 改完沒有任何內容就回 undefined(整個拿掉) */
export function BlockingForm({ actors, value, onChange }: { actors: string[]; value: Blocking | undefined; onChange: (v: Blocking | undefined) => void }) {
  const v = value ?? {}
  const put = (patch: Blocking) => {
    const next: Record<string, unknown> = { ...v, ...patch }
    for (const [k, x] of Object.entries(next)) if (x === undefined || (Array.isArray(x) && !x.length)) delete next[k]
    onChange(Object.keys(next).length ? next : undefined)
  }
  const presence = (id: string): string => (list(v.off).includes(id) ? 'off' : list(v.in).includes(id) ? 'in' : '')
  const setPresence = (id: string, to: string) => {
    const without = (x: string[]) => x.filter((a) => a !== id)
    put({
      in: to === 'in' ? [...without(list(v.in)), id] : without(list(v.in)),
      off: to === 'off' ? [...without(list(v.off)), id] : without(list(v.off)),
      ...(to === 'off' && v.base === id ? { base: undefined } : {}),
      ...(to === 'off' && v.front === id ? { front: undefined } : {}),
    })
  }
  const pick = (label: string, key: 'base' | 'front') => (
    <label className={s.field}>{label}
      <select value={v[key] ?? (key === 'front' && v.front === null ? '-' : '')} onChange={(e) => {
        const id = e.target.value
        if (id === '-') return put({ front: null })
        put({ [key]: id || undefined, ...(id && list(v.off).includes(id) ? { off: list(v.off).filter((a) => a !== id) } : {}) })
      }}>
        <option value="">(沿用)</option>
        {key === 'front' && <option value="-">(沒有人在前)</option>}
        {actors.map((a) => <option key={a} value={a}>{a}</option>)}
      </select>
    </label>
  )
  return (
    <>
      {pick('主畫面', 'base')}
      {pick('在前', 'front')}
      {actors.map((a) => (
        <label key={a} className={s.field}>{a}
          <select value={presence(a)} onChange={(e) => setPresence(a, e.target.value)}>
            <option value="">(沿用)</option>
            <option value="in">上場</option>
            <option value="off">不在場</option>
          </select>
        </label>
      ))}
    </>
  )
}
