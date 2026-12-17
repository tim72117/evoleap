import { describe, expect, it } from 'vitest'
import actor from './actor'

// editor 的 files 起始檔案、paste 貼上、suggest／accept AI 補全(L2 4.1 試做用)
type St = { files: Record<string, string>; tabs: string[]; active: string | null; ghost: string | null; written: boolean; ran: string | null; saved: boolean; opened: boolean; mark: string | null }
const init = (props = {}) => actor.init!(props as never) as St
const apply = (st: St, kind: string, step: Record<string, unknown>) => actor.apply!(st as never, kind as never, step as never) as St

describe('editor', () => {
  it('files 開成分頁,最後一個是目前的檔案', () => {
    const st = init({ files: { 'a.css': 'x', 'index.html': '<h1>hi</h1>\n' } })
    expect(st.tabs).toEqual(['a.css', 'index.html'])
    expect(st.active).toBe('index.html')
    expect(init().active).toBeNull()
  })

  it('paste 一次貼到最後', () => {
    const st = apply(init({ files: { 'index.html': '<h1>hi</h1>\n' } }), 'paste', { paste: '<p>yo</p>\n' })
    expect(st.files['index.html']).toBe('<h1>hi</h1>\n<p>yo</p>\n')
  })

  it('suggest 只是灰字,accept 才寫進檔案;type 會清掉沒接受的建議', () => {
    let st = apply(init({ files: { 'index.html': '<p>' } }), 'suggest', { suggest: 'yo</p>\n' })
    expect(st.files['index.html']).toBe('<p>')
    expect(st.ghost).toBe('yo</p>\n')
    expect(actor.hotspots!(st as never, {} as never).some((h) => h.target === 'ghost')).toBe(true)
    st = apply(st, 'accept', { accept: true })
    expect(st.files['index.html']).toBe('<p>yo</p>\n')
    expect(st.ghost).toBeNull()
    st = apply(apply(st, 'suggest', { suggest: 'z' }), 'type', { type: 'a' })
    expect(st.ghost).toBeNull()
  })

  it('write 把 draft 手打出來:一開始開著空白的檔案、打完才有內容、再 write 不動', () => {
    const draft = { file: 'a.html', lines: ['<h1>hi</h1>', '<p>yo</p>'], hand: { missed: ['<p>'], breaks: [] } }
    const st = init({ draft })
    expect([st.active, st.files['a.html'], st.written]).toEqual(['a.html', '', false])
    const done = apply(st, 'write', { write: true })
    expect(done.files['a.html']).toBe('<h1>hi</h1>\n<p>yo</p>')
    expect(done.written).toBe(true)
    expect(apply(done, 'write', { write: true })).toBe(done)
    // 時間:前後停留 + 手打(含回頭補的行)
    expect(actor.duration('write', { write: true, lead: 100, tail: 200 } as never, { draft } as never, undefined as never)).toBeGreaterThan(300)
    expect(() => apply(init(), 'write', { write: true })).toThrow('draft')
    expect(() => init({ draft: { file: 'a.html', lines: [] } })).toThrow('draft')
  })

  it('play:依時間疊事件,打完的結果是檔案換成 draft(可略過某行)、存檔、打開、標出的行', () => {
    const draft = { file: 'a.html', lines: ['<h1>hi</h1>', 'if (x)', '<p>yo</p>'] }
    const plays = { paste: { lead: 100, scale: 2, events: [{ at: 10, text: { draft: true, omit: 'if (x)' } }, { at: 50, saved: true }, { at: 80, opened: true, mark: 'yo' }] } }
    const st = apply(init({ draft, plays }), 'play', { play: 'paste' })
    expect(st.files['a.html']).toBe('<h1>hi</h1>\n<p>yo</p>')
    expect([st.saved, st.opened, st.mark]).toEqual([true, true, 'yo'])
    // 時間:lead + scale × 最後一個事件結束
    expect(actor.duration('play', { play: 'paste' } as never, { plays } as never, undefined as never)).toBe(100 + 2 * 80 + 1)
    expect(() => apply(init({ draft, plays }), 'play', { play: 'nope' })).toThrow('plays')
  })

  it('run:演測試、結果留在狀態,名稱不對就丟錯', () => {
    const terminal = { runs: { unit: { how: 'h', items: [{ name: 'a', ok: true }], summary: 's', each: 1000 } } }
    const st = apply(init({ terminal }), 'run', { run: 'unit' })
    expect(st.ran).toBe('unit')
    expect(actor.duration('run', { run: 'unit' } as never, { terminal } as never, undefined as never)).toBe(1400)
    expect(() => apply(init({ terminal }), 'run', { run: 'x' })).toThrow('terminal')
  })

  it('沒有建議就 accept、沒打開檔案就 paste 會報錯', () => {
    expect(() => apply(init({ files: { 'a.html': '' } }), 'accept', { accept: true })).toThrow('accept')
    expect(() => apply(init(), 'paste', { paste: 'x' })).toThrow('還沒打開檔案')
  })
})
