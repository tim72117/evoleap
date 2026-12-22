// air-fryer-3d 的 3D 場景與整頁介面(由原本獨立頁面的 main.js 搬過來,邏輯不改):
// 在 host 裡建立畫布、頂部/底部工具列、標籤;回傳 dispose 清掉所有監聽、計時、WebGL 資源與動態 DOM。
// 這個模組含 three 與各種 jsm,只在演員用到時才動態 import。
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'

type Pt = [number, number]
type Poly = { p: Pt[]; L: number[]; len: number }
type Flow = {
  hot: THREE.Points; wet: THREE.Points; oil: THREE.Points
  H: HotP[]; W: WetP[]; O: OilP[]
  spawnWet: (w: WetP) => void; spawnOil: (o: OilP) => void
  hotMist: THREE.Points; wetMist: THREE.Points; hotTr: Trail; wetTr: Trail
}
type HotP = { loop: Poly; s: number; v: number; th: number; groove: boolean; w: number; jr: number; jy: number }
type WetP = { kind: string; age: number; s: number; v: number; th: number; info: Poly; life: number; r: number; y: number; dth: number; dr: number }
type OilP = { on: boolean; a: number; r: number; y: number; vy: number; wait: number }
type Trail = { ls: THREE.LineSegments; count: number; T: number; hist: Float32Array; acc: number; primed: boolean }
type Unit = {
  root: THREE.Group; parts: Record<string, THREE.Group>; nuggets: THREE.Mesh[]; star: boolean; cx: number
  topCrisp: number; botCrisp: number; bottom: number; top: number; flow: Flow
}
type Layout = 'both' | 'flat' | 'star'

