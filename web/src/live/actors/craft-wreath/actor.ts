// 演員 craft-wreath:聖誕花圈手作台(3D)。紙盤剪圈、捏黏土葉子與裝飾、排到圈上、上白膠、掛起來;做的形狀一路帶到成品。
//   props:step 一開始在第幾步(1–6)、ring 底圈 { outer, inner, amp, waves, edge }、leaf 葉形、leafColor/leafColor2 兩種綠、ready 花圈已經排好
//   動作:見 model.ts 的 Step(每一個都是一個操作;學員按鈕、用手拉、腳本示範走同一套)
//   目標:window、board、tools、panel、tabs、clay(黏土)、wreath(花圈)、handle:inner / handle:outer / handle:amp、每顆按鈕的名稱(go:3、layer:leaves、pick:star…)
// 立體畫面在 stage3d.ts(Three.js);標籤與把手是疊在上面的 SVG。
// 用手拖(拉圈、捏黏土、搬東西、刷膠、轉視角)時先在畫面上跟著手走,放開才送出一個動作。
import { dockHost } from '../../flatStage'
import { kit } from '../../kit'
import { takeOver } from '../../liveSurface'
import { defineActor, type ActorFrame, type ActorView, type CursorPlan } from '../../types'
import { TAP_AT, tapPlan, tapped } from '../print3d-design/tap'
import { angleOf, formShape, inside, N, pinchClay, RAD, slotOf, type ItemKind } from './clay'
import {
  apply, bandOf, CUTS, fanOut, fitEye, homeEye, init, KINDS, mixShape, pieceAt, pieceScale, pressSteps, ringWidth, shapeOf, shownPieces, spotAt, spotXY, working,
  type Band, type Cut, type Design, type Eye, type Kind, type Layer, type Piece, type Props, type Ring, type State, type Step,
} from './model'
import { panelHtml, tabsHtml, toolsHtml } from './panel'
import type { V3 } from './solid'
import { CLAY, createStage, restPose, type Camera, type Group, type Pose, type Shot, type Stage3d } from './stage3d'
import './actor.css'

const BASE_MS: Partial<Record<Kind, number>> = {
  go: 450, boom: 1700, peek: 900, cut: 1700, ring: 900, form: 900, leaf: 600, pinch: 1100, soften: 500, remake: 600, put: 650, carry: 900, turn: 400, arrange: 3200, glue: 900, clear: 300,
  cord: 400, tug: 1500, hang: 3200, place: 500, lights: 3000, look: 1200, undo: 300, redo: 300,
}
/** 剪紙盤的幾個動作比較長:放碗畫圓、打兩個洞、穿繩打結 */
const CUT_MS: Partial<Record<Cut, number>> = { draw: 2600, punch: 2600, tie: 2800 }
/** 只是看或選工具,不是在改作品:不停影片 */
const LOOKING: readonly Kind[] = ['go', 'boom', 'peek', 'finger', 'tint', 'pick', 'hold', 'brush', 'place', 'lights', 'list', 'look']
const kindOf = (s: object): Kind | undefined => KINDS.find((k) => k in s)

/** 影片裡這個動作是按哪顆按鈕(手直接拉的動作指到被拉的東西) */
function tapName(kind: Kind, s: Step): string | null {
  switch (kind) {
    case 'go': case 'cut': case 'form': case 'leaf': case 'veins': case 'finger': case 'tint': case 'paint': case 'pick': case 'put': case 'turn': case 'arrange': case 'place':
      return `${kind}:${s[kind]}`
    case 'glue': return Array.isArray(s.glue) ? 'wreath' : `glue:${s.glue}`
    case 'unglue': return `unglue:${s.unglue}`
    case 'peek': return s.peek ? `layer:${s.peek}` : null
    case 'ring': {
      const g = s.ring!
      if (g.waves !== undefined) return `waves:${g.waves}`
      if (g.edge) return `edge:${g.edge}`
      return g.inner !== undefined ? 'handle:inner' : g.outer !== undefined ? 'handle:outer' : 'handle:amp'
    }
    case 'cord': return s.cord?.type ? `yarn:${s.cord.type}` : s.cord?.color ? `cord:${s.cord.color}` : `length:${s.cord?.length}`
    case 'pinch': case 'hold': return null
    case 'look': return s.look ? 'board' : 'home'
    case 'carry': return 'wreath'
    default: return kind
  }
}
const plan = (kind: Kind, s: Step): CursorPlan | null => {
  if (s.byHand === true) return null
  const p = tapPlan(tapName(kind, s))
  if (p && (kind === 'carry' || (kind === 'look' && s.look) || p.moves[0].target.startsWith('handle'))) p.moves[0].shape = 'grab'
  return p
}

type Drag =
  | { type: 'ring'; key: 'inner' | 'outer' | 'amp'; ring: Partial<Ring> }
  | { type: 'pinch'; deg: number; from: number; by: number }
  | { type: 'carry'; id: number; dx: number; dy: number; deg: number; depth: number; moved: boolean }
  | { type: 'turn'; id: number; from: number; by: number }
  | { type: 'tray'; kind: ItemKind; x0: number; y0: number; x: number; y: number; moved: boolean }
  | { type: 'glue'; ids: number[] }
  | { type: 'orbit'; eye: Eye; from: Eye; x0: number; y0: number; span: number; moved: boolean }

/** 拆開時各層沿著中心軸的高度;只看葉片時兩層分得更開 */
const LIFT: Record<Group, number> = { plate: 0, base: 340, top: 650, deco: 900, bow: 1130 }
const NEAR = { base: 200, top: 1000 }
const layerOf = (g: Group): Layer => (g === 'base' || g === 'top' ? 'leaves' : g)
const GROUPS: readonly Group[] = ['plate', 'base', 'top', 'deco', 'bow']
/** 手碰到的平面高度(花圈上的東西、紙盤、黏土) */
const TOUCH_Z = { ring: 20, piece: 45, clay: 14 }

