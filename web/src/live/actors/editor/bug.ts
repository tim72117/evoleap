// editor 的「找錯」玩法(props.bug):程式少了一個符號,學員逐行檢查(look),找到之後挑一個符號補上(mend)。
// 純資料與純函式;字句全部由腳本傳入,這裡不放任何課程內容。說明見 INTERFACE.md。

export interface BugProps {
  /** 有錯的檔案(沒寫 = 一開始的目前檔案);檔案內容寫「正確」的版本,畫面上自己拿掉那個符號 */
  file?: string
  /** 第幾行(1 起算) */
  line: number
  /** 少掉的符號接在這段字後面(這行裡要有「after + right」) */
  after: string
  /** 對的符號,以及可以選的符號:名稱(目標 key:名稱) → 符號 */
  right: string
  choices: Record<string, string>
  /** 沒寫錯的行被檢查時的說明(行號 → 字) */
  hints?: Record<string, string>
  /** 訊息與按鈕的字;{c} 是選的符號 */
  text: { start: string; found: string; fixed: string; wrong: string; keys: string; keyAria?: string }
  /** 預覽跟著換版本(browser 寫 followPreview 與 listens 指到這位 editor) */
  site?: { broken: string; fixed: string }
}

export interface BugState {
  spec: BugProps & { file: string }
  looked: number[]
  found: boolean
  tried: string[]
  fixed: boolean
  note: { tone: 'hint' | 'ok' | 'bad' | 'good'; text: string }
}

export function initBug(props: BugProps, files: Record<string, string>, active: string | null): BugState {
  const need = (ok: unknown, msg: string): void => {
    if (!ok) throw new Error(`editor props.bug:${msg}`)
  }
  const file = props.file ?? active ?? ''
  need(file in files, `找不到檔案「${file}」`)
  need(Number.isInteger(props.line) && props.line >= 1, 'line 要寫第幾行')
  need(typeof props.after === 'string' && props.right, '要寫 after 和 right')
  need(props.choices && Object.values(props.choices).includes(props.right), 'choices 裡要有 right')
  need(['start', 'found', 'fixed', 'wrong', 'keys'].every((k) => typeof (props.text as Record<string, unknown> | undefined)?.[k] === 'string'), 'text 要寫 start、found、fixed、wrong、keys')
  return { spec: { ...props, file }, looked: [], found: false, tried: [], fixed: false, note: { tone: 'hint', text: props.text.start } }
}

/** 正確內容裡那一行;檔案還沒寫到那裡(例如還沒 write)回 null */
function cut(spec: BugProps, line: string | undefined): { head: string; tail: string } | null {
  const at = line?.indexOf(spec.after + spec.right) ?? -1
  if (at < 0) return null
  const pos = at + spec.after.length
  return { head: line!.slice(0, pos), tail: line!.slice(pos + spec.right.length) }
}

export function look(st: BugState, lines: readonly string[], n: unknown): BugState {
  if (typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > lines.length) throw new Error(`look 要寫第幾行(1 到 ${lines.length})`)
  if (st.fixed) return st
  if (n === st.spec.line) {
    if (!cut(st.spec, lines[n - 1])) throw new Error(`editor props.bug:第 ${n} 行裡沒有「${st.spec.after}${st.spec.right}」`)
    return { ...st, found: true, note: { tone: 'ok', text: st.spec.text.found } }
  }
  return { ...st, looked: st.looked.includes(n) ? st.looked : [...st.looked, n], note: { tone: 'hint', text: st.spec.hints?.[n] ?? '' } }
}

export function mend(st: BugState, c: unknown): BugState {
  const choices = Object.values(st.spec.choices)
  if (typeof c !== 'string' || !choices.includes(c)) throw new Error(`mend 要寫補上的符號(${choices.join(' ')})`)
  if (!st.found) throw new Error('mend:還不知道哪裡少了符號,先 look 找到那一行')
  if (st.fixed) throw new Error('mend:已經修好了')
  if (c === st.spec.right) return { ...st, fixed: true, note: { tone: 'good', text: st.spec.text.fixed } }
  return { ...st, tried: st.tried.includes(c) ? st.tried : [...st.tried, c], note: { tone: 'bad', text: st.spec.text.wrong.split('{c}').join(c) } }
}

/** 一行在畫面上的樣子:code 照常上色,str 整段當字串色(少了引號時從那裡起全部變字串),slot 是缺口的位置 */
export type BugPart = { kind: 'code' | 'str' | 'slot'; text: string }

const QUOTES = ['"', "'", '`']

export function bugLineParts(st: BugState, lines: readonly string[], n: number): BugPart[] | null {
  if (st.fixed) return null
  const spill = QUOTES.includes(st.spec.right)
  const line = lines[n - 1]
  if (n > st.spec.line) return spill && cut(st.spec, lines[st.spec.line - 1]) ? [{ kind: 'str', text: line }] : null
  if (n !== st.spec.line) return null
  const c = cut(st.spec, line)
  if (!c) return null
  if (!spill) return [{ kind: 'code', text: c.head }, { kind: 'slot', text: '' }, { kind: 'code', text: c.tail }]
  const open = c.head.lastIndexOf(st.spec.right)
  if (open < 0) return [{ kind: 'code', text: c.head }, { kind: 'slot', text: '' }, { kind: 'str', text: c.tail }]
  return [{ kind: 'code', text: c.head.slice(0, open) }, { kind: 'str', text: c.head.slice(open) }, { kind: 'slot', text: '' }, { kind: 'str', text: c.tail }]
}
