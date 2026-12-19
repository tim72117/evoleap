// 演員 skill-agent:AI 怎麼用技能文件。AI 在畫面中間,技能文件(每份一個圖示)繞著它轉;
// 開始時 AI 把每份文件的開頭(名稱與說明)用「切開」的動畫收進身體;接到任務後頭上冒出思考泡泡,
// 想到對應的技能圖示,就把那一份文件整份取來吸收;最後做完事,交出成果。扁平資訊圖風格(米色底、彩色圓章圖示)。
//
// props:
//   docs   技能文件:[{ id, label, icon, color?, tag? }];icon:list、user、search、file、doc、book、check、bolt、flag、box、megaphone、brush、chart、coin
//   task   任務文字(寫在左上角的任務卡)
//   result 成果卡:{ label, icon? }(最後交出的東西,預設「完成」)
//
// 動作(依序):
//   { "load": true }          AI 一份一份走過去,把每份文件的開頭切下來吸收,再走回中間
//   { "task": true }          任務卡出現,AI 抬頭
//   { "think": "<文件代號>" } 頭上冒出思考泡泡,想到那份技能的圖示
//   { "read": "<文件代號>" }  走到那一份旁邊,整份取來吸收,再走回中間(代號要和 think 一樣)
//   { "done": true }          做完,交出成果,文件放回原位
//   { "reset": true }         全部回到一開始
//   { "run": { "pick": "<文件代號>", "task"?: "任務文字", "result"?: { "label", "icon"? } } }
//                             一次演完整個週期:任務卡 → 思考 → 取整份 → 完成(各段長度同 task、think、read、done,合計 9600ms;
//                             寫了 ms 就照比例縮放)。task、result 會蓋過 props 的任務卡與成果卡文字(之後的 task/done 也沿用);
//                             還沒 load 也可以演(文件開頭直接當作已收過),做完之後可以再 run 另一個任務(從任務卡重演)。
//                             時間只由這個動作的開始時間與動作內的毫秒決定(runPhase)。給 ai-float 的提示詞結果用:
//                             { "tool": { "cycle": { "run": { … } } } }
//
// 目標(腳本裡寫成「演員代號:目標」):window、ai、doc:<代號>、bubble
import { kit } from '../../kit'
import { defineActor, type CommonStepFields } from '../../types'
import { drawBuddy, type BuddyMood } from './buddy'
import { drawBubble, drawCard, PROP_ICONS, type PropIcon } from './props3d'
import { FLOAT, floatOf } from './float'
import { STEP, WALK_SPEED, faceToward, legTo, pathLen, sampleTrip, type Leg, type Pt } from './walk'
import './actor.css'

type Kind = 'load' | 'task' | 'think' | 'read' | 'done' | 'reset' | 'run'
type Result = { label: string; icon?: string }
type Run = { pick: string; task?: string; result?: Result }
type Step = CommonStepFields & { load?: boolean; task?: boolean; think?: string; read?: string; done?: boolean; reset?: boolean; run?: Run }
interface DocDef {
  id: string
  label: string
  icon: string
  color?: string
  /** 斜貼在文件上的短標籤(預設取名稱前兩個字) */
  tag?: string
}
interface Props {
  docs?: DocDef[]
  task?: string
  result?: { label: string; icon?: string }
}
interface State {
  ids: string[]
  phase: number
  pick: string | null
  /** run 帶進來的任務文字與成果卡(沒有就用 props 的) */
  task?: string
  result?: Result
}
const KINDS: readonly Kind[] = ['load', 'task', 'think', 'read', 'done', 'reset', 'run']
const PALETTE = ['#e9a23b', '#e4694f', '#4f9aa0', '#5a7fb0', '#7fb08f', '#a56fb5']
const GLYPHS: Record<string, string> = {
  list: 'M5 6h14M5 12h14M5 18h9',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-5-5',
  file: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
  doc: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h4',
  book: 'M5 4h10a3 3 0 013 3v13H8a3 3 0 01-3-3zM8 8h6',
  check: 'M5 12.5l5 5L19 7',
  bolt: 'M13 3L5 14h6l-1 7 8-11h-6z',
  flag: 'M6 21V4M6 5h12l-2 4 2 4H6',
  box: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8',
  megaphone: 'M3 11v3a1 1 0 001 1h2l7 4V6L6 10H4a1 1 0 00-1 1zM16 8.5a4.5 4.5 0 010 7M19 5.5a9 9 0 010 13',
  brush: 'M4 20l4-1 11-11-3-3L5 16zM14 7l3 3',
  chart: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6',
  coin: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v10M9.5 9.5C9.5 8.5 10.5 8 12 8s2.5.7 2.5 1.8-1 1.4-2.5 1.7-2.5.7-2.5 1.8S10.5 16 12 16s2.5-.6 2.5-1.5',
}
const W = 1000
const H = 600
const AI = { x: 500, y: 330 }
/** 3D 角色的畫布:以 AI 為中心的正方形(viewBox 單位),含光暈的留邊 */
const BUDDY = 316
/** 3D 道具畫布框(viewBox 單位):泡泡、任務卡(寬含厚度與陰影)、成果卡 */
const BUB = { w: 240, h: 200 }
const TASKC = { w: 400, h: 215 }
const RESC = { w: 220, h: 214 }
const DUR: Record<Kind, number> = { load: 7200, task: 1400, think: 2200, read: 3800, done: 2200, reset: 400, run: 9600 }
/** run 依序演的四段 */
const RUN_PARTS = ['task', 'think', 'read', 'done'] as const
type RunPart = (typeof RUN_PARTS)[number]
const PHASE_OF: Record<RunPart, number> = { task: 2, think: 3, read: 4, done: 5 }

