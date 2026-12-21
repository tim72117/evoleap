// 自動撥放時的示範游標:示範腳本裡「點一下」的動作,先把游標移到目標上,到時間演一下按下去。
// 目標分散在不同的 shadow root,和 attend.ts 一樣統一在舞台上疊一層。
import './cursor.css'
import { targetOf, type Kind, type Step } from '../../live/actors/ads-console/model'
import { actionsOf, type DemoPlan } from './demoEngine'
import { shouldSkipPointer } from './pressClass'

/** 提前多久開始移動游標(毫秒) */
const LEAD = 900
/** 按下之後停在原地多久 */
const SETTLE = 450
/** 點完之後游標還留多久 */
const LINGER = 1600

/** send:點的是送出鈕,按下的時機跟著演員(打完字才按),不是跟著動作開始的時間 */
type Where = { sel: string; nth?: number; wantOpen?: boolean; send?: boolean }
/** 各展示員的送出鈕 */
const SEND = '.cd-send, .gm-send'
/** 送出鈕最多等多久(打字很長的提示詞) */
const SEND_MAX = 15000
/** 沒看到「等待中」(畫面已經送出、或演員不回報)時,點下去前等多久 */
const SEND_BLIND = 600

/**
 * 游標停在送出鈕上時要不要按了:state 是送出鈕的 data-sending(wait 還在帶入提示詞、press 按鈕正在被按下),
 * waited 是之前看過 wait 沒有,elapsed 是動作開始後多久。
 */
export function sendReady(state: string | null, waited: boolean, elapsed: number): boolean {
  if (state === 'press' || elapsed > SEND_MAX) return true
  if (state === 'wait') return false
  return waited || elapsed >= SEND_BLIND
}
/**
 * 到了時間、還沒按的送出,游標要不要去送出鈕:剛到時間(緊接上一個點擊、來不及先移過去也算),
 * 或跳時間落在後面但演員還在送(wait、press),或本來就停在上面等。跳到早就送完的地方不補演。
 */
export function sendAims(aimed: boolean, elapsed: number, state: string | null): boolean {
  if (elapsed < 0 || elapsed > SEND_MAX) return false
  return aimed || elapsed < SETTLE || state === 'wait' || state === 'press'
}
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)

/** 這個示範動作是點哪裡;不是點擊的(打字、捲動、AI 回話)回傳 null */
export function clickTarget(step: unknown): Where | null {
  const s = step as { click?: unknown; base?: Record<string, unknown>; ai?: Record<string, unknown>; aiOpen?: unknown; aiClose?: unknown; aiSend?: unknown; aiApply?: unknown }
  if (s.aiOpen) return { sel: '[data-t="af:open"]', wantOpen: true }
  if (s.aiClose) return { sel: '[data-t="af:close"]' }
  if (s.aiSend !== undefined || str(s.ai?.user)) return { sel: SEND, send: true }
  if (str(s.aiApply)) return { sel: '[data-t^="af:apply:"]' }
  if (typeof s.ai?.choose === 'number') return { sel: '.ask.pending [data-opt]', nth: s.ai.choose }
  const click = str(s.click) ?? str(s.base?.click)
  if (click) return { sel: click }
  const base = s.base
  if (!base) return null
  const ads = Object.keys(base).find((k) => k.startsWith('ads'))
  return ads ? { sel: `[data-t="${targetOf(ads as Kind, base as unknown as Step)}"]` } : null
}

/** 目標被捲在外面時,把包著它的捲動框捲到看得見(穿過 shadow root;不動整個網頁)。
 * 回傳捲完之後目標中心在畫面上的位置 */
