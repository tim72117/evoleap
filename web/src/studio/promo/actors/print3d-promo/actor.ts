// 演員 print3d-promo:「3D 列印」課程宣傳片的字卡、貼紙、格子與彩紙(1080×1920 直式 FB Reels;研發基地專用,不進公開 bundle;登記在 ../../registerActors.ts)。
// 排在演員表最後(place 用 full),壓在課程演員上面;背景與彩色框在 print3d-promo-back(排在最前)。
// 做法與 voice-reel、trellis-reel 相同:畫面全由時間 ms 算出,不用 CSS 動畫、不用亂數。
// 七段(STARTS,對應腳本的七段旁白):0 封面「全新課程 3D 列印」、1 給 12 歲孩子、2 跟著老師點一點、3 換層高看它長出來、
// 4 六格「之後還會有…」(格子逐個浮出)、5 最後一站(第六格放大)、6 結尾(免費、網址、彩紙)。
// 課程畫面在第二段開始後 450ms 前後短暫蓋白,遮住課程演員換版面的瞬間(原 v4 是調舞台透明度)。
//
// props:無
// 動作:無(整支片依 ms 演出)
// 目標:window
import { defineActor, type CommonStepFields } from '../../../../live/types'
import { COL, ICON, LEAD, OUTRO, SCREEN, STARTS, back, clamp, grad, screenH, screenW, segOf } from './shared'
import './actor.css'

type Step = CommonStepFields

const TOYS: [number, number, number, number, string, string][] = [
  [40, 120, 112, -14, 'orange', 'cube'],
  [918, 140, 100, 12, 'teal', 'spool'],
  [8, 590, 72, -18, 'sky', 'layers'],
  [1002, 1000, 68, 18, 'yellow', 'star'],
  [40, 1668, 130, 10, 'purple', 'cube'],
  [880, 1672, 140, -10, 'pink', 'star'],
  [460, 1700, 96, 14, 'teal', 'layers'],
  [480, 70, 78, -8, 'yellow', 'star'],
]
const TILES: [string, string, string, string[]][] = [
  ['筆筒・花瓶', '玩形狀', 'pink', ['cup', 'vase']],
  ['手機架', '印得成功', 'teal', ['phone']],
  ['收納盒・轉盤', '做得剛剛好', 'orange', ['box', 'spool']],
  ['省料的盒子', '省料又耐用', 'sky', ['leaf', 'box']],
  ['鑰匙圈', '跟 AI 一起做', 'purple', ['key']],
  ['我的作品', '解決一個小問題', 'yellow', ['bulb']],
]
const DIPS: [number, number][] = [[STARTS[1] + 450, 60]]

const bubble = (inner: string, extra = ''): string => `<div class="pop" style="margin-top:42px"><p class="bubble big" style="${extra}">${inner}</p></div>`
const pill = (c: string, t: string): string => `<p class="pill pop" style="background:${grad(c)}">${t}</p>`
const pink = (t: string): string => `<span style="color:#f5367a">${t}</span>`