function cameraOf(st: State, eye?: Eye): Camera {
  const e = eye ?? st.eye ?? homeEye(st)
  const base: Omit<Camera, 'yaw' | 'tilt' | 'wall'> =
    st.step === 1 ? (st.boom ? (st.peek === 'leaves' ? { at: [0, 0, 600], reach: 760, shift: 190 } : { at: [0, 0, 600], reach: 800, shift: 230 }) : { at: [0, 60, 20], reach: 610, shift: 0 })
      // 打洞、綁好掛繩之後往上挪,看得到整條繩子
      : st.step === 2 ? (CUTS.indexOf(st.cut) > 3 ? { at: [0, 95, 0], reach: 600, shift: 0 } : { at: [0, 0, 0], reach: 530, shift: 0 })
        : st.step <= 4 ? { at: [0, 0, 20], reach: 500, shift: 0 }
          : st.step === 5 ? { at: [0, 45, 20], reach: 600, shift: 0 } : { at: [0, 30, 0], reach: 600, shift: 0 }
  return { ...base, yaw: e.yaw, tilt: e.tilt, reach: base.reach / e.zoom, wall: st.step === 6 }
}
const mixCamera = (a: Camera, b: Camera, p: number): Camera => {
  if (p >= 1 || a.wall !== b.wall) return b
  const n = (x: number, y: number): number => kit.lerp(x, y, p)
  const spin = ((((b.yaw - a.yaw) % 360) + 540) % 360) - 180
  return { yaw: a.yaw + spin * p, tilt: n(a.tilt, b.tilt), reach: n(a.reach, b.reach), shift: n(a.shift, b.shift), at: a.at.map((v, i) => n(v, b.at[i])) as V3, wall: b.wall }
}

