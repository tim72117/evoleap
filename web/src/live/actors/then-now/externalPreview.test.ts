import { describe, expect, it } from 'vitest'
import { apply, init, shownSite, type ThenNowState } from './actor'
import { fixProps, writeProps } from './fixtures'

describe('then-now:預覽顯示哪一版(externalPreview 用訊號交給 browser)', () => {
  it('fix:壞掉是第一版,修好是最後一版,「現在」做好是想要的那一版', () => {
    const st = init(fixProps())
    const { steps, wants } = st.c.preview
    expect(shownSite(st.c, st, 'then', false)).toBe(steps[0])
    const fixed = apply(apply(st, 'look', { look: 3 }), 'mend', { mend: '"' })
    expect(shownSite(fixed.c, fixed, 'then', false)).toBe(steps.at(-1))
    const made: ThenNowState = { ...fixed, mode: 'now', made: true, want: Object.keys(wants)[0] }
    expect(shownSite(made.c, made, 'now', false)).toBe(Object.values(wants)[0])
    // 還在蓋的時候看換之前那一邊,不提早露出成品
    expect(shownSite(made.c, { ...made, made: false }, 'now', false)).toBe(steps.at(-1))
  })

  it('write:寫到第幾段照 reveal;對話示範打開網頁後是最後一版', () => {
    const st = init(writeProps())
    const { steps, reveal } = st.c.preview
    expect(shownSite(st.c, st, 'then', false)).toBe(steps[reveal!.then[0]])
    expect(shownSite(st.c, st, 'frame', true)).toBe(steps.at(-1))
  })
})
