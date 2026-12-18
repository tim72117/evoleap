import { describe, expect, it } from 'vitest'
import { draftHref, lessonDraft, type ScriptDraft } from './scriptDraft'

const d = (path: string, isNew = false, lessonId = '2.1'): ScriptDraft => ({ path, courseId: 'launch', lessonId, new: isNew })

describe('lessonDraft', () => {
  it('沒有相關草稿回 null', () => {
    expect(lessonDraft([d('launch/other.json')], 'launch', '2.1', 'launch/a.json')).toBeNull()
    expect(lessonDraft([], 'launch', '2.1')).toBeNull()
  })

  it('腳本或它的旁白清單有草稿', () => {
    expect(lessonDraft([d('launch/a.json')], 'launch', '2.1', 'launch/a.json')).toEqual({ path: 'launch/a.json', onlyDraft: false })
    expect(lessonDraft([d('launch/a.voice.json', true)], 'launch', '2.1', 'launch/a.json')).toEqual({ path: 'launch/a.json', onlyDraft: false })
  })

  it('沒有已發布版本', () => {
    expect(lessonDraft([d('launch/a.json', true)], 'launch', '2.1', 'launch/a.json')?.onlyDraft).toBe(true)
    // 課上還沒掛腳本:用指定給這一課的新腳本草稿,旁白清單不算
    expect(lessonDraft([d('launch/n.voice.json', true), d('launch/n.json', true)], 'launch', '2.1')).toEqual({ path: 'launch/n.json', onlyDraft: true })
    expect(lessonDraft([d('launch/n.json', true, '2.2')], 'launch', '2.1')).toBeNull()
  })
})

describe('draftHref', () => {
  it('加上、拿掉 ?draft=1,保留其他參數與 #', () => {
    expect(draftHref('http://x/courses/launch/2-1?aspect=portrait#a', true)).toBe('/courses/launch/2-1?aspect=portrait&draft=1#a')
    // 測試跑在開發模式:切回已發布寫 draft=0(開發站有草稿預設開草稿);正式建置是拿掉參數
    expect(draftHref('http://x/courses/launch/2-1?draft=1&aspect=portrait', false)).toBe('/courses/launch/2-1?draft=0&aspect=portrait')
  })
})