export default defineActor<Kind, Step, Props, State, string>({
  name: 'craft-wreath',
  kinds: KINDS,
  // 自帶互動:課頁用靜態互動(demo 互動點只能在這種課頁用),演員自己撐滿安全區,不加外框
  page: true,
  bare: true,
  fixedSize: true,
  selfPress: true,
  parts: { tabs: '.wr-tabs', panel: '.wr-panel', tools: '.wr-tools' },
  duration: (kind, s) => (s.byHand === true ? 1 : ((kind === 'cut' && CUT_MS[s.cut!]) || (BASE_MS[kind] ?? 200)) + (plan(kind, s) ? TAP_AT : 0)),
  autoFocus: () => false,
  cursor: (kind, s) => plan(kind, s),
  interrupts: (s) => !LOOKING.includes(kindOf(s) ?? 'ring'),
  pressClass: (name) => (/^(go|boom|layer|finger|tint|pick|brush|place|lights|list|home)\b/.test(name) ? 'view' : 'advance'),
  init,
  apply,

  mount(root) {
    root.classList.add('A-craft-wreath')
    const live = !!root.closest('[data-pressable]')
    root.innerHTML = `<div class="wr-tabs" data-n="tabs"></div>
<div class="wr-board" data-n="board"><canvas class="wr-gl" role="img" aria-label="花圈的立體畫面,可以拖著轉"></canvas><svg class="wr-over" aria-hidden="true"></svg>
<p class="wr-nogl" hidden>這個瀏覽器無法顯示 3D 畫面(WebGL 不可用)。換一個瀏覽器,或開啟硬體加速後重新整理。</p>
<i class="wr-spot" data-n="clay"></i><i class="wr-spot" data-n="wreath"></i></div>
<div class="wr-tools" data-n="tools"></div><div class="wr-panel" data-n="panel"></div>
<div class="wr-ghost" hidden aria-hidden="true"></div><i class="wr-send" hidden></i>`
    const q = <T extends Element = HTMLElement>(sel: string): T => root.querySelector<T>(sel)!
    const [tabs, board, tools, panel, send, ghost, nogl] = ['.wr-tabs', '.wr-board', '.wr-tools', '.wr-panel', '.wr-send', '.wr-ghost', '.wr-nogl'].map((s) => q(s))
    const gl = q<HTMLCanvasElement>('.wr-gl')
    const over = q<SVGSVGElement>('.wr-over')
    const tall = kit.tallWatch(root)
    /** 演員已經收掉:還沒到的計時、WebGL 回復都不再畫 */
    let dead = false
    const timers = new Set<number>()
    const later = (run: () => void, ms: number): number => {
      const id = window.setTimeout(() => {
        timers.delete(id)
        if (!dead) run()
      }, ms)
      timers.add(id)
      return id
    }
    /** 學員動手了:影片停下來(播放頁接 liveSurface.ts 的請求),示範才不會同時搬他的東西;按播放再繼續。
     *  data-live 只在請求時標:一直標著的話,播放頁會把整個手勢層讓開 */
    const pause = (): void => {
      delete root.dataset.held
      root.dataset.live = ''
      takeOver(root)
      delete root.dataset.live
    }

    let stage: Stage3d | null = null
    let frame: ActorFrame<State> | null = null
    let time = 0
    let latest: State | null = null
    /** 目前畫面上的視角(接著轉) */
    let camera: Camera | null = null
    let drag: Drag | null = null
    /** 開始拖的時候在第幾步、哪一格:途中被換掉就放棄這次拖曳 */
    let dragAt = ''
    const spotOf = (st: State): string => `${st.step}|${st.step === 2 ? st.cut : st.step === 4 ? st.pick : ''}`
    let dragUsed = false
    let last = ''
    const seen = new WeakMap<object, number>()
    let count = 0
    const idOf = (o: object): number => {
      let n = seen.get(o)
      if (!n) seen.set(o, (n = ++count))
      return n
    }

    const handles = (r: Ring): { key: 'inner' | 'outer' | 'amp'; x: number; y: number }[] => {
      const a = (180 / r.waves) * RAD
      const w = r.outer - r.amp
      return [
        { key: 'inner', x: 0, y: r.inner },
        { key: 'outer', x: r.outer, y: 0 },
        ...(r.edge === 'wave' ? [{ key: 'amp' as const, x: Math.sin(a) * w, y: -Math.cos(a) * w }] : []),
      ]
    }

    function render(fr: ActorFrame<State>, ms: number): void {
      frame = fr
      time = ms
      if (!fr.view) return
      let view: ActorView<State> = fr.view
      if (view.ev?.kind === 'hide') view = { state: view.prev, prev: view.prev, ev: null }
      const own = view.ev && KINDS.includes(view.ev.kind as Kind)
      const byHand = !!own && (view.ev!.step as Step).byHand === true
      view = tapped(view, !!own && !!plan(view.ev!.kind as Kind, view.ev!.step as Step))
      const { state: st, prev } = view
      const ev = own && !byHand ? view.ev : null
      const kind = ev?.kind as Kind | undefined
      const raw = ev ? kit.clamp(ev.p) : 1
      const p = kit.ease.inOutCubic(raw)
      latest = st
      if (drag && dragAt !== spotOf(st)) {
        drag = null
        dragUsed = true
      }

      const isTall = tall()
      root.classList.toggle('wr-tallscreen', isTall)
      root.dataset.step = String(st.step)
      root.dataset.busy = drag?.type ?? ''
      kit.setIf(tabs, 'html', tabsHtml(st, live))
      kit.setIf(tools, 'html', toolsHtml(st, live, isTall))
      kit.setIf(panel, 'html', panelHtml(st, live, isTall))

      const d = designNow(st, prev, kind, p)
      const home = drag?.type === 'orbit' ? cameraOf(st, drag.eye) : cameraOf(st)
      camera = kind === 'go' ? home : mixCamera(cameraOf(prev), home, p)
      const shot = shotOf(st, prev, d, camera, kind, raw, p, ev?.local ?? 0, ms, ev?.step as Step | undefined)

      // 畫布大小跟著畫面上的實際像素
      const box = board.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const [w, h] = [Math.min(2600, Math.round(box.width * dpr)), Math.min(2000, Math.round(box.height * dpr))]
      if (w < 2 || h < 2) return
      const key = `${w}x${h}|${idOf(d)}|${JSON.stringify(shot, (k, v: unknown) => (k === 'r' && v ? idOf(v as object) : k === 'piece' ? (v as Piece).id : v))}`
      if (key !== last) {
        if (gl.width !== w || gl.height !== h) Object.assign(gl, { width: w, height: h })
        let ok: boolean | null = false
        try {
          stage ??= createStage()
          ok = stage.draw(gl, shot, d, () => {
            if (dead) return
            last = ''
            redraw()
          })
        } catch (e) {
          console.warn('花圈的 3D 畫面畫不出來', e)
        }
        last = ok ? key : ''
        // null 是暫時遺失,會自己回來,不顯示訊息
        nogl.hidden = ok !== false
      }
      drawOver(st, d, shot)
      drawGhost()
    }

    /** 這一刻的設計:動畫中的中間值,加上手正在拉的 */
    function designNow(st: State, prev: State, kind: Kind | undefined, p: number): Design {
      let d = st.design
      const mold = (r: readonly number[]): Design => {
        const k = working(st)
        return k === 'leaf' ? { ...d, leaf: { ...d.leaf, r } } : { ...d, decos: { ...d.decos, [k]: { ...d.decos[k], r } } }
      }
      if (p < 1 && kind) {
        const a = prev.design
        if (kind === 'ring' || kind === 'undo' || kind === 'redo') {
          const n = (k: 'outer' | 'inner' | 'amp'): number => kit.lerp(a.ring[k], d.ring[k], p)
          // 圓邊 ↔ 波浪:波浪從 0 長出來
          const wave = a.ring.edge !== d.ring.edge ? { edge: 'wave' as const, amp: d.ring.edge === 'wave' ? d.ring.amp * p : a.ring.amp * (1 - p) } : { edge: d.ring.edge, amp: n('amp') }
          d = { ...d, ring: { ...d.ring, outer: n('outer'), inner: n('inner'), ...wave } }
        }
        if (['pinch', 'soften', 'remake', 'leaf', 'undo', 'redo'].includes(kind)) d = mold(mixShape(shapeOf(a, working(st)), shapeOf(d, working(st)), p))
      }
      if (drag?.type === 'ring' && st.step === 2 && Object.keys(drag.ring).length) d = apply(st, 'ring', { ring: drag.ring, byHand: true }).design
      else if (drag?.type === 'pinch' && (st.step === 3 || st.step === 4)) d = mold(pinchClay(shapeOf(d, working(st)), drag.deg, drag.by, st.finger))
      return d
    }

    function shotOf(st: State, prev: State, d: Design, cam: Camera, kind: Kind | undefined, raw: number, p: number, local: number, ms: number, step: Step | undefined): Shot {
      const wreath = st.step === 1 || st.step >= 5
      const moving = kind === 'boom' || kind === 'peek'
      const from = moving ? prev : st
      // t:0 合起來的成品、1 拆開;near:只看葉片
      const t = kit.lerp(Number(from.boom), Number(st.boom), p)
      const near = kit.lerp(Number(from.peek === 'leaves'), Number(st.peek === 'leaves'), p)
      const lift = {} as Record<Group, number>
      const fade = {} as Record<Group, number>
      for (const g of GROUPS) {
        lift[g] = t * (g === 'base' || g === 'top' ? kit.lerp(LIFT[g], NEAR[g], near) : LIFT[g])
        const dim = (s: State): number => (!s.peek || s.peek === layerOf(g) ? 1 : s.peek === 'leaves' ? 0 : 0.2)
        fade[g] = kit.lerp(dim(from), dim(st), p)
      }
      const hungFrom = kind === 'hang' ? Number(prev.hung) : Number(st.hung)
      const hung = kit.lerp(hungFrom, Number(st.hung), kit.ease.inOutCubic(kit.clamp(raw * 2.2)))
      const shot: Shot = {
        camera: cam,
        ring: wreath || st.step === 2 ? d.ring : null,
        cut: st.step === 2 ? cutOf(st, prev, d.ring, kind === 'cut' ? raw : 1) : null,
        poses: wreath ? posesOf(st, prev, d, kind, raw, p, t) : [],
        lift, fade,
        cord: st.step === 2 ? { part: CUTS.indexOf(st.cut) < 5 ? 0 : kind === 'cut' ? kit.clamp((raw - 0.06) / 0.6) : 1, tug: 0 } : wreath ? { part: 1, tug: kind === 'tug' && raw < 1 ? Math.abs(Math.sin(raw * Math.PI * 2)) : 0 } : null,
        clay: null,
        finger: null,
        hung: st.step === 6 ? hung : 0,
        // 掛上去之後晃幾下,慢慢停下來
        swing: kind === 'hang' && st.hung && raw > 0.4 ? 0.13 * Math.exp(-(raw - 0.4) * 5.5) * Math.sin(((local - 1280) / 1000) * 5.2) : 0,
        place: st.step === 6 ? st.place : null,
        // 點亮時一顆一顆亮、閃幾下,之後穩定亮著
        bulbs: st.step === 6 && st.lights ? Array.from({ length: 24 }, (_, i) => (kind === 'lights' ? kit.clamp((local - i * 45) / 160) * (0.65 + 0.35 * Math.sin(local / 210 + i * 1.9)) : 0.92)) : null,
        snow: st.step === 6 && st.place === 'night' && hung > 0 ? Math.round(ms / 40) * 40 : 0,
      }
      if (st.step === 3 || st.step === 4) {
        const what = working(st)
        const forming = kind === 'form' && p < 1
        const own = shapeOf(d, what)
        const r = what !== 'leaf' || kind === 'leaf' ? own : forming ? mixShape(formShape(prev.form, own).r, formShape(st.form, own).r, p) : formShape(st.form, own).r
        shot.clay = { what, form: st.form, from: forming ? prev.form : st.form, mix: forming ? p : 1, vein: st.form !== 'vein' ? 0 : forming ? raw : 1, r, tone: st.tint === 'color2' ? 1 : 0 }
        const deg = drag?.type === 'pinch' ? drag.deg : kind === 'pinch' && raw < 1 ? step?.pinch?.deg : undefined
        if (deg !== undefined) shot.finger = { deg, far: r[Math.round(slotOf(deg)) % N], wide: (step?.pinch?.finger ?? st.finger) === 'palm' }
      }
      return shot
    }

    /** 剪紙盤:翻面 → 扣上碗畫線 → 戳洞往外剪 → 沿線剪下、圓片掉下來、翻回正面 → 翻到背面打兩個洞 → 穿掛繩打結、翻回正面 */
    function cutOf(st: State, prev: State, ring: Ring, n: number): Shot['cut'] {
      const back = Math.PI
      const ease = kit.ease.inOutCubic
      const open = 0.16 + 0.16 * Math.abs(Math.sin(n * 40))
      const none = { hole: 0, drop: 0, line: 0, snip: 0, slit: 0, flip: back, bowl: null, punch: 0, tool: null, open }
      const [now, was] = [CUTS.indexOf(st.cut), CUTS.indexOf(prev.cut)]
      if (st.cut === 'flip') return { ...none, hole: n < 0.5 && was >= 3 ? ring.inner : 0, punch: n < 0.5 && was >= 4 ? 2 : 0, flip: back * ease(n) }
      if (st.cut === 'draw') return { ...none, line: kit.clamp((n - 0.18) / 0.62), bowl: n >= 1 ? null : n < 0.16 ? 1 - ease(n / 0.16) : ease(kit.clamp((n - 0.84) / 0.16)), tool: n > 0.16 && n < 0.84 ? 'pencil' : null }
      if (st.cut === 'poke') return { ...none, line: 1, slit: ring.inner * kit.clamp((n - 0.25) / 0.7), tool: n < 1 ? 'scissors' : null }
      if (now >= 4) {
        const hole = { ...none, hole: ring.inner }
        // 打完洞停在背面;從別的地方跳來的先翻到背面
        if (st.cut === 'punch') return { ...hole, flip: back * ease(kit.clamp(n / 0.24)), punch: 2 * kit.clamp((n - 0.3) / 0.64), tool: n > 0.28 && n < 0.96 ? 'punch' : null }
        return { ...hole, punch: 2, flip: n >= 1 ? 0 : back * (1 - ease(kit.clamp((n - 0.78) / 0.22))) }
      }
      if (n >= 1) return { ...none, hole: ring.inner, flip: 0 }
      const snip = kit.clamp(n / 0.62)
      const drop = kit.clamp((n - 0.62) / 0.2)
      const done = drop > 0
      return { ...none, line: done ? 0 : 1, slit: done ? 0 : ring.inner, snip: done ? 0 : snip, hole: done ? ring.inner : 0, drop, flip: back * (1 - ease(kit.clamp((n - 0.8) / 0.2))), tool: done ? null : 'scissors' }
    }

    /** 花圈上每個東西的位置;t 是拆開多少 */
    function posesOf(st: State, prev: State, d: Design, kind: Kind | undefined, raw: number, p: number, t: number): Pose[] {
      const pieces = st.step === 5 ? d.pieces : shownPieces(d)
      const old = new Map(prev.design.pieces.map((x) => [x.id, x]))
      const fresh = kind === 'put' || kind === 'arrange' ? pieces.filter((x) => !old.has(x.id)).map((x) => x.id) : []
      const fan = t > 0 ? fanOut(pieces) : null
      return pieces.map((x, i): Pose => {
        const o = p < 1 && (kind === 'carry' || kind === 'turn' || kind === 'undo' || kind === 'redo') ? old.get(x.id) : undefined
        let spot: { deg: number; depth: number } = x
        let rot = x.rot
        if (o) {
          const turn = ((((x.deg - o.deg) % 360) + 540) % 360) - 180
          spot = { deg: o.deg + turn * p, depth: kit.lerp(o.depth, x.depth, p) }
          rot = kit.lerp(o.rot, x.rot, p)
        }
        const held = drag && 'id' in drag && drag.id === x.id ? drag : null
        if (held?.type === 'carry') {
          spot = held
          if (x.kind === 'leaf') rot += held.deg - x.deg
        }
        if (held?.type === 'turn') rot += held.by
        const [px, py] = spotXY(d.ring, spot)
        const pose = { ...restPose(x, i, px, -py), rot }
        // 拿在手上:離開花圈一點
        if (held?.type === 'carry' && held.moved) pose.z += 50
        const n = fresh.indexOf(x.id)
        if (n >= 0 && raw < 1) {
          // 一片一片放上去:從手上落到圈上
          const start = fresh.length > 1 ? (n / fresh.length) * 0.82 : 0
          const k = kit.ease.outCubic(kit.clamp((raw - start) / (fresh.length > 1 ? 0.18 : 1)))
          pose.size = k === 0 ? 0 : kit.lerp(1.3, 1, k)
          pose.z += 260 * (1 - k)
        }
        const f = fan?.get(x.id)
        if (f) Object.assign(pose, { x: kit.lerp(pose.x, f.x, t), y: kit.lerp(pose.y, -f.y, t), z: kit.lerp(pose.z, 0, t), rot: kit.lerp(pose.rot, f.rot, t), size: pose.size * kit.lerp(1, f.scale, t), lean: kit.lerp(pose.lean, 0, t) })
        else if (t > 0) Object.assign(pose, { z: kit.lerp(pose.z, 0, t), lean: 0.55 * t })
        return pose
      })
    }

    // ---------- 疊在立體畫面上的標籤與把手 ----------
    function drawOver(st: State, d: Design, shot: Shot): void {
      const [w, h] = [board.clientWidth || 1, board.clientHeight || 1]
      if (over.dataset.size !== `${w}x${h}`) {
        over.dataset.size = `${w}x${h}`
        over.setAttribute('viewBox', `0 0 ${w} ${h}`)
      }
      const s = stage
      if (!s || !nogl.hidden) return void kit.setIf(over, 'html', '')
      const at = (x: number, y: number, z: number): [number, number] => {
        const [u, v] = s.project([x, y, z])
        return [Math.round(u * w * 10) / 10, Math.round(v * h * 10) / 10]
      }
      let html = ''
      if (st.step === 1 && shot.lift.bow > 0) {
        const show = kit.clamp((shot.lift.bow / LIFT.bow - 0.6) / 0.4)
        const right = s.right()
        const far = (z: number, r: number): [number, number] => at(right[0] * r, right[1] * r, z + right[2] * r)
        const n = (band: Band): number => shot.poses.filter((x) => bandOf(x.piece) === band).length
        const [a, b] = [at(0, 0, shot.lift.plate - 90), at(0, 0, shot.lift.bow + 90)]
        if (show > 0) html += `<path class="wr-axis" d="M${a}L${b}" opacity="${(show * 0.8).toFixed(2)}"/>`
        const rows = ([
          ['bow', 190, 4, '蝴蝶結', '最後才放'], ['deco', 400, 3, '黏土裝飾', `${n('deco')} 個`], ['top', 440, 2, '上層葉片', `淺綠 ${n('top')} 片`], ['base', 580, 2, '底層葉片', `深綠 ${n('base')} 片`], ['plate', d.ring.outer, 1, '紙盤底圈', '背面綁掛繩'],
        ] as const).map(([g, r, no, name, sub]) => ({ g, no, name, sub, p: far(shot.lift[g], r) }))
        // 蝴蝶結只有一個:直接指著它
        const bow = shot.poses.find((x) => x.piece.kind === 'bow')
        if (bow) rows[0].p = at(bow.x + 60, bow.y, shot.lift.bow + bow.z)
        // 工作台矮的時候(手機橫拿)標籤縮小、不寫第二行
        const low = h < 560
        const gap = low ? Math.min(84, (h - 40) / rows.length) : 84
        const dot = low ? Math.min(24, gap * 0.4) : 27
        const x = w - (low ? 190 : 236)
        // 標籤不互相壓到,也不跑出畫面:由上往下至少隔 gap
        let floor = low ? dot + 4 : 46
        const ys = rows.map((r) => (floor = Math.max(floor, Math.min(h - 40, r.p[1]))) && (floor += gap) - gap)
        for (let i = rows.length - 1, top = h - (low ? dot + 4 : 44); i >= 0; i--) top = (ys[i] = Math.min(ys[i], top)) - gap
        rows.forEach((r, i) => {
          const o = show * Math.min(1, shot.fade[r.g] * 1.4)
          if (o < 0.05) return
          const y = ys[i]
          html += `<g opacity="${o.toFixed(2)}"><path class="wr-lead" d="M${r.p}L${Math.max(r.p[0], x - 66)} ${y}H${x - dot - 5}"/><circle cx="${r.p[0]}" cy="${r.p[1]}" r="6" fill="#8a5a3b"/><circle cx="${x}" cy="${y}" r="${dot}" fill="#1f4535"/><text x="${x}" y="${y + 11}" text-anchor="middle" class="wr-no">${r.no}</text><text x="${x + dot + 11}" y="${y + (low ? 11 : 1)}" class="wr-name">${r.name}</text>${low ? '' : `<text x="${x + 40}" y="${y + 32}" class="wr-sub">${r.sub}</text>`}</g>`
        })
      }
      if (st.step === 2 && shot.cut?.hole && shot.cut.flip === 0) {
        const [cx, cy] = at(0, 0, 0)
        // 畫面上的洞裝不下字(會壓到下面的圓點):不寫在洞裡,看面板的數字
        if (at(0, -d.ring.inner, TOUCH_Z.ring)[1] - cy > 88 && at(d.ring.inner, 0, 0)[0] - cx > 84) html += `<text x="${cx}" y="${cy - 6}" text-anchor="middle" class="wr-name">圈寬</text><text x="${cx}" y="${cy + 34}" text-anchor="middle" class="wr-name">${ringWidth(d.ring).toFixed(1)} 公分</text>`
        html += handles(d.ring).map((k) => {
          const [x, y] = at(k.x, -k.y, TOUCH_Z.ring)
          const [x2, y2] = at(k.x * 1.1, -k.y * 1.1, TOUCH_Z.ring)
          return `<g data-n="handle:${k.key}" transform="translate(${x} ${y})"><circle r="33" fill="#1f4535" opacity=".22" cy="4"/><circle r="30" fill="#fff" stroke="#2f6b4f" stroke-width="5"/><path d="M-17 0H17M-17 0l8 -8M-17 0l8 8M17 0l-8 -8M17 0l-8 8" transform="rotate(${((Math.atan2(y2 - y, x2 - x) / Math.PI) * 180).toFixed(1)})" stroke="#2f6b4f" stroke-width="5" fill="none" stroke-linecap="round"/></g>`
        }).join('')
      }
      if (shot.clay && (shot.clay.what !== 'leaf' || shot.clay.form === 'tip' || shot.clay.form === 'vein')) {
        // 邊緣的小點:哪裡都可以拉
        for (let i = 0; i < N; i += 8) {
          const q = shot.clay.r[i] * CLAY
          const [x, y] = at(Math.cos(angleOf(i)) * q, -Math.sin(angleOf(i)) * q, TOUCH_Z.clay)
          html += `<circle cx="${x}" cy="${y}" r="10" fill="#fff" stroke="#1f4535" stroke-opacity=".6" stroke-width="3"/>`
        }
      }
      if (st.step === 5) {
        const [cx, cy] = at(0, 0, 0)
        if (!d.pieces.length) html += `<text x="${cx}" y="${cy - 10}" text-anchor="middle" class="wr-name">拖葉子過來</text><text x="${cx}" y="${cy + 28}" text-anchor="middle" class="wr-sub">從底部開始排</text>`
        const picked = drag?.type === 'glue' ? drag.ids : st.held === null ? [] : [st.held]
        for (const id of picked) {
          const pose = shot.poses.find((x) => x.piece.id === id)
          if (!pose) continue
          const R = ringOf(pose.piece)
          const pts = Array.from({ length: 28 }, (_, i) => at(pose.x + Math.sin((i / 28) * 2 * Math.PI) * R, pose.y + Math.cos((i / 28) * 2 * Math.PI) * R, pose.z)).join('L')
          html += `<path d="M${pts}Z" fill="none" stroke="#fff" stroke-width="8" opacity=".85"/><path d="M${pts}Z" fill="none" stroke="${drag?.type === 'glue' ? '#8a5a3b' : '#1f4535'}" stroke-width="4" stroke-dasharray="12 9"/>`
          if (drag?.type !== 'glue' && !pose.piece.glued) {
            const [x, y] = at(...knob(pose))
            html += `<g transform="translate(${x} ${y})"><circle r="30" fill="#fff" stroke="#c2413b" stroke-width="5"/><path d="M13 -7A15 15 0 1 0 14 8M15 -17V-5H3" fill="none" stroke="#c2413b" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>`
          }
        }
      }
      kit.setIf(over, 'html', html)
    }
    const ringOf = (p: Piece): number => pieceScale(p) * (p.kind === 'leaf' ? 370 : p.kind === 'berry' ? 450 : 350)
    /** 轉的把手:在東西朝上的那一頭 */
    const knob = (p: Pose): V3 => {
      const R = ringOf(p.piece) + 44
      return [p.x + Math.sin(p.rot * RAD) * R, p.y + Math.cos(p.rot * RAD) * R, p.z]
    }

    /** 從材料盒拖出來、還在手上的:用按鈕上的小圖跟著手指 */
    function drawGhost(): void {
      const on = drag?.type === 'tray' && drag.moved ? drag : null
      ghost.hidden = !on
      if (!on) return
      kit.setIf(ghost, 'html', root.querySelector(`[data-t="put:${on.kind}"] svg`)?.outerHTML ?? '')
      const box = root.getBoundingClientRect()
      const z = (root.offsetWidth || 1) / (box.width || 1)
      ghost.style.transform = `translate(${((on.x - box.left) * z).toFixed(1)}px, ${((on.y - box.top) * z).toFixed(1)}px) translate(-50%, -50%)`
    }

    // ---------- 用手操作 ----------
    const redraw = (): void => {
      if (frame) render(frame, time)
    }
    /** 送出動作:走和按鈕一樣的點擊流程 */
    const emit = (...steps: Step[]): void => {
      pause()
      send.dataset.t = `do:${JSON.stringify(steps.map((s) => ({ ...s, byHand: true })))}`
      send.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      delete send.dataset.t
      // 畫面先停在手放開的樣子,等舞台演這一步;沒被接受的話回到原樣
      later(redraw, 120)
    }
    type Spot = { clientX: number; clientY: number }
    /** 螢幕位置 → 畫面比例;k 是螢幕像素換一個工作台單位 */
    const uv = (e: Spot): { u: number; v: number; k: number } => {
      const b = gl.getBoundingClientRect()
      return { u: (e.clientX - b.left) / (b.width || 1), v: (e.clientY - b.top) / (b.height || 1), k: Math.min(b.width, b.height) / (2 * (camera?.reach ?? 600)) || 1 }
    }
    /** 手指指到的桌面座標(x 往右、y 往下,和 model 一樣) */
    const touch = (e: Spot, z: number): { x: number; y: number } | null => {
      const { u, v } = uv(e)
      const p = stage?.onPlane(u, v, z)
      return p ? { x: p[0], y: -p[1] } : null
    }
    const stop = new AbortController()
    if (live) {
      const fingers = new Map<number, { x: number; y: number }>()
      let main = -1
      const { signal } = stop
      const orbit = (x: number, y: number, span = 0): Drag => {
        const st = latest!
        const eye = st.eye ?? homeEye(st)
        return { type: 'orbit', eye, from: eye, x0: x, y0: y, span, moved: span > 0 }
      }
      /** 手指按到什麼可以拖的;沒按到東西就是轉視角 */
      const grab = (e: Spot & { target: EventTarget | null }): Drag | null => {
        const st = latest
        if (!st) return null
        const tray = e.target instanceof Element ? e.target.closest<HTMLElement>('.wr-tray') : null
        if (tray) return { type: 'tray', kind: tray.dataset.t!.slice(4) as ItemKind, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moved: false }
        if (!(e.target instanceof Node) || !board.contains(e.target)) return null
        const spin = orbit(e.clientX, e.clientY)
        const { u, v, k } = uv(e)
        // 手指至少碰得到螢幕上 26 像素
        const reach = 26 / k
        if (st.step === 2 && (st.cut === 'cut' || st.cut === 'tie')) {
          const at = touch(e, TOUCH_Z.ring)
          if (!at) return spin
          const near = handles(st.design.ring).map((h) => ({ h, gap: Math.hypot(h.x - at.x, h.y - at.y) })).sort((a, b) => a.gap - b.gap)[0]
          return near.gap <= Math.max(55, reach) ? { type: 'ring', key: near.h.key, ring: {} } : spin
        }
        if (st.step === 3 || st.step === 4) {
          const at = touch(e, TOUCH_Z.clay)
          const what = working(st)
          if (!at || (what === 'leaf' && st.form !== 'tip' && st.form !== 'vein')) return spin
          const r = shapeOf(st.design, what)
          // 按在邊緣附近是拉黏土;按正中間或外面是轉視角
          if (!inside(r, at.x, at.y, CLAY, 0, Math.max(56, reach)) || inside(r, at.x, at.y, CLAY * 0.42)) return spin
          return { type: 'pinch', deg: Math.atan2(at.x, -at.y) / RAD, from: Math.hypot(at.x, at.y), by: 0 }
        }
        if (st.step === 5) {
          const at = touch(e, TOUCH_Z.piece)
          if (!at) return spin
          const d = st.design
          const sel = d.pieces.find((x) => x.id === st.held)
          if (sel && !sel.glued && !st.brush) {
            const [px, py] = spotXY(d.ring, sel)
            const [kx, ky] = knob({ ...restPose(sel, 0, px, -py), rot: sel.rot })
            if (Math.hypot(at.x - kx, at.y + ky) < Math.max(44, reach)) return { type: 'turn', id: sel.id, from: Math.atan2(at.x - px, py - at.y) / RAD, by: 0 }
          }
          const id = stage?.hit(u, v)?.id
          const p = d.pieces.find((x) => x.id === id) ?? pieceAt(d, at.x, at.y, reach * 0.4)
          if (st.brush) return { type: 'glue', ids: p && !p.glued ? [p.id] : [] }
          if (!p) return spin
          const [px, py] = spotXY(d.ring, p)
          return { type: 'carry', id: p.id, dx: px - at.x, dy: py - at.y, deg: p.deg, depth: p.depth, moved: false }
        }
        return spin
      }
      const pair = (): { x: number; y: number; span: number } => {
        const [a, b] = [...fingers.values()]
        return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, span: Math.hypot(a.x - b.x, a.y - b.y) }
      }
      const move = (e: PointerEvent): void => {
        const st = latest
        if (!fingers.has(e.pointerId)) return
        fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
        if (!drag || !st) return
        if (drag.type === 'orbit') {
          const two = fingers.size === 2 && drag.span > 0 ? pair() : null
          const [x, y] = two ? [two.x, two.y] : [e.clientX, e.clientY]
          if (!drag.moved && Math.hypot(x - drag.x0, y - drag.y0) < 6) return
          if (!drag.moved) pause()
          drag.moved = true
          const turn = 260 / (gl.getBoundingClientRect().width || 1)
          drag.eye = fitEye(st, { yaw: drag.from.yaw - (x - drag.x0) * turn, tilt: drag.from.tilt + (st.step === 6 ? 1 : -1) * (y - drag.y0) * turn, zoom: drag.from.zoom * (two ? two.span / drag.span : 1) })
          return redraw()
        }
        if (e.pointerId !== main) return
        if (drag.type === 'tray') {
          drag.x = e.clientX
          drag.y = e.clientY
          if (Math.hypot(drag.x - drag.x0, drag.y - drag.y0) > 8 && !drag.moved) {
            drag.moved = true
            pause()
          }
          return redraw()
        }
        const at = touch(e, drag.type === 'ring' ? TOUCH_Z.ring : drag.type === 'pinch' ? TOUCH_Z.clay : TOUCH_Z.piece)
        if (!at) return
        if (drag.type === 'ring') drag.ring = drag.key === 'amp' ? { amp: st.design.ring.outer - Math.hypot(at.x, at.y) } : { [drag.key]: Math.max(0, drag.key === 'inner' ? at.y : at.x) }
        else if (drag.type === 'pinch') {
          // 只看往外、往內的距離
          const a = drag.deg * RAD
          drag.by = kit.clamp((at.x * Math.sin(a) - at.y * Math.cos(a) - drag.from) / CLAY, -260, 260)
        } else if (drag.type === 'glue') {
          const { u, v } = uv(e)
          const id = stage?.hit(u, v)?.id
          const p = st.design.pieces.find((x) => x.id === id)
          if (p && !p.glued && !drag.ids.includes(p.id)) drag.ids.push(p.id)
        } else {
          const { id } = drag
          const p = st.design.pieces.find((x) => x.id === id)
          if (!p || p.glued) return
          const [px, py] = spotXY(st.design.ring, p)
          if (drag.type === 'turn') drag.by = ((((Math.atan2(at.x - px, py - at.y) / RAD - drag.from) % 360) + 540) % 360) - 180
          else {
            const to = spotAt(st.design.ring, at.x + drag.dx, at.y + drag.dy)
            const [bx, by] = spotXY(st.design.ring, to)
            if (!drag.moved && Math.hypot(px - bx, py - by) < 12) return
            Object.assign(drag, to, { moved: true })
          }
        }
        redraw()
      }
      const drop = (e: PointerEvent, cancel: boolean): void => {
        if (!fingers.delete(e.pointerId)) return
        const it = drag
        const st = latest
        if (!it || (it.type !== 'orbit' && e.pointerId !== main)) return
        drag = null
        dragUsed = it.type === 'tray' || it.type === 'orbit' ? it.moved : true
        if (cancel || !st) return redraw()
        if (it.type === 'orbit') {
          if (it.moved) return emit({ look: it.eye })
          // 沒有拖:點一下。拆開時點哪一層就看哪一層;組裝時點空白處放下手上的
          if (st.step === 1 && st.boom) {
            const { u, v } = uv(e)
            const hit = stage?.hit(u, v)
            if (hit) return emit({ peek: st.peek === layerOf(hit.group) ? false : layerOf(hit.group) })
          }
          if (st.step === 5 && st.held !== null) return emit({ hold: false })
        } else if (it.type === 'ring') {
          if (Object.keys(it.ring).length) return emit({ ring: it.ring })
        } else if (it.type === 'pinch') {
          if (Math.abs(it.by) > 3) return emit({ pinch: { deg: Math.round(it.deg * 10) / 10, by: Math.round(it.by), finger: st.finger } })
        } else if (it.type === 'glue') {
          if (it.ids.length) return emit({ glue: it.ids })
        } else if (it.type === 'turn') {
          if (Math.abs(it.by) > 1) return emit({ turn: Math.round(it.by) })
        } else if (it.type === 'carry') {
          const steps: Step[] = [...(st.held !== it.id ? [{ hold: it.id }] : []), ...(it.moved ? [{ carry: { deg: it.deg, depth: it.depth } }] : [])]
          if (steps.length) return emit(...steps)
        } else if (it.moved) {
          const at = touch(e, TOUCH_Z.piece)
          const far = at ? Math.hypot(at.x, at.y) : Infinity
          // 放到圈附近才算;丟在外面就收回盒子
          if (at && far > st.design.ring.inner * 0.4 && far < st.design.ring.outer + 130) return emit({ put: it.kind, spot: spotAt(st.design.ring, at.x, at.y) })
        }
        redraw()
      }
      root.addEventListener('pointerdown', (e) => {
        if (e.button > 0 || fingers.size >= 2) return
        const onBoard = e.target instanceof Node && board.contains(e.target)
        if (fingers.size === 1) {
          // 第二根手指放下來:改成轉視角、縮放
          if (!onBoard || !latest) return
          fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
          const two = pair()
          pause()
          drag = orbit(two.x, two.y, Math.max(1, two.span))
          dragAt = spotOf(latest)
          return redraw()
        }
        dragUsed = false
        const next = grab(e)
        if (!next || !latest) return
        drag = next
        dragAt = spotOf(latest)
        // 抓到作品就先停下影片;轉視角、拿材料等真的動了才停
        if (next.type !== 'tray' && next.type !== 'orbit') pause()
        main = e.pointerId
        fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
        if (next.type !== 'tray' && next.type !== 'orbit') redraw()
      }, { signal })
      // 拖完放開會跟著來一個 click:不是要按按鈕
      for (const el of [board, panel, tools]) el.addEventListener('click', (e) => {
        if (dragUsed) {
          e.stopPropagation()
          e.preventDefault()
        }
        dragUsed = false
      }, { signal, capture: true })
      // 按按鈕(鍵盤也算):做得到的才停下影片
      root.addEventListener('click', (e) => {
        const btn = e.target instanceof Element ? e.target.closest('.wr-btn') : null
        if (btn && btn.getAttribute('aria-disabled') !== 'true') pause()
      }, { signal, capture: true })
      board.addEventListener('dblclick', () => {
        if (latest?.eye) emit({ look: false })
      }, { signal })
      let wheel = 0
      board.addEventListener('wheel', (e) => {
        const st = latest
        if (!st) return
        e.preventDefault()
        if (drag && drag.type !== 'orbit') return
        if (!drag) pause()
        const eye = drag?.eye ?? st.eye ?? homeEye(st)
        dragAt = spotOf(st)
        drag = { type: 'orbit', eye: fitEye(st, { ...eye, zoom: eye.zoom * Math.exp(-e.deltaY / 900) }), from: eye, x0: 0, y0: 0, span: 0, moved: true }
        redraw()
        // 滾輪停下來才算一次
        window.clearTimeout(wheel)
        timers.delete(wheel)
        wheel = later(() => {
          if (drag?.type !== 'orbit' || fingers.size) return
          const { eye: done } = drag
          drag = null
          emit({ look: done })
        }, 180)
      }, { signal, passive: false })
      window.addEventListener('pointermove', move, { signal })
      window.addEventListener('pointerup', (e) => drop(e, false), { signal })
      window.addEventListener('pointercancel', (e) => drop(e, true), { signal })
    }

    // 乾淨舞台(flat):整個演員照設計寬度排,在安全區裡等比例縮小;大小走 CSS 變數(actor.css 的 [data-wr-flat])。
    // 橫的 1920 寬、直的 860 寬;手機橫拿(安全區很矮)改用三欄的矮版面(.wr-short)。手機上縮小的倍率有下限,按鈕才不會小於 44 像素
    const fit = (): void => {
      const safe = root.closest<HTMLElement>('[data-fs-safe]')
      if (!safe) return
      const { width: w, height: h } = safe.getBoundingClientRect()
      if (w <= 0 || h <= 0) return
      const upright = h > w * 1.1
      const short = !upright && h < 420
      const z = Math.min(1, upright ? Math.max(w / 860, 0.462) : short ? Math.max(w / 1500, 0.526) : w / 1920)
      root.dataset.wrFlat = '1'
      root.classList.toggle('wr-short', short)
      root.style.scale = z.toFixed(4)
      root.style.setProperty('--wr-w', `${(w / z).toFixed(1)}px`)
      root.style.setProperty('--wr-h', `${(h / z).toFixed(1)}px`)
    }
    // 工作台大小變了要重畫(立體畫面的畫布不會自己跟著變)
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => {
      if (!root.isConnected) return ro?.disconnect()
      fit()
      redraw()
    }) : null
    const raf = requestAnimationFrame(() => {
      fit()
      ro?.observe(board)
      const safe = root.closest('[data-fs-safe]')
      if (safe) ro?.observe(safe)
      const host = dockHost(root)
      if (host) ro?.observe(host)
    })

    return {
      render,
      target: (name) => {
        if (name === 'window') return root
        for (const el of root.querySelectorAll<HTMLElement>('[data-t],[data-n]')) if (el.dataset.t === name || el.dataset.n === name) return el
        return null
      },
      press: (name) => (latest ? pressSteps(latest, name) : null),
      destroy: () => {
        dead = true
        for (const id of timers) window.clearTimeout(id)
        timers.clear()
        stop.abort()
        ro?.disconnect()
        cancelAnimationFrame(raf)
        stage?.destroy()
      },
    }
  },
})
