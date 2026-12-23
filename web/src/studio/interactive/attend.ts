// 互動模式的「互動點」提示:停下來等學員時,在每個該點的地方畫同一種呼吸擴散波紋。
// 目標分散在不同的 shadow root(示範網頁、各種演員),所以不靠各自的 CSS,統一在舞台上疊一層框。
import './attend.css'

/** 哪些東西算互動點。
 * 課程的示範網頁不用改這裡:在元素上寫 data-attend(一直算),或 data-attend="CSS 選擇器"(元素符合時才算)。
 * 下面列的是所有課共用的演員自己的目標;示範網頁的 .hot(「點這裡」)沒寫 data-attend 也算 */
const TARGETS = [
  '[data-attend]',
  '.hot:not([data-attend])',
  '.af-tool.af-attend', // 浮動工具列:輪到用 AI / 終端機
  '.cd-composer:has(.cd-input.af-attend-input)', // AI 面板的輸入框:挑要交代的事(圈整個輸入框,不是只圈那一行字,文字和邊框才有留白)
  '.cd-send[data-t="af:send"].on', // AI 面板:提示詞已經帶入、等學員按送出(送出鈕)
  '.af-chip', // AI 面板的建議提示詞
  '.card.ask.pending [data-opt="1"]', // AI 的確認卡:選項是「拒絕、允許一次、一律允許」,圈允許一次
  '.et-item', // 終端機:清單裡的指令
  '.et-cmd:not(.on) .et-pick', // 終端機:點這裡挑指令
  '.ad-btn.is-primary:not(.is-off)', // 廣告後台的下一步、啟用、發布
  '.ad-ask',
].join(',')

/** 這一點最上面是不是 el(被浮動面板蓋住的不提示);穿過 shadow root 找 */
function onTop(el: Element, x: number, y: number): boolean {
  let hit = document.elementFromPoint(x, y)
  while (hit?.shadowRoot) {
    const inner = hit.shadowRoot.elementFromPoint(x, y)
    if (!inner || inner === hit) break
    hit = inner
  }
  return !!hit && el.contains(hit)
}

/** 等進場目標出現的最長時間(毫秒):進場流程套完後,目標元素最多等這麼久 */
export const ENTRY_WAIT_MS = 1500

/** 場景的進場目標(entry.target):id 是這次進場的識別(換場景或重新進場才重新計時);elementOf 解析 "<演員代號>:<目標名>" */
export type EntryAim = {
  id: string
  targets: readonly string[]
  /** 由舊腳本 trigger 遷移來的:找不到仍退回共用 TARGETS(同舊版) */
  legacy?: boolean
  /** 逾時找不到時要不要退回共用 TARGETS(學員頁 true;草稿/管理員頁 false,改顯示橫幅) */
  fallback?: boolean
  elementOf: (ref: string) => HTMLElement | null
  /** 逾時仍有目標找不到(每次進場只呼叫一次) */
  onMissing?: (missing: string[]) => void
}

export type EntryState = 'ok' | 'waiting' | 'missing'

export function createAttend(root: HTMLElement, scopes: () => ParentNode[]): { update(on: boolean, only?: readonly string[], entry?: EntryAim): EntryState | null; clear(): void } {
  const rings = new Map<string, HTMLElement>()
  let entryId: string | null = null
  let entryAt = 0
  let reported = false
  const clear = (): void => {
    for (const ring of rings.values()) ring.remove()
    rings.clear()
    // 離開互動(或換場景)就重新計時;舞台根的 data-entry 標記也清掉
    entryId = null
    reported = false
    root.removeAttribute('data-entry')
  }
  return {
    clear,
    update(on, only, entry) {
      if (!on) {
        clear()
        return null
      }
      const base = root.getBoundingClientRect()
      const scale = base.width ? root.offsetWidth / base.width : 1
      const seen = new Set<string>()
      /** 畫一個目標的圈;不可見、太小、被蓋住、已停靠的回 false */
      const mark = (el: HTMLElement): boolean => {
            if (el.matches('[data-docked="true"]')) return false // 已停靠的工具鈕不可點,不提示
            const when = el.getAttribute('data-attend')
            if (when && !el.matches(when)) return false
            const r = el.getBoundingClientRect()
            if (
              r.width < 4 ||
              r.height < 4 ||
              !el.checkVisibility?.({
                visibilityProperty: true,
                opacityProperty: true,
              })
            )
              return false
            if (!onTop(el, r.left + r.width / 2, r.top + r.height / 2)) return false
            // 演員重畫會換掉元素:用內容認是不是同一個點,波紋才不會一直重來
            let key = `${el.className}|${el.dataset.t ?? el.id}|${(el.textContent ?? '').slice(0, 24)}`
            while (seen.has(key)) key += '+'
            seen.add(key)
            let ring = rings.get(key)
            if (!ring) {
              ring = document.createElement('div')
              ring.className = 'attend-ring'
              ring.setAttribute('aria-hidden', 'true')
              if (getComputedStyle(root).position === 'static') root.style.position = 'relative'
              root.append(ring)
              rings.set(key, ring)
            }
            const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 8
            Object.assign(ring.style, {
              left: `${(r.left - base.left) * scale}px`,
              top: `${(r.top - base.top) * scale}px`,
              width: `${r.width * scale}px`,
              height: `${r.height * scale}px`,
              borderRadius: `${Math.min(radius, (r.height * scale) / 2)}px`,
            })
            return true
      }
      const pass = (selector: string): void => {
        for (const scope of scopes()) for (const el of scope.querySelectorAll<HTMLElement>(selector)) mark(el)
      }
      let state: EntryState | null = null
      // 有進場目標(entry):只圈目標,不退回共用 TARGETS;每 120ms 重試,最多等 ENTRY_WAIT_MS,逾時標 data-entry="missing"
      if (entry?.targets.length) {
        if (entryId !== entry.id) {
          entryId = entry.id
          entryAt = performance.now()
          reported = false
          root.removeAttribute('data-entry')
        }
        const missing: string[] = []
        for (const t of entry.targets) {
          const before = seen.size
          if (t.startsWith('css:')) {
            for (const scope of scopes()) for (const el of scope.querySelectorAll<HTMLElement>(t.slice(4))) mark(el)
          } else {
            const el = entry.elementOf(t)
            if (el) mark(el)
          }
          if (seen.size === before) missing.push(t)
        }
        if (!missing.length) {
          state = 'ok'
          root.removeAttribute('data-entry')
        } else if (performance.now() - entryAt < ENTRY_WAIT_MS) state = 'waiting'
        else {
          state = 'missing'
          // 舊腳本遷移來的目標找不到是舊行為(不當錯誤):不標記、不通報,只退回共用 TARGETS
          if (!entry.legacy) root.setAttribute('data-entry', 'missing')
          if (!reported && !entry.legacy) {
            reported = true
            entry.onMissing?.(missing)
          }
        }
        // 舊腳本遷移來的、或學員頁逾時:才退回共用 TARGETS(找不到任何圈的時候)
        if (!seen.size && (entry.legacy || (state === 'missing' && entry.fallback))) pass(TARGETS)
      } else {
        // 場景指定了觸發互動的按鈕:先圈它;它還沒出現(例如 AI 面板還沒打開)就退回一般的互動目標,引導學員一步步走到它
        if (only?.length) pass(only.join(','))
        if (!seen.size) pass(TARGETS)
      }
      for (const [key, ring] of rings)
        if (!seen.has(key)) {
          ring.remove()
          rings.delete(key)
        }
      return state
    },
  }
}