const HTML =
  TOYS.map(([x, y, s, , c, i]) => `<div class="toy" data-k="toy" style="left:${x}px;top:${y}px;width:${s}px;height:${s}px;background:${grad(c)}">${ICON[i]}</div>`).join('') +
  `<div class="abs" data-k="cover" style="left:${SCREEN.x}px;top:${SCREEN.y}px;width:${screenW}px;height:${screenH}px;border-radius:30px;background:#fff;opacity:0"></div>` +
  `<div data-k="confetti"></div>` +
  `<div class="card sc" data-s="0" style="top:186px"><p class="pop" style="font-size:64px;font-weight:900">全新課程</p><p class="title pop">3D 列印</p><p class="pill pop" style="background:${grad('teal')};margin-top:8px;font-size:56px;padding:12px 44px">邊學習邊操作</p></div>` +
  `<div class="card sc" data-s="1" style="top:260px">${pill('purple', '給 12 歲左右的孩子')}${bubble(`從${pink('認識印表機')}開始`)}</div>` +
  `<div class="card sc" data-s="2" style="top:260px">${pill('orange', '老師語音講解')}${bubble(`跟著${pink('點一點')}<span class="wave">${'<i></i>'.repeat(5)}</span>`)}</div>` +
  `<div class="card sc" data-s="3" style="top:260px">${pill('pink', '自己試試看')}${bubble(`換個層高，<span style="color:#0fa595">一層層長出來</span>`, 'font-size:62px')}</div>` +
  `<div class="card sc" data-s="4" style="top:260px">${pill('sky', '規劃中')}<div class="pop" style="margin-top:30px"><p class="bubble big">之後還會有…</p></div></div>` +
  `<div class="card sc" data-s="5" style="top:250px">${pill('sky', '規劃中・最後一站')}<div class="pop" style="margin-top:28px"><p class="bubble" style="font-size:62px;font-weight:900;line-height:1.35">幫身邊的人<br>${pink('解決一個小問題')}</p></div></div>` +
  `<div data-k="grid">${TILES.map(([t, u, c, ics], i) => `<div class="tile" style="left:${105 + (i % 2) * 450}px;top:${672 + Math.floor(i / 2) * 272}px;background:${grad(c)}"><div class="ics">${ics.map((k) => ICON[k]).join('')}</div><p class="t">${t}</p><p class="u">${u}</p></div>`).join('')}</div>` +
  `<div class="card sc" data-s="6" style="top:250px"><p class="kick pop">evoleap・給孩子的 3D 列印課</p><p class="title pop" style="margin-top:24px">3D 列印</p><p class="pop" style="font-size:78px;font-weight:900">邊學習邊操作</p>` +
  `<p class="pill pop" style="background:${grad('orange')};margin-top:34px;font-size:90px;padding:12px 90px;transform-origin:50% 50%">免費</p>` +
  `<div class="pop" style="margin-top:36px"><p class="bubble" style="font-size:42px;font-weight:800;line-height:1.55">認識印表機<br>看作品一層層長出來</p></div>` +
  `<p class="pill pop" style="background:#2b2140;margin-top:40px;font-size:50px;padding:22px 42px">evoleap.io/courses/print3d</p>` +
  `<p class="pop" style="font-size:30px;font-weight:700;line-height:1.6;margin-top:28px">動手印出作品需要一台入門 3D 印表機<br>噴頭和熱床很燙，列印和取件由大人操作</p>` +
  `<p class="pill" data-k="follow" style="background:${grad('pink')};margin-top:30px;font-size:48px;line-height:1.4;padding:18px 44px">按讚追蹤 evoleap 粉絲團<br>隨時提供課程資訊</p></div>`

