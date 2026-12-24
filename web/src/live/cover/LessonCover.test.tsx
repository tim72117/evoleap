import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LessonCover } from './LessonCover'

const cover = { art: 'kids-tree', label: '第 0.2 課', subtitle: '一句話' }

describe('LessonCover', () => {
  it('載入完成前不能按(aria-disabled),顯示載入中', () => {
    const html = renderToStaticMarkup(<LessonCover cover={cover} title="課名" ready={false} playLabel="開始" loadingLabel="載入中…" onStart={() => {}} />)
    expect(html).toContain('aria-disabled="true"')
    expect(html).toContain('載入中…')
  })
  it('載入完成:顯示課號、課名(沒寫 title 用課名)、一句話與開始鈕', () => {
    const html = renderToStaticMarkup(<LessonCover cover={cover} title="課名" ready playLabel="開始" loadingLabel="載入中…" onStart={() => {}} />)
    expect(html).toContain('aria-disabled="false"')
    for (const t of ['第 0.2 課', '課名', '一句話', '開始']) expect(html).toContain(t)
  })
})