/**
 * run 演到動作內第 local 毫秒(整段 dur)時,等於哪一段的第幾毫秒:各段照 DUR 的比例分配。
 * 回傳那一段的種類、它對應的 phase、段內已過的毫秒與那一段的長度(純函式,只看這兩個數字)
 */
export function runPhase(local: number, dur: number): { kind: RunPart; phase: number; local: number; dur: number } {
  const k = dur / RUN_PARTS.reduce((n, p) => n + DUR[p], 0)
  let start = 0
  for (const kind of RUN_PARTS) {
    const len = DUR[kind] * k
    if (local < start + len || kind === 'done') return { kind, phase: PHASE_OF[kind], local: Math.min(len, Math.max(0, local - start)), dur: len }
    start += len
  }
  throw new Error('unreachable')
}
/** 文件軌道(橢圓)與每秒轉多少(弧度/毫秒) */
const ORBIT = { rx: 270, ry: 190, spin: 0.00032 }
/** 角色走到文件旁邊時,離文件中心多遠(往中間退這麼多);文件在下方時多留一點,腳才不會踩到文件 */
const STAND = { gap: 160, below: 16 }
/** load 的時間分配(占整段的比例):最後留 back 走回中間;其餘平分給每份文件,每份裡 walk 是走過去、fly 是開頭飛進來、cut 是到站前切開 */
const LOAD = { back: 0.14, walk: 0.6, fly: 0.27, cut: 0.3 }
/** read 的時間分配(占整段的比例):arrive 到站、fly 整份飛進來到這裡結束、leave 起步走回中間 */
const READ = { arrive: 0.28, fly: 0.55, leave: 0.68 }
/** 起步、停下、轉向都用這麼長的時間漸變(毫秒) */
const EASE_MS = 210
const clamp = (v: number): number => Math.min(1, Math.max(0, v))
const seg = (p: number, a: number, b: number): number => clamp((p - a) / (b - a))
const colorOf = (d: DocDef, i: number): string => d.color ?? PALETTE[i % PALETTE.length]
const glyph = (name: string, color: string, size: number, x: number, y: number): string =>
  `<g transform="translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${GLYPHS[name]}"/></g>`