function reveal(target: HTMLElement, root: HTMLElement): { x: number; y: number } {
  const r = target.getBoundingClientRect()
  let x = r.left + r.width / 2
  let y = r.top + r.height / 2
  const up = (n: Element): Element | null => n.parentElement ?? (n.getRootNode() as ShadowRoot).host ?? null
  for (let box = up(target); box && box !== root; box = up(box)) {
    if (!(box instanceof HTMLElement)) continue
    const style = getComputedStyle(box)
    const view = box.getBoundingClientRect()
    // 舞台整個縮放過:畫面上的距離要換回捲動的單位
    const k = box.offsetHeight ? view.height / box.offsetHeight || 1 : 1
    const shift = (pos: number, half: number, lo: number, hi: number, max: number, at: number): number => {
      const margin = Math.min(half + 12 * k, (hi - lo) / 2)
      const want = pos < lo + margin || pos > hi - margin ? (pos - (lo + hi) / 2) / k : 0
      return Math.max(-at, Math.min(max - at, want))
    }
    const dy = /auto|scroll/.test(style.overflowY) && box.scrollHeight > box.clientHeight + 1 ? shift(y, r.height / 2, view.top, view.bottom, box.scrollHeight - box.clientHeight, box.scrollTop) : 0
    const dx = /auto|scroll/.test(style.overflowX) && box.scrollWidth > box.clientWidth + 1 ? shift(x, r.width / 2, view.left, view.right, box.scrollWidth - box.clientWidth, box.scrollLeft) : 0
    if (Math.abs(dy) < 1 && Math.abs(dx) < 1) continue
    // 照時間線重畫的演員(browser)看到這個記號,腳本沒要它捲到別處就不蓋掉
    box.dataset.revealed = ''
    box.scrollBy({ top: dy, left: dx, behavior: 'smooth' })
    x -= dx * k
    y -= dy * k
  }
  return { x, y }
}

/** 只是讓學員看(捲動、標示),不是替學員操作的欄位 */
const PASSIVE = new Set(['scroll', 'mark', 'adsMark', 'focus', 'highlight', 'ms', 'env', 'base'])

/** 這個示範動作算不算「已經動手」:互動模式用它決定這一步要不要做完 */
export function operates(step: unknown): boolean {
  const s = step as Record<string, unknown>
  const base = (s.base ?? {}) as Record<string, unknown>
  return [...Object.keys(s), ...Object.keys(base)].some((k) => !PASSIVE.has(k))
}

/** 整段示範要點的地方,照時間排。AI 面板還收著就交代事情的,先按工具列的 AI 按鈕,打開後才點輸入框 */
export function clicksOf(plan: DemoPlan): { key: string; at: number; where: Where }[] {
  const all = plan.items
    .flatMap((item, i) => actionsOf(item).map((a, j) => ({ ...a, key: `${i}:${j}`, at: plan.starts[i] + a.at })))
    .sort((a, b) => a.at - b.at)
  const out: { key: string; at: number; where: Where }[] = []
  let open = false
  for (const a of all) {
    const step = a.step as { aiOpen?: unknown; aiClose?: unknown; aiSend?: unknown; aiApply?: unknown; aiChoose?: unknown; ai?: { user?: unknown } }
    const sends = step.aiSend !== undefined || str(step.ai?.user) !== null
    // 腳本的動作寫了 point 就照它(選擇器;false 是這一下不指),沒寫由動作推
    let where = a.point === false ? null : a.point ? { sel: a.point } : clickTarget(a.step)
    let at = a.at
    if (sends && !open && where) {
      out.push({ key: `${a.key}:open`, at, where: { sel: '[data-t="af:open"]', wantOpen: true } })
      at += SETTLE + 150
    }
    if (step.aiOpen || sends || step.ai || step.aiChoose !== undefined) {
      open = true
    }
    if (step.aiClose || step.aiApply) open = false
    if (!where) continue
    // 兩下不能疊在一起:前一下看得到按完才換下一下
    const before = out.at(-1)
    out.push({ key: a.key, at: before ? Math.max(at, before.at + SETTLE + 150) : at, where })
  }
  return out
}

