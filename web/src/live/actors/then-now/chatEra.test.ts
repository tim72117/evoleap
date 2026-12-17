import { describe, expect, it } from 'vitest'
import { CHAT_MS, chatFrame } from './chatEra'
import { writeProps, CODE } from './fixtures'

const chat = writeProps().write!.chat
const frame = (stage: 1 | 2 | 3 | 4 | 5, t: number) => chatFrame(stage, t, chat, CODE)

describe('then-now:對話式 AI 在編輯器與預覽這一側的示範', () => {
  it('第一段只有聊天,編輯器還是空的、網頁沒打開', () => {
    const f = frame(1, CHAT_MS[1])
    expect(f.html).toContain('空白的檔案')
    expect(f.opened).toBe(false)
  })

  it('和手寫版是同一份程式:貼上的初版少了那一行,修正後一字不差', () => {
    const file = (html: string) => html.slice(html.lastIndexOf('<pre>') + 5, html.lastIndexOf('</pre>')).replace(/<\/?mark>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    expect(file(frame(2, CHAT_MS[2]).html)).toBe(CODE.filter((l) => !l.includes('if (s.left <= 0)')).join('\n'))
    expect(file(frame(3, CHAT_MS[3]).html)).toBe(CODE.filter((l) => !l.includes('if (s.left <= 0)')).join('\n'))
    expect(file(frame(5, CHAT_MS[5]).html)).toBe(CODE.join('\n'))
  })

  it('第二段用滑鼠貼上、存檔、打開', () => {
    expect(frame(2, 2000).html).toContain('tn-mouse')
    expect(frame(2, 2000).opened).toBe(false)
    expect(frame(2, CHAT_MS[2]).opened).toBe(true)
  })

  it('第三段手點測試發現問題、修正後再點一次;同一時間畫面相同', () => {
    expect(frame(3, 2500).probe).toMatchObject({ at: 'card:1', state: 'fail' })
    expect(frame(4, 0).probe).toMatchObject({ at: 'card:1', state: 'fail' })
    expect(frame(5, CHAT_MS[5]).probe).toMatchObject({ at: 'card:1', state: 'pass' })
    expect(frame(5, CHAT_MS[5]).html).toContain('<mark>')
    expect(frame(3, 1500)).toEqual(frame(3, 1500))
  })
})
