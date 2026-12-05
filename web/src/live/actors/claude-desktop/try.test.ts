import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TAKE } from '../../liveSurface'
import { attachTry, checkTry, type TryProps, type View } from './try'

const flows = { ask: [{ say: '好' }], accept: [{ say: '好' }], plan: [{ say: '好' }], auto: [{ say: '好' }] }
const trial: TryProps = { tasks: [{ prompt: '做網頁', flows }, { prompt: '清檔案', flows }] }

class Window extends EventTarget {
  dataset: Record<string, string> = {}
  querySelector() {
    return null
  }
}

function setup() {
  const win = new Window()
  const takes = vi.fn(() => void (win.dataset.held = ''))
  win.addEventListener(TAKE, takes)
  const drawn: View[] = []
  const api = attachTry({ window: win as unknown as HTMLElement, trial, props: { mode: 'ask' }, duration: () => 100, clickAt: () => 1100, draw: (_events, _ms, view) => void drawn.push(view) })
  /** 點一顆帶這些 data-* 的按鈕;沒給就是點空白處 */
  const click = (data?: Record<string, string>) => {
    const event = new Event('click')
    Object.defineProperty(event, 'target', { value: { closest: () => (data ? { dataset: data } : null) } })
    win.dispatchEvent(event)
  }
  /** 講解畫了一格 */
  const frame = (ms: number, popup: View['popup'] = null) => api.seen([], ms, { mode: null, draft: '做網頁', popup, hover: null })
  return { win, click, takes, drawn, frame, last: () => drawn.at(-1)! }
}

beforeEach(() => vi.stubGlobal('requestAnimationFrame', () => 0))
beforeEach(() => vi.stubGlobal('cancelAnimationFrame', () => {}))

describe('claude-desktop 可操作:什麼時候打斷影片', () => {
  it('開、關模式選單不打斷', () => {
    const t = setup()
    t.click({ open: 'mode' })
    expect(t.last().popup).toBe('mode')
    t.click()
    expect(t.last().popup).toBeNull()
    expect(t.takes).not.toHaveBeenCalled()
  })

  it('講解自己開的選單,點背景或打勾的那一項關得掉,不打斷', () => {
    const t = setup()
    t.frame(500, 'mode')
    t.click()
    expect(t.frame(600, 'mode').popup).toBeNull()
    // 講解的選單結束後,下一次照常出現
    t.frame(700)
    expect(t.frame(800, 'mode').popup).toBe('mode')
    t.click({ mode: 'ask' })
    expect(t.frame(900, 'mode').popup).toBeNull()
    expect(t.takes).not.toHaveBeenCalled()
  })

  it('學員打開看的選單:正常播放時留著,拖時間軸或重播就收掉', () => {
    const t = setup()
    t.frame(500)
    t.click({ open: 'mode' })
    expect(t.frame(700).popup).toBe('mode')
    expect(t.frame(60000).popup).toBeNull()
    t.click({ open: 'mode' })
    expect(t.frame(1000).popup).toBeNull()
  })

  it('沒接自由操作的播放器:不能改畫面,但浮層關得掉', () => {
    const t = setup()
    const bare = new Window()
    const drawn: View[] = []
    attachTry({ window: bare as unknown as HTMLElement, trial, props: { mode: 'ask' }, duration: () => 100, clickAt: () => 1100, draw: (_e, _ms, view) => void drawn.push(view) })
    const click = (dataset: Record<string, string>) => {
      const event = new Event('click')
      Object.defineProperty(event, 'target', { value: { closest: () => ({ dataset }) } })
      bare.dispatchEvent(event)
    }
    click({ open: 'mode' })
    click({ mode: 'auto' })
    expect(drawn.at(-1)!.popup).toBeNull()
    expect(t.takes).not.toHaveBeenCalled()
  })

  it('選本來就選著的模式或任務、點空白處不打斷', () => {
    const t = setup()
    t.click({ open: 'mode' })
    t.click({ mode: 'ask' })
    t.click({ open: 'tasks' })
    t.click({ task: '0' })
    t.click()
    expect(t.takes).not.toHaveBeenCalled()
  })

  it('選了不同的模式才接手,並套用', () => {
    const t = setup()
    t.click({ open: 'mode' })
    t.click({ mode: 'auto' })
    expect(t.takes).toHaveBeenCalledTimes(1)
    expect(t.last()).toMatchObject({ mode: 'auto', popup: null })
  })

  it('送出任務會接手', () => {
    const t = setup()
    t.click({ send: '' })
    expect(t.takes).toHaveBeenCalledTimes(1)
  })

  it('props.try 寫錯在載入時報出來', () => {
    expect(() => checkTry(trial)).not.toThrow()
    expect(() => checkTry({ tasks: [] })).toThrow('tasks')
    expect(() => checkTry({ tasks: [{ prompt: 'a', flows: { ...flows, auto: undefined as never } }] })).toThrow('auto')
    expect(() => checkTry({ tasks: [{ prompt: 'a', flows: { ...flows, ask: [{ ask: 'x', select: 1 }] } }] })).toThrow('select')
  })
})
