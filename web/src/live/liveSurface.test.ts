import { afterEach, describe, expect, it, vi } from 'vitest'
import { markForwarded, markLive, TAKE, takeOver, watchSurface } from './liveSurface'

/** 沒有 DOM 環境:用事件目標假裝畫面元素 */
class Surface extends EventTarget {
  dataset: Record<string, string> = {}
  innerHTML = '<p>頁面</p>'
  scrollTop = 0
  scrollHeight = 500
  clientHeight = 200
}
const surface = (player = true) => {
  const el = new Surface()
  const takes = vi.fn(() => void (el.dataset.held = ''))
  if (player) el.addEventListener(TAKE, takes)
  return { el, element: el as unknown as HTMLElement, takes }
}
/** 使用者的事件(測試裡造不出 isTrusted,用手勢層轉發的標記) */
const user = (type: string) => markForwarded(new Event(type))
const tick = () => new Promise((r) => setTimeout(r, 5))

afterEach(() => vi.useRealTimers())

describe('liveSurface', () => {
  it('markLive 標成可操作畫面', () => {
    const { el, element } = surface()
    markLive(element)
    expect(el.dataset.live).toBe('')
  })

  it('takeOver:有接自由操作的播放器才成功,已經接手不重複請求', () => {
    expect(takeOver(surface(false).element)).toBe(false)
    const { element, takes } = surface()
    expect(takeOver(element)).toBe(true)
    expect(takeOver(element)).toBe(true)
    expect(takes).toHaveBeenCalledTimes(1)
  })

  it('點了內容沒變不接手,內容變了才接手', () => {
    const { element, takes } = surface()
    // 內容與外層分開:點擊先到內容(記下當時的樣子),頁面處理完才冒泡到外層
    const content = new Surface()
    watchSurface(element, content as unknown as HTMLElement)
    const click = (change?: string) => {
      const e = user('click')
      content.dispatchEvent(e)
      if (change) content.innerHTML = change
      element.dispatchEvent(markForwarded(new Event('click')))
    }
    click()
    expect(takes).not.toHaveBeenCalled()
    click('<p>選單打開了</p>')
    expect(takes).toHaveBeenCalledTimes(1)
  })

  it('腳本呼叫的點擊與自己捲畫面不算使用者操作', async () => {
    const { el, element, takes } = surface()
    watchSurface(element)
    el.dispatchEvent(new Event('click'))
    el.innerHTML = '<p>腳本改的</p>'
    el.dispatchEvent(new Event('scroll'))
    await tick()
    expect(takes).not.toHaveBeenCalled()
  })

  it('捲不動的方向、捲不動的地方滑一下,之後程式自己捲不算', () => {
    const { el, element, takes } = surface()
    el.scrollTop = 300
    watchSurface(element)
    el.dispatchEvent(Object.assign(user('wheel'), { deltaY: 100 }))
    el.dispatchEvent(new Event('scroll'))
    el.scrollHeight = 200
    el.dispatchEvent(Object.assign(user('wheel'), { deltaY: -100 }))
    el.dispatchEvent(new Event('scroll'))
    expect(takes).not.toHaveBeenCalled()
  })

  it('使用者捲動才接手;scrollOnly 不管點擊', async () => {
    const { el, element, takes } = surface()
    watchSurface(element, element, { scrollOnly: true })
    el.dispatchEvent(user('click'))
    el.innerHTML = '<p>變了</p>'
    await tick()
    expect(takes).not.toHaveBeenCalled()
    el.dispatchEvent(user('wheel'))
    el.dispatchEvent(new Event('scroll'))
    expect(takes).toHaveBeenCalledTimes(1)
  })
})
