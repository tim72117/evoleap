// 演員 muse-hub:AI 代理「軟體環繞」畫面(科技新知影片:Meta 的個人 AI 代理 Muse)。規格見 ../../README.md「演員」。
// 深藍星空舞台,中央是發光的圓球(Muse 標誌),八個軟體圖示環繞在橢圓上、各自緩慢飄動;
// 代理操作到某個軟體時,從中心長出一條弧形連結線,該軟體放大發光,下方狀態卡顯示正在做什麼。
// 畫面只由時間(ms)與狀態決定:飄動、光環、星點都是 ms 的正弦函式,沒有動作進行時也持續緩慢飄動。
// 圖示是真實的品牌圖示(來自 ../muse-shared/assets.ts),只裁圓角、不改色與形狀。
//
// props(登場設定):
//   apps    軟體代號陣列,順序就是環繞的順序(從正上方順時針)。
//           可用代號:gmail、calendar、notion、slack、spotify、instagram、facebook、threads
//           預設:["gmail","calendar","notion","slack","spotify","instagram","facebook","threads"]
//   idle    沒有動作進行時,狀態卡上方的一行字(預設「AI 代理」)
//
// 動作:
//   { "use": "gmail", "doing": "整理收件匣" }   操作一個軟體(預設約 900ms,可用 ms 覆寫):
//                                              連結線長出、光點往返、軟體放大並發光、狀態卡顯示「正在操作・Gmail／整理收件匣」,
//                                              進度條依「已完成幾個／總數」前進;做完該軟體右上角冒出綠色打勾,連結線留成淡線。
//                                              代號不在 apps 裡、同一個軟體重複 use、all 之後再 use 都會報錯並指出代號。
//   { "all": true }                            全部連結線一起亮起、全部軟體略放大,狀態卡顯示「完成」與「N 件事都處理好了」(約 1500ms)。
//                                              不要求每個軟體都 use 過;只能用一次。
//
// 目標(腳本裡寫成「演員代號:目標」):
//   window(整個舞台)、core(中央圓球)、status(下方狀態卡)、app:代號(例如 app:gmail)、line:代號
//
// 版面:固定的設計座標 1080×1500,整體等比縮放置中,任何 place(橫、直、方)都成立。
import { kit } from '../../kit'
import { defineActor, type CommonStepFields } from '../../types'
import { MUSE_APPS, MUSE_ASSETS, type MuseAppId } from '../muse-shared/assets'
import './actor.css'

type HubKind = 'use' | 'all'
type HubStep = CommonStepFields & { use?: string; doing?: string; all?: boolean }
interface HubProps {
  apps?: string[]
  idle?: string
}
interface HubState {
  /** 環繞的軟體(依順序) */
  apps: string[]
  /** 已操作過的軟體(依操作順序) */
  used: string[]
  /** 已經全部亮起 */
  all: boolean
}
type HubTarget = 'window' | 'core' | 'status' | `app:${string}` | `line:${string}`

const DEFAULT_APPS = ['gmail', 'calendar', 'notion', 'slack', 'spotify', 'instagram', 'facebook', 'threads']
const USE_MS = 900
const ALL_MS = 1500

/** 設計座標(1080×1500):中心與橢圓半徑 */
const W = 1080
const H = 1500
const HUB = { x: 540, y: 630, rx: 372, ry: 500 }
/** 固定的星點:[x, y, 半徑, 相位] */
const STARS: [number, number, number, number][] = Array.from({ length: 46 }, (_, i) => [(i * 397 + 61) % W, (i * 733 + 129) % (H - 20), 1 + (i % 3), i * 1.7])

const clamp = kit.clamp
const ease = (x: number): number => kit.ease.inOutCubic(clamp(x))
const back = (x: number): number => kit.ease.outBack(clamp(x))
const bez = (a: number[], c: number[], b: number[], q: number): number[] => [0, 1].map((i) => (1 - q) * (1 - q) * a[i] + 2 * (1 - q) * q * c[i] + q * q * b[i])
const pct = (v: number, total: number): string => `${((v / total) * 100).toFixed(3)}%`

