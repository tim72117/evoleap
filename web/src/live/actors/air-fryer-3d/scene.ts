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
type Poly = { p: Pt[]; L: number[]; len: number; f?: number[] } // f:每段速度倍率(沿折線的流速比)
type Flow = {
  hot: THREE.Points; wet: THREE.Points; oil: THREE.Points
  H: HotP[]; W: WetP[]; O: OilP[]
  spawnWet: (w: WetP) => void; spawnOil: (o: OilP) => void
  hotMist: THREE.Points; wetMist: THREE.Points; hotTr: Trail; wetTr: Trail
}
type HotP = { loop: Poly; s: number; v: number; th: number; ctr: boolean; pr: number; jr: number; jy: number; ch: number; cj: number }
type WetP = { kind: string; age: number; s: number; v: number; th: number; info: Poly; life: number; r: number; y: number; dth: number; dr: number; ch: number; cj: number }
type OilP = { on: boolean; a: number; r: number; y: number; vy: number; wait: number }
type Trail = { ls: THREE.LineSegments; count: number; T: number; hist: Float32Array; acc: number; primed: boolean }
type Unit = {
  root: THREE.Group; parts: Record<string, THREE.Group>; nuggets: THREE.Mesh[]; star: boolean; cx: number
  topCrisp: number; botCrisp: number; bottom: number; top: number; flow: Flow
}
type Layout = 'both' | 'flat' | 'star'

export type AirFryerView = { layout?: Layout; explode?: boolean; section?: boolean; flow?: boolean; reset?: boolean }

