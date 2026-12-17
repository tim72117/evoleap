// then-now 的「自己寫」範例的算法與畫法。內容(程式、測試、網頁)全部由 props 傳入(content.ts),這裡只管怎麼算、怎麼畫。
import { handFrame } from './handEdit'
import { kit } from '../../kit'
import { fill, type Chunk, type Content, type Era, type TestFix, type TestRun } from './content'

export type { Era, TestRun, TestFix }
export const chunksOf = (c: Content, era: Era): Chunk[] => c.chunks[era]
export const chunkText = (c: Content, era: Era, n: number): string => chunksOf(c, era)[n - 1].lines.join('\n')
const typedChunks = (c: Content, era: Era, n = Infinity): Chunk[] => chunksOf(c, era).slice(0, n).filter((x) => !x.tests)
export const writtenChars = (c: Content, era: Era, n: number): number => typedChunks(c, era, n).reduce((m, x) => m + kit.graphemes(x.lines.join('')).length, 0)
export const symbolCount = (c: Content, era: Era): number => [...typedChunks(c, era).flatMap((x) => x.lines).join('')].filter((ch) => c.tally.symbolChars.includes(ch)).length
/** 寫到第 n 段時預覽長到哪裡(顯示前幾個 part) */
export const previewParts = (c: Content, era: Era, n: number): number => c.write!.preview.reveal![era][n] ?? 0

const colored = (text: string): string => kit.esc(text).replace(/(&lt;\/?[a-z0-9]+|&gt;)/g, '<span class="tn-t">$1</span>')

/** 程式區:寫好的幾段,加上正在打的那一段打出的前 chars 個字 */
export function codeHtml(c: Content, era: Era, written: number, typing: { chunk: number; chars: number; cps?: number; pause?: number } | null): string {
  const upto = typing ? typing.chunk : written
  if (!upto) return `<p class="tn-blank">${kit.esc(c.text.blank)}</p>`
  let no = 0
  return typedChunks(c, era, upto)
    .map((ch, i) => {
      const live = typing?.chunk === i + 1 && !ch.tests
      const all = live ? kit.graphemes(ch.lines.join('\n')).length : 0
      // 以前手寫的那一段:有回頭點選、修改的橋段(handEdit.ts)
      const hand = live && era === 'then' && i === 0 ? handFrame(ch.lines, c.write!.hand, typing.chars / all, typing.cps, typing.pause) : null
      const lines = hand ? hand.lines : live ? kit.graphemes(ch.lines.join('\n')).slice(0, typing.chars).join('').split('\n') : ch.lines
      const at = hand?.caret ?? { line: lines.length - 1, col: Infinity }
      return lines
        .map((line, k) => {
          const here = live && k === at.line
          const mouse = here && hand?.mouse ? `<i class="tn-mouse${hand.mouse.press ? ' press' : ''}" style="--away:${hand.mouse.away.toFixed(3)}"></i>` : ''
          const code = here ? `${colored(line.slice(0, at.col))}<i class="tn-caret"${hand?.blink ? ' style="opacity:0"' : ''}></i>${mouse}${colored(line.slice(at.col))}` : colored(line)
          return `<div class="tn-src${here && hand ? ' tn-editing' : ''}"><span class="tn-no tn-num">${++no}</span><code>${code}</code></div>`
        })
        .join('')
    })
    .join('')
}

/** 預覽要顯示哪一個網頁版本:parts 是顯示到第幾個部分,want 是做好的東西(沒有就 null) */
export function siteOf(c: Content, parts: number, want: string | null): string {
  const pv = c.preview
  return want && pv.wants[want] ? pv.wants[want] : pv.steps[Math.min(parts, pv.steps.length - 1)]
}

/** 測試失敗後:停一下看錯誤、改程式、停一下,再重跑 */
export const FIX_T = { hold: 900, type: 1800, rest: 600 }
export const fixStart = (run: TestRun): number => run.items.length * run.each + FIX_T.hold
export const rerunStart = (run: TestRun): number => fixStart(run) + FIX_T.type + FIX_T.rest
export const testLength = (run: TestRun): number => (run.fix ? rerunStart(run) + run.items.length * run.each : run.items.length * run.each)
export const passed = (run: TestRun, fix: TestFix): TestRun => ({ ...run, how: '改好了，重跑一次', items: run.items.map((x) => ({ ...x, ok: true })), summary: fix.done })

/** 測試結果清單:前 shown 項已經跑完,下一項正在跑;全部跑完才出結論 */
export function testsHtml(run: TestRun, shown: number): string {
  // 失敗就停的:停在第一個失敗那一項
  const stop = run.stopOnFail ? run.items.findIndex((t) => !t.ok) : -1
  const stopped = stop >= 0 && shown > stop
  const items = run.items
    .map((t, i) => {
      const state = stopped && i > stop ? 'skip' : i < shown ? (t.ok ? 'pass' : 'fail') : i === shown ? 'run' : 'wait'
      const mark = state === 'pass' ? '✓' : state === 'fail' ? '✗' : state === 'run' ? '…' : state === 'skip' ? '–' : '○'
      return `<li data-s="${state}"><b>${mark}</b><span>${kit.esc(t.name)}${state === 'fail' && t.why ? `<em>${kit.esc(t.why)}</em>` : ''}</span></li>`
    })
    .join('')
  return `<p class="tn-how">${kit.esc(run.how)}</p><ul class="tn-run">${items}</ul>${stopped || shown >= run.items.length ? `<p class="tn-sum" data-ok="${run.items.every((t) => t.ok) ? 1 : 0}">${kit.esc(run.summary)}</p>` : ''}`
}

/** 修改測試錯誤的畫面:typed 是新的幾行已經打出幾個字 */
export function fixHtml(fix: TestFix, typed: number): string {
  const row = (cls: string, mark: string, text: string): string => `<div class="tn-diff ${cls}"><b>${mark}</b><code>${text}</code></div>`
  const added = fix.add.join('\n')
  const shown = kit.graphemes(added).slice(0, typed).join('')
  const done = typed >= kit.graphemes(added).length
  const lines = shown.split('\n')
  return `<p class="tn-how">${kit.esc(fix.how)}</p>${fix.before.map((l) => row('', ' ', colored(l))).join('')}${row('del', '−', colored(fix.remove))}${lines
    .map((l, i) => row('add', '+', `${colored(l)}${!done && i === lines.length - 1 ? '<i class="tn-caret"></i>' : ''}`))
    .join('')}${done ? fix.after.map((l) => row('', ' ', colored(l))).join('') : ''}`
}

/** 做完 done 個階段、目前這一個做到 part(0–1)時,累計花了幾分鐘(minutes 是各階段大概要花的時間,示意值) */
export const spent = (c: Content, era: 'then' | 'frame' | 'now', done: number, part = 0): number => {
  const m = c.write!.minutes[era]
  return Math.round(m.slice(0, done).reduce((x, y) => x + y, 0) + (m[done] ?? 0) * part)
}
export const timeText = (c: Content, min: number): string => (min < 60 ? fill(c.text.timeMin, { m: min }) : min % 60 ? fill(c.text.timeHourMin, { h: Math.floor(min / 60), m: min % 60 }) : fill(c.text.timeHour, { h: Math.floor(min / 60) }))
