// 測試用的最小內容(只給 *.test.ts 用):涵蓋兩種 task 的所有欄位與變化,各測試在這上面延伸。
import type { ThenNowProps, TestRun } from './content'

const text = {
  tabThen: 'T1', tabNow: 'T3', tabFrame: 'T2', noteNow: '選一句話', noteMade: '做好了', noteTold: '說完了', sayFile: '對 AI 說', sayHint: '按送出', send: '送出', agentName: 'Agent', blank: '還沒有程式', meterSay: '說 {n} 句', timeMin: '{m} 分鐘', timeHour: '{h} 小時', timeHourMin: '{h} 小時 {m} 分',
  noteStart: '找錯', noteFound: '找到了', noteFixed: '修好了', noteWrong: '補 {c} 還是壞的', keysLabel: '補上', keyAria: '補上 {c}', next: '繼續', meterCheck: '檢查 {n} 行', meterTry: '試 {n} 個', meterCode: '寫 {n} 行',
  noteWrite: '自己寫', noteSay: '交給 AI', noteFrame: '對話式', noteDone: '完成「{name}」。下一步：{next}。', noteFail: '測試沒過', noteFrameFail: '每次都要搬', fileTests: '測試', fileFix: '修改 {file}', pressNext: '下一步：{name}',
}
const tallyCol = (title: string) => ({ title, rows: [{ label: '時間', value: { calc: 'time' as const } }, { label: '字', value: { calc: 'chars' as const }, unit: ' 個' }, { label: '符號', value: { calc: 'symbols' as const } }, { label: '句', value: { calc: 'said' as const } }], steps: ['a', 'b'] })
const tally = { symbolChars: '<>/="', stepsLabel: '步驟', stepsUnit: '步', then: tallyCol('以前'), frame: tallyCol('後來'), now: tallyCol('現在') }

export const fixProps = (over: Partial<ThenNowProps> = {}): ThenNowProps => ({
  task: 'fix',
  text,
  tally,
  asks: [
    { text: '加一份菜單', want: 'menu' },
    { text: '把按鈕變大', want: 'button' },
  ],
  fix: {
    file: 'index.html',
    code: [[['t', '<h1>'], ['x', 'shop'], ['t', '</h1>']], [['t', '<p>'], ['x', 'tag'], ['t', '</p>']], [['t', '<button '], ['a', 'class'], ['p', '='], ['s', '"order"'], ['t', '>'], ['x', 'buy'], ['t', '</button>']], [['t', '<p>'], ['x', 'addr'], ['t', '</p>']]],
    bugLine: 3,
    right: '"',
    keys: { gt: '>', quote: '"', slash: '/', semi: ';' },
    looks: { 1: '第 1 行沒問題', 2: '第 2 行沒問題', 4: '第 4 行本身沒寫錯' },
    aiSteps: ['讀', '寫', '測'],
    page: {
      url: 'file:///x/index.html',
      steps: ['s0', 's1'],
      wants: { button: 's-button', menu: 's-menu', hours: 's-hours' },
    },
  },
  ...over,
})

const run = (extra: Partial<TestRun> = {}): TestRun => ({ how: '手動測', each: 1000, items: [{ name: 'a', ok: true }, { name: 'b', ok: false, why: '錯' }], summary: '1 對 1 錯', ...extra })
export const CODE = ['<h1>t</h1>', '<ul id="list"></ul>', '<script>', 'const items = [', '  { n: "a", left: 3 }', ']', '<input name="who">', '<input name="tel">', '<ol id="people"></ol>', 'form.onsubmit = (e) => {', '  const s = items[0]', '  if (s.left <= 0) return alert("x")', '  s.left -= 1', '  draw()', '}', 'function draw() {', '  list.innerHTML = ""', '}', 'draw()', '</script>']

export const writeProps = (over: Partial<ThenNowProps> = {}): ThenNowProps => ({
  task: 'write',
  text,
  tally,
  asks: [{ text: '額滿請關閉', want: 'full' }],
  write: {
    file: 'page.html',
    chunks: [
      { name: '寫', lines: CODE, edits: true },
      { name: '單元測試', lines: [], tests: run({ fix: { file: 'page.html', how: '手動改', before: ['function take() {'], remove: '  s.left -= 1', add: ['  if (s.left <= 0) return', '  s.left -= 1'], after: ['}'], done: '3 項都對' } }) },
      { name: '人工測試', lines: [], tests: run({ items: [{ name: 'p', ok: true, at: 'list' }, { name: 'q', ok: false, why: '沒了', at: 'people' }] }) },
    ],
    frame: ['問', '貼', '測', '回問', '修'],
    hand: { missed: ['name="tel"', 'if (s.left <= 0)'], wrong: { find: 's.left -= 1', draft: '  s.left = s.left + 1', keep: '  s.left ' }, breaks: [{ find: 'id="list"' }, { find: ']', exact: true }, { find: 'id="people"' }, { find: 'function draw', before: true }, { find: 'draw()', exact: true, last: true, before: true }] },
    minutes: { then: [10, 5, 5], frame: [1, 2, 3, 1, 2], now: [1, 1, 1, 1] },
    preview: {
      url: 'file:///x/site.html',
      reveal: { then: [0, 4], frame: [0, 0, 4, 4, 4, 4] },
      steps: ['p0', 'p1', 'p2', 'p3', 'p4'],
      wants: { full: 'w-full', search: 'w-search' },
    },
    chat: {
      guard: 'if (s.left <= 0)', retest: 'card:1',
      tests: [{ at: 'list', ok: true }, { at: 'submit', ok: true }, { at: 'card:1', ok: false }],
      ui: { file: 'page.html', save: '存檔', saved: '已存檔', open: '打開', refresh: '重新整理', blankFile: '空白的檔案' },
    },
  },
  agent: { steps: ['讀', '改', '測'], first: run(), again: run({ items: [{ name: 'a', ok: true }] }) },
  ...over,
})