export function createCursor(root: HTMLElement, scopes: () => ParentNode[]): { update(plan: DemoPlan | null, clock: number): void; clear(): void } {
  let el: HTMLElement | null = null
  let aimed = ''
  let pressed = ''
  /** 送出鈕:看過「等待中」的那一下、按下去的時間(游標從按下起再留一下) */
  let waited = ''
  let sentAt = 0
  const clear = (): void => {
    el?.remove()
    el = null
    aimed = pressed = waited = ''
    sentAt = 0
  }
  const find = ({ sel, nth = 0 }: Where): HTMLElement | null => {
    const all: HTMLElement[] = []
    for (const scope of scopes())
      for (const x of scope.querySelectorAll<HTMLElement>(sel)) {
        const r = x.getBoundingClientRect()
        if (r.width >= 4 && r.height >= 4 && (x.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) ?? true)) all.push(x)
      }
    return all[nth] ?? null
  }
  return {
    clear,
    update(plan, clock) {
      if (!plan) return clear()
      const clicks = clicksOf(plan)
      // 還沒到的下一下(快到了才移過去);剛點完的那一下留著
      const latest = [...clicks].reverse().find((c) => c.at <= clock)
      // 送出鈕:游標停在上面等演員打完字,按鈕被按下的那一刻才點
      const unsent = latest?.where.send && pressed !== latest.key ? latest : null
      const state = unsent ? (find(unsent.where)?.getAttribute('data-sending') ?? null) : null
      const sending = unsent && sendAims(aimed === unsent.key, clock - unsent.at, state) ? unsent : null
      const since = latest ? clock - (latest.where.send && pressed === latest.key ? Math.max(latest.at, sentAt) : latest.at) : 0
      const last = latest && (sending || (since >= 0 && since <= LINGER)) ? latest : undefined
      let due = last && !last.where.send && pressed !== last.key && clock - last.at < 400 ? last : null
      // 上一下按完、畫面反應出來(面板打開)之後,才往下一個地方移
      const next = sending || (last && since < SETTLE) ? undefined : clicks.find((c) => c.at > clock && c.at - clock <= LEAD)
      // 這一下才瞄過去的:先移游標,下一格再看要不要按
      if (sending && aimed === sending.key) {
        if (state === 'wait') waited = sending.key
        if (sendReady(state, waited === sending.key, clock - sending.at)) {
          due = sending
          sentAt = clock
        }
      }
      const aim = due ?? sending ?? next
      // 按下之前每次都重新對位:畫面可能還在捲、面板還在滑進來
      if (aim && (aimed !== aim.key || pressed !== aim.key)) {
        const target = find(aim.where)
        // 腳本要打開的 view 學員已經先開了:游標跳過,不演也不把它點關
        const on = target ? (target.getAttribute('aria-expanded') ?? target.getAttribute('aria-selected') ?? target.getAttribute('aria-pressed')) : null
        if (target && shouldSkipPointer(aim.where.wantOpen, on === null ? null : on === 'true')) {
          if (aim === due) pressed = due.key
          aimed = aim.key
        } else if (target) {
          if (!el) {
            el = document.createElement('div')
            el.className = 'demo-cursor'
            el.setAttribute('aria-hidden', 'true')
            el.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 3l15 9.2-6.6 1.2 3.8 6.8-2.9 1.6-3.8-6.9L4 19.5z" fill="#1b1a16" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>'
            // 第一次從畫面中下方出發
            el.style.transform = `translate(${root.offsetWidth * 0.55}px, ${root.offsetHeight * 0.7}px)`
            if (getComputedStyle(root).position === 'static') root.style.position = 'relative'
            root.append(el)
            void el.offsetWidth
          }
          const base = root.getBoundingClientRect()
          const scale = base.width ? root.offsetWidth / base.width : 1
          const at = reveal(target, root)
          const to = `translate(${Math.round((at.x - base.left) * scale - 4)}px, ${Math.round((at.y - base.top) * scale - 3)}px)`
          if (el.style.transform !== to) el.style.transform = to
          aimed = aim.key
        }
      }
      if (!el) return
      if (due && aimed === due.key) {
        pressed = due.key
        el.classList.remove('press')
        void el.offsetWidth
        el.classList.add('press')
      }
      el.style.opacity = next || last ? '1' : '0'
    },
  }
}
