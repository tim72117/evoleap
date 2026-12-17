// then-now 的內容介面:演員只管時間、動畫、狀態與繪製,所有課程裡的字句、程式、網頁、對話都由腳本的 props 傳入。
// 缺了必要的內容會直接報錯(不退回任何預設)。欄位說明見 INTERFACE.md。
import { CHAT_MS, type ChatStage } from './chatEra'

export type Era = 'then' | 'frame'
/** 一段程式裡的一小段字:t 標籤、a 屬性名、p 符號、s 字串、x 一般文字 */
export type Seg = [cls: 't' | 'a' | 'p' | 's' | 'x', text: string]
export type TestItem = { name: string; ok: boolean; why?: string; /** 沒寫的是不開畫面的測試 */ at?: string }
export type TestFix = { file: string; how: string; before: readonly string[]; remove: string; add: readonly string[]; after: readonly string[]; done: string }
export type TestRun = { how: string; items: readonly TestItem[]; summary: string; each: number; stopOnFail?: boolean; fix?: TestFix }
export type Chunk = { name: string; lines: readonly string[]; tests?: TestRun; /** 這段測試在 ai-float 的 VS Code 面板(editor 的 terminal)裡跑,左邊不畫測試區、也不畫「下一步」(按鈕在面板裡) */ tool?: boolean; ms?: number; edits?: boolean; chat?: ChatStage }

/** 預覽:用共通的 browser 演員顯示網頁素材(src/content/live/<課程>/site/<版本>/),這裡只寫「什麼時候顯示哪一個版本」 */
export interface PreviewProps {
  /** 預覽網頁內容欄的最大寬度(像素,交給 browser 的 contentMaxWidth);沒寫維持滿寬 */
  contentMaxWidth?: number
  /** 預覽瀏覽器視窗外框的最大寬度(像素,交給 browser 的 maxWidth);超過時靠左;沒寫維持原行為 */
  maxWidth?: number
  /** 網址列上的字 */
  url: string
  /** 依「顯示到第幾個部分」(0 起算)挑的網頁版本 */
  steps: string[]
  /** want → 那個想要的東西做好之後顯示的網頁版本 */
  wants: Record<string, string>
  /** 寫到第 n 段(從 0 起算)時顯示 steps 的第幾個:then、frame 各一份(task 是 write 用) */
  reveal?: { then: number[]; frame: number[] }
}
export interface HandProps {
  /** 先漏掉、之後回頭補的行(用行內容的一部分指認) */
  missed: string[]
  /** 先寫錯、之後回頭改的行:find 找到那一行,draft 是先寫錯的樣子,keep 是兩者共同保留的開頭 */
  wrong?: { find: string; draft: string; keep: string }
  /** 打完停一下的段落結尾:find 是行內容(exact 要整行相同、last 取最後一個符合的、before 取符合那一行的前一行) */
  breaks: { find: string; exact?: boolean; last?: boolean; before?: boolean }[]
}
export interface WriteProps {
  /** 以前的檔名 */
  file: string
  /** 以前的幾段;第一段是整份程式(手寫橋段),有 tests 的是測試 */
  chunks: Chunk[]
  /** 後來(對話式 AI)三段的名稱 */
  /** 「後來」依序的五段(階段名稱):問 AI、貼上存檔打開、手點測試、把問題貼回去問、修正後再貼再點 */
  frame: [string, string, string, string, string]
  hand: HandProps
  /** "tool":以前手寫程式那一段的編輯器由外框 ai-float 的獨立工具(editor,VS Code 風格)畫,這裡只留預覽;測試那幾段仍用左邊工作區。沒寫就自己畫編輯器(原本的樣子) */
  editor?: 'tool'
  /** 互動模式(學員自己按):「後來」裡由 AI 面板推進的段(從 1 數起),這幾段不出現「下一步」按鈕 */
  viaAi?: number[]
  /** 互動模式的互動點代號:學員按完某一段(依序)或換時代之後,通知播放器往下一個互動點;空字串 = 不通知 */
  cues?: { then: string[]; frame: string[]; turn: { frame?: string; now?: string } }
}
export interface FixProps {
  file: string
  /** 修好的程式;壞掉時 bugLine 那一行從字串(s)的引號開始連同後面都被當成字串 */
  code: Seg[][]
  bugLine: number
  /** 對的符號,以及可以選的符號:名稱(目標 key:名稱) → 符號 */
  right: string
  keys: Record<string, string>
  /** 沒寫錯的行被檢查時的說明(行號 → 字);bugLine 本身用 text.noteFound */
  looks: Record<number, string>
  page: PreviewProps
  /** 「現在」AI 做的幾件事(進度列) */
  aiSteps: string[]
}
/** 「後來」在 then-now 這一側(編輯器與預覽)要的資料;聊天內容本身由腳本的 ai 步驟與 ai-float 的 claude-desktop(Chat 分頁)演出 */
export interface ChatProps {
  /** 第一版少了的那一行(用行內容的一部分指認);修正就是補上這一行和它的下一行。程式本身用 write.chunks[0].lines */
  guard: string
  /** 手點測試三項(依序),與修正後重點的那一處(網頁裡 data-v 的名稱) */
  tests: [ChatTest, ChatTest, ChatTest]
  retest: string
  /** 編輯器的字:file、save、saved、open、refresh、blankFile */
  ui: Record<string, string>
}
export type ChatTest = { at: string; ok: boolean }
export interface TallyCol {
  title: string
  rows: { label: string; value: string | { calc: 'time' | 'chars' | 'symbols' | 'said' }; unit?: string }[]
  steps: string[]
}
export interface TallyProps {
  /** 「步驟」這一列的標題與單位 */
  stepsLabel: string
  stepsUnit: string
  /** 算「要顧的符號」時算哪些字 */
  symbolChars: string
  then: TallyCol
  frame?: TallyCol
  now: TallyCol
}
export interface ThenNowProps {
  task: 'fix' | 'write'
  /** 登場設定:「現在」可以說的話;want 要在預覽的 wants 裡有 */
  asks: { text: string; want: string }[]
  /** 畫面上的所有字句(鍵名見 INTERFACE.md) */
  text: Record<string, string>
  tour?: boolean
  fix?: FixProps
  write?: WriteProps & { preview: PreviewProps; chat: ChatProps; minutes: { then: number[]; frame: number[]; now: number[] } }
  tally: TallyProps
  agent?: AgentProps
}
export interface AgentProps {
  steps: string[]
  first: TestRun
  again: TestRun
  t?: Partial<{ run1: number; fix: number; run2: number; ticks: number[]; total: number }>
}

