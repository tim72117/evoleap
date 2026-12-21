import { describe, expect, it } from 'vitest'
import { bugLineParts, initBug, look, mend, type BugProps } from './bug'

const files = { 'a.html': '<h1>t</h1>\n<div class="a"><b class="b">x</b></div>\n<p>after</p>' }
const lines = files['a.html'].split('\n')
const props: BugProps = { line: 2, after: 'class="a', right: '"', choices: { quote: '"', gt: '>' }, hints: { 1: 'fine' }, text: { start: 's', found: 'f', fixed: 'ok', wrong: '{c} no', keys: 'k' } }

describe('editor:找錯(props.bug)', () => {
  it('缺引號:從開引號起和之後的行都是字串;修好就恢復', () => {
    const st = initBug(props, files, 'a.html')
    expect(bugLineParts(st, lines, 1)).toBeNull()
    expect(bugLineParts(st, lines, 2)!.map((p) => p.kind)).toEqual(['code', 'str', 'slot', 'str'])
    expect(bugLineParts(st, lines, 3)).toEqual([{ kind: 'str', text: '<p>after</p>' }])
    const found = look(st, lines, 2)
    expect(found.found).toBe(true)
    const wrong = mend(found, '>')
    expect([wrong.fixed, wrong.tried, wrong.note.text]).toEqual([false, ['>'], '> no'])
    const fixed = mend(wrong, '"')
    expect(fixed.fixed).toBe(true)
    expect(bugLineParts(fixed, lines, 3)).toBeNull()
  })

  it('檢查沒錯的行記下來;還沒找到不能補;寫錯的設定丟錯', () => {
    const st = initBug(props, files, 'a.html')
    expect([look(st, lines, 1).looked, look(st, lines, 1).note.text]).toEqual([[1], 'fine'])
    expect(() => look(st, lines, 9)).toThrow('look')
    expect(() => mend(st, '"')).toThrow('look')
    expect(() => initBug({ ...props, right: ';' }, files, 'a.html')).toThrow('choices')
    expect(() => initBug(props, files, 'no.html')).toThrow('找不到')
  })
})