export function startAirFryer(host: HTMLElement, GLTF: GLTF): { dispose(): void } {
  const TAU = Math.PI * 2
  const rnd = (a: number, b: number): number => a + Math.random() * (b - a)
  const disposables: { dispose(): void }[] = []
  const track = <T extends { dispose(): void }>(o: T): T => (disposables.push(o), o)

  // ---------- DOM ----------
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string, parent?: Node): HTMLElementTagNameMap[K] => {
    const e = document.createElement(tag)
    if (cls) e.className = cls
    if (text !== undefined) e.textContent = text
    parent?.appendChild(e)
    return e
  }
  const canvas = el('canvas', 'af-c', undefined, host)
  const top = el('div', 'af-bar af-top', undefined, host)
  const bot = el('div', 'af-bar af-bot', undefined, host)
  const overlay = el('div', 'af-overlay', undefined, host)
  const bExp = el('button', undefined, '爆炸', top)
  bExp.type = 'button'
  const lExp = el('label', undefined, '展開 ', top)
  const rExp = el('input', undefined, undefined, lExp)
  Object.assign(rExp, { type: 'range', min: '0', max: '1', step: '0.01', value: '0' })
  const bSec = el('button', undefined, '剖面', top)
  const bFlow = el('button', 'on', '氣流模擬', top)
  const bPlay = el('button', 'on', '暫停', top)
  const lSpd = el('label', undefined, '速度 ', top)
  const rSpd = el('input', undefined, undefined, lSpd)
  Object.assign(rSpd, { type: 'range', min: '0.2', max: '2', step: '0.1', value: '1' })
  const bReset = el('button', undefined, '重置酥脆度', top)
  const bCam = el('button', undefined, '重設視角', top)
  for (const b of [bSec, bFlow, bPlay, bReset, bCam]) b.type = 'button'
  const layBtns: HTMLButtonElement[] = []
  for (const [l, t, on] of [['both', '並排對照', true], ['flat', '只看平底盤', false], ['star', '只看海星底盤', false]] as const) {
    const b = el('button', on ? 'lay on' : 'lay', t, bot)
    b.type = 'button'
    b.dataset.l = l
    layBtns.push(b)
  }
  const kBoxes: [HTMLInputElement, 'hot' | 'wet' | 'oil'][] = []
  for (const [key, color, text] of [['hot', '#ff7a1a', '熱氣'], ['wet', '#3ec6ff', '水氣'], ['oil', '#ffd23f', '油脂']] as const) {
    const lb = el('label', undefined, undefined, bot)
    const cb = el('input', undefined, undefined, lb)
    cb.type = 'checkbox'
    cb.checked = true
    const sw = el('span', 'sw', undefined, lb)
    sw.style.background = color
    lb.appendChild(document.createTextNode(text))
    kBoxes.push([cb, key])
  }

  // ---------- 渲染器 ----------
  const renderer = track(new THREE.WebGLRenderer({ canvas, antialias: true }))
  const ratioNow = (): number => Math.min(window.devicePixelRatio || 1, 2)
  renderer.setPixelRatio(ratioNow())
  renderer.localClippingEnabled = false
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x0b0f16)
  {
    const pm = new THREE.PMREMGenerator(renderer)
    const envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = envTex
    scene.environmentIntensity = 0.2
    track(envTex)
    pm.dispose()
  }
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100)
  const composer = track(new EffectComposer(renderer))
  composer.addPass(new RenderPass(scene, camera))
  const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.28, 0.7, 0.95)
  composer.addPass(bloom)
  composer.addPass(new OutputPass())
  const controls = track(new OrbitControls(camera, canvas))
  controls.enableDamping = true
  scene.add(new THREE.AmbientLight(0xffffff, 0.25))
  const dl = new THREE.DirectionalLight(0xffffff, 0.7)
  dl.position.set(4, 9, 7)
  scene.add(dl)
  const dl2 = new THREE.DirectionalLight(0x8fb4ff, 0.6)
  dl2.position.set(-6, 3, -5)
  scene.add(dl2)
  const secPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.0)

  const NAMES: Record<string, string> = {
    panel: '頂蓋面板', pcb: '顯示控制電路板', housing: '上機殼', cfan: '散熱風扇', motor: '驅動馬達與固定架',
    shield: '隔熱反射罩', coil: '電熱管（加熱圈）', blades: '循環風扇葉片', guard: '防護網罩', body: '機身外殼',
    basket: '內炸籃', drawer: '外鍋抽屜', plate: '', base: '底座與防滑腳墊',
  }
  const OFFS: Record<string, number> = { panel: 3.4, pcb: 2.9, cfan: 2.45, motor: 2.0, shield: 1.55, coil: 1.15, blades: 0.75, guard: 0.35, housing: 0.9, body: 0, plate: -0.4, basket: -1.1, drawer: -1.9, base: -2.8 }
  const MIDY: Record<string, number> = { panel: 3.12, pcb: 3.0, cfan: 2.88, motor: 2.6, shield: 2.35, coil: 2.22, blades: 2.1, guard: 1.97, housing: 2.5, body: 1.0, plate: 0.2, basket: 0.5, drawer: 0.45, base: -0.1 }
  const foodTopBottom = (star: boolean): { bottom: number; top: number } => { const base = star ? 0.3 : 0.12; return { bottom: base, top: base + 0.26 } }

  type PhysMat = THREE.MeshStandardMaterial & { clearcoat?: number; envMapIntensity: number }
  function buildUnit(star: boolean, cx: number): Omit<Unit, 'flow'> {
    const root = new THREE.Group()
    root.position.x = cx
    scene.add(root)
    const parts: Record<string, THREE.Group> = {}
    for (const k of Object.keys(OFFS)) { const g = new THREE.Group(); root.add(g); parts[k] = g }
    parts.body.userData.ghosts = []
    parts.housing.userData.ghosts = []
    let nuggetSrc: THREE.Mesh | null = null
    for (const node of GLTF.scene.children) {
      if (node.name === 'nugget') { node.traverse((o) => { if ((o as THREE.Mesh).isMesh && !nuggetSrc) nuggetSrc = o as THREE.Mesh }); continue }
      const [key, tag] = node.name.split('__')
      if (!parts[key]) continue
      if (key === 'plate' && tag !== (star ? 'star' : 'flat') && tag !== 'common') continue
      const c = node.clone(true)
      c.traverse((o) => {
        const m = o as THREE.Mesh
        if (!m.isMesh) return
        const mat = (m.material as PhysMat).clone()
        m.material = track(mat)
        if (['body', 'housing', 'drawer'].includes(key)) mat.side = THREE.DoubleSide
        if (key === 'body' || key === 'housing') {
          mat.transparent = true
          mat.roughness = Math.max(mat.roughness, 0.5)
          mat.clearcoat = 0
          mat.envMapIntensity = 0.5
          parts[key].userData.ghosts.push(mat)
        }
      })
      parts[key].add(c)
    }
    const nuggets: THREE.Mesh[] = []
    const { bottom } = foodTopBottom(star)
    const N = 7
    const src = nuggetSrc as THREE.Mesh | null
    if (!src) throw new Error('模型缺少 nugget')
    for (let k = 0; k < N; k++) {
      const a = (k / N) * TAU + 0.2
      const geo = track(src.geometry.clone())
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3))
      const m = new THREE.Mesh(geo, track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 })))
      m.position.set(Math.cos(a) * 0.52, bottom + 0.1, Math.sin(a) * 0.52)
      m.rotation.y = -a + rnd(-0.4, 0.4)
      m.scale.setScalar(rnd(0.95, 1.12))
      parts.plate.add(m)
      nuggets.push(m)
    }
    return { root, parts, nuggets, star, cx, topCrisp: 0, botCrisp: 0, ...foodTopBottom(star) }
  }

  // ---------- 氣流 ----------
  const sprite = (): THREE.CanvasTexture => {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const g = c.getContext('2d')!
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, 64, 64)
    return track(new THREE.CanvasTexture(c))
  }
  const SPR = sprite()
  const cloudTex = (): THREE.CanvasTexture => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const g = c.getContext('2d')!
    for (let i = 0; i < 16; i++) {
      const x = 64 + rnd(-30, 30), y = 64 + rnd(-30, 30), r = rnd(18, 40), gr = g.createRadialGradient(x, y, 0, x, y, r)
      gr.addColorStop(0, `rgba(255,255,255,${rnd(0.12, 0.3)})`); gr.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = gr
      g.fillRect(0, 0, 128, 128)
    }
    g.globalCompositeOperation = 'destination-in'
    const m = g.createRadialGradient(64, 64, 4, 64, 64, 62)
    m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = m
    g.fillRect(0, 0, 128, 128)
    return track(new THREE.CanvasTexture(c))
  }
  const CLOUD = cloudTex()
  const mistOf = (pts: THREE.Points, size: number, op: number): THREE.Points => {
    const m = new THREE.Points(pts.geometry, track(new THREE.PointsMaterial({ size, map: CLOUD, vertexColors: true, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true })))
    m.frustumCulled = false
    return m
  }
  function makeTrail(count: number, T: number): Trail {
    const geo = track(new THREE.BufferGeometry())
    const segs = count * (T - 1) * 2
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(segs * 3), 3))
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(segs * 3), 3))
    const ls = new THREE.LineSegments(geo, track(new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })))
    ls.frustumCulled = false
    return { ls, count, T, hist: new Float32Array(count * T * 3), acc: 0, primed: false }
  }
  function stepTrail(tr: Trail, src: THREE.Points, run: number): void {
    tr.acc += run
    const { count, T, hist } = tr
    const P = src.geometry.attributes.position, C = src.geometry.attributes.color
    if (tr.acc >= 0.035 || !tr.primed) {
      tr.acc = 0
      for (let i = 0; i < count; i++) {
        const o = i * T * 3
        hist.copyWithin(o + 3, o, o + (T - 1) * 3)
        hist[o] = P.getX(i); hist[o + 1] = P.getY(i); hist[o + 2] = P.getZ(i)
        if (!tr.primed) for (let j = 1; j < T; j++) { hist[o + j * 3] = hist[o]; hist[o + j * 3 + 1] = hist[o + 1]; hist[o + j * 3 + 2] = hist[o + 2] }
      }
      tr.primed = true
    }
    const gp = tr.ls.geometry.attributes.position, gc = tr.ls.geometry.attributes.color
    let q = 0
    for (let i = 0; i < count; i++) {
      const o = i * T * 3, r = C.getX(i) * 0.8, g = C.getY(i) * 0.8, b = C.getZ(i) * 0.8
      for (let j = 0; j < T - 1; j++) {
        const a = o + j * 3, c2 = o + (j + 1) * 3
        const jump = Math.hypot(hist[a] - hist[c2], hist[a + 1] - hist[c2 + 1], hist[a + 2] - hist[c2 + 2]) > 0.7
        const f1 = jump ? 0 : Math.pow(1 - j / (T - 1), 1.6), f2 = jump ? 0 : Math.pow(1 - (j + 1) / (T - 1), 1.6)
        gp.setXYZ(q, hist[a], hist[a + 1], hist[a + 2]); gc.setXYZ(q, r * f1, g * f1, b * f1); q++
        gp.setXYZ(q, hist[c2], hist[c2 + 1], hist[c2 + 2]); gc.setXYZ(q, r * f2, g * f2, b * f2); q++
      }
    }
    gp.needsUpdate = gc.needsUpdate = true
  }
  function makePoints(n: number, size: number): THREE.Points {
    const geo = track(new THREE.BufferGeometry())
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    const pts = new THREE.Points(geo, track(new THREE.PointsMaterial({ size, map: SPR, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true })))
    pts.frustumCulled = false
    return pts
  }
  const polyInfo = (p: Pt[]): Poly => { const L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { p, L, len: L[L.length - 1] } }
  const sample = (info: Poly, s: number, out: number[]): void => {
    const { p, L } = info
    let i = 1
    while (i < L.length - 1 && L[i] < s) i++
    const t = (s - L[i - 1]) / (L[i] - L[i - 1] || 1)
    out[0] = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t
    out[1] = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t
  }
  const LOOP_A = polyInfo([[0.12, 2.2], [0.55, 2.24], [0.9, 2.14], [0.94, 1.8], [0.94, 1.4], [0.88, 1.0], [0.55, 0.98], [0.2, 1.15], [0.1, 1.6], [0.1, 2.25], [0.12, 2.2]])
  const LOOP_STAR = polyInfo([[0.12, 2.2], [0.55, 2.24], [0.9, 2.14], [0.94, 1.8], [0.94, 1.4], [0.9, 0.6], [0.88, 0.22], [0.5, 0.21], [0.1, 0.22], [0.06, 0.7], [0.1, 1.3], [0.1, 2.25], [0.12, 2.2]])
  const LOOP_FLAT = polyInfo([[0.12, 2.2], [0.55, 2.24], [0.9, 2.14], [0.94, 1.8], [0.94, 1.4], [0.9, 0.6], [0.85, 0.42], [0.82, 0.62], [0.6, 0.92], [0.2, 1.15], [0.1, 1.6], [0.1, 2.25], [0.12, 2.2]])

  function makeFlow(u: Omit<Unit, 'flow'>): Flow {
    const hotN = 300, wetN = 190, oilN = 36
    const hot = makePoints(hotN, 0.11), wet = makePoints(wetN, 0.1), oil = makePoints(oilN, 0.1)
    u.root.add(hot, wet, oil)
    const hotMist = mistOf(hot, 0.9, 0.1), wetMist = mistOf(wet, 0.75, 0.16)
    const hotTr = makeTrail(130, 18), wetTr = makeTrail(70, 16)
    u.root.add(hotMist, wetMist, hotTr.ls, wetTr.ls)
    const H: HotP[] = [], W: WetP[] = [], O: OilP[] = []
    const groove = (): number => (Math.floor(Math.random() * 8) * Math.PI / 4) + Math.PI / 8 + rnd(-0.05, 0.05)
    for (let i = 0; i < hotN; i++) {
      const under = Math.random() < 0.42
      const loop = under ? (u.star ? LOOP_STAR : LOOP_FLAT) : LOOP_A
      H.push({ loop, s: rnd(0, 12) % loop.len, v: rnd(1.1, 1.8), th: under && u.star ? groove() : rnd(0, TAU), groove: under && u.star, w: under && u.star ? 0 : 1, jr: rnd(-0.05, 0.05), jy: rnd(-0.04, 0.04) })
    }
    const spawnWet = (w: WetP): void => {
      const kind = Math.random() < 0.58 ? 'top' : 'bot'
      w.kind = kind; w.age = 0; w.s = 0; w.v = rnd(0.7, 1.1)
      const a = rnd(0, TAU), r0 = rnd(0.25, 0.78)
      if (kind === 'top') {
        w.th = a; w.info = polyInfo([[r0, u.top + 0.02], [r0 * 0.7, 0.95], [0.12, 1.4], [0.1, 2.25], [0.14, 2.9], [0.2, 3.45]]); w.life = w.info.len / w.v
      } else if (u.star) {
        w.th = groove(); w.info = polyInfo([[r0, u.bottom - 0.05], [0.1, 0.22], [0.06, 0.7], [0.1, 1.3], [0.1, 2.25], [0.14, 2.9], [0.2, 3.45]]); w.life = w.info.len / w.v
      } else {
        w.kind = 'trap'; w.th = a; w.r = r0 + 0.05; w.y = rnd(0.13, 0.2); w.life = rnd(7, 13); w.v = 0
        w.dth = rnd(-0.12, 0.12); w.dr = rnd(-0.03, 0.03)
      }
    }
    for (let i = 0; i < wetN; i++) { const w = {} as WetP; spawnWet(w); w.age = rnd(0, w.life); w.s = w.age * w.v; W.push(w) }
    const spawnOil = (o: OilP): void => { o.on = u.star ? true : Math.random() < 0.35; o.a = rnd(0, TAU); o.r = rnd(0.15, 0.75); o.y = u.bottom; o.vy = 0; o.wait = rnd(0, 3) }
    for (let i = 0; i < oilN; i++) { const o = {} as OilP; spawnOil(o); o.y = rnd(0.05, u.bottom); o.vy = -rnd(0.2, 0.6); O.push(o) }
    return { hot, wet, oil, H, W, O, spawnWet, spawnOil, hotMist, wetMist, hotTr, wetTr }
  }

  const st = { explode: 0, expTarget: 0, section: false, flow: true, play: true, speed: 1, layout: 'both' as Layout, fit: 0, layers: { hot: true, wet: true, oil: true } }
  const units: Unit[] = [false, true].map((star, i) => {
    const base = buildUnit(star, i ? 2.9 : -2.9)
    return { ...base, flow: makeFlow(base) } as Unit
  })
  // makeFlow 把粒子加進 base.root;展開後 root/parts 仍是同一份參考,但 topCrisp 等純量要改在 units 上
  const tmp = [0, 0]
  const SWIRL = 1.5
  const pale = new THREE.Color(0xeed39a), gold = new THREE.Color(0x9a4f12), cT = new THREE.Color(), cB = new THREE.Color(), cc0 = new THREE.Color()
  function updateUnit(u: Unit, dt: number): void {
    const k = 1 - Math.min(1, st.explode * 6)
    const vis = st.flow && k > 0.02
    const f = u.flow
    f.hot.visible = f.hotMist.visible = f.hotTr.ls.visible = vis && st.layers.hot
    f.wet.visible = f.wetMist.visible = f.wetTr.ls.visible = vis && st.layers.wet
    f.oil.visible = vis && st.layers.oil
    const run = st.play ? dt * st.speed : 0
    if (st.play && st.flow) {
      u.topCrisp = Math.min(1, u.topCrisp + run * 0.04)
      u.botCrisp = Math.min(1, u.botCrisp + run * (u.star ? 0.036 : 0.004))
    }
    {
      const pos = f.hot.geometry.attributes.position, col = f.hot.geometry.attributes.color
      for (let i = 0; i < f.H.length; i++) {
        const h = f.H[i]
        h.s = (h.s + h.v * run) % h.loop.len
        sample(h.loop, h.s, tmp)
        const turb = !u.star && tmp[1] < 0.75 && tmp[0] > 0.45
        if (h.w !== 0 || !h.groove) h.th += (SWIRL / (tmp[0] + 0.3)) * run * (turb ? 0.2 : 1)
        if (turb) { h.th += rnd(-1, 1) * 0.5 * run; h.jr = Math.max(-0.14, Math.min(0.14, h.jr + rnd(-0.02, 0.02))); h.jy = Math.max(-0.1, Math.min(0.1, h.jy + rnd(-0.015, 0.015))) }
        const r = Math.max(0.02, tmp[0] + h.jr), y = tmp[1] + h.jy
        pos.setXYZ(i, Math.cos(h.th) * r, y, Math.sin(h.th) * r)
        const heat = Math.min(1, Math.max(0.35, (y - 0.9) / 1.3 + 0.35))
        col.setXYZ(i, k * 0.85, k * (0.2 + 0.3 * (1 - heat)), k * 0.03)
      }
      pos.needsUpdate = col.needsUpdate = true
    }
    {
      const pos = f.wet.geometry.attributes.position, col = f.wet.geometry.attributes.color
      for (let i = 0; i < f.W.length; i++) {
        const w = f.W[i]
        w.age += run
        if (w.age > w.life) f.spawnWet(w)
        let x: number, y: number, z: number, b: number
        const fade = Math.min(1, w.age / 0.6, (w.life - w.age) / 0.8)
        if (w.kind === 'trap') {
          w.th += w.dth * run
          w.r = Math.min(0.95, Math.max(0.2, w.r + w.dr * run + rnd(-0.005, 0.005)))
          x = Math.cos(w.th) * w.r; z = Math.sin(w.th) * w.r; y = w.y + Math.sin(w.age * 3 + i) * 0.015; b = 1.25 * fade
        } else {
          w.s = Math.min(w.info.len, w.s + w.v * run)
          sample(w.info, w.s, tmp)
          if (w.kind === 'top' || !u.star) w.th += (SWIRL * 0.6 / (tmp[0] + 0.3)) * run
          x = Math.cos(w.th) * tmp[0]; z = Math.sin(w.th) * tmp[0]; y = tmp[1]; b = fade
        }
        pos.setXYZ(i, x, y, z)
        col.setXYZ(i, k * 0.24 * b, k * 0.78 * b, k * 1.0 * b)
      }
      pos.needsUpdate = col.needsUpdate = true
    }
    stepTrail(f.hotTr, f.hot, run)
    stepTrail(f.wetTr, f.wet, run)
    {
      const pos = f.oil.geometry.attributes.position, col = f.oil.geometry.attributes.color
      for (let i = 0; i < f.O.length; i++) {
        const o = f.O[i]
        if (!o.on) { pos.setXYZ(i, 0, -9, 0); col.setXYZ(i, 0, 0, 0); continue }
        o.wait -= run
        if (o.wait > 0) { o.vy = 0; o.y = u.bottom; pos.setXYZ(i, Math.cos(o.a) * o.r, o.y, Math.sin(o.a) * o.r); col.setXYZ(i, k * 0.5, k * 0.4, 0); continue }
        o.vy -= 2.2 * run
        o.y += o.vy * run
        if (o.y <= 0.05) { f.spawnOil(o); o.wait = rnd(0.5, 3) }
        pos.setXYZ(i, Math.cos(o.a) * o.r, Math.max(0.05, o.y), Math.sin(o.a) * o.r)
        col.setXYZ(i, k * 1.0, k * 0.82, k * 0.15)
      }
      pos.needsUpdate = col.needsUpdate = true
    }
    cT.copy(pale).lerp(gold, u.topCrisp)
    cB.copy(pale).lerp(gold, u.botCrisp)
    for (const n of u.nuggets) {
      const a = n.geometry.attributes.position, cc = n.geometry.attributes.color
      for (let j = 0; j < a.count; j++) { const t = Math.min(1, Math.max(0, a.getY(j) / 0.26 + 0.5)); cc0.copy(cB).lerp(cT, t); cc.setXYZ(j, cc0.r, cc0.g, cc0.b) }
      cc.needsUpdate = true
    }
    for (const [key, g] of Object.entries(u.parts)) g.position.y = OFFS[key] * st.explode
    const ghost = 1 - 0.7 * Math.min(1, st.explode * 4)
    for (const key of ['body', 'housing']) for (const m of u.parts[key].userData.ghosts as THREE.Material[]) { m.opacity = ghost; m.depthWrite = ghost > 0.95 }
    u.parts.blades.rotation.y += (st.play ? run : 0) * 9
  }

  // ---------- 版面 / 相機 ----------
  let W = 1, H = 1
  function applyLayout(): void {
    units[0].root.visible = st.layout !== 'star'
    units[1].root.visible = st.layout !== 'flat'
    units[0].root.position.x = st.layout === 'both' ? -2.9 : 0
    units[1].root.position.x = st.layout === 'both' ? 2.9 : 0
    st.fit = 1.5
  }
  const DIR = new THREE.Vector3(0.28, 0.22, 1).normalize()
  function fitCamera(snap: boolean): void {
    const e = st.explode, w = st.layout === 'both' ? 8.8 : 3.6
    const topY = 3.3 + 3.4 * e + 0.5, botY = -0.35 - 2.8 * e, h = topY - botY
    const cy = (topY + botY) / 2, a = camera.aspect, tf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const d = Math.max(h / 2 / tf, w / 2 / (tf * a)) * 1.18
    const target = new THREE.Vector3(0, cy, 0)
    const dir = camera.position.clone().sub(controls.target).normalize()
    if (snap) dir.copy(DIR)
    controls.target.lerp(target, snap ? 1 : 0.15)
    const cur = camera.position.distanceTo(controls.target)
    const nd = snap ? d : cur + (d - cur) * 0.15
    camera.position.copy(controls.target).addScaledVector(dir, nd)
  }
  let pr = 0
  function resize(): void {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight)
    // 舞台縮放時(transform)畫布的實際像素要跟著放大,否則會糊
    const scale = host.clientWidth > 0 ? host.getBoundingClientRect().width / host.clientWidth : 1
    const ratio = Math.min(2, Math.max(0.1, ratioNow() * (scale > 0 ? scale : 1)))
    W = w; H = h; pr = ratio
    renderer.setPixelRatio(ratio)
    renderer.setSize(w, h, false)
    composer.setPixelRatio(ratio)
    composer.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    st.fit = 1.5
  }
  let ro: ResizeObserver | null = null
  if (typeof ResizeObserver === 'function') {
    ro = new ResizeObserver(() => resize())
    ro.observe(host)
  }

  // ---------- 標籤 ----------
  const mk = (cls: string, text: string): HTMLDivElement => el('div', cls, text, overlay)
  const titles = [mk('title', '平底盤（對照）'), mk('title', '海星導流底盤')]
  const bars: HTMLElement[][] = []
  const huds = units.map(() => {
    const d = el('div', 'hud', undefined, overlay)
    const bs: HTMLElement[] = []
    for (const [t, cls] of [['表面酥脆', 'b'], ['底面酥脆', 'b bt']]) {
      const row = el('div', 'row', t + ' ', d)
      const b = el('span', cls, undefined, row)
      bs.push(el('i', undefined, undefined, b))
    }
    bars.push(bs)
    return d
  })
  const partTags: Record<string, HTMLDivElement> = {}
  for (const [k, n] of Object.entries(NAMES)) partTags[k] = mk('tag', n || '')
  const v3 = new THREE.Vector3()
  function proj(x: number, y: number, z: number, e: HTMLElement): boolean {
    v3.set(x, y, z).project(camera)
    e.style.left = (v3.x * 0.5 + 0.5) * W + 'px'
    e.style.top = (-v3.y * 0.5 + 0.5) * H + 'px'
    return v3.z < 1
  }
  function updateLabels(): void {
    const e = st.explode
    units.forEach((u, i) => {
      const vis = u.root.visible
      titles[i].style.display = vis ? '' : 'none'
      huds[i].style.display = vis ? '' : 'none'
      if (!vis) return
      const cx = u.root.position.x
      proj(cx, 3.5 + 3.4 * e + 0.5, 0, titles[i])
      titles[i].style.top = Math.max(top.offsetHeight + 28, parseFloat(titles[i].style.top)) + 'px'
      proj(cx, 0, 0, huds[i])
      huds[i].style.top = Math.max(0, H - bot.offsetHeight - 60) + 'px'
      bars[i][0].style.width = u.topCrisp * 100 + '%'
      bars[i][1].style.width = u.botCrisp * 100 + '%'
    })
    const lab = st.layout === 'flat' ? units[0] : units[1]
    for (const k of Object.keys(partTags)) partTags[k].style.display = 'none'
    if (e > 0.4) {
      for (const k of Object.keys(partTags)) {
        const t = partTags[k]
        t.textContent = k === 'plate' ? (lab.star ? '海星導流底盤' : '平底盤') : NAMES[k]
        t.style.opacity = String(Math.min(1, (e - 0.4) * 3))
        const side = lab.root.position.x + (st.layout === 'both' ? 1.4 : 1.5)
        if (proj(side, MIDY[k] + OFFS[k] * e, 0, t)) t.style.display = ''
      }
    }
  }

  // ---------- UI ----------
  const listeners: [EventTarget, string, EventListener][] = []
  const on = (t: EventTarget, type: string, fn: EventListener): void => { t.addEventListener(type, fn); listeners.push([t, type, fn]) }
  const setSection = (v: boolean): void => { st.section = v; renderer.clippingPlanes = v ? [secPlane] : []; renderer.localClippingEnabled = false; bSec.classList.toggle('on', v) }
  on(bExp, 'click', () => { st.expTarget = st.expTarget > 0.5 ? 0 : 1; bExp.classList.toggle('on', st.expTarget > 0.5); rExp.value = String(st.expTarget) })
  on(rExp, 'input', () => { st.expTarget = st.explode = +rExp.value; st.fit = 1.5; bExp.classList.toggle('on', st.expTarget > 0.5) })
  on(bSec, 'click', () => setSection(!st.section))
  on(bFlow, 'click', () => { st.flow = !st.flow; bFlow.classList.toggle('on', st.flow) })
  on(bPlay, 'click', () => { st.play = !st.play; bPlay.textContent = st.play ? '暫停' : '播放'; bPlay.classList.toggle('on', st.play) })
  on(rSpd, 'input', () => { st.speed = +rSpd.value })
  on(bReset, 'click', () => units.forEach((u) => { u.topCrisp = u.botCrisp = 0 }))
  on(bCam, 'click', () => { fitCamera(true); st.fit = 1.5 })
  for (const b of layBtns) on(b, 'click', () => { layBtns.forEach((x) => x.classList.remove('on')); b.classList.add('on'); st.layout = b.dataset.l as Layout; applyLayout() })
  for (const [cb, key] of kBoxes) on(cb, 'change', () => { st.layers[key] = cb.checked })

  resize()
  applyLayout()
  fitCamera(true)
  let last = performance.now()
  let raf = 0
  let dead = false
  const visible = (): boolean => host.isConnected && host.clientWidth > 0 && host.clientHeight > 0 && (host.checkVisibility?.({ visibilityProperty: true }) ?? true)
  function loop(now: number): void {
    if (dead) return
    raf = requestAnimationFrame(loop)
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (!visible()) return
    // 舞台縮放比例改變時(全螢幕、轉向)重設畫布解析度
    const scale = host.getBoundingClientRect().width / host.clientWidth
    if (Math.abs(Math.min(2, Math.max(0.1, ratioNow() * scale)) - pr) > 0.02) resize()
    if (Math.abs(st.explode - st.expTarget) > 0.001) { st.explode += (st.expTarget - st.explode) * Math.min(1, dt * 4); st.fit = 1.5; rExp.value = String(st.explode) }
    else st.explode = st.expTarget
    if (st.fit > 0) { fitCamera(false); st.fit -= dt }
    units.forEach((u) => updateUnit(u, dt))
    controls.update()
    composer.render()
    updateLabels()
  }
  raf = requestAnimationFrame(loop)

  return {
    dispose() {
      if (dead) return
      dead = true
      cancelAnimationFrame(raf)
      ro?.disconnect()
      for (const [t, type, fn] of listeners) t.removeEventListener(type, fn)
      listeners.length = 0
      scene.traverse((o) => {
        const m = o as THREE.Mesh
        if (m.geometry) m.geometry.dispose()
      })
      for (const d of disposables) d.dispose()
      renderer.forceContextLoss()
      top.remove(); bot.remove(); overlay.remove(); canvas.remove()
    },
  }
}
