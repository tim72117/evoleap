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

export function createAttend(root: HTMLElement, scopes: () => ParentNode[]): { update(on: boolean, only?: readonly string[]): void; clear(): void } {
  const rings = new Map<string, HTMLElement>()
  const clear = (): void => {
    for (const ring of rings.values()) ring.remove()
    rings.clear()
  }
  return {
    clear,
    update(on, only) {
      if (!on) return clear()
      const base = root.getBoundingClientRect()
      const scale = base.width ? root.offsetWidth / base.width : 1
      const seen = new Set<string>()
      const pass = (selector: string): void => {
        for (const scope of scopes()) {
          for (const el of scope.querySelectorAll<HTMLElement>(selector)) {
            if (el.matches('[data-docked="true"]')) continue // 已停靠的工具鈕不可點,不提示
            const when = el.getAttribute('data-attend')
            if (when && !el.matches(when)) continue
            const r = el.getBoundingClientRect()
            if (
              r.width < 4 ||
              r.height < 4 ||
              !el.checkVisibility?.({
                visibilityProperty: true,
                opacityProperty: true,
              })
            )
              continue
            if (!onTop(el, r.left + r.width / 2, r.top + r.height / 2)) continue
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
          }
        }
      }
      // 場景指定了觸發互動的按鈕:先圈它;它還沒出現(例如 AI 面板還沒打開)就退回一般的互動目標,引導學員一步步走到它
      if (only?.length) pass(only.join(','))
      if (!seen.size) pass(TARGETS)
      for (const [key, ring] of rings)
        if (!seen.has(key)) {
          ring.remove()
          rings.delete(key)
        }
    },
  }
}