export function startAirFryer(host: HTMLElement, GLTF: GLTF): { dispose(): void; set(v: AirFryerView): void } {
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
  // 兩種底盤食物同高(底 0.30):海星墊在肋條(y 0.13–0.30)上;平底盤以實心厚墊(PAD)抬高到同高
  const foodTopBottom = (_star: boolean): { bottom: number; top: number } => { const base = 0.3; return { bottom: base, top: base + 0.26 } }

  // 海星底盤 5 條彎肋條(程式產生,依真實底盤照片):中心線為對數螺旋 θc(r)=RIB_PH+RIB_KAP·ln(RIB_RT/r)+i·72°,r 越小 θ 越大(往中心同向轉),
  // 肋條粒子旋轉與肋條造型共用同一組參數,所以粒子沿肋條間通道走。肋條 y 0.13–0.30,尖端 r=RIB_RT,根部 r≈0.17 埋在中央圓台(r≤0.2)內
  const RIB_N = 5, RIB_RT = 0.72, RIB_RR = 0.17, RIB_KAP = 1.2, RIB_PH = 0.3, RIB_SEC = TAU / RIB_N
  const ribHalfW = (r: number): number => 0.04 + 0.07 * Math.pow((RIB_RT - r) / (RIB_RT - RIB_RR), 0.7)
  const ribTheta = (r: number): number => RIB_PH + RIB_KAP * Math.log(RIB_RT / r)
  function buildRibGeometry(): THREE.BufferGeometry {
    const shapes: THREE.Shape[] = []
    const K = 28
    for (let i = 0; i < RIB_N; i++) {
      const L: [number, number][] = [], R: [number, number][] = []
      for (let k = 0; k <= K; k++) {
        const r = RIB_RT + (RIB_RR - RIB_RT) * (k / K)
        const th = ribTheta(r) + i * RIB_SEC
        const r2 = r - 0.004, th2 = ribTheta(r2) + i * RIB_SEC
        let tx = r2 * Math.cos(th2) - r * Math.cos(th), tz = r2 * Math.sin(th2) - r * Math.sin(th)
        const tl = Math.hypot(tx, tz); tx /= tl; tz /= tl
        const w = ribHalfW(r), px = r * Math.cos(th), pz = r * Math.sin(th)
        L.push([px - tz * w, pz + tx * w]); R.push([px + tz * w, pz - tx * w])
      }
      // 尖端圓頭
      const pts: [number, number][] = [...L]
      const tipC = [RIB_RT * Math.cos(ribTheta(RIB_RT) + i * RIB_SEC), RIB_RT * Math.sin(ribTheta(RIB_RT) + i * RIB_SEC)]
      const a0 = Math.atan2(L[0][1] - tipC[1], L[0][0] - tipC[0])
      const w0 = ribHalfW(RIB_RT)
      const mx = (L[1][0] + R[1][0]) / 2 - tipC[0], mz = (L[1][1] + R[1][1]) / 2 - tipC[1]
      const sideOf = (sgn: number): number => Math.cos(a0 + sgn * Math.PI / 2) * mx + Math.sin(a0 + sgn * Math.PI / 2) * mz
      const tipSign = sideOf(1) < sideOf(-1) ? 1 : -1 // 半圓往遠離肋條本體的那一側繞
      for (let q = 1; q < 6; q++) { const a = a0 + tipSign * (Math.PI * q / 6); pts.push([tipC[0] + Math.cos(a) * w0, tipC[1] + Math.sin(a) * w0]) }
      pts.push(...R)
      // 世界 (x,z) → 形狀 (x,-z):rotateX(-90°) 後對回世界
      const sh = new THREE.Shape()
      pts.forEach(([x, z], k) => (k ? sh.lineTo(x, -z) : sh.moveTo(x, -z)))
      shapes.push(sh)
    }
    const bev = 0.012
    const geo = new THREE.ExtrudeGeometry(shapes, { depth: 0.17 - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 6 })
    geo.rotateX(-Math.PI / 2)
    geo.translate(0, 0.13 + bev, 0)
    geo.computeVertexNormals()
    return geo
  }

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
    if (!star) {
      // 平底:把盤做成較厚的平盤(同盤半徑 0.88、頂面平、邊緣微圓角),盤頂從 0.125 墊到食物底 0.30;材質為平底盤真實材質 clone
      let pm: THREE.Material | null = null
      parts.plate.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !pm) pm = m.material as THREE.Material })
      if (pm) {
        const R = 0.88, Y0 = 0.12, rr = 0.03
        const prof: THREE.Vector2[] = [new THREE.Vector2(0, Y0), new THREE.Vector2(R, Y0), new THREE.Vector2(R, bottom - rr)]
        for (let i = 1; i <= 4; i++) { const t = (i / 4) * Math.PI / 2; prof.push(new THREE.Vector2(R - rr + Math.cos(t) * rr, bottom - rr + Math.sin(t) * rr)) }
        prof.push(new THREE.Vector2(0, bottom))
        const padMat = track((pm as THREE.Material).clone()) as THREE.MeshStandardMaterial
        padMat.side = THREE.DoubleSide
        const pad = new THREE.Mesh(track(new THREE.LatheGeometry(prof, 72)), padMat)
        pad.name = 'flatPad'
        parts.plate.add(pad)
      }
    }
    if (star) {
      // 海星:GLB 的 plate__star__ribs 設不可見(REQUIRED 節點不刪),改顯示程式產生的 5 條彎肋條 + 中央圓台,材質為原肋條材質 clone
      let rm: THREE.Material | null = null
      parts.plate.traverse((o) => {
        if (o.name !== 'plate__star__ribs') return
        o.visible = false
        o.traverse((q) => { const m = q as THREE.Mesh; if (m.isMesh && !rm) rm = m.material as THREE.Material })
      })
      if (rm) {
        const rmat = track((rm as THREE.Material).clone()) as THREE.MeshStandardMaterial
        rmat.side = THREE.DoubleSide
        const ribs = new THREE.Mesh(track(buildRibGeometry()), rmat)
        ribs.name = 'curvedRibs'
        parts.plate.add(ribs)
        const hub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.2, 0.2, 0.17, 40)), rmat)
        hub.position.y = 0.215
        hub.name = 'ribHub'
        parts.plate.add(hub)
      }
    }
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
  const polyInfo = (p: Pt[], f?: number[]): Poly => { const L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { p, L, len: L[L.length - 1], f } }
  const sample = (info: Poly, s: number, out: number[]): void => {
    const { p, L } = info
    let i = 1
    while (i < L.length - 1 && L[i] < s) i++
    const t = (s - L[i - 1]) / (L[i] - L[i - 1] || 1)
    out[0] = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t
    out[1] = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t
    out[2] = i - 1 // 所在線段索引(取該段速度倍率)
  }
  // 氣流路徑規則來自對目前結構的粗略模擬(軸對稱 (r,y) 多孔介質勢流,只求定性;規則摘要如下):
  //  · 風扇外送 → 護網縫隙 → 側邊風道下行;風道到抽屜牆以下變窄(r 0.97–1.05),流速約為上段的 2 倍
  //  · 約在 y 0.38 從抽屜/炸籃側壁通氣口(y 0.13–0.38)內折進入炸籃
  //  · 第二版模擬(v2):兩種底盤食物放同高(環 r 0.3–0.74、y 0.30–0.56),只差底盤;平底盤食物下方視為實心
  //  · 海星:通氣口後約 4 成氣流貼底(y≈0.21)經肋條通道向心匯聚(底部流速約風道的 0.5–0.65,近中心加速),由中央 r≈0.21–0.3 上升(前提:中心沒有食物);約 5 成走食物與炸籃網壁之間的窄縫(r≈0.79,流速≈風道 1.0)上升,其餘約 1 成滲過食物;過了食物頂緣再緩慢向內
  //  · 平底盤:氣流近 9 成走外緣窄縫上升(流速 1.6–1.85,約為海星窄縫的 1.6 倍)、越過食物頂緣(此處加速、剪切)再向內,約 1 成從側面滲入食物;中央幾乎無氣流。食物下方的「死角」在同高條件下只是中心孔的人為結果,不當證據
  //  · 烹調腔(r<0.84)上升流速只有風道的 0.4–0.6 倍,接近風扇入口(y>1.7)才快速收攏加速(2–4 倍)
  // 每段 f = 該段相對流速(風道上段=0.7,沿用既有節奏;模擬比值 ratio 以 0.7·ratio^0.8 壓縮,夾在 0.28–1.6)
  const PRE: Pt[] = [[0.12, 2.2], [0.55, 2.2], [0.96, 2.12], [0.965, 1.97], [0.965, 1.2], [1.01, 0.97], [1.01, 0.38]]
  const PRE_F = [1.7, 1.7, 0.7, 0.7, 0.9, 1.2]
  const route = (pts: Pt[], f: number[]): Poly => polyInfo([...PRE, ...pts], [...PRE_F, ...f])
  const LOOP_STAR_C = route([[0.93, 0.24], [0.6, 0.21], [0.33, 0.22], [0.26, 0.27], [0.21, 0.47], [0.31, 0.88], [0.3, 1.26], [0.24, 1.51], [0.1, 1.9], [0.1, 2.25], [0.12, 2.2]], [0.71, 0.45, 0.56, 0.76, 0.88, 0.61, 0.42, 0.49, 1.6, 1.4, 1])
  const LOOP_STAR_G = route([[0.93, 0.33], [0.81, 0.38], [0.78, 0.56], [0.71, 0.78], [0.69, 1.28], [0.63, 1.58], [0.51, 1.74], [0.12, 1.92], [0.1, 2.25], [0.12, 2.2]], [0.9, 0.77, 0.76, 0.52, 0.37, 0.34, 0.35, 1.6, 1.4, 1])
  const LOOP_FLAT = route([[0.93, 0.32], [0.81, 0.37], [0.79, 0.56], [0.69, 0.84], [0.62, 1.35], [0.55, 1.56], [0.41, 1.73], [0.12, 1.91], [0.1, 2.25], [0.12, 2.2]], [0.97, 1, 1.15, 0.68, 0.4, 0.36, 0.43, 1.6, 1.4, 1])
  // 海星中央路線(約 4 成)的旋轉:肋條通道內 dθ=κ·|dr|/r(對數螺旋,κ=tanα≈1.2,5 條肋條同向),出肋條後角動量近守恆再被黏滯衰減:Ω=COL_OM0·(0.26/r)·e^(-(y-0.27)/COL_DECAY)(rad/單位時間,風道流速=1),r 越小越快、設上限
  const COL_OM0 = 5, COL_DECAY = 0.6, COL_OM_MAX = 8
  const STAR_CENTER_SHARE = 0.6 // 教學示意:氣流模擬 v2 約 4 成(且僅中心無食物時),此處刻意提高到 6 成以凸顯海星導流的氣旋

  function makeFlow(u: Omit<Unit, 'flow'>): Flow {
    const hotN = 300, wetN = 190, oilN = 36
    const hot = makePoints(hotN, 0.11), wet = makePoints(wetN, 0.1), oil = makePoints(oilN, 0.1)
    u.root.add(hot, wet, oil)
    const hotMist = mistOf(hot, 0.9, 0.1), wetMist = mistOf(wet, 0.75, 0.16)
    const hotTr = makeTrail(130, 18), wetTr = makeTrail(70, 16)
    u.root.add(hotMist, wetMist, hotTr.ls, wetTr.ls)
    const H: HotP[] = [], W: WetP[] = [], O: OilP[] = []
    for (let i = 0; i < hotN; i++) {
      const ctr = u.star && Math.random() < STAR_CENTER_SHARE
      const loop = !u.star ? LOOP_FLAT : ctr ? LOOP_STAR_C : LOOP_STAR_G
      H.push({ loop, s: rnd(0, 12) % loop.len, v: rnd(1.1, 1.8), th: rnd(0, TAU), ctr, pr: -1, jr: rnd(-0.05, 0.05), jy: rnd(-0.04, 0.04), ch: 0, cj: rnd(-0.08, 0.08) })
    }
    const spawnWet = (w: WetP): void => {
      const kind = Math.random() < 0.58 ? 'top' : 'bot'
      w.kind = kind; w.age = 0; w.s = 0; w.v = rnd(0.7, 1.1)
      const a = rnd(0, TAU), r0 = rnd(0.25, 0.78)
      if (kind === 'top') {
        w.th = a; w.info = polyInfo([[r0, u.top + 0.02], [r0 * 0.7, 0.95], [0.12, 1.4], [0.1, 2.25], [0.14, 2.9], [0.2, 3.45]]); w.life = w.info.len / w.v
      } else if (u.star) {
        // 海星底面水氣:在肋條通道內(y 0.17–0.27)貼底向心,到 r≈0.26 後沿中央柱上升(同熱氣中央路線,不穿肋條與圓台)
        const rb = rnd(0.3, 0.75)
        w.ch = Math.floor(rnd(0, RIB_N)); w.cj = rnd(-0.08, 0.08)
        w.th = ribTheta(rb) + (w.ch + 0.5) * RIB_SEC + w.cj
        w.info = polyInfo([[rb, 0.17], [0.4, 0.2], [0.3, 0.24], [0.26, 0.27], [0.22, 0.47], [0.18, 0.88], [0.1, 1.3], [0.1, 2.25], [0.14, 2.9], [0.2, 3.45]]); w.life = w.info.len / w.v
      } else {
        w.kind = 'trap'; w.th = a; w.r = r0 + 0.05; w.y = rnd(0.31, 0.34); w.life = rnd(7, 13); w.v = 0
        w.dth = rnd(-0.12, 0.12); w.dr = rnd(-0.03, 0.03)
      }
    }
    for (let i = 0; i < wetN; i++) { const w = {} as WetP; spawnWet(w); w.age = rnd(0, w.life); w.s = w.age * w.v; W.push(w) }
    const spawnOil = (o: OilP): void => { o.on = u.star ? true : Math.random() < 0.35; o.a = rnd(0, TAU); o.r = rnd(0.15, 0.75)
      // 海星:油脂只落在肋條通道內(r 0.22–0.70,角度取該 r 的通道中心線加小抖動),不穿肋條與中央圓台
      if (u.star) { o.r = rnd(0.22, 0.7); o.a = ribTheta(o.r) + (Math.floor(rnd(0, RIB_N)) + 0.5) * RIB_SEC + rnd(-0.06, 0.06) }
      o.y = u.bottom; o.vy = 0; o.wait = rnd(0, 3) }
    for (let i = 0; i < oilN; i++) { const o = {} as OilP; spawnOil(o); o.y = rnd(u.star ? 0.13 : 0.05, u.bottom); o.vy = -rnd(0.2, 0.6); O.push(o) }
    return { hot, wet, oil, H, W, O, spawnWet, spawnOil, hotMist, wetMist, hotTr, wetTr }
  }

  const st = { explode: 0, expTarget: 0, section: false, flow: true, play: true, speed: 1, layout: 'both' as Layout, fit: 0, layers: { hot: true, wet: true, oil: true } }
  const units: Unit[] = [false, true].map((star, i) => {
    const base = buildUnit(star, i ? 2.9 : -2.9)
    return { ...base, flow: makeFlow(base) } as Unit
  })
  // makeFlow 把粒子加進 base.root;展開後 root/parts 仍是同一份參考,但 topCrisp 等純量要改在 units 上
  // 剖面時用模型真實材質做半透明牆:body/housing(單層外殼,內壁 r≈1.05)本身半透明;
  // 模型沒有內襯(只有 basket r≈0.9、drawer r≈0.97 到 y 0.95),所以在 y 0.97–1.94 補一道以 body 材質 clone 出的薄壁開口圓筒內襯(r 0.84–0.88,上下兩端開口),與外殼內壁 1.05 之間約 0.17 即為側邊風道
  const liners = new Map<Unit, THREE.Mesh>()
  const wallCaps = new Map<Unit, THREE.Group[]>()
  const LINER_RI = 0.84, LINER_RO = 0.88, LINER_Y0 = 0.97, LINER_Y1 = 1.94
  const capMat = track(new THREE.MeshBasicMaterial({ color: 0xb4b8c0, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }))
  for (const u of units) {
    const src = (u.parts.body.userData.ghosts as THREE.Material[])[0] as THREE.MeshStandardMaterial
    const lm = track(src.clone())
    lm.side = THREE.DoubleSide
    ;(u.parts.body.userData.ghosts as THREE.Material[]).push(lm)
    const m = new THREE.Mesh(track(new THREE.LatheGeometry([[LINER_RI, LINER_Y0], [LINER_RO, LINER_Y0], [LINER_RO, LINER_Y1], [LINER_RI, LINER_Y1], [LINER_RI, LINER_Y0]].map(([x, y]) => new THREE.Vector2(x, y)), 72)), lm)
    m.renderOrder = 0
    m.visible = false
    u.parts.body.add(m)
    liners.set(u, m)
    // 斷面蓋:切面(z=0)上外殼牆(x 1.05–1.10)與內襯(0.84–0.88)的實心窄條,中性灰金屬色;放在 z=-0.004 保留在被保留的那半
    // 各段掛在所屬零件群組下(外殼牆 body y 0.05–2.0 / housing y 2.0–3.0,內襯跟 body),展開時隨零件位移;群組本身 visible 統一由 updateUnit 控制
    const cap = (parent: THREE.Object3D, x0: number, x1: number, y0: number, y1: number): void => {
      for (const sg of [-1, 1]) {
        const q = new THREE.Mesh(track(new THREE.PlaneGeometry(x1 - x0, y1 - y0)), capMat)
        q.position.set(sg * (x0 + x1) / 2, (y0 + y1) / 2, -0.004)
        q.renderOrder = 1
        parent.add(q)
      }
    }
    const gBody = new THREE.Group(), gHousing = new THREE.Group()
    u.parts.body.add(gBody)
    u.parts.housing.add(gHousing)
    cap(gBody, 1.05, 1.10, 0.05, 2.0)
    cap(gHousing, 1.05, 1.10, 2.0, 3.0)
    cap(gBody, LINER_RI, LINER_RO, LINER_Y0, LINER_Y1)
    gBody.visible = gHousing.visible = false
    wallCaps.set(u, [gBody, gHousing])
    for (const o of [u.flow.hot, u.flow.wet, u.flow.oil, u.flow.hotMist, u.flow.wetMist, u.flow.hotTr.ls, u.flow.wetTr.ls]) o.renderOrder = 2
  }
  const tmp = [0, 0, 0]
  const SWIRL = 1.5
  const pale = new THREE.Color(0xeed39a), gold = new THREE.Color(0x9a4f12), cT = new THREE.Color(), cB = new THREE.Color(), cc0 = new THREE.Color()
  function updateUnit(u: Unit, dt: number): void {
    const k = 1 - Math.min(1, st.explode * 6)
    // 粒子在機殼內:非剖面時機殼不透明看不到;展開時已隱藏。只有氣流+剖面+未展開才更新/繪製
    const vis = st.flow && st.section && k > 0.02
    const f = u.flow
    // 內襯與斷面蓋掛在 body/housing 群組下、隨外殼位移;與粒子同為剖面且 k>0.02 才顯示(只有粒子吃 st.flow)
    const shell = st.section && k > 0.02
    liners.get(u)!.visible = shell
    for (const g of wallCaps.get(u)!) g.visible = shell
    f.hot.visible = f.hotMist.visible = f.hotTr.ls.visible = vis && st.layers.hot
    f.wet.visible = f.wetMist.visible = f.wetTr.ls.visible = vis && st.layers.wet
    f.oil.visible = vis && st.layers.oil
    const run = st.play ? dt * st.speed : 0
    if (st.play && st.flow) {
      u.topCrisp = Math.min(1, u.topCrisp + run * 0.04)
      u.botCrisp = Math.min(1, u.botCrisp + run * (u.star ? 0.036 : 0.004))
    }
    if (vis) {
      const pos = f.hot.geometry.attributes.position, col = f.hot.geometry.attributes.color
      for (let i = 0; i < f.H.length; i++) {
        const h = f.H[i]
        // 各段速度倍率來自氣流模擬(外送段快、風道上段 0.7、下段變窄加速、烹調腔上升慢、近風扇入口收攏加速)
        sample(h.loop, h.s, tmp) // 先取目前所在線段的速度倍率
        const prevS = h.s
        h.s = (h.s + h.v * run * h.loop.f![tmp[2]]) % h.loop.len
        if (h.s < prevS) h.pr = -1
        sample(h.loop, h.s, tmp)
        const turb = !u.star && tmp[1] < u.top + 0.3 && tmp[0] > 0.5 && tmp[0] < 0.9 // 只作用在炸籃內(風道下段 r≈1.01 不算),對照才公平
        const dtc = h.v * run * 0.7 // 模擬時間單位(風道上段流速=1)
        if (h.ctr && tmp[1] < 0.31 && tmp[0] < RIB_RT + 0.12 && tmp[0] > 0.2) {
          // 肋條通道:進入時選最近的一條通道,之後角度貼著肋條中心線(同一組螺旋參數)加半個扇區,r 變小 θ 同向增加
          const base = ribTheta(tmp[0])
          if (h.pr < 0 || h.pr > RIB_RT + 0.12) h.ch = Math.round((h.th - base) / RIB_SEC - 0.5)
          const target = base + (h.ch + 0.5) * RIB_SEC + h.cj
          const d = ((target - h.th + Math.PI) % TAU + TAU) % TAU - Math.PI
          h.th += d * Math.min(1, 30 * run)
        } else if (h.ctr && tmp[0] < 0.4) {
          // 中央上升柱(食物環中心孔,r≈0.3 以內):同向續轉,Ω=COL_OM0·(0.26/r)·e^(-(y-0.27)/COL_DECAY)(受 COL_OM_MAX 限制),r 越小越快、隨高度衰減
          h.th += Math.min(COL_OM_MAX, COL_OM0 * Math.exp(-Math.max(0, tmp[1] - 0.27) / COL_DECAY) * (0.26 / Math.max(tmp[0], 0.08))) * dtc
        }
        else h.th += (SWIRL / (tmp[0] + 0.3)) * run * (turb ? 0.2 : tmp[0] > 0.8 && tmp[1] > 0.7 ? 0.05 : 0.4) // 非肋條導流的氣流只剩風扇殘餘旋轉;風道內少繞圈,避免軌跡斜劃過烹調腔
        h.pr = tmp[0]
        if (turb) { h.th += rnd(-1, 1) * 0.5 * run; h.jr = Math.max(-0.14, Math.min(0.14, h.jr + rnd(-0.02, 0.02))); h.jy = Math.max(-0.1, Math.min(0.1, h.jy + rnd(-0.015, 0.015))) }
        // 風道壓縮權重:r 0.8→0.95 平滑由 0 到 1(不硬切,位置與抖動都連續,trail 不會被判瞬移)
        const wd = Math.min(1, Math.max(0, (tmp[0] - 0.8) / 0.15)), wg = wd * wd * (3 - 2 * wd)
        let r = Math.max(0.02, tmp[0] + h.jr * (1 - 0.6 * wg))
        const y = tmp[1] + h.jy
        if (y > u.bottom - 0.03 && y < u.top + 0.04 && r > 0.3 && r < 0.78) r = r < 0.54 ? 0.29 : 0.78 // 食物環(r≈0.3–0.74)不穿透:被推到內側中央柱或外側窄縫
        // 風道內的熱氣只放在保留的後半邊,且靠近切面兩側(|z|≤0.55r):切掉的前半邊沒有牆,不該有粒子飄在腔體前面;兩側風道才讀得出是通道
        // 壓縮方向與原方向按 wg 混合,連續過渡
        const sn = Math.abs(Math.sin(h.th)) * 0.55, cs = Math.sqrt(1 - sn * sn) * (Math.cos(h.th) < 0 ? -1 : 1)
        pos.setXYZ(i, (Math.cos(h.th) + (cs - Math.cos(h.th)) * wg) * r, y, (Math.sin(h.th) + (-sn - Math.sin(h.th)) * wg) * r)
        const heat = Math.min(1, Math.max(0.35, (y - 0.9) / 1.3 + 0.35))
        const sb = tmp[0] > 0.8 && tmp[1] > 0.7 ? (tmp[1] > 2.0 ? 0.5 : 1.8) : 1 // 側邊風道段提亮;頂部罩內橫向段降亮
        const cb = h.ctr && r < 0.4 && y < 1.5 ? 1.35 : 1 // 中央旋轉柱粒子略亮,方便看出螺旋
        col.setXYZ(i, k * 0.85 * sb * cb, k * (0.2 + 0.3 * (1 - heat)) * sb * cb, k * 0.03 * sb * cb)
      }
      pos.needsUpdate = col.needsUpdate = true
    }
    if (vis) {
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
          else if (tmp[1] < 0.31 && tmp[0] > 0.2 && tmp[0] < RIB_RT + 0.12) {
            // 肋條通道:角度貼肋條中心線(與熱氣同公式),粒子不會落在肋條實體上
            const target = ribTheta(tmp[0]) + (w.ch + 0.5) * RIB_SEC + w.cj
            const d = ((target - w.th + Math.PI) % TAU + TAU) % TAU - Math.PI
            w.th += d * Math.min(1, 30 * run)
          } else if (tmp[0] < 0.4) w.th += Math.min(COL_OM_MAX * 0.4, COL_OM0 * 0.4 * Math.exp(-Math.max(0, tmp[1] - 0.27) / COL_DECAY) * (0.26 / Math.max(tmp[0], 0.08))) * w.v * run * 0.7 // 中央柱同向、較弱的旋轉
          x = Math.cos(w.th) * tmp[0]; z = Math.sin(w.th) * tmp[0]; y = tmp[1]; b = fade
        }
        pos.setXYZ(i, x, y, z)
        col.setXYZ(i, k * 0.24 * b, k * 0.78 * b, k * 1.0 * b)
      }
      pos.needsUpdate = col.needsUpdate = true
    }
    if (vis) {
      stepTrail(f.hotTr, f.hot, run)
      stepTrail(f.wetTr, f.wet, run)
    } else f.hotTr.primed = f.wetTr.primed = false // 重新可見時由現有暖機機制從當前位置接起
    if (vis) {
      const pos = f.oil.geometry.attributes.position, col = f.oil.geometry.attributes.color
      for (let i = 0; i < f.O.length; i++) {
        const o = f.O[i]
        if (!o.on) { pos.setXYZ(i, 0, -9, 0); col.setXYZ(i, 0, 0, 0); continue }
        o.wait -= run
        if (o.wait > 0) { o.vy = 0; o.y = u.bottom; pos.setXYZ(i, Math.cos(o.a) * o.r, o.y, Math.sin(o.a) * o.r); col.setXYZ(i, k * 0.5, k * 0.4, 0); continue }
        if (!u.star) { f.spawnOil(o); o.wait = rnd(1, 4); continue } // 平底:油脂積在實心盤面上,不下落
        o.vy -= 2.2 * run
        o.y += o.vy * run
        if (o.y <= 0.13) { f.spawnOil(o); o.wait = rnd(0.5, 3) }
        pos.setXYZ(i, Math.cos(o.a) * o.r, Math.max(0.13, o.y), Math.sin(o.a) * o.r)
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
    const ghost = Math.min(1 - 0.7 * Math.min(1, st.explode * 4), st.section ? 0.3 : 1)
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
    // 腳本控制:把狀態套到畫面(和學員按按鈕同一條路);沒寫的欄位不動
    set(v) {
      if (v.layout && v.layout !== st.layout) { layBtns.forEach((x) => x.classList.toggle('on', x.dataset.l === v.layout)); st.layout = v.layout; applyLayout() }
      if (v.explode !== undefined) { st.expTarget = v.explode ? 1 : 0; bExp.classList.toggle('on', v.explode); rExp.value = String(st.expTarget) }
      if (v.section !== undefined && v.section !== st.section) setSection(v.section)
      if (v.flow !== undefined && v.flow !== st.flow) { st.flow = v.flow; bFlow.classList.toggle('on', v.flow) }
      if (v.reset) { units.forEach((u) => { u.topCrisp = u.botCrisp = 0 }); fitCamera(true); st.fit = 1.5 }
    },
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
