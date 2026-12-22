// elephant-trunk 的 3D 場景與整頁介面(由原本獨立頁面的 main.js 搬過來,模擬、IK、疊圖邏輯不改):
// 在 host 裡建立畫布、頂部預設動作列、控制面板、說明面板、橫切面小圖;回傳 dispose 清掉監聽、WebGL 資源與動態 DOM。
// 含 three 與 jsm,只在演員用到時才動態 import。
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

type Key = 'm' | 'bp' | 'by' | 'R' | 'tw'
type Zone = Record<Key, number>
type Act = { Ld: number; Lu: number; Lr: number; Ll: number; R: number; Hcw: number; Hccw: number; r0?: number }
type Col = [number, number, number]

export function startTrunk(host: HTMLElement): { dispose(): void } {
  const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x))
  const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
  const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
  const disposables: { dispose(): void }[] = []
  const track = <T extends { dispose(): void }>(o: T): T => (disposables.push(o), o)
  const listeners: [EventTarget, string, EventListener][] = []
  const on = (t: EventTarget, type: string, fn: EventListener): void => { t.addEventListener(type, fn); listeners.push([t, type, fn]) }

  // ---------- DOM ----------
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string, parent?: Node): HTMLElementTagNameMap[K] => {
    const e = document.createElement(tag)
    if (cls) e.className = cls
    if (text !== undefined) e.textContent = text
    parent?.appendChild(e)
    return e
  }
  const canvas = el('canvas', 'tr-c', undefined, host)
  const topBar = el('div', 'tr-top', undefined, host)
  const ctl = el('div', 'tr-panel tr-ctl', undefined, host)
  const info = el('div', 'tr-panel tr-info', undefined, host)
  const sec = el('div', 'tr-panel tr-sec', undefined, host)
  el('h3', undefined, '橫切面（觀察位置）', sec)
  const xs = el('canvas', 'tr-xs', undefined, sec)
  xs.width = 428
  xs.height = 428
  const secRow = el('div', 'row', undefined, sec)
  el('span', undefined, '位置', secRow)
  const rS = el('input', undefined, undefined, secRow)
  Object.assign(rS, { type: 'range', min: '0', max: '1', step: '0.01', value: '0.35' })
  const xg = xs.getContext('2d')!

  // ---------- 場景 ----------
  const renderer = track(new THREE.WebGLRenderer({ canvas, antialias: true }))
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x0e1117)
  {
    const pm = new THREE.PMREMGenerator(renderer)
    const t = pm.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = t
    scene.environmentIntensity = 0.55
    track(t)
    pm.dispose()
  }
  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 100)
  camera.position.set(5.8, 2.5, 5.4)
  const controls = track(new OrbitControls(camera, canvas))
  controls.target.set(-0.2, 0.9, 1.0)
  controls.enableDamping = true
  scene.add(new THREE.AmbientLight(0xffffff, 0.3))
  const dl = new THREE.DirectionalLight(0xfff3e0, 2.0)
  dl.position.set(3, 6, 4)
  scene.add(dl)
  const rim = new THREE.DirectionalLight(0x8fb4ff, 0.8)
  rim.position.set(-4, 3, -3)
  scene.add(rim)

  const floor = new THREE.Mesh(new THREE.CircleGeometry(7, 64), new THREE.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.95 }))
  floor.rotation.x = -Math.PI / 2
  scene.add(floor)
  const grid = new THREE.GridHelper(14, 28, 0x2c3850, 0x1f2838)
  grid.position.y = 0.002
  scene.add(grid)

  // ---------- 大象身體 ----------
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x8b8379, roughness: 0.92, metalness: 0, side: THREE.DoubleSide })
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x80786f, roughness: 0.95 })
  const ell = (r: number, s: [number, number, number], p: [number, number, number], m: THREE.Material = bodyMat): THREE.Mesh => {
    const g = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 28), m)
    g.scale.set(...s)
    g.position.set(...p)
    scene.add(g)
    return g
  }
  ell(1, [0.95, 1.05, 0.9], [0, 1.5, -0.1])
  ell(1, [1.0, 1.0, 1.7], [0, 1.15, -1.9])
  for (const x of [-0.55, 0.55]) for (const z of [-0.5, -2.8]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 1.0, 20), bodyMat); c.position.set(x, 0.5, z); scene.add(c) }
  for (const x of [-1, 1]) { const ear = ell(1, [0.08, 0.85, 0.75], [x * 1.0, 1.65, -0.45]); ear.rotation.y = x * 0.35 }
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0b0b0e, roughness: 0.2 })
  for (const x of [-1, 1]) ell(0.06, [1, 1, 1], [x * 0.5, 1.7, 0.6], eyeMat)
  const tuskMat = new THREE.MeshStandardMaterial({ color: 0xe9e2cf, roughness: 0.5 })
  for (const x of [-1, 1]) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.9, 16), tuskMat); t.position.set(x * 0.5, 0.95, 0.85); t.rotation.set(1.1, 0, -x * 0.12); scene.add(t) }

  // ---------- 鼻子肌肉模型 ----------
  const N = 120, M = 28, LEN = 2.6, S0 = LEN / N
  const BASE = new THREE.Vector3(0, 1.16, 0.72)
  const NAMES = ['基部', '中段', '尖端']
  const KEYS: Key[] = ['m', 'bp', 'by', 'R', 'tw']
  const zero = (): Zone => ({ m: 0, bp: 0, by: 0, R: 0, tw: 0 })
  const zones: Zone[] = [zero(), zero(), zero()]
  const target: Zone[] = [zero(), zero(), zero()]
  let pinch = 0, pinchT = 0

  const zoneW = (s: number): [number, number, number] => { const w0 = 1 - smooth(0.2, 0.5, s), w2 = smooth(0.5, 0.82, s); return [w0, 1 - w0 - w2, w2] }
  const acts = (p: Zone): Act => ({ Ld: clamp(p.m + Math.max(p.bp, 0), 0, 1), Lu: clamp(p.m + Math.max(-p.bp, 0), 0, 1), Lr: clamp(p.m + Math.max(p.by, 0), 0, 1), Ll: clamp(p.m + Math.max(-p.by, 0), 0, 1), R: p.R, Hcw: Math.max(p.tw, 0), Hccw: Math.max(-p.tw, 0) })
  const radius0 = (s: number): number => 0.05 + 0.17 * Math.pow(1 - s, 1.25)

  const Pos = Array.from({ length: N + 1 }, () => new THREE.Vector3()), Qt = Array.from({ length: N + 1 }, () => new THREE.Quaternion())
  const Rad = new Float32Array(N + 1), ArcS = new Float32Array(N + 1), Comp = new Float32Array(N + 1)
  const ActS: Act[] = Array.from({ length: N + 1 }, () => ({ Ld: 0, Lu: 0, Lr: 0, Ll: 0, R: 0, Hcw: 0, Hccw: 0 }))
  const q = new THREE.Quaternion(), dq = new THREE.Quaternion(), eu = new THREE.Euler(), fw = new THREE.Vector3()
  function simulate(z: Zone[], store = true): { pos: THREE.Vector3; q: THREE.Quaternion } {
    q.identity()
    const pos = BASE.clone()
    let arc = 0
    for (let i = 0; i <= N; i++) {
      const s = i / N, w = zoneW(s), p = zero()
      for (let k = 0; k < 3; k++) for (const key of KEYS) p[key] += w[k] * z[k][key]
      const A = acts(p), meanL = (A.Ld + A.Lu + A.Lr + A.Ll) / 4
      const f = (1 - 0.38 * meanL) * (1 + 0.6 * p.R), l = S0 * f
      const r0 = radius0(s), r = Math.min(r0 * 1.7, r0 / Math.sqrt(f))
      const stiff = clamp(meanL * 1.1 + p.R * 0.5, 0, 1)
      const ap = (0.38 * (A.Ld - A.Lu) / (2 * r)) * l + 0.55 * (1 - stiff) * l
      const ay = (0.38 * (A.Lr - A.Ll) / (2 * r)) * l
      const tw = p.tw * 1.4 * l
      if (store) { Pos[i].copy(pos); Qt[i].copy(q); Rad[i] = r; ArcS[i] = arc; Comp[i] = 1 - f; ActS[i] = { ...A, r0 } }
      if (i === N) break
      eu.set(ap / 2, ay / 2, tw / 2, 'XYZ')
      dq.setFromEuler(eu)
      q.multiply(dq)
      fw.set(0, 0, 1).applyQuaternion(q)
      pos.addScaledVector(fw, l)
      arc += l
      q.multiply(dq)
    }
    return { pos, q }
  }

  const geo = track(new THREE.BufferGeometry())
  const vcount = (N + 1) * M + 1
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vcount * 3), 3))
  const idx: number[] = []
  for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) { const a = i * M + k, b = i * M + (k + 1) % M, c = (i + 1) * M + k, d = (i + 1) * M + (k + 1) % M; idx.push(a, c, b, b, c, d) }
  for (let k = 0; k < M; k++) idx.push(N * M + k, vcount - 1, N * M + (k + 1) % M)
  geo.setIndex(idx)
  const trunk = new THREE.Mesh(geo, skinMat)
  trunk.frustumCulled = false
  scene.add(trunk)
  ell(1, [0.3, 0.3, 0.26], [0, 1.16, 0.7])

  // 肌肉線
  const LC: Record<string, Col> = { up: [1, 0.35, 0.35], down: [1, 0.72, 0.2], left: [0.4, 1, 0.5], right: [0.3, 0.72, 1], rad: [0.9, 0.95, 1], cw: [0.9, 0.4, 1], ccw: [1, 1, 0.4] }
  const nLines = 4 + 2
  const lg = track(new THREE.BufferGeometry())
  const lsegs = nLines * N * 2 + Math.floor(N / 5) * M * 2
  lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(lsegs * 3), 3))
  lg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(lsegs * 3), 3))
  const dg = track(new THREE.BufferGeometry())
  const DOTS = lsegs / 2
  dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DOTS * 3), 3))
  dg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(DOTS * 3), 3))
  const dotTex = (() => {
    const c = document.createElement('canvas')
    c.width = c.height = 32
    const g = c.getContext('2d')!
    const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16)
    gr.addColorStop(0, '#fff'); gr.addColorStop(0.6, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, 32, 32)
    return track(new THREE.CanvasTexture(c))
  })()
  const dots = new THREE.Points(dg, track(new THREE.PointsMaterial({ size: 0.034, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, map: dotTex })))
  dots.frustumCulled = false
  scene.add(dots)
  const lines = new THREE.LineSegments(lg, track(new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })))
  lines.frustumCulled = false
  scene.add(lines)

  // 鼻尖指
  const fMat = new THREE.MeshStandardMaterial({ color: 0x968d82, roughness: 0.85 })
  const fingers = [0, 1].map(() => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.12, 12), fMat)
    m.geometry.translate(0, 0.06, 0)
    m.geometry.rotateX(Math.PI / 2)
    scene.add(m)
    return m
  })
  // 花生
  const peanut = new THREE.Group()
  {
    const pm = new THREE.MeshStandardMaterial({ color: 0xd9b47a, roughness: 0.7 })
    for (const z of [-0.025, 0.025]) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 12), pm); s.position.z = z; s.scale.set(1, 1, 1.1); peanut.add(s) }
  }
  scene.add(peanut)
  const pn = { x: 0.2, z: 1.9, held: false }
  peanut.position.set(pn.x, 0.03, pn.z)

  const tmpV = new THREE.Vector3(), tmpU = new THREE.Vector3(), tmpR = new THREE.Vector3()
  const showMuscle = { on: true }
  function update(): { pos: THREE.Vector3; tq: THREE.Quaternion } {
    const { pos, q: tq } = simulate(zones)
    const P = geo.attributes.position
    for (let i = 0; i <= N; i++) {
      const qq = Qt[i], r = Rad[i], wr = 0.045 * (0.25 + clamp(Comp[i] * 2.4 + (ActS[i].Ld + ActS[i].Lu + ActS[i].Lr + ActS[i].Ll) * 0.15, 0, 1)) * r
      const rr = r + wr * Math.sin(ArcS[i] * 105)
      tmpR.set(1, 0, 0).applyQuaternion(qq)
      tmpU.set(0, 1, 0).applyQuaternion(qq)
      for (let k = 0; k < M; k++) {
        const a = (k / M) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a)
        P.setXYZ(i * M + k, Pos[i].x + (tmpR.x * c + tmpU.x * s) * rr, Pos[i].y + (tmpR.y * c + tmpU.y * s) * rr, Pos[i].z + (tmpR.z * c + tmpU.z * s) * rr)
      }
    }
    tmpV.set(0, 0, 1).applyQuaternion(Qt[N])
    P.setXYZ(vcount - 1, Pos[N].x + tmpV.x * 0.02, Pos[N].y + tmpV.y * 0.02, Pos[N].z + tmpV.z * 0.02)
    P.needsUpdate = true
    geo.computeVertexNormals()
    skinMat.transparent = showMuscle.on
    skinMat.opacity = showMuscle.on ? 0.26 : 1
    skinMat.depthWrite = !showMuscle.on
    lines.visible = dots.visible = showMuscle.on
    if (showMuscle.on) {
      const lp = lg.attributes.position, lc = lg.attributes.color
      let o = 0, di = 0
      const dp = dg.attributes.position, dc = dg.attributes.color
      const dot = (a: THREE.Vector3, col: Col, br: number): void => { dp.setXYZ(di, a.x, a.y, a.z); dc.setXYZ(di, col[0] * br, col[1] * br, col[2] * br); di++ }
      const put = (a: THREE.Vector3, b: THREE.Vector3, col: Col, br: number): void => {
        dot(a, col, br * 0.9)
        lp.setXYZ(o, a.x, a.y, a.z); lc.setXYZ(o, col[0] * br, col[1] * br, col[2] * br); o++
        lp.setXYZ(o, b.x, b.y, b.z); lc.setXYZ(o, col[0] * br, col[1] * br, col[2] * br); o++
      }
      const pt = (i: number, ang: number, rad: number): THREE.Vector3 => {
        const qq = Qt[i]
        tmpR.set(1, 0, 0).applyQuaternion(qq)
        tmpU.set(0, 1, 0).applyQuaternion(qq)
        const c = Math.cos(ang), s = Math.sin(ang)
        return new THREE.Vector3(Pos[i].x + (tmpR.x * c + tmpU.x * s) * rad, Pos[i].y + (tmpR.y * c + tmpU.y * s) * rad, Pos[i].z + (tmpR.z * c + tmpU.z * s) * rad)
      }
      const defs: [string, number, 'Lu' | 'Ld' | 'Ll' | 'Lr'][] = [['up', Math.PI / 2, 'Lu'], ['down', -Math.PI / 2, 'Ld'], ['left', Math.PI, 'Ll'], ['right', 0, 'Lr']]
      for (const [nm, ang, key] of defs) for (let i = 0; i < N; i++) put(pt(i, ang, Rad[i] * 0.72), pt(i + 1, ang, Rad[i + 1] * 0.72), LC[nm], 0.18 + 1.25 * ActS[i][key])
      for (let i = 0; i < N; i++) {
        const t0 = ArcS[i] * 4.2, t1 = ArcS[i + 1] * 4.2
        put(pt(i, t0, Rad[i] * 0.88), pt(i + 1, t1, Rad[i + 1] * 0.88), LC.cw, 0.12 + 1.3 * ActS[i].Hcw)
        put(pt(i, -t0 + 1.5, Rad[i] * 0.88), pt(i + 1, -t1 + 1.5, Rad[i + 1] * 0.88), LC.ccw, 0.12 + 1.3 * ActS[i].Hccw)
      }
      for (let i = 0; i < N; i += 5) for (let k = 0; k < M; k++) { const a0 = (k / M) * Math.PI * 2, a1 = ((k + 1) / M) * Math.PI * 2; put(pt(i, a0, Rad[i] * 0.94), pt(i, a1, Rad[i] * 0.94), LC.rad, 0.1 + 1.2 * ActS[i].R) }
      for (; o < lp.count; o++) { lp.setXYZ(o, 0, -9, 0); lc.setXYZ(o, 0, 0, 0) }
      lp.needsUpdate = lc.needsUpdate = true
      for (; di < DOTS; di++) { dp.setXYZ(di, 0, -9, 0); dc.setXYZ(di, 0, 0, 0) }
      dp.needsUpdate = dc.needsUpdate = true
    }
    const gap = 0.006 + 0.034 * (1 - pinch)
    fingers.forEach((f, i) => {
      tmpU.set(0, 1, 0).applyQuaternion(tq)
      tmpV.set(0, 0, 1).applyQuaternion(tq)
      f.position.copy(pos).addScaledVector(tmpU, i ? -gap : gap).addScaledVector(tmpV, 0.01)
      f.quaternion.copy(tq)
    })
    if (pn.held) { tmpV.set(0, 0, 1).applyQuaternion(tq); peanut.position.copy(pos).addScaledVector(tmpV, 0.08); peanut.quaternion.copy(tq) }
    else { peanut.position.set(pn.x, 0.03, pn.z); peanut.rotation.set(0, 0.6, 0) }
    return { pos, tq }
  }

  // ---------- 逆運動 ----------
  const solveKeys: Key[] = ['m', 'bp', 'by', 'R']
  function cost(z: Zone[], goal: THREE.Vector3, down: number): number {
    const { pos, q: tq } = simulate(z, false)
    fw.set(0, 0, 1).applyQuaternion(tq)
    let c = pos.distanceToSquared(goal) * 6 + down * (1 + fw.y) * 0.35
    for (const zz of z) c += 0.012 * (zz.m * zz.m + zz.R * zz.R + zz.bp * zz.bp * 0.1 + zz.by * zz.by * 0.1)
    return c
  }
  function ikStep(goal: THREE.Vector3, down: number, iters = 4): void {
    for (let it = 0; it < iters; it++) {
      const base = cost(zones, goal, down), g: number[] = []
      for (let k = 0; k < 3; k++) for (const key of solveKeys) {
        const v = zones[k][key]
        zones[k][key] = v + 0.02
        g.push((cost(zones, goal, down) - base) / 0.02)
        zones[k][key] = v
      }
      let gi = 0
      const norm = Math.hypot(...g) || 1
      for (let k = 0; k < 3; k++) for (const key of solveKeys) {
        const lo = key === 'bp' || key === 'by' ? -1 : 0
        zones[k][key] = clamp(zones[k][key] - (g[gi++] / norm) * Math.min(0.1, 0.4 * Math.sqrt(base) + 0.01), lo, 1)
      }
    }
  }

  // ---------- 自動示範 ----------
  const demo = { on: false, t: 0, phase: 'reach' }
  const MOUTH = new THREE.Vector3(0, 1.45, 1.9)
  function demoStep(dt: number): void {
    demo.t += dt
    const tip = simulate(zones, false).pos
    let goal: THREE.Vector3, down = 0
    const place = (): void => { pn.x = (Math.random() - 0.5) * 1.0; pn.z = 1.7 + Math.random() * 0.6 }
    if (demo.phase === 'reach') { goal = new THREE.Vector3(pn.x, 0.07, pn.z); down = 1; pinchT = 0.1; if ((tip.distanceTo(goal) < 0.07 && demo.t > 1.2) || demo.t > 9) { demo.phase = 'grasp'; demo.t = 0 } }
    else if (demo.phase === 'grasp') { goal = new THREE.Vector3(pn.x, 0.05, pn.z); down = 1; pinchT = 1; if (demo.t > 0.7) { pn.held = true; demo.phase = 'lift'; demo.t = 0 } }
    else if (demo.phase === 'lift') { goal = MOUTH; pinchT = 1; if ((tip.distanceTo(goal) < 0.12 && demo.t > 1.5) || demo.t > 6) { demo.phase = 'eat'; demo.t = 0 } }
    else if (demo.phase === 'eat') { goal = MOUTH; pinchT = 1; if (demo.t > 0.8) { pn.held = false; peanut.visible = false; demo.phase = 'reset'; demo.t = 0 } }
    else { goal = new THREE.Vector3(0.1, 0.9, 1.9); pinchT = 0.3; if (demo.t > 1.2) { place(); peanut.visible = true; demo.phase = 'reach'; demo.t = 0 } }
    ikStep(goal, down, 5)
    ui.sync()
  }

  // ---------- 橫切面 ----------
  function drawSection(): void {
    const s = +rS.value, i = Math.round(s * N), A = ActS[i], Wd = 428, cx = Wd / 2, cy = Wd / 2
    xg.clearRect(0, 0, Wd, Wd)
    const ratio = Rad[i] / (A.r0 ?? 1), Rr = 130 * clamp(ratio, 0.5, 1.7)
    xg.strokeStyle = '#3a475f'; xg.setLineDash([6, 6]); xg.beginPath(); xg.arc(cx, cy, 130, 0, 7); xg.stroke(); xg.setLineDash([])
    xg.fillStyle = '#6f685f'; xg.beginPath(); xg.arc(cx, cy, Rr, 0, 7); xg.fill()
    xg.fillStyle = '#4b463f'; xg.beginPath(); xg.arc(cx, cy, Rr * 0.88, 0, 7); xg.fill()
    for (let k = 0; k < 36; k++) { const a = k / 36 * Math.PI * 2; xg.strokeStyle = `rgba(170,210,255,${0.12 + 0.8 * A.R})`; xg.lineWidth = 1 + 2 * A.R; xg.beginPath(); xg.moveTo(cx + Math.cos(a) * Rr * 0.22, cy + Math.sin(a) * Rr * 0.22); xg.lineTo(cx + Math.cos(a) * Rr * 0.84, cy + Math.sin(a) * Rr * 0.84); xg.stroke() }
    const bund: [number, number, 'Lu' | 'Ld' | 'Ll' | 'Lr', Col, string][] = [[0, -1, 'Lu', LC.up, '上'], [0, 1, 'Ld', LC.down, '下'], [-1, 0, 'Ll', LC.left, '左'], [1, 0, 'Lr', LC.right, '右']]
    for (const [dx, dy, key, c, nm] of bund) {
      const a = A[key], rr = Rr * 0.56, size = 14 + 30 * a
      xg.fillStyle = `rgba(${c[0] * 255 | 0},${c[1] * 255 | 0},${c[2] * 255 | 0},${0.35 + 0.65 * a})`; xg.beginPath(); xg.ellipse(cx + dx * rr, cy + dy * rr, size, size * 0.75, 0, 0, 7); xg.fill()
      xg.fillStyle = '#fff'; xg.font = '22px sans-serif'; xg.textAlign = 'center'; xg.fillText(nm, cx + dx * rr, cy + dy * rr + 7)
    }
    xg.lineWidth = 6; xg.strokeStyle = `rgba(230,100,255,${0.15 + 0.85 * A.Hcw})`; xg.beginPath(); xg.arc(cx, cy, Rr * 0.94, 0.2, 1.4); xg.stroke()
    xg.strokeStyle = `rgba(255,255,100,${0.15 + 0.85 * A.Hccw})`; xg.beginPath(); xg.arc(cx, cy, Rr * 0.94, 3.3, 4.5); xg.stroke()
    xg.fillStyle = '#2b2824'; xg.beginPath(); xg.arc(cx, cy, Rr * 0.14, 0, 7); xg.fill()
    xg.fillStyle = '#9aa6bb'; xg.font = '20px sans-serif'; xg.textAlign = 'left'; xg.fillText(`直徑 ${(ratio * 100) | 0}%（虛線＝放鬆時）`, 10, 24)
  }

  // ---------- UI ----------
  let tweenOn = false
  const PRESETS: Record<string, number[][]> = {
    '放鬆下垂': [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]],
    '伸長前探': [[0.1, -0.2, 0, 0.9, 0], [0.1, -0.15, 0, 1, 0], [0, -0.1, 0, 1, 0]],
    '捲曲抓握': [[0.2, -0.1, 0, 0.1, 0], [0.4, 0.3, 0, 0, 0], [0.7, 1, 0, 0, 0]],
    '吸水Ｓ形': [[0.3, -0.7, 0, 0, 0], [0.3, 0.4, 0, 0, 0], [0.6, 1, 0, 0, 0]],
    '側向掃動': [[0.2, -0.1, 0.5, 0.3, 0], [0.3, -0.1, 0.8, 0.3, 0], [0.2, 0, 1, 0.3, 0]],
    '扭轉': [[0.4, -0.3, 0, 0.3, 0.3], [0.4, -0.2, 0, 0.3, 0.8], [0.3, 0, 0, 0.2, 1]],
    '硬挺（舉重）': [[1, -0.3, 0, 1, 0], [1, -0.2, 0, 1, 0], [0.8, 0, 0, 0.8, 0]],
  }
  const SLIDERS: [Key, string, number, number][] = [['m', '縱向肌・收縮', 0, 1], ['bp', '上下彎曲', -1, 1], ['by', '左右彎曲', -1, 1], ['R', '徑向肌・伸長', 0, 1], ['tw', '螺旋肌・扭轉', -1, 1]]
  const bDemo = el('button', undefined, '自動示範：撿花生')
  const stopDemo = (): void => { demo.on = false; bDemo.classList.remove('on'); pn.held = false; peanut.visible = true }
  const ui = (() => {
    let zi = 2
    el('h3', undefined, '肌肉控制', ctl)
    const tabs = el('div', 'tabs', undefined, ctl)
    const rows = el('div', undefined, undefined, ctl)
    const tabBtns = NAMES.map((n, i) => {
      const b = el('button', undefined, n, tabs)
      b.type = 'button'
      on(b, 'click', () => { zi = i; render() })
      return b
    })
    const inputs = {} as Record<Key, HTMLInputElement>
    for (const [k, label, lo, hi] of SLIDERS) {
      const r = el('div', 'row', undefined, rows)
      el('span', undefined, label, r)
      const inp = el('input', undefined, undefined, r)
      Object.assign(inp, { type: 'range', min: String(lo), max: String(hi), step: '0.01', value: '0' })
      inputs[k] = inp
      on(inp, 'input', () => { stopDemo(); target[zi][k] = zones[zi][k] = +inp.value; tweenOn = false })
    }
    const pr = el('div', 'row', undefined, rows)
    el('span', undefined, '鼻尖指・捏合', pr)
    const pinp = el('input', undefined, undefined, pr)
    Object.assign(pinp, { type: 'range', min: '0', max: '1', step: '0.01', value: '0' })
    on(pinp, 'input', () => { pinch = pinchT = +pinp.value })
    el('div', 'note', '選分段（基部／中段／尖端），每段的肌肉可獨立控制。', ctl)
    function sync(): void { for (const [k] of SLIDERS) inputs[k].value = String(zones[zi][k]); pinp.value = String(pinch) }
    function render(): void { tabBtns.forEach((b, i) => b.classList.toggle('on', i === zi)); sync() }
    render()
    return { sync }
  })()

  const presetBtns: HTMLButtonElement[] = []
  for (const [name, v] of Object.entries(PRESETS)) {
    const b = el('button', undefined, name, topBar)
    b.type = 'button'
    on(b, 'click', () => {
      stopDemo()
      v.forEach((a, i) => KEYS.forEach((k, j) => { target[i][k] = a[j] }))
      tweenOn = true
      pinchT = 0
      presetBtns.forEach((x) => x.classList.remove('on'))
      b.classList.add('on')
    })
    presetBtns.push(b)
  }
  topBar.appendChild(bDemo)
  bDemo.type = 'button'
  on(bDemo, 'click', () => {
    demo.on = !demo.on
    bDemo.classList.toggle('on', demo.on)
    if (demo.on) { demo.phase = 'reach'; demo.t = 0; tweenOn = false; pn.held = false; peanut.visible = true } else stopDemo()
  })
  const bMus = el('button', 'on', '顯示肌肉', topBar)
  bMus.type = 'button'
  on(bMus, 'click', () => { showMuscle.on = !showMuscle.on; bMus.classList.toggle('on', showMuscle.on) })
  // 窄的位置:說明面板預設收起,用按鈕展開
  const bInfo = el('button', 'tr-info-btn', '說明', topBar)
  bInfo.type = 'button'
  on(bInfo, 'click', () => { host.classList.toggle('info-open'); bInfo.classList.toggle('on', host.classList.contains('info-open')) })

  // 說明面板:全部用 createElement + textContent
  const para = (parts: (string | { b: string } | { sw: string })[], cls?: string): void => {
    const p = el('p', cls, undefined, info)
    for (const x of parts) {
      if (typeof x === 'string') p.appendChild(document.createTextNode(x))
      else if ('b' in x) el('b', undefined, x.b, p)
      else el('span', 'sw', undefined, p).style.background = x.sw
    }
  }
  el('h3', undefined, '大象鼻子為什麼能這麼精細？', info)
  el('h4', undefined, '沒有骨頭：肌肉靜水骨骼', info)
  para(['鼻子沒有骨頭和關節。肌肉本身同時負責「出力」和「支撐」，組織又幾乎壓不扁，所以', { b: '體積守恆' }, '：縮短就變粗，伸長就變細（看右下橫切面的直徑）。'])
  el('h4', undefined, '三個方向的肌肉', info)
  para([{ sw: '#ff7a7a' }, { sw: '#ffb833' }, { sw: '#66ff80' }, { sw: '#4db8ff' }, { b: '縱向肌' }, '：沿著長度。整條收縮＝縮短；只有一側收縮＝往那側彎。'])
  para([{ sw: '#e6f0ff' }, { b: '徑向肌' }, '：像環一樣橫切，收縮就把鼻子擠長、變細。'])
  para([{ sw: '#e666ff' }, { sw: '#ffff66' }, { b: '螺旋肌' }, '：左右兩組斜向，互相抵抗，決定扭轉的方向。'])
  el('h4', undefined, '精細的關鍵', info)
  para(['① 肌束數量極多（常被引用約四萬條，各研究數字不同），每一段都能獨立收縮，像許多小關節接在一起。'])
  para(['② 同一個彎曲量，在越細的尖端彎得越緊，所以尖端靈活、基部有力。'])
  para(['③ 縱肌與徑向肌', { b: '同時用力' }, '，鼻子就變硬能舉重；放鬆則靠重力下垂。'])
  para(['④ 鼻尖有指狀突起（非洲象兩個、亞洲象一個）和密集的觸覺感受器，可以捏起一粒花生。'])
  para(['這是教學用簡化模型（運動學近似），不是真實的生物力學運算。「自動示範」是用肌肉活化量反推去搆花生，看看要多少條肌肉配合。'], 'note')

  // ---------- 大小與迴圈 ----------
  let pr = 0
  const ratioFor = (): number => {
    const scale = host.clientWidth > 0 ? host.getBoundingClientRect().width / host.clientWidth : 1
    return Math.min(2, Math.max(0.1, Math.min(window.devicePixelRatio || 1, 2) * (scale > 0 ? scale : 1)))
  }
  function resize(): void {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight)
    pr = ratioFor()
    renderer.setPixelRatio(pr)
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  let ro: ResizeObserver | null = null
  if (typeof ResizeObserver === 'function') {
    ro = new ResizeObserver(() => resize())
    ro.observe(host)
  }
  resize()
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
    if (Math.abs(ratioFor() - pr) > 0.02) resize()
    if (demo.on) demoStep(dt)
    else if (tweenOn) {
      let d = 0
      for (let k = 0; k < 3; k++) for (const key of KEYS) { zones[k][key] = lerp(zones[k][key], target[k][key], 0.07); d += Math.abs(zones[k][key] - target[k][key]) }
      ui.sync()
      if (d < 0.002) tweenOn = false
    }
    pinch = lerp(pinch, pinchT, 0.15)
    update()
    drawSection()
    controls.update()
    renderer.render(scene, camera)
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
        const mat = m.material as THREE.Material | THREE.Material[] | undefined
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose())
        else mat?.dispose()
      })
      for (const d of disposables) d.dispose()
      renderer.forceContextLoss()
      for (const e of [canvas, topBar, ctl, info, sec]) e.remove()
    },
  }
}