const actor = defineActor<'beat', Step, object, object, 'window'>({
  name: 'print3d-promo',
  kinds: ['beat'],
  init() {
    return {}
  },
  apply() {
    throw new Error('print3d-promo 不用寫動作,整支片依時間演出')
  },
  duration() {
    return 0
  },
  autoFocus() {
    return undefined
  },
  mount(root) {
    root.classList.add('A-print3d-promo')
    root.innerHTML = HTML
    const q = (k: string): HTMLElement => root.querySelector<HTMLElement>(`[data-k="${k}"]`)!
    const toys = Array.from(root.querySelectorAll<HTMLElement>('[data-k="toy"]'))
    const cards = Array.from(root.querySelectorAll<HTMLElement>('.sc'))
    const cover = q('cover')
    const follow = q('follow')
    const grid = q('grid')
    const tiles = Array.from(grid.querySelectorAll<HTMLElement>('.tile'))
    const cf = q('confetti')
    const colors = Object.values(COL)
    cf.innerHTML = Array.from({ length: 46 }, (_, i) => `<div class="abs" style="width:${14 + (i % 3) * 5}px;height:${26 + (i % 4) * 5}px;border-radius:6px;background:${colors[i % 6][1]}"></div>`).join('')
    const bits = Array.from(cf.children) as HTMLElement[]
    const wave = Array.from(root.querySelectorAll<HTMLElement>('.wave i'))
    return {
      render(_frame, stageMs) {
        const ms = stageMs - LEAD // 對齊 v4 的時間軸
        const s = segOf(ms)
        const t = ms - STARTS[s]
        toys.forEach((el, i) => {
          const r = TOYS[i][3]
          const hide = (s === 4 || s === 5) && (i === 2 || i === 3) // 格子出現時收掉會疊到的兩個
          const enter = back((ms + 700 - i * 70) / 500)
          el.style.display = hide ? 'none' : ''
          el.style.transform = `translateY(${Math.sin(ms / 520 + i * 1.7) * 12}px) rotate(${r + Math.sin(ms / 700 + i) * 8}deg) scale(${enter})`
        })
        cards.forEach((el) => {
          const on = Number(el.dataset.s) === s
          el.style.display = on ? '' : 'none'
          if (!on) return
          el.querySelectorAll<HTMLElement>(':scope > .pop').forEach((c, i) => {
            const p = (t - i * 110) / 420
            // 第一格就要看得到標題(當封面)
            const k = s === 0 ? 0.9 + 0.1 * back((ms - i * 110) / 420) : 0.4 + 0.6 * back(p)
            c.style.opacity = String(s === 0 ? 1 : clamp(p * 3))
            c.style.transform = `scale(${k}) rotate(${(1 - clamp(p)) * (i % 2 ? 6 : -6) * (s === 0 ? 0 : 1)}deg)`
          })
        })
        // 老師講解的聲波
        wave.forEach((el, i) => {
          el.style.transform = `scaleY(${0.3 + 0.7 * Math.abs(Math.sin(ms / 170 + i * 1.3))})`
        })
        // 「按讚追蹤」念到時才跳出來
        const f = (ms - OUTRO) / 420
        follow.style.opacity = String(clamp(f * 3))
        follow.style.transform = `scale(${0.4 + 0.6 * back(f)})`
        // 換版面的瞬間蓋白(課程畫面前四段才有)
        const dip = Math.min(...DIPS.map(([c, hold]) => clamp((Math.abs(ms - c) - hold) / 220)))
        cover.style.opacity = String(s < 4 ? 1 - dip : 0)
        grid.style.display = s === 4 || s === 5 ? '' : 'none'
        tiles.forEach((el, i) => {
          const p = (ms - STARTS[4] - 500 - i * 620) / 450
          const last = s === 5 && i === 5
          const pulse = last ? 1 + 0.07 * back((ms - STARTS[5]) / 500) + 0.015 * Math.sin(ms / 220) : 1
          el.style.opacity = String(clamp(p * 3) * (s === 5 && i !== 5 ? 0.45 : 1))
          el.style.transform = `scale(${(0.3 + 0.7 * back(p)) * pulse}) rotate(${(i % 2 ? 2.5 : -2.5) + Math.sin(ms / 650 + i) * 1.2}deg)`
        })
        cf.style.display = s === 6 ? '' : 'none'
        // 彩紙只落在左右兩側,不蓋字
        bits.forEach((el, i) => {
          const yy = ((i * 197) % 1900) - 300 + t * (0.12 + (i % 5) * 0.02)
          const xx = i % 2 ? 8 + ((i * 53) % 100) : 960 + ((i * 41) % 100)
          el.style.transform = `translate(${xx + Math.sin(t / 300 + i) * 10}px,${yy % 1960}px) rotate(${i * 37 + t / 6}deg)`
        })
      },
      target() {
        return root
      },
    }
  },
})

export default actor

if (import.meta.hot) import.meta.hot.accept(() => location.reload())