const appName = (id: string): string => MUSE_APPS[id as MuseAppId]?.name ?? id

const actor = defineActor<HubKind, HubStep, HubProps, HubState, HubTarget>({
  name: 'muse-hub',
  kinds: ['use', 'all'],

  init(props) {
    const apps = props.apps ?? DEFAULT_APPS
    if (!Array.isArray(apps) || !apps.length) throw new Error('apps 要寫軟體代號陣列')
    const seen = new Set<string>()
    for (const id of apps) {
      if (!(id in MUSE_APPS)) throw new Error(`apps 裡的軟體代號 "${id}" 不存在(可用:${Object.keys(MUSE_APPS).join('、')})`)
      if (seen.has(id)) throw new Error(`apps 裡的軟體代號 "${id}" 重複`)
      seen.add(id)
    }
    return { apps: [...apps], used: [], all: false }
  },

  apply(st, kind, s) {
    if (kind === 'use') {
      const id = s.use
      if (typeof id !== 'string' || !id) throw new Error('use 要寫軟體代號')
      if (!st.apps.includes(id)) throw new Error(`use 的軟體代號 "${id}" 不在 apps 裡(目前有:${st.apps.join('、')})`)
      if (st.used.includes(id)) throw new Error(`軟體 "${id}" 已經操作過,不能重複 use`)
      if (st.all) throw new Error(`all 之後不能再 use "${id}"`)
      return { ...st, used: [...st.used, id] }
    }
    if (st.all) throw new Error('all 已經做過了,不能重複')
    return { ...st, all: true }
  },

  duration(kind, s) {
    return kind === 'all' ? ALL_MS : (s.ms ?? USE_MS)
  },

  autoFocus(kind, s) {
    if (kind === 'use' && s.use) return `app:${s.use}`
    return false
  },

  mount(root, props) {
    const apps = (props.apps ?? DEFAULT_APPS).filter((id) => id in MUSE_APPS)
    const n = apps.length
    const idle = props.idle ?? 'AI 代理'
    const esc = kit.esc
    const gap = (v: number): string => `calc(${v} * var(--u))`

    root.classList.add('A-muse-hub')
    root.innerHTML = `<div class="mh-box"><div class="mh-sky"></div>
      <svg class="mh-links" viewBox="0 0 ${W} ${H}" fill="none" aria-hidden="true">
        <defs><linearGradient id="mh-beam" gradientUnits="userSpaceOnUse" x1="170" y1="130" x2="910" y2="1170"><stop offset="0" stop-color="#7d86ff"/><stop offset=".5" stop-color="#9ff3ff"/><stop offset="1" stop-color="#b98bff"/></linearGradient></defs>
        ${STARS.map(([x, y, r]) => `<circle class="mh-star" cx="${x}" cy="${y}" r="${r}" fill="#c9ceff"/>`).join('')}
        <ellipse class="mh-orbit" cx="${HUB.x}" cy="${HUB.y}" rx="${HUB.rx}" ry="${HUB.ry}" stroke="#8b93e8" stroke-opacity=".18" stroke-width="2" stroke-dasharray="3 14"/>
        ${apps
          .map(
            (id) =>
              `<g class="mh-link" data-t="line:${esc(id)}"><path stroke="#7d86ff" stroke-width="3"/><path stroke="url(#mh-beam)" stroke-width="26" stroke-linecap="round"/><path stroke="url(#mh-beam)" stroke-width="7" stroke-linecap="round"/>${'<circle fill="#fff"/>'.repeat(5)}</g>`,
          )
          .join('')}
      </svg>
      <i class="mh-ring"></i><i class="mh-ring"></i><i class="mh-ring"></i>
      <div class="mh-core" data-t="core"><img src="${MUSE_ASSETS.logoMark}" alt="Muse"></div>
      ${apps
        .map((id) => {
          const a = MUSE_APPS[id as MuseAppId]
          return `<div class="mh-app" data-t="app:${esc(id)}"><div class="mh-icon"><img src="${a.icon}" alt="${esc(a.name)}"><i class="mh-done">✓</i></div><span>${esc(a.name)}</span></div>`
        })
        .join('')}
      <div class="mh-status" data-t="status"><div><small></small><b></b><p><i></i></p></div></div>
    </div>`

    const q = <T extends Element>(sel: string): T => root.querySelector<T>(sel)!
    const stars = [...root.querySelectorAll<SVGCircleElement>('.mh-star')]
    const orbit = q<SVGEllipseElement>('.mh-orbit')
    const rings = [...root.querySelectorAll<HTMLElement>('.mh-ring')]
    const core = q<HTMLElement>('.mh-core')
    const appEls = [...root.querySelectorAll<HTMLElement>('.mh-app')]
    const links = [...root.querySelectorAll<SVGGElement>('.mh-link')]
    const small = q<HTMLElement>('.mh-status small')
    const big = q<HTMLElement>('.mh-status b')
    const bar = q<HTMLElement>('.mh-status p i')

    return {
      render(f, ms) {
        const view = f.view
        if (!view) return
        const ev = view.ev && (view.ev.kind === 'use' || view.ev.kind === 'all') ? view.ev : null
        const st = view.state
        const prev = view.prev
        const t = ms
        const { x, y, rx, ry } = HUB

        // 目前進行的動作
        const activeId = ev?.kind === 'use' ? String((ev.step as HubStep).use) : ''
        const doneIds = new Set(ev?.kind === 'use' ? prev.used : st.used)
        const allP = ev?.kind === 'all' ? ease(ev.local / 600) : st.all ? 1 : 0
        const local = ev?.local ?? 0
        const dur = ev?.dur ?? USE_MS

        // 星空、軌道、中央球與光環(只看 ms)
        stars.forEach((e, i) => kit.setIf(e, 'opacity', (0.16 + 0.34 * Math.max(0, Math.sin(t / 700 + STARS[i][3]))).toFixed(3)))
        kit.setIf(orbit, 'stroke-dashoffset', (-t / 60).toFixed(1))
        const cy = y + Math.sin(t / 900) * 8
        kit.css(core, {
          left: pct(x, W),
          top: pct(cy, H),
          transform: `translate(-50%,-50%) scale(${(1 + 0.015 * Math.sin(t / 420)).toFixed(4)})`,
        })
        rings.forEach((e, k) => {
          const p = (t / 2400 + k / 3) % 1
          kit.css(e, { left: pct(x, W), top: pct(cy, H), opacity: ((1 - p) * (1 - p) * 0.6).toFixed(3), transform: `translate(-50%,-50%) scale(${(1 + p * 0.95).toFixed(3)})` })
        })

        // 八個軟體與連結線
        appEls.forEach((el, k) => {
          const id = apps[k]
          const a = -Math.PI / 2 + (k / n) * Math.PI * 2
          const ax = x + Math.cos(a) * rx + Math.sin(t / 1900 + k * 2.1) * 15
          const ay = y + Math.sin(a) * ry + Math.cos(t / 1600 + k * 1.3) * 20
          const isActive = id === activeId
          const isDone = doneIds.has(id)
          // 操作中:先亮起,結束前淡掉
          const on = isActive ? ease((local - 100) / 320) * (1 - ease((local - (dur - 320)) / 320)) : 0
          const hot = Math.max(on, allP)
          const dim = activeId && !isActive ? 1 - 0.28 * (1 - ease(local / 320)) : 1
          const scale = 1 + 0.2 * on + 0.07 * allP
          kit.css(el, {
            left: pct(ax, W),
            top: pct(ay, H),
            opacity: String(dim),
            color: hot > 0.5 ? '#fff' : '',
            transform: `translate(-50%,-50%) scale(${scale.toFixed(4)})`,
          })
          const icon = el.firstElementChild as HTMLElement
          kit.setIf(
            icon,
            'boxShadow',
            `0 ${gap(22 + 10 * hot)} ${gap(44 + 20 * hot)} rgba(0,0,0,.45),0 0 0 ${gap(7 * hot)} rgba(150,200,255,${(0.35 * hot).toFixed(3)}),0 0 ${gap(90 * hot)} rgba(110,170,255,${(0.85 * hot).toFixed(3)})`,
          )
          // 打勾徽章:操作接近結束時冒出,之後一直在
          const dp = isActive ? clamp((local - dur + 400) / 350) : isDone ? 1 : 0
          const badge = icon.querySelector<HTMLElement>('.mh-done')!
          kit.css(badge, { opacity: String(dp), transform: `scale(${back(dp).toFixed(3)})` })

          // 弧形連結線:操作時從中心長出去;做完留成淡線;all 時全部長出並亮起
          const g = Math.max(isActive ? ease(local / 420) : isDone ? 1 : 0, allP)
          const p0 = [x, cy]
          const p2 = [ax, ay]
          const c = [(x + ax) / 2 - (ay - cy) * 0.16, (cy + ay) / 2 + (ax - x) * 0.16]
          const c0 = [p0[0] + (c[0] - p0[0]) * g, p0[1] + (c[1] - p0[1]) * g]
          const tip = bez(p0, c, p2, g)
          const d = `M${p0[0]} ${p0[1].toFixed(1)}Q${c0[0].toFixed(1)} ${c0[1].toFixed(1)} ${tip[0].toFixed(1)} ${tip[1].toFixed(1)}`
          const [base, glow, beam, ...dots] = [...links[k].children] as SVGElement[]
          for (const l of [base, glow, beam]) kit.setIf(l, 'd', d)
          kit.setIf(base, 'opacity', g ? '0.28' : '0')
          kit.setIf(glow, 'opacity', (g ? 0.22 * hot : 0).toFixed(3))
          kit.setIf(beam, 'opacity', (g ? 0.9 * hot : 0).toFixed(3))
          dots.forEach((dot, j) => {
            const back2 = j >= 3
            const q0 = (t / 800 + (back2 ? (j - 3) / 2 + 0.25 : j / 3)) % 1
            const [px, py] = bez(p0, c, p2, back2 ? 1 - q0 : q0)
            kit.setIf(dot, 'cx', px.toFixed(1))
            kit.setIf(dot, 'cy', py.toFixed(1))
            kit.setIf(dot, 'r', ((back2 ? 5 : 8) * Math.sin(Math.PI * q0) + 2).toFixed(2))
            kit.setIf(dot, 'opacity', (g >= 1 ? hot : 0).toFixed(3))
          })
        })

        // 狀態卡
        const finished = st.all && ev?.kind !== 'all' ? true : ev?.kind === 'all' && ev.local >= 600
        let sm = idle
        let bg = st.used.length || ev ? `已處理 ${doneIds.size} 件事` : '連接軟體…'
        let prog = doneIds.size / n
        if (ev?.kind === 'use') {
          sm = `正在操作・${appName(activeId)}`
          bg = (ev.step as HubStep).doing || '處理中'
          prog = (doneIds.size + ease(local / dur)) / n
        } else if (finished || st.all) {
          sm = '完成'
          bg = `${n} 件事都處理好了`
          prog = 1
        } else if (ev?.kind === 'all') {
          prog = 1
        }
        kit.setIf(small, 'text', sm)
        kit.setIf(big, 'text', bg)
        kit.setIf(bar, 'width', `${(clamp(prog) * 100).toFixed(2)}%`)
      },

      target(name) {
        if (name === 'window') return q<HTMLElement>('.mh-box')
        if (name === 'core') return core
        if (name === 'status') return q<HTMLElement>('.mh-status > div')
        if (name.startsWith('app:')) return appEls.find((e) => e.dataset.t === name) ?? null
        if (name.startsWith('line:')) return (links.find((e) => e.dataset.t === name) as unknown as HTMLElement) ?? null
        return null
      },
    }
  },
})

export default actor

// 開發時引擎的程式一改就整頁重新載入(見 ../index.ts 的說明)。
if (import.meta.hot) import.meta.hot.accept(() => location.reload())
