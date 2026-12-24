// 演員 photo-album:手機相簿 App 的內容(很多張旅行照片排成格狀,可上下滑動瀏覽、框選幾張)。
// 通常包在 device(iPhone 外框)裡當「開啟中的 App」;單獨用也行(畫成一個直式的相簿畫面)。
// 照片全是程式畫的 SVG 插圖(art.ts),用種子決定;street、teahouse、tea 三張是「主角」,和 tripace 模擬網頁素材庫裡的三張同一批。
// 沒有 CSS animation/transition:捲動位置由本演員依時間逐格設定,畫面只由狀態與時間決定。
//
// props(登場設定):
//   title   標題(預設 "最近項目")
//   count   照片張數(預設 48,12–200)
//   cols    每列張數(預設 3,2–5)
//   heroAt  主角在格狀裡的位置(序號,從 0 起):{ street: 7, teahouse: 20, tea: 33 }(預設值,可覆寫)
//
// 動作:
//   { "scroll": 0.5, "ms": 6000 }       平滑捲到某個位置:0–1 的比例(0 = 最上、1 = 最下)、"top"、"bottom",或主角名字("street"、"teahouse"、"tea",該張捲到畫面中間);ms 預設 1600
//   { "pick": ["street", "tea"] }       框選這幾張主角(加藍色框與勾);寫 [] 清掉
//   { "upload": "ing" }                 底部跳出上傳提示:"ing" 上傳中、"done" 已上傳(張數 = 目前框選的張數)、"off" 收起
// 目標:window(整個相簿)、grid(格狀區)、street、teahouse、tea(三張主角)
import { kit } from '../../kit'
import { defineActor, type ActorView, type CommonStepFields } from '../../types'
import { drawPhoto, HEROES, sceneAt, type Hero } from './art'
import './actor.css'

export type ScrollSpec = number | 'top' | 'bottom' | Hero
export interface PhotoAlbumProps {
  title?: string
  count?: number
  cols?: number
  heroAt?: Partial<Record<Hero, number>>
}
export type UploadSpec = 'off' | 'ing' | 'done'
export interface PhotoAlbumState {
  scroll: ScrollSpec
  picked: Hero[]
  upload: UploadSpec
}
export type PhotoAlbumStep = CommonStepFields & ({ scroll: ScrollSpec } | { pick: Hero[] } | { upload: UploadSpec })
type Kind = 'scroll' | 'pick' | 'upload'
type Target = 'window' | 'grid' | Hero

const WHO = 'photo-album'
const fail = (m: string): never => {
  throw new Error(`${WHO}:${m}`)
}
export const SCROLL_MS = 1600
const DEFAULT_HERO_AT: Record<Hero, number> = { street: 7, teahouse: 20, tea: 33 }

/** 檢查 scroll 的值 */
export function checkScroll(v: unknown): ScrollSpec {
  if (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1) return v
  if (v === 'top' || v === 'bottom') return v
  if (typeof v === 'string' && (HEROES as readonly string[]).includes(v)) return v as Hero
  return fail(`scroll 要寫 0–1 的比例、"top"、"bottom" 或主角名字(${HEROES.join('、')}),收到 ${JSON.stringify(v)}`)
}
/** 檢查 pick 的值:主角名字的陣列(不重複) */
export function checkPick(v: unknown): Hero[] {
  if (!Array.isArray(v)) return fail('pick 要寫主角名字的陣列(可以是空陣列)')
  const out: Hero[] = []
  for (const x of v) {
    if (typeof x !== 'string' || !(HEROES as readonly string[]).includes(x)) return fail(`pick 只認主角名字(${HEROES.join('、')}),收到 ${JSON.stringify(x)}`)
    if (!out.includes(x as Hero)) out.push(x as Hero)
  }
  return out
}
/** 檢查 upload 的值 */
export function checkUpload(v: unknown): UploadSpec {
  if (v === 'off' || v === 'ing' || v === 'done') return v
  return fail(`upload 要寫 "off"、"ing" 或 "done",收到 ${JSON.stringify(v)}`)
}
/** 某個捲動設定對應的 scrollTop(maxTop 是最大可捲、heroTop 回傳主角置中時的 scrollTop) */
export function scrollTopOf(spec: ScrollSpec, maxTop: number, heroTop: (h: Hero) => number): number {
  const max = Math.max(0, maxTop)
  if (spec === 'top') return 0
  if (spec === 'bottom') return max
  if (typeof spec === 'number') return spec * max
  return Math.min(max, Math.max(0, heroTop(spec)))
}
function heroPositions(props: PhotoAlbumProps, count: number): Record<Hero, number> {
  const at = { ...DEFAULT_HERO_AT, ...(props.heroAt ?? {}) }
  for (const h of HEROES) if (!Number.isInteger(at[h]) || at[h] < 0 || at[h] >= count) fail(`heroAt.${h} 要是 0–${count - 1} 的整數`)
  if (new Set(HEROES.map((h) => at[h])).size !== HEROES.length) fail('heroAt 三張主角的位置不能重複')
  return at
}
const intIn = (v: unknown, def: number, lo: number, hi: number, what: string): number => {
  if (v === undefined) return def
  if (typeof v !== 'number' || !Number.isInteger(v) || v < lo || v > hi) fail(`${what} 要是 ${lo}–${hi} 的整數`)
  return v as number
}

