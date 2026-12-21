// fc1-terminal 的指令列(props.commands 有寫才掛):蓋在終端機下緣,學員點一下挑指令,挑了整行貼上、自動送出。
// 按下去走一般的演員按鈕(data-t="ft:run:N" → press),步驟由舞台演。
import { markHandled, markLive, takeOver } from '../../liveSurface'
import { availableCommands, commandPress, ownText, type TermCommand } from './commands'

export interface Picker {
  /** 每一格:腳本在播(學員沒接手)就收掉挑到一半的東西;自己正在打字時整條讓開;紀錄變短(倒轉、重來)讓指令列回來 */
  sync(state: { playing: boolean; typing: boolean; blocks: number }): void
  hear(from: string, signals: Record<string, unknown>): void
  destroy(): void
}

export function mountPicker(root: HTMLElement, commands: readonly TermCommand[]): Picker {
  const host = root.querySelector<HTMLElement>('.ft-window')!
  const bar = document.createElement('div')
  bar.className = 'ft-picker'
  bar.innerHTML = `<div class="ft-menu" hidden></div><button type="button" class="ft-pick" data-attend=".ft-picker:not(.on) *"></button><button type="button" class="ft-go" aria-label="送出指令">↵</button>${commands
    .map((_, i) => `<button type="button" hidden tabindex="-1" data-t="${commandPress(i)}"></button>`)
    .join('')}`
  host.append(bar)
  markLive(bar)
  const el = (s: string): HTMLElement => bar.querySelector<HTMLElement>(s)!
  const menu = el('.ft-menu')
  const pick = el('.ft-pick')
  const go = el('.ft-go')

  const heard = new Map<string, Record<string, unknown>>()
  const signals = (): Record<string, unknown> => Object.assign({}, ...heard.values())
  let chosen: number | null = null
  /** 送出過了:指令列收起來,訊號變了或紀錄變短才回來 */
  let sent = false
  /** 送出之後看過最多幾段紀錄 */
  let peak = 0
  /** 目前畫面上的紀錄有幾段 */
  let shown = 0
  const timers = new Set<ReturnType<typeof setTimeout>>()
  const later = (fn: () => void, ms: number): void => {
    const id = setTimeout(() => {
      timers.delete(id)
      fn()
    }, ms)
    timers.add(id)
  }

  const draw = (): void => {
    bar.hidden = sent || !availableCommands(commands, signals()).length
    bar.classList.toggle('on', chosen !== null)
    go.classList.remove('press')
    pick.textContent = chosen === null ? '點這裡挑指令' : ownText(commands[chosen])
  }
  const reset = (): void => {
    chosen = null
    menu.hidden = true
    draw()
  }

  bar.addEventListener('click', (e) => {
    markHandled(e)
    const b = (e.target as Element).closest('button')
    if (!b) return
    if (b === pick) {
      // 清單只在學員接手(影片停下)時出現
      if (!takeOver(bar)) return
      menu.textContent = ''
      for (const i of availableCommands(commands, signals())) {
        const item = document.createElement('button')
        item.type = 'button'
        item.className = 'ft-item'
        item.dataset.i = String(i)
        item.dataset.attend = ''
        item.textContent = ownText(commands[i])
        menu.append(item)
      }
      menu.hidden = !menu.hidden
    } else if (b.classList.contains('ft-item')) {
      // 挑了就整行貼上命令列,送出鈕演一下按下去再自動執行
      const i = Number((b as HTMLElement).dataset.i)
      chosen = i
      menu.hidden = true
      draw()
      go.focus()
      const still = (): boolean => chosen === i && !bar.hidden
      later(() => {
        if (!still()) return
        go.classList.add('press')
        later(() => still() && go.click(), 320)
      }, 450)
    } else if (b === go && chosen !== null && takeOver(bar)) {
      const run = commandPress(chosen)
      chosen = null
      sent = true
      peak = 0
      const before = shown
      draw()
      el(`[data-t="${run}"]`).click()
      // 按下去沒被接受(紀錄沒有變長):指令列回來,可以再挑
      later(() => {
        if (!sent || peak > before) return
        sent = false
        draw()
      }, 800)
    }
  })
  // 挑好之後按 Enter 就執行
  bar.addEventListener('keydown', (e) => {
    e.stopPropagation()
    if (e.key !== 'Enter' || chosen === null) return
    e.preventDefault()
    go.click()
  })
  draw()

  /** 影響「哪些指令看得到」的訊號值 */
  const keyOf = (): string => availableCommands(commands, signals()).join()

  return {
    sync({ playing, typing, blocks }) {
      shown = blocks
      if (playing && (chosen !== null || !menu.hidden)) reset()
      if (sent) {
        peak = Math.max(peak, blocks)
        if (blocks < peak) {
          sent = false
          draw()
        }
      }
      bar.style.visibility = playing && typing ? 'hidden' : ''
    },
    // 舞台轉發來的訊號。晚一拍處理(不在舞台轉發的當下改畫面)
    hear(from, next) {
      later(() => {
        const before = keyOf()
        heard.set(from, next)
        if (keyOf() === before) return
        sent = false
        reset()
      }, 0)
    },
    destroy() {
      for (const id of timers) clearTimeout(id)
      timers.clear()
    },
  }
}