export default defineActor<Kind, Step, Props, State, string>({
  name: 'skill-agent',
  kinds: KINDS,

  init(props) {
    const docs = props.docs ?? []
    if (docs.length < 2) throw new Error('skill-agent props.docs 至少要兩份文件')
    const ids = new Set<string>()
    for (const d of docs) {
      if (!d.id || ids.has(d.id)) throw new Error(`skill-agent 文件代號重複或沒寫:「${d.id}」`)
      ids.add(d.id)
      if (!GLYPHS[d.icon]) throw new Error(`skill-agent 沒有圖示「${d.icon}」(有:${Object.keys(GLYPHS).join('、')})`)
    }
    return { ids: docs.map((d) => d.id), phase: 0, pick: null }
  },

  apply(st, kind, step) {
    const pickOf = (v: unknown): string => {
      if (typeof v !== 'string' || !st.ids.includes(v)) throw new Error(`skill-agent 沒有文件「${String(v)}」(有:${st.ids.join('、')})`)
      return v
    }
    switch (kind) {
      case 'reset':
        return { ids: st.ids, phase: 0, pick: null }
      case 'run': {
        const r = step.run
        if (!r || typeof r !== 'object') throw new Error('run:要寫 { pick, task?, result? }')
        if (r.task !== undefined && typeof r.task !== 'string') throw new Error('run.task 要是文字')
        if (r.result !== undefined && (typeof r.result !== 'object' || !r.result || typeof r.result.label !== 'string')) throw new Error('run.result 要寫 { label, icon? }')
        return { ...st, phase: 5, pick: pickOf(r.pick), task: r.task ?? st.task, result: r.result ?? st.result }
      }
      case 'load':
        return { ...st, phase: 1 }
      case 'task':
        if (st.phase < 1) throw new Error('task:要先 load')
        return { ...st, phase: 2 }
      case 'think':
        if (st.phase < 2) throw new Error('think:要先 task')
        return { ...st, phase: 3, pick: pickOf(step.think) }
      case 'read':
        if (st.phase < 3) throw new Error('read:要先 think')
        if (pickOf(step.read) !== st.pick) throw new Error(`read:要讀的是 think 想到的「${st.pick}」`)
        return { ...st, phase: 4 }
      default:
        if (st.phase < 4) throw new Error('done:要先 read')
        return { ...st, phase: 5 }
    }
  },

  duration(kind) {
    return DUR[kind]
  },

  mount(root, props) {
    const docs = props.docs ?? []
    const n = docs.length
    root.classList.add('A-skill-agent')
    const INK = '#2b3a67'
    const mix = (hex: string, k: number): string => {
      const n = parseInt(hex.slice(1), 16)
      const f = (v: number): number => Math.round(v + (255 - v) * k)
      return `rgb(${f(n >> 16)} ${f((n >> 8) & 255)} ${f(n & 255)})`
    }
    const defs = ''
    // 立體圖示風格:粗深藍描邊、淺色紙面、斜貼的彩色標籤、側面厚度(往右下偏移的深色一層)、腳下一圈淡影
    const docHtml = docs
      .map((d, i) => {
        const c = colorOf(d, i)
        const light = mix(c, 0.72)
        const side = mix(c, 0.35)
        const tag = d.tag ?? [...d.label].slice(0, 2).join('')
        const whole = 'M-56 -56Q-56 -72 -40 -72H22L56 -38V56Q56 72 40 72H-40Q-56 72 -56 56Z'
        const lines = [0, 1]
          .map((k) => `<rect x="-38" y="${42 + k * 17}" width="${[52, 36][k]}" height="10" rx="5" fill="#fff" stroke="${INK}" stroke-width="3"/>`)
          .join('')
        return (
          `<g class="sa-doc" data-id="${kit.esc(d.id)}">` +
          `<ellipse class="sa-shadow" cx="8" cy="86" rx="60" ry="11" fill="${INK}" fill-opacity="0.16"/>` +
          `<path d="${whole}" transform="translate(11 11)" fill="${side}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>` +
          `<g class="sa-rest"><path class="sa-card" d="M-56 -26H56V56Q56 72 40 72H-40Q-56 72 -56 56Z" fill="${light}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>${lines}` +
          `${glyph(d.icon, INK, 34, 34, 52).replace('stroke-width="2"', 'stroke-width="3"')}` +
          `<g transform="translate(-14 4) rotate(-8)"><rect x="-44" y="-18" width="88" height="36" rx="8" fill="${c}" stroke="${INK}" stroke-width="4.5"/><text class="sa-tag" y="9">${kit.esc(tag)}</text></g></g>` +
          `<g class="sa-head"><path d="M-56 -56Q-56 -72 -40 -72H22L56 -38V-26H-56Z" fill="${light}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>` +
          `<path d="M22 -72V-48Q22 -38 32 -38H56Z" fill="#fff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>` +
          `</g>` +
          `<line class="sa-cut" x1="-66" y1="-26" x2="66" y2="-26" stroke="${INK}" stroke-width="3" stroke-dasharray="6 6" stroke-linecap="round"/>` +
          `<text class="sa-lb" y="108">${kit.esc(d.label)}</text></g>`
        )
      })
      .join('')
    const res0 = props.result ?? { label: '完成', icon: 'check' }
    const resInner = (r: Result): string =>
      `<rect x="-80" y="-60" width="160" height="120" rx="20" fill="#fffdf8" stroke="#7fb08f" stroke-width="3"/><circle cy="-8" r="30" fill="#7fb08f" fill-opacity="0.2" stroke="#7fb08f" stroke-width="3"/>${glyph(r.icon && GLYPHS[r.icon] ? r.icon : 'check', '#4d8a62', 34, 0, -8)}<text class="sa-lb" y="44">${kit.esc(r.label)}</text>`
    // 3D 道具畫布:以 viewBox 單位的寬高定大小,位置由 render 用 transform 設(百分比 = 自身大小)
    const pbox = (c: { w: number; h: number }): string => `left:0;top:0;width:${(c.w / W) * 100}%;height:${(c.h / H) * 100}%`
    const box = `left:${((AI.x - BUDDY / 2) / W) * 100}%;top:${((AI.y - BUDDY / 2) / H) * 100}%;width:${(BUDDY / W) * 100}%;height:${(BUDDY / H) * 100}%`
    // 由下到上三層:文件與軌道(SVG)→ 3D 角色(canvas)→ 泡泡、任務卡、成果卡(SVG)。.sa-fit 是照 viewBox 比例置中的框,三層都對齊它
    root.innerHTML = `<div class="sa-board"><div class="sa-fit"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>${defs}</defs><g class="sa-docs">${docHtml}</g>
      <g class="sa-ai"><circle class="sa-glow" r="110" fill="#e9a23b" opacity="0"/><ellipse cx="-30" cy="92" rx="20" ry="13" fill="#aac6e6"/><ellipse cx="30" cy="92" rx="20" ry="13" fill="#aac6e6"/><circle class="sa-body" r="78" fill="#dbe7f5"/><circle r="78" fill="none" stroke="#b7cdea" stroke-width="3"/>
        <rect x="-2" y="-100" width="4" height="24" rx="2" fill="#9db9de"/><path d="M0 -118l4.1 8.4 9.2 1.3-6.7 6.5 1.6 9.2L0 -97l-8.2 4.4 1.6-9.2-6.7-6.5 9.2-1.3z" fill="#8fd3ff"/>
        <ellipse cx="-44" cy="12" rx="14" ry="8" fill="#78aaf2" opacity="0.35"/><ellipse cx="44" cy="12" rx="14" ry="8" fill="#78aaf2" opacity="0.35"/>
        <g class="sa-eyes"><circle class="sa-pupil" cx="-29" cy="-4" r="8.5" fill="#2f7fe8"/><circle class="sa-pupil" cx="29" cy="-4" r="8.5" fill="#2f7fe8"/><circle class="sa-pupil" cx="-31" cy="-7" r="2.6" fill="#fff"/><circle class="sa-pupil" cx="27" cy="-7" r="2.6" fill="#fff"/></g>
        <path class="sa-mouth" d="M-22 28q22 14 44 0" fill="none" stroke="#2f66c8" stroke-width="8" stroke-linecap="round" transform="translate(0 -4) scale(0.45)"/></g>
    </svg><canvas class="sa-buddy" style="${box}" aria-hidden="true"></canvas><canvas class="sa-p3 sa-p3-bubble" style="${pbox(BUB)}" aria-hidden="true"></canvas><canvas class="sa-p3 sa-p3-task" style="${pbox(TASKC)}" aria-hidden="true"></canvas><canvas class="sa-p3 sa-p3-result" style="${pbox(RESC)}" aria-hidden="true"></canvas><svg class="sa-top" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <g class="sa-bubble"><circle class="sa-b2" r="9" fill="#fff" stroke="#c9bfa9" stroke-width="3"/><circle class="sa-b1" r="14" fill="#fff" stroke="#c9bfa9" stroke-width="3"/>
        <ellipse class="sa-bb" rx="70" ry="56" fill="#fff" stroke="#c9bfa9" stroke-width="3"/><g class="sa-dots"><circle cx="-24" r="7" fill="#b9ad96"/><circle r="7" fill="#b9ad96"/><circle cx="24" r="7" fill="#b9ad96"/></g><g class="sa-bicon"></g></g>
      <g class="sa-task"><rect x="0" y="0" width="372" height="104" rx="22" fill="#fffdf8" stroke="#e4694f" stroke-width="3"/><circle cx="46" cy="52" r="24" fill="#e4694f" fill-opacity="0.18" stroke="#e4694f" stroke-width="3"/>${glyph('user', '#e4694f', 28, 46, 52)}
        <text class="sa-tk-h" x="86" y="40">你的任務</text><text class="sa-tk" x="86" y="72">${kit.esc(props.task ?? '')}</text></g>
      <g class="sa-result">${resInner(res0)}</g>
    </svg></div></div>`
    const $ = <E extends Element>(sel: string): E => root.querySelector(sel) as unknown as E
    const docEls = [...root.querySelectorAll<SVGGElement>('.sa-doc')]
    const ai = $<SVGGElement>('.sa-ai')
    const buddy = $<HTMLCanvasElement>('.sa-buddy')
    let buddyOn = false
    const bubC = $<HTMLCanvasElement>('.sa-p3-bubble')
    const taskC = $<HTMLCanvasElement>('.sa-p3-task')
    const resC = $<HTMLCanvasElement>('.sa-p3-result')
    /** 3D 道具:是否畫成功(失敗就退回 SVG 版)與上一格的參數 key(沒變就不重畫) */
    const p3 = { bub: false, task: false, res: false, bubKey: '', taskKey: '', resKey: '' }
    /** 畫布像素大小跟著顯示大小(最多 2 倍),大小變了就清掉 key */
    const sizeOf = (cv: HTMLCanvasElement, c: { w: number; h: number }): boolean => {
      const w = Math.round(Math.min(1200, cv.clientWidth * Math.min(2, window.devicePixelRatio || 1)))
      const h = Math.round((w * c.h) / c.w)
      if (w <= 0) return false
      if (cv.width !== w || cv.height !== h) {
        cv.width = w
        cv.height = h
        return true
      }
      return false
    }
    /** 用 3D 版取代 SVG 版:成功就藏 SVG、顯示畫布;失敗反過來 */
    const swap = (ok: boolean, cv: HTMLCanvasElement, svg: Element): void => {
      cv.style.visibility = ok ? 'visible' : 'hidden'
      ;(svg as unknown as HTMLElement).style.display = ok ? 'none' : ''
    }
    const asIcon = (n: string | undefined, fallback: PropIcon): PropIcon => (n && (PROP_ICONS as readonly string[]).includes(n) ? (n as PropIcon) : fallback)
    const glow = $<SVGElement>('.sa-glow')
    const body = $<SVGElement>('.sa-body')
    const mouth = $<SVGPathElement>('.sa-mouth')
    const pupils = [...root.querySelectorAll<SVGElement>('.sa-pupil')]
    const bubble = $<SVGGElement>('.sa-bubble')
    const bb = $<SVGElement>('.sa-bb')
    const b1 = $<SVGElement>('.sa-b1')
    const b2 = $<SVGElement>('.sa-b2')
    const dots = $<SVGGElement>('.sa-dots')
    const bicon = $<SVGGElement>('.sa-bicon')
    const taskEl = $<SVGGElement>('.sa-task')
    const resEl = $<SVGGElement>('.sa-result')
    let shownPick = ''
    const tkText = $<SVGTextElement>('.sa-tk')
    /** SVG 版成果卡、任務卡目前畫的內容(run 可以換) */
    let shownRes = JSON.stringify(res0)
    const shadowEls = docEls.map((el) => el.querySelector<SVGElement>('.sa-shadow')!)
    // 偏好減少動態的人:文件不漂(每格讀一次,不用 CSS animation)
    const calmMq = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null

    const at = (i: number, ms: number): Pt => {
      const a = (i / n) * Math.PI * 2 + ms * ORBIT.spin - Math.PI / 2
      return { x: AI.x + Math.cos(a) * ORBIT.rx, y: AI.y + Math.sin(a) * ORBIT.ry }
    }
    /** 角色去找第 i 份文件時站的位置(文件在 ms 這一刻的方向上) */
    const standOf = (i: number, ms: number): Pt => {
      const o = at(i, ms)
      const d = Math.hypot(o.x - AI.x, o.y - AI.y) || 1
      const k = Math.max(0, d - STAND.gap - STAND.below * Math.max(0, (o.y - AI.y) / ORBIT.ry)) / d
      return { x: AI.x + (o.x - AI.x) * k, y: AI.y + (o.y - AI.y) * k }
    }
    /** 一段行程:幾段路,加上站著時面向哪份文件 */
    interface Trip {
      legs: Leg[]
      /** 這段時間站著面向 doc 這份文件 */
      face: { from: number; to: number; doc: number }[]
      /** load:每份文件的切開、起飛、飛到的時間(毫秒) */
      stops: { cutFrom: number; arrive: number; flyEnd: number }[]
    }
    const REST: Trip = { legs: [], face: [], stops: [] }
    /** load 的行程(t0 是動作開始的時間、D 是動作長度):逆著軌道一份一份迎上去,最後走回中間。第一份是 0 號 */
    const loadTrip = (t0: number, D: number): Trip => {
      const slot = ((1 - LOAD.back) / n) * D
      const trip: Trip = { legs: [], face: [], stops: [] }
      let here: Pt = AI
      let free = 0
      for (let k = 0; k < n; k++) {
        const i = (n - k) % n
        const arrive = (k + LOAD.walk) * slot
        const flyEnd = arrive + LOAD.fly * slot
        const spot = standOf(i, t0 + (arrive + flyEnd) / 2)
        // 文件之間的路往外彎一點(繞著中間走);從中間出發的那段也帶一點弧
        trip.legs.push(legTo(here, spot, arrive, free, k === 0 ? 0.08 : -0.1))
        trip.stops[i] = { cutFrom: arrive - LOAD.cut * slot, arrive, flyEnd }
        free = (k + 1) * slot
        trip.face.push({ from: arrive, to: free, doc: i })
        here = spot
      }
      trip.legs.push(legTo(here, AI, Math.min(D * 0.985, free + (pathLen(here, AI, 0.08) / WALK_SPEED) * 1000), free, 0.08))
      return trip
    }
    /** read 的行程:走到被選中的那份旁邊,站著收完,再走回中間 */
    const readTrip = (t0: number, D: number, doc: number): Trip => {
      const arrive = READ.arrive * D
      const leave = READ.leave * D
      const spot = standOf(doc, t0 + ((READ.arrive + READ.fly) / 2) * D)
      const back = Math.min(D * 0.97, leave + (pathLen(spot, AI, 0.08) / WALK_SPEED) * 1000)
      return { legs: [legTo(AI, spot, arrive, 0.02 * D, 0.08), legTo(spot, AI, back, leave, 0.08)], face: [{ from: arrive, to: leave - 0.04 * D, doc }], stops: [] }
    }
    const T = (el: Element, x: number, y: number, s = 1, r = 0): void => el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${r.toFixed(1)}) scale(${s.toFixed(3)})`)

    return {
      render(frame, ms) {
        const view = frame.view
        if (!view) return
        let st = view.state
        let ev = view.ev && (KINDS as readonly string[]).includes(view.ev.kind) ? view.ev : null
        // run:換算成它正在演的那一段(task/think/read/done),後面照單一動作畫
        if (ev?.kind === 'run') {
          const r = runPhase(Math.min(ev.dur, Math.max(0, ev.local)), ev.dur)
          st = { ...st, phase: r.phase }
          ev = { ...ev, kind: r.kind, local: r.local, dur: r.dur, start: (ms ?? 0) - r.local, p: r.dur ? r.local / r.dur : 1 }
        }
        const taskText = st.task ?? props.task ?? ''
        const res = st.result ?? props.result ?? { label: '完成', icon: 'check' }
        const evP = (k: Kind): number => (ev?.kind === k ? clamp(ev.local / ev.dur) : 1)
        const loadP = st.phase >= 1 ? evP('load') : 0
        const taskP = st.phase >= 2 ? evP('task') : 0
        const thinkP = st.phase >= 3 ? evP('think') : 0
        const readP = st.phase >= 4 ? evP('read') : 0
        const doneP = st.phase >= 5 ? evP('done') : 0
        const t = ms ?? 0
        let absorb = 0 // 吸收的脈動(0–1 的光)
        // 走位:只有 load、read 進行中會離開中間;位置、步伐、面向都由「動作開始的時間 + 動作內的毫秒」算出來
        const loading = ev?.kind === 'load' && st.phase === 1
        const reading = ev?.kind === 'read' && st.phase === 4 && st.pick !== null
        const local = ev ? Math.min(ev.dur, Math.max(0, ev.local)) : 0
        const t0 = t - local
        const trip = loading ? loadTrip(t0, ev!.dur) : reading ? readTrip(t0, ev!.dur, st.ids.indexOf(st.pick ?? '')) : REST
        const here = sampleTrip(trip.legs, AI, local)
        const pos: Pt = { x: here.x, y: here.y }
        // 起步、停下、轉向:取前面一小段時間的平均,就會平滑地漸變(仍然只由時間決定)
        let going = 0
        let face = 0
        const TAPS = 8
        for (let k = 0; k < TAPS; k++) {
          const at1 = Math.max(0, local - (k * EASE_MS) / (TAPS - 1))
          const s = sampleTrip(trip.legs, AI, at1)
          if (s.moving) {
            going += 1
            face += faceToward(s.dx, s.dy)
          } else {
            const f = trip.face.find((w) => at1 >= w.from && at1 < w.to)
            if (f) {
              const o = at(f.doc, t0 + at1)
              face += faceToward(o.x - s.x, o.y - s.y)
            }
          }
        }
        const walk = { phase: (here.dist / STEP) * Math.PI, speed: going / TAPS, face: face / TAPS }
        // AI 的眼睛跟著正在收的那份文件(方向 × 幾成)
        const watch = { x: 0, y: 0 }
        const watchAt = (o: { x: number; y: number }, k: number): void => {
          if (k <= 0) return
          const d = Math.hypot(o.x - pos.x, o.y - pos.y) || 1
          watch.x += ((o.x - pos.x) / d) * k
          watch.y += ((pos.y - o.y) / d) * k
        }

        docEls.forEach((el, i) => {
          const id = docs[i].id
          const o = at(i, t)
          const picked = st.pick === id
          // 每份文件在 load 裡各佔一段:AI 走過來的時候切(線掃過)→ AI 到站,開頭飛向 AI
          const stop = loading ? trip.stops[i] : null
          const cutP = stop ? seg(local, stop.cutFrom, stop.arrive) : loadP
          const flyLin = stop ? seg(local, stop.arrive, stop.flyEnd) : loadP
          const flyP = kit.ease.inOutCubic(flyLin)
          const cutDone = loadP > 0 && flyP >= 1
          el.querySelector<SVGElement>('.sa-cut')!.setAttribute('stroke-dashoffset', String(-(1 - cutP) * 60))
          el.querySelector<SVGElement>('.sa-cut')!.style.opacity = String(cutP > 0 && flyP < 1 ? 1 : 0)
          const head = el.querySelector<SVGGElement>('.sa-head')!
          // 整份被讀的時候,開頭是接回去的
          const full = picked && readP > 0 && readP < 1
          if (loadP <= 0 || full) {
            head.removeAttribute('transform')
            head.style.opacity = '1'
          } else if (!cutDone) {
            const hx = (pos.x - o.x) * flyP
            const hy = (pos.y - o.y) * flyP
            T(head, hx, hy - 8 * Math.sin(Math.PI * flyP), 1 - 0.9 * flyP, -14 * flyP)
            head.style.opacity = String(1 - Math.max(0, flyP - 0.85) / 0.15)
          } else {
            head.style.opacity = '0'
          }
          if (stop) {
            watchAt(o, Math.min(seg(local, stop.cutFrom - 100, stop.cutFrom + 150), 1 - seg(local, stop.flyEnd, stop.flyEnd + 160)))
            // 開頭快飛到時鼓起來,吞下去之後慢慢消
            if (flyLin > 0.8) absorb = Math.max(absorb, flyLin < 1 ? seg(flyLin, 0.8, 1) : 1 - seg(local - stop.flyEnd, 0, 240))
          }
          // 位置:繞著 AI 轉;被選中的那份在 read 時整份飛進 AI,done 時放回
          let x = o.x
          let y = o.y
          let s = 1
          let op = 1
          // 漂浮做到幾成:被切開收取、被整份取走的時候穩住
          let drift = calmMq?.matches ? 0 : 1
          if (stop) drift *= 1 - Math.min(seg(local, stop.cutFrom - 450, stop.cutFrom), 1 - seg(local, stop.flyEnd, stop.flyEnd + 600))
          if (picked && st.phase >= 4) {
            // AI 走過來時文件先浮起來,到站後整份飛進 AI(終點是 AI 現在站的位置)
            const lift = seg(readP, 0.1, READ.arrive)
            const flyLin = seg(readP, READ.arrive, READ.fly)
            const fly = kit.ease.inOutCubic(flyLin)
            const back = st.phase >= 5 ? kit.ease.inOutCubic(seg(doneP, 0, 0.5)) : 0
            const away = st.phase >= 5 ? 1 - back : fly
            x = kit.lerp(o.x, pos.x, away)
            y = kit.lerp(o.y, pos.y, away)
            s = kit.lerp(1 + 0.45 * lift, 0.1, away)
            op = 1 - Math.max(0, away - 0.8) / 0.2
            drift *= st.phase >= 5 ? seg(doneP, 0.5, 0.9) : 1 - lift
            if (st.phase === 4) watchAt(o, Math.min(seg(readP, 0.05, 0.2), 1 - seg(readP, READ.fly, READ.fly + 0.06)))
            if (st.phase === 4 && flyLin > 0.8 && readP < 1) absorb = Math.max(absorb, flyLin < 1 ? seg(flyLin, 0.8, 1) : 1 - seg(readP, READ.fly, READ.fly + 0.07))
          }
          const fl = floatOf(i, t, drift)
          T(el, x + fl.dx, y + fl.dy, s * fl.scale, fl.rot)
          // 影子留在地上(不跟著浮起、傾斜),浮得越高越小越淡
          const sk = 1 - FLOAT.shadowShrink * fl.shadow
          shadowEls[i].setAttribute(
            'transform',
            `scale(${(1 / fl.scale).toFixed(4)}) rotate(${(-fl.rot).toFixed(2)}) translate(0 ${(-fl.dy).toFixed(1)}) translate(8 86) scale(${sk.toFixed(3)}) translate(-8 -86)`,
          )
          shadowEls[i].setAttribute('fill-opacity', (0.16 * (1 - FLOAT.shadowFade * fl.shadow)).toFixed(3))
          el.style.opacity = String(op)
          el.classList.toggle('is-pick', picked && st.phase >= 3 && st.phase < 5)
        })

        // 軌道淡出一些、AI 表情
        const lookUp = taskP * (1 - doneP)
        pupils.forEach((p) => p.setAttribute('transform', `translate(0 ${(-5 * lookUp).toFixed(1)})`))
        const smile = 14 + 10 * doneP - 8 * thinkP * (1 - readP)
        mouth.setAttribute('d', `M-22 28q22 ${smile.toFixed(1)} 44 0`)
        // 3D 角色:表情跟著進度走。畫不出來(沒有 WebGL)就退回 SVG 的圓臉
        let mood: BuddyMood = 'idle'
        let amount = 1
        if (absorb > 0) mood = 'absorb'
        else if (st.phase >= 5) [mood, amount] = ['happy', seg(doneP, 0, 0.2)]
        else if (st.phase === 3) [mood, amount] = ['think', seg(thinkP, 0, 0.15)]
        else if (st.phase === 4 && readP < 0.12) [mood, amount] = ['think', 1 - seg(readP, 0, 0.12)]
        const side = Math.round(Math.min(640, buddy.clientWidth * Math.min(2, window.devicePixelRatio || 1)))
        if (side > 0 && buddy.width !== side) buddy.width = buddy.height = side
        // 身體已經轉過去的時候,眼睛就不用再往旁邊看那麼多
        const look = { x: kit.clamp(watch.x * (1 - 0.7 * Math.abs(walk.face)), -1, 1), y: kit.clamp(watch.y + 0.6 * lookUp, -1, 1) }
        const drawn = side > 0 && drawBuddy(buddy, { t, mood, amount, pulse: absorb, look, walk })
        // 畫布跟著角色走(腳下的影子畫在畫布裡,一起移動)
        buddy.style.transform = `translate(${(((pos.x - AI.x) / BUDDY) * 100).toFixed(3)}%, ${(((pos.y - AI.y) / BUDDY) * 100).toFixed(3)}%)`
        if (drawn !== buddyOn) {
          buddyOn = drawn
          buddy.style.visibility = drawn ? 'visible' : 'hidden'
          ai.style.display = drawn ? 'none' : ''
        }
        const bob = Math.sin(t * 0.004) * 3
        T(ai, pos.x, pos.y + bob, 1 + 0.08 * absorb)
        glow.setAttribute('opacity', (0.5 * absorb).toFixed(3))
        body.setAttribute('fill', absorb > 0 ? '#eaf2fb' : '#dbe7f5')

        // 任務卡:從左上滑入
        const tk = kit.ease.outBack(taskP)
        T(taskEl, kit.lerp(-400, 36, tk), 28, 1)
        taskEl.style.opacity = String(clamp(taskP * 3))
        {
          const tx = kit.lerp(-400, 36, tk) - 14
          const ty = 28 + 52 - TASKC.h / 2
          const sz = sizeOf(taskC, TASKC)
          if (sz) p3.taskKey = ''
          if (tkText.textContent !== taskText) tkText.textContent = taskText
          const k = `${taskC.width}|${taskText}`
          if (taskC.width > 0 && k !== p3.taskKey) {
            p3.task = drawCard(taskC, { layout: 'wide', icon: 'user', color: '#e4694f', title: '你的任務', text: taskText })
            p3.taskKey = k
          }
          swap(p3.task, taskC, taskEl)
          taskC.style.transform = `translate(${((tx / TASKC.w) * 100).toFixed(3)}%, ${((ty / TASKC.h) * 100).toFixed(3)}%)`
          taskC.style.opacity = String(clamp(taskP * 3))
        }

        // 思考泡泡
        const bp = st.phase >= 3 ? seg(thinkP, 0, 0.35) : 0
        const gone = st.phase >= 5 ? seg(doneP, 0, 0.4) : 0
        const bs = kit.ease.outBack(bp)
        // 泡泡跟在角色頭上
        const bx = pos.x + 70
        const by = pos.y - 190
        T(bb, bx + 40, by, bs)
        T(b1, bx - 18, by + 66, bs)
        T(b2, bx - 44, by + 100, bs)
        bubble.style.opacity = String(bp * (1 - gone))
        const iconP = st.phase >= 3 ? seg(thinkP, 0.45, 0.85) : 0
        dots.setAttribute('transform', `translate(${bx + 40} ${by}) scale(${(1 - iconP).toFixed(3)})`)
        dots.style.opacity = String(1 - iconP)
        if (st.pick && shownPick !== st.pick) {
          const i = docs.findIndex((d) => d.id === st.pick)
          const c = colorOf(docs[i], i)
          bicon.innerHTML = `<circle r="38" fill="${c}" fill-opacity="0.2" stroke="${c}" stroke-width="4"/>${glyph(docs[i].icon, c, 44, 0, 0)}`
          shownPick = st.pick
        }
        T(bicon, bx + 40, by, kit.ease.outBack(iconP))
        bicon.style.opacity = String(iconP)
        {
          const vis = bp * (1 - gone)
          const pi = st.pick ? docs.findIndex((d) => d.id === st.pick) : -1
          const pIcon = pi >= 0 ? asIcon(docs[pi].icon, 'doc') : null
          const pColor = pi >= 0 ? colorOf(docs[pi], pi) : undefined
          if (sizeOf(bubC, BUB)) p3.bubKey = ''
          const rv = Math.round(iconP * 200)
          const k = `${bubC.width}|${pIcon}|${pColor}|${rv}|${Math.round(t / 33)}`
          if (vis > 0 && bubC.width > 0 && k !== p3.bubKey) {
            p3.bub = drawBubble(bubC, { icon: pIcon, color: pColor, reveal: rv / 200, t })
            p3.bubKey = k
          }
          swap(p3.bub, bubC, bubble)
          bubble.style.display = p3.bub ? 'none' : ''
          // 雲朵中心略偏右上:畫布中心對在 (bx+40, by+12)
          const cx = bx + 40 - BUB.w / 2
          const cy = by + 14 - BUB.h / 2
          bubC.style.transform = `translate(${((cx / BUB.w) * 100).toFixed(3)}%, ${((cy / BUB.h) * 100).toFixed(3)}%) scale(${Math.max(0, bs).toFixed(3)})`
          bubC.style.opacity = String(vis)
        }

        // 成果卡:從 AI 彈出到右下
        const rp = kit.ease.outBack(seg(doneP, 0.35, 1))
        T(resEl, kit.lerp(AI.x, 840, rp), kit.lerp(AI.y, 470, rp), rp)
        resEl.style.opacity = String(seg(doneP, 0.35, 0.55))
        {
          if (sizeOf(resC, RESC)) p3.resKey = ''
          const rk = JSON.stringify(res)
          if (rk !== shownRes) {
            resEl.innerHTML = resInner(res)
            shownRes = rk
          }
          const k = `${resC.width}|${rk}`
          if (doneP > 0 && resC.width > 0 && k !== p3.resKey) {
            p3.res = drawCard(resC, { layout: 'tall', icon: asIcon(res.icon, 'check'), color: '#7fb08f', text: res.label })
            p3.resKey = k
          }
          swap(p3.res, resC, resEl)
          const cx = kit.lerp(AI.x, 840, rp) - RESC.w / 2
          const cy = kit.lerp(AI.y, 470, rp) - RESC.h / 2
          resC.style.transform = `translate(${((cx / RESC.w) * 100).toFixed(3)}%, ${((cy / RESC.h) * 100).toFixed(3)}%) scale(${Math.max(0, rp).toFixed(3)})`
          resC.style.opacity = String(seg(doneP, 0.35, 0.55))
        }
      },
      target(name) {
        if (name === 'window') return root.querySelector<HTMLElement>('.sa-board')
        if (name === 'ai') return buddyOn ? buddy : (ai as unknown as HTMLElement)
        if (name === 'bubble') return bubble as unknown as HTMLElement
        const m = /^doc:(.+)$/.exec(name)
        return m ? ((docEls.find((e) => e.dataset.id === m[1]) as unknown as HTMLElement) ?? null) : null
      },
    }
  },
})
