// 章節格式的場景編輯:旁白、動作、提示詞、互動設定。改動在失焦時送出。
import { useEffect, useState } from 'react'
import { findScene, sceneAsks, type ChapterScene, type ContentItem, type SceneAsk } from '../chaptersModel'
import { editorStore, useEditor } from '../editorStore'
import { SceneScenery } from '../scenery/SceneryPanel'
import { BlockingForm, type Blocking } from './BlockingForm'
import { LineList } from './LineList'
import s from './panels.module.css'

const pretty = (v: unknown): string => (v === undefined ? '' : JSON.stringify(v, null, 2))

/** 文字欄位:外部值變了就跟著換,失焦時有改才送 */
function Text({ label, value, onSave, rows, mono }: { label: string; value: string; onSave: (v: string) => void; rows?: number; mono?: boolean }) {
  const [text, setText] = useState(value)
  useEffect(() => setText(value), [value])
  return (
    <label className={s.field}>{label}
      {rows ? (
        <textarea className={`${s.textarea} ${mono ? s.mono : ''}`} rows={rows} spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} onBlur={() => text !== value && onSave(text)} />
      ) : (
        <input className={s.input} value={text} onChange={(e) => setText(e.target.value)} onBlur={() => text !== value && onSave(text)} />
      )}
    </label>
  )
}

/** JSON 欄位:清空代表拿掉;解析失敗留在欄位裡並顯示原因 */
function Json({ label, value, onSave, rows = 6 }: { label: string; value: unknown; onSave: (v: unknown) => void; rows?: number }) {
  const [err, setErr] = useState('')
  return (
    <>
      <Text label={label} mono rows={rows} value={pretty(value)} onSave={(t) => {
        try {
          onSave(t.trim() ? JSON.parse(t) : undefined)
          setErr('')
        } catch (e) {
          setErr('JSON 錯誤:' + (e instanceof Error ? e.message : String(e)))
        }
      }} />
      {err && <div className={s.err}>{err}</div>}
    </>
  )
}

/** 長度:清空代表拿掉;不是正數就保留原值並說明 */
function Ms({ value, onSave }: { value: number | undefined; onSave: (v: number | undefined) => void }) {
  const [err, setErr] = useState('')
  return (
    <>
      <Text label="長度 ms" value={value == null ? '' : String(value)} onSave={(t) => {
        const n = Number(t)
        if (t.trim() && !(Number.isFinite(n) && n > 0)) return setErr(`「${t}」不是正的毫秒數,沒有儲存,原值保留`)
        setErr('')
        onSave(t.trim() ? n : undefined)
      }} />
      {err && <div className={s.err}>{err}</div>}
    </>
  )
}

const set = (o: Record<string, unknown>, key: string, v: unknown): void => {
  if (v === undefined || v === '') delete o[key]
  else o[key] = v
}

export function SceneEditor({ sceneId }: { sceneId: string }) {
  const script = useEditor((x) => x.script)
  const scene = findScene(script, sceneId)
  if (!scene) return <div className={s.muted}>找不到場景 {sceneId}</div>
  const editScene = (fn: (sc: ChapterScene) => void) => void editorStore.edit((d) => {
    const sc = findScene(d, sceneId)
    if (!sc) throw new Error(`找不到場景 ${sceneId}`)
    fn(sc)
  })
  const editItem = (i: number, fn: (it: ContentItem) => void) => editScene((sc) => fn(sc.content[i]))
  const editAsk = (a: SceneAsk, key: 'prompt' | 'label', v: string) => void editorStore.edit((d) => {
    const asks = (d.cast[a.actor].props as { asks: Record<string, Record<string, unknown>> }).asks
    asks[a.key][key] = v
  })
  return (
    <>
      <div className={s.title}>場景 {scene.id}</div>
      <Text label="場景名稱" value={scene.title ?? ''} onSave={(v) => editScene((sc) => set(sc, 'title', v))} />
      <label className={s.field}>
        <span><input type="checkbox" checked={scene.interact === true} onChange={(e) => editScene((sc) => set(sc, 'interact', e.target.checked || undefined))} /> 可互動(觀眾能在這裡自己試)</span>
      </label>
      <SceneScenery key={sceneId} sceneId={sceneId} />
      <div className={s.h}>走位(只寫變更,沿用前一場景)</div>
      <BlockingForm actors={Object.keys(script?.cast ?? {})} value={scene.blocking as Blocking | undefined} onChange={(v) => editScene((sc) => set(sc, 'blocking', v))} />
      <Json label="起始狀態 blocking.state" rows={2} value={(scene.blocking as Blocking | undefined)?.state} onSave={(v) => editScene((sc) => {
        const next: Record<string, unknown> = { ...(sc.blocking as object | undefined) }
        set(next, 'state', v)
        set(sc, 'blocking', Object.keys(next).length ? next : undefined)
      })} />
      {scene.content.map((it, i) => (
        <div key={it.id}>
          <div className={s.h}>{i + 1}. {it.id}</div>
          {it.lines ? (
            <LineList script={script} lines={it.lines} onChange={(fn) => void editorStore.edit((d) => {
              const x = findScene(d, sceneId)?.content[i]
              if (!x?.lines) throw new Error(`找不到場景 ${sceneId} 的第 ${i + 1} 項`)
              fn(x.lines, d as unknown as Record<string, unknown>)
            })} />
          ) : (
            <Text label="旁白" rows={4} value={it.say ?? ''} onSave={(v) => editItem(i, (x) => set(x, 'say', v))} />
          )}
          <Ms value={it.ms} onSave={(v) => editItem(i, (x) => set(x, 'ms', v))} />
          {!it.lines && <Json label="動作(JSON)" value={it.do} onSave={(v) => editItem(i, (x) => set(x, 'do', v))} />}
        </div>
      ))}
      {sceneAsks(script, scene).length > 0 && <div className={s.h}>提示詞</div>}
      {sceneAsks(script, scene).map((a) => (
        <div key={`${a.actor}/${a.key}`}>
          <Text label={`按鈕文字(${a.key})`} value={a.label} onSave={(v) => editAsk(a, 'label', v)} />
          <Text label="送出的提示詞" rows={4} value={a.prompt} onSave={(v) => editAsk(a, 'prompt', v)} />
        </div>
      ))}
      <div className={s.h}>互動與進場</div>
      <Json label="進場畫面 entry" value={scene.entry} onSave={(v) => editScene((sc) => set(sc, 'entry', v))} />
      <Json label="進場狀態 initial" value={scene.initial} onSave={(v) => editScene((sc) => set(sc, 'initial', v))} />
      <Text label="觸發按鈕 trigger" value={scene.trigger ?? ''} onSave={(v) => editScene((sc) => set(sc, 'trigger', v))} />
    </>
  )
}