const TEXT_KEYS = [
  'tabThen', 'tabNow', 'noteNow', 'noteMade', 'noteTold', 'sayFile', 'sayHint', 'send', 'agentName', 'blank', 'meterSay', 'timeMin', 'timeHour', 'timeHourMin',
] as const
const FIX_KEYS = ['noteStart', 'noteFound', 'noteFixed', 'noteWrong', 'keysLabel', 'keyAria', 'next', 'meterCheck', 'meterTry', 'meterCode'] as const
const WRITE_KEYS = ['tabFrame', 'noteWrite', 'noteSay', 'noteFrame', 'noteDone', 'noteFail', 'noteFrameFail', 'fileTests', 'fileFix', 'pressNext'] as const
const CHAT_UI = ['file', 'save', 'saved', 'open', 'refresh', 'blankFile'] as const

function need(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`then-now props:${msg}`)
}
/** 填空:{n} 換成值 */
export const fill = (s: string, vars: Record<string, string | number>): string => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''))

export type Content = ThenNowProps & { chunks: Record<Era, Chunk[]>; wantNames: string[]; preview: PreviewProps }

/** 檢查 props 並整理成演員用的樣子;缺什麼就報什麼 */
export function contentOf(props: ThenNowProps): Content {
  need(props && (props.task === 'fix' || props.task === 'write'), 'task 要寫 "fix" 或 "write"')
  need(props.text && typeof props.text === 'object', 'text 要寫(畫面上的字句)')
  const keys = [...TEXT_KEYS, ...(props.task === 'fix' ? FIX_KEYS : WRITE_KEYS)]
  for (const k of keys) need(typeof props.text[k] === 'string', `text.${k} 缺少`)
  need(props.tally?.then && props.tally.now && typeof props.tally.symbolChars === 'string' && props.tally.stepsLabel && props.tally.stepsUnit, 'tally 要有 symbolChars、stepsLabel、stepsUnit、then、now')
  need(Array.isArray(props.asks), 'asks 要寫(可以是空陣列)')
  let preview: PreviewProps
  let chunks: Record<Era, Chunk[]> = { then: [], frame: [] }
  if (props.task === 'fix') {
    const f = props.fix
    need(f && f.code?.length && Number.isInteger(f.bugLine) && f.right && f.keys && f.looks && f.page && f.aiSteps && f.file, 'task 是 fix 要寫 fix(file、code、bugLine、right、keys、looks、page、aiSteps)')
    need(Object.values(f.keys).includes(f.right), 'fix.keys 裡要有 fix.right')
    preview = f.page
  } else {
    const w = props.write
    need(w && w.file && w.chunks?.length && w.frame?.length === 5 && w.hand && w.preview && w.chat && w.minutes, 'task 是 write 要寫 write(file、chunks、frame、hand、preview、chat、minutes)')
    need(w.preview.reveal, 'write.preview.reveal 缺少')
    for (const k of CHAT_UI) need(typeof w.chat.ui?.[k] === 'string', `write.chat.ui.${k} 缺少`)
    need(w.chat.tests?.length === 3 && w.chat.guard && w.chat.retest, 'write.chat 要有 guard、tests(3 項)、retest')
    need(w.chunks[0].lines.some((l) => l.includes(w.chat.guard)), 'write.chat.guard 要是第一段程式裡某一行的一部分')
    chunks = { then: w.chunks, frame: w.frame.map((name, i): Chunk => ({ name, lines: [], chat: (i + 1) as ChatStage, ms: CHAT_MS[(i + 1) as ChatStage], edits: true })) }
    preview = w.preview
  }
  need(preview && preview.wants, 'preview 缺少')
  need(preview.maxWidth === undefined || (typeof preview.maxWidth === 'number' && preview.maxWidth > 0), 'preview.maxWidth 要是大於 0 的數字(像素)')
  const wantNames = Object.keys(preview.wants)
  need(preview.url && preview.steps?.length && preview.wants, 'preview 要有 url、steps、wants')
  for (const a of props.asks) need(a?.text && wantNames.includes(a.want), `asks 的每一項要寫 text 與 want(${wantNames.join('、')})`)
  return { ...props, chunks, wantNames, preview }
}