const actor = defineActor<Kind, PhotoAlbumStep, PhotoAlbumProps, PhotoAlbumState, Target>({
  name: WHO,
  kinds: ['scroll', 'pick', 'upload'],
  init(props) {
    const count = intIn(props.count, 48, 12, 200, 'count')
    intIn(props.cols, 3, 2, 5, 'cols')
    heroPositions(props, count)
    if (props.title !== undefined && (typeof props.title !== 'string' || !props.title.trim())) fail('title 要寫非空的字串')
    return { scroll: 'top', picked: [], upload: 'off' }
  },
  apply(st, kind, step) {
    if (kind === 'scroll') return { ...st, scroll: checkScroll((step as { scroll: unknown }).scroll) }
    if (kind === 'upload') return { ...st, upload: checkUpload((step as { upload: unknown }).upload) }
    return { ...st, picked: checkPick((step as { pick: unknown }).pick) }
  },
  duration: (kind, step) => (kind === 'scroll' ? ((step as CommonStepFields).ms ?? SCROLL_MS) : 300),
  autoFocus: () => undefined,
  mount(root, props) {
    const count = intIn(props.count, 48, 12, 200, 'count')
    const cols = intIn(props.cols, 3, 2, 5, 'cols')
    const hero = heroPositions(props, count)
    root.classList.add('A-photo-album')
    let cells = ''
    for (let i = 0; i < count; i++) {
      const { scene, seed, hero: h } = sceneAt(i, hero)
      cells += `<div class="pa-cell" data-i="${i}"${h ? ` data-hero="${h}"` : ''}>${drawPhoto(scene, seed, `a${i}`)}<span class="pa-check"></span></div>`
    }
    root.innerHTML = `<div class="pa-shell"><div class="pa-scroll"><div class="pa-grid" style="grid-template-columns:repeat(${cols},1fr)">${cells}</div></div><div class="pa-head"><div class="pa-titlebox"><div class="pa-title">${props.title ?? '最近項目'}</div><div class="pa-sub">${count} 張照片</div></div><div class="pa-btns"><span class="pa-pill pa-round"><i class="pa-menu"></i></span><span class="pa-pill">選取</span></div></div><div class="pa-bar"><span class="pa-pill pa-circle pa-albums"><i></i></span><div class="pa-seg"><span>年</span><span>月</span><span class="on">全部</span></div><span class="pa-pill pa-circle pa-search"><i></i></span></div><div class="pa-toast"></div></div>`
    const scroller = root.querySelector<HTMLElement>('.pa-scroll')!
    const grid = root.querySelector<HTMLElement>('.pa-grid')!
    const cellOf = (h: Hero): HTMLElement | null => root.querySelector<HTMLElement>(`.pa-cell[data-hero="${h}"]`)
    const heroTop = (h: Hero): number => {
      const c = cellOf(h)
      return c ? c.offsetTop - (scroller.clientHeight - c.offsetHeight) / 2 : 0
    }
    const topOf = (spec: ScrollSpec): number => scrollTopOf(spec, scroller.scrollHeight - scroller.clientHeight, heroTop)
    const start = actor.init!(props)
    let shown = ''
    let shownUp = ''
    const toast = root.querySelector<HTMLElement>('.pa-toast')!
    return {
      render(frame) {
        const view = frame.view as ActorView<PhotoAlbumState> | null
        const st = view?.state ?? start
        const ev = view?.ev
        let y = topOf(st.scroll)
        if (ev && ev.kind === 'scroll') y = kit.lerp(topOf((view!.prev ?? start).scroll), y, kit.ease.inOutCubic(kit.progress(ev.local, 0, ev.dur)))
        if (Math.abs(scroller.scrollTop - y) > 0.5) scroller.scrollTop = y
        const upKey = `${st.upload}:${st.picked.length}`
        if (upKey !== shownUp) {
          shownUp = upKey
          toast.className = `pa-toast${st.upload === 'off' ? '' : ' on'}${st.upload === 'done' ? ' done' : ''}`
          toast.textContent = st.upload === 'ing' ? `正在上傳 ${st.picked.length} 張到 tripace…` : st.upload === 'done' ? `已上傳 ${st.picked.length} 張到 tripace 素材庫` : ''
        }
        const key = st.picked.join(',')
        if (key !== shown) {
          shown = key
          for (const c of root.querySelectorAll<HTMLElement>('.pa-cell')) c.classList.toggle('picked', st.picked.includes(c.dataset.hero as Hero))
        }
      },
      target(name) {
        if (name === 'window') return root.querySelector<HTMLElement>('.pa-shell')
        if (name === 'grid') return grid
        return (HEROES as readonly string[]).includes(name) ? cellOf(name as Hero) : null
      },
    }
  },
})

export default actor

// 開發時引擎的程式一改就整頁重新載入(同其他演員)。
if (import.meta.hot) import.meta.hot.accept(() => location.reload())
