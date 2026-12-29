// 場景項目的台詞清單(lines[],格式見 server/internal/scriptscene/lines.go):每一行是誰說一句話或做一個動作。
import { useEffect, useState } from 'react'
import { speakerProp } from '../../../studio/interactive/sceneLines.mjs'
import { BlockingForm, type Blocking } from './BlockingForm'
import s from './panels.module.css'

type Line = Record<string, unknown>

const SPEAKERS = { narrator: { name: '旁白', via: 'narration', voice: true }, user: { name: '使用者', via: 'send' } }

function Area({ value, rows, mono, onSave }: { value: string; rows: number; mono?: boolean; onSave: (v: string) => void }) {
  const [text, setText] = useState(value)
  useEffect(() => setText(value), [value])
  return <textarea className={`${s.textarea} ${mono ? s.mono : ''}`} rows={rows} spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} onBlur={() => text !== value && onSave(text)} />
}

export function LineList({ script, lines, onChange }: { script: unknown; lines: Line[]; onChange: (fn: (lines: Line[], doc: Record<string, unknown>) => void) => void }) {
  const [err, setErr] = useState('')
  const doc = (script ?? {}) as { speakers?: Record<string, Line>; cast?: Record<string, unknown> }
  const speakers: Record<string, Line> = doc.speakers ?? SPEAKERS
  const actors = Object.keys(doc.cast ?? {})
  const who = [...new Set([...Object.keys(speakers), ...actors])]
  const change: typeof onChange = (fn) => onChange((list, d) => {
    // 第一次寫台詞:補上說話者的預設,旁白與送出才有呈現方式
    d.speakers ??= { ...SPEAKERS, user: { ...SPEAKERS.user, to: actors.find((a) => (d.cast as Record<string, { actor?: string }>)[a]?.actor === 'ai-assistant') ?? actors[0] } }
    fn(list, d)
  })
  const edit = (i: number, fn: (l: Line) => void) => change((list) => fn(list[i]))
  const move = (i: number, dir: -1 | 1) => change((list) => { ;[list[i], list[i + dir]] = [list[i + dir], list[i]] })
  return (
    <>
      {lines.map((l, i) => {
        const isText = typeof l.text === 'string'
        if (l.blocking) return (
          <div key={i} className={s.field}>
            <span>
              走位{l.with === true && ' 同時'}{typeof l.at === 'number' && ` ${l.at} ms`}
              <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label="上移">↑</button>
              <button type="button" disabled={i === lines.length - 1} onClick={() => move(i, 1)} aria-label="下移">↓</button>
              <button type="button" onClick={() => change((list) => { list.splice(i, 1) })} aria-label="刪除">✕</button>
            </span>
            <BlockingForm actors={actors} value={l.blocking as Blocking} onChange={(v) => edit(i, (x) => { x.blocking = v ?? {} })} />
          </div>
        )
        return (
          <div key={i} className={s.field}>
            <span>
              <select value={typeof l.who === 'string' ? l.who : ''} onChange={(e) => edit(i, (x) => { if (e.target.value) x.who = e.target.value; else delete x.who })}>
                <option value="">(舞台)</option>
                {who.map((w) => <option key={w} value={w}>{(speakers[w]?.name as string) ?? w}</option>)}
              </select>
              {isText && (
                <label> <input type="checkbox" checked={speakerProp(speakers, l, 'voice') === true} onChange={(e) => edit(i, (x) => {
                  if (e.target.checked === (speakers[x.who as string]?.voice === true)) delete x.voice
                  else x.voice = e.target.checked
                })} /> 配音</label>
              )}
              {l.with === true && ' 同時'}{typeof l.at === 'number' && ` ${l.at} ms`}
              <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label="上移">↑</button>
              <button type="button" disabled={i === lines.length - 1} onClick={() => move(i, 1)} aria-label="下移">↓</button>
              <button type="button" onClick={() => change((list) => { list.splice(i, 1) })} aria-label="刪除">✕</button>
            </span>
            {isText ? (
              <Area rows={2} value={l.text as string} onSave={(v) => edit(i, (x) => { x.text = v })} />
            ) : (
              <Area rows={2} mono value={JSON.stringify(l.do ?? {})} onSave={(v) => {
                try {
                  const next = JSON.parse(v)
                  edit(i, (x) => { x.do = next })
                  setErr('')
                } catch (e) {
                  setErr('JSON 錯誤:' + (e instanceof Error ? e.message : String(e)))
                }
              }} />
            )}
          </div>
        )
      })}
      {err && <div className={s.err}>{err}</div>}
      <button type="button" onClick={() => change((list) => { list.push({ who: list.at(-1)?.who ?? 'narrator', text: '新台詞' }) })}>＋ 一句話</button>
      <button type="button" onClick={() => change((list) => { list.push({ who: actors[0], do: {} }) })}>＋ 動作</button>
      <button type="button" onClick={() => change((list) => { list.push({ blocking: {} }) })}>＋ 走位</button>
    </>
  )
}
