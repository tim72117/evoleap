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
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'

type Pt = [number, number]
type Poly = { p: Pt[]; L: number[]; len: number; f?: number[] } // f:每段速度倍率(沿折線的流速比)
type Flow = {
  hot: THREE.Points; wet: THREE.Points; oil: THREE.Points
  H: HotP[]; W: WetP[]; O: OilP[]
  spawnWet: (w: WetP) => void; spawnOil: (o: OilP) => void
  hotMist: THREE.Points; wetMist: THREE.Points; hotTr: Trail; wetTr: Trail
  streamHot: THREE.Mesh; streamWet: THREE.Mesh; smokeHot: THREE.Points; smokeWet: THREE.Points
}
type HotP = { loop: Poly; s: number; v: number; th: number; ctr: boolean; pr: number; jr: number; jy: number; ch: number; cj: number }
type WetP = { kind: string; age: number; s: number; v: number; th: number; info: Poly; life: number; r: number; y: number; dth: number; dr: number; ch: number; cj: number }
type OilP = { on: boolean; a: number; r: number; y: number; vy: number; wait: number }
type Trail = { ls: THREE.Mesh; halfW: number; count: number; T: number; hist: Float32Array; acc: number; primed: boolean }
type Unit = {
  root: THREE.Group; parts: Record<string, THREE.Group>; nuggets: THREE.Mesh[]; star: boolean; cx: number
  topCrisp: number; botCrisp: number; bottom: number; top: number; flow: Flow
}
type Layout = 'both' | 'flat' | 'star'

export type FlowStyle = 'particles' | 'streams' | 'both' | 'smoke' | 'heat'
export type Focus = 'all' | 'fan' | 'basket' | 'plate' | 'drawer'
/** 鏡頭:at 看哪個零件(NAMES 的 key,沒寫沿用 focus 或整台),zoom 倍率(1=剛好框住),yaw/pitch 視角度數(0,0=正面),spin 自動繞行(度/秒,0=停) */
export type Cam = { at?: string; zoom?: number; yaw?: number; pitch?: number; spin?: number }
export type AirFryerView = {
  layout?: Layout; explode?: boolean | number; section?: boolean; flow?: boolean; reset?: boolean; focus?: Focus
  only?: string[] | null; ghost?: string[]; cam?: Cam | null; speed?: number; play?: boolean; crisp?: number
  style?: FlowStyle; tags?: string[] | null; ui?: boolean; ms?: number
}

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
  for (const [l, t, on] of [['star', '海星導流底盤', true], ['flat', '平底盤', false]] as const) {
    const b = el('button', on ? 'lay on' : 'lay', t, bot)
    b.type = 'button'
    b.dataset.l = l
    layBtns.push(b)
  }
  const fsBtns: HTMLButtonElement[] = []
  for (const [v, t] of [['particles', '粒子'], ['streams', '流線'], ['both', '兩者'], ['smoke', '煙霧'], ['heat', '熱浪']] as const) {
    const b = el('button', v === 'particles' ? 'fs on' : 'fs', t, bot)
    b.type = 'button'
    b.dataset.fs = v
    b.title = '氣流表現:' + t
    fsBtns.push(b)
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
  // 熱浪:對整個畫面做細微的波動扭曲(像熱空氣讓後面景物晃動),只在各機器腔體的螢幕範圍內生效,越往上越強;只有「熱浪」模式開啟
  const heatUni = { tDiffuse: { value: null as THREE.Texture | null }, uTime: { value: 0 }, uAmp: { value: 0.0042 }, uR0: { value: new THREE.Vector4(0, 0, 0, 0) }, uR1: { value: new THREE.Vector4(0, 0, 0, 0) } }
  const heatPass = new ShaderPass({
    uniforms: heatUni,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform float uTime, uAmp; uniform vec4 uR0, uR1; varying vec2 vUv;
      float mask(vec4 r, vec2 uv){
        if (r.z <= r.x) return 0.0;
        vec2 c = (r.xy + r.zw) * 0.5, h = max((r.zw - r.xy) * 0.5, vec2(1e-3));
        vec2 d = abs(uv - c) / h;
        float m = (1.0 - smoothstep(0.75, 1.0, d.x)) * (1.0 - smoothstep(0.75, 1.0, d.y));
        return m * (0.35 + 0.65 * smoothstep(r.y, r.w, uv.y));
      }
      void main(){
        float m = max(mask(uR0, vUv), mask(uR1, vUv));
        vec2 off = vec2(sin(vUv.y * 48.0 + uTime * 3.0) + 0.6 * sin(vUv.y * 120.0 - uTime * 5.0 + vUv.x * 18.0), 0.5 * sin(vUv.x * 64.0 + uTime * 2.2)) * uAmp * m;
        gl_FragColor = texture2D(tDiffuse, vUv + off);
      }`,
  })
  heatPass.enabled = false
  composer.addPass(heatPass)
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
  const OFFS: Record<string, number> = { panel: 3.4, pcb: 2.9, cfan: 2.45, motor: 2.0, shield: 1.55, coil: 1.15, blades: 0.75, guard: 0.35, housing: 0.9, body: 0, basket: -0.4, plate: -1.1, drawer: -1.9, base: -2.8 }
  const MIDY: Record<string, number> = { panel: 3.12, pcb: 3.0, cfan: 2.88, motor: 2.6, shield: 2.35, coil: 2.22, blades: 2.1, guard: 1.97, housing: 2.5, body: 1.0, plate: 0.2, basket: 0.65, drawer: 0.45, base: -0.1 }
  // 兩種底盤食物同高(底 0.30):海星墊在肋條(y 0.13–0.30)上;平底盤以實心厚墊(PAD)抬高到同高
  const foodTopBottom = (_star: boolean): { bottom: number; top: number } => { const base = 0.37; return { bottom: base, top: base + 0.26 } }

  // 海星底盤(依 Philips TurboStar 實品):GLB v2 的 plate__star__ribs 是盤面塑出的 4 道旋轉寬脊,脊線相位 θ = RIB_K·r + i·90°(Blender make.py 同一組參數),
  // 導流溝在兩脊之間((i+0.5)·90°)。粒子旋轉與盤面造型共用這組參數,所以粒子從外緣被導成漩渦狀往中心。
  const RIB_N = 4, RIB_RT = 0.88, RIB_K = 1.7, RIB_SEC = TAU / RIB_N
  const ribTheta = (r: number): number => RIB_K * r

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
      // 平底:把盤做成較厚的平盤(同盤半徑 0.88、頂面平、邊緣微圓角),盤頂 0.28;材質為平底盤真實材質 clone
      let pm: THREE.Material | null = null
      parts.plate.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !pm) pm = m.material as THREE.Material })
      if (pm) {
        const R = 0.88, Y0 = 0.12, rr = 0.03, padTop = 0.28 // 平底盤頂面在網籃底(0.34)下方,與海星盤脊頂(0.30)相近
        const prof: THREE.Vector2[] = [new THREE.Vector2(0, Y0), new THREE.Vector2(R, Y0), new THREE.Vector2(R, padTop - rr)]
        for (let i = 1; i <= 4; i++) { const t = (i / 4) * Math.PI / 2; prof.push(new THREE.Vector2(R - rr + Math.cos(t) * rr, padTop - rr + Math.sin(t) * rr)) }
        prof.push(new THREE.Vector2(0, padTop))
        const padMat = track((pm as THREE.Material).clone()) as THREE.MeshStandardMaterial
        padMat.side = THREE.DoubleSide
        const pad = new THREE.Mesh(track(new THREE.LatheGeometry(prof, 72)), padMat)
        pad.name = 'flatPad'
        parts.plate.add(pad)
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
      parts.basket.add(m) // 食物在網籃上,爆炸時跟著網籃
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
  // 尾線做成面向相機的細帶(WebGL 的線寬固定 1px,加不寬):每段一個四邊形,寬度從頭到尾遞減
  function makeTrail(count: number, T: number, halfW: number): Trail {
    const geo = track(new THREE.BufferGeometry())
    const segs = count * (T - 1)
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(segs * 4 * 3), 3))
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(segs * 4 * 3), 3))
    const idx = new Uint32Array(segs * 6)
    for (let q = 0; q < segs; q++) { const v = q * 4; idx.set([v, v + 1, v + 2, v + 2, v + 1, v + 3], q * 6) }
    geo.setIndex(new THREE.BufferAttribute(idx, 1))
    const ls = new THREE.Mesh(geo, track(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })))
    ls.frustumCulled = false
    return { ls, halfW, count, T, hist: new Float32Array(count * T * 3), acc: 0, primed: false }
  }
  const P_BRIGHT = 0.5 // 熱氣/水氣粒子(含霧氣、尾線,三者共用頂點色)整體亮度倍率;1 = 原亮度
  const TRAIL_K = 0.65 // 尾線相對粒子顏色的亮度係數(加法混合,尾線疊在一起處較亮,故略低於粒子)
  const camLocal = new THREE.Vector3()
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
    camLocal.copy(camera.position); tr.ls.worldToLocal(camLocal)
    let q = 0
    for (let i = 0; i < count; i++) {
      const o = i * T * 3, r = C.getX(i) * TRAIL_K, g = C.getY(i) * TRAIL_K, b = C.getZ(i) * TRAIL_K
      for (let j = 0; j < T - 1; j++) {
        const a = o + j * 3, c2 = o + (j + 1) * 3
        const dx = hist[c2] - hist[a], dy = hist[c2 + 1] - hist[a + 1], dz = hist[c2 + 2] - hist[a + 2]
        const jump = Math.hypot(dx, dy, dz) > 0.7
        const f1 = jump ? 0 : Math.pow(1 - j / (T - 1), 1.6), f2 = jump ? 0 : Math.pow(1 - (j + 1) / (T - 1), 1.6)
        // 側向 = 線段方向 × 視線方向(單位化),兩端各乘遞減的半寬
        const vx = (hist[a] + hist[c2]) / 2 - camLocal.x, vy = (hist[a + 1] + hist[c2 + 1]) / 2 - camLocal.y, vz = (hist[a + 2] + hist[c2 + 2]) / 2 - camLocal.z
        let sx = dy * vz - dz * vy, sy = dz * vx - dx * vz, sz = dx * vy - dy * vx
        const sl = Math.hypot(sx, sy, sz) || 1; sx /= sl; sy /= sl; sz /= sl
        const w1 = tr.halfW * (0.25 + 0.75 * f1), w2 = tr.halfW * (0.25 + 0.75 * f2)
        gp.setXYZ(q, hist[a] - sx * w1, hist[a + 1] - sy * w1, hist[a + 2] - sz * w1); gc.setXYZ(q, r * f1, g * f1, b * f1); q++
        gp.setXYZ(q, hist[a] + sx * w1, hist[a + 1] + sy * w1, hist[a + 2] + sz * w1); gc.setXYZ(q, r * f1, g * f1, b * f1); q++
        gp.setXYZ(q, hist[c2] - sx * w2, hist[c2 + 1] - sy * w2, hist[c2 + 2] - sz * w2); gc.setXYZ(q, r * f2, g * f2, b * f2); q++
        gp.setXYZ(q, hist[c2] + sx * w2, hist[c2 + 1] + sy * w2, hist[c2 + 2] + sz * w2); gc.setXYZ(q, r * f2, g * f2, b * f2); q++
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
  const LOOP_STAR_G = route([[0.93, 0.33], [0.81, 0.38], [0.78, 0.56], [0.71, 0.78], [0.69, 1.28], [0.63, 1.58], [0.51, 1.74], [0.12, 1.92], [0.1, 2.25], [0.12, 2.2]], [0.9, 0.77, 0.76, 0.52, 0.37, 0.34, 0.35, 1.6, 1.4, 1])
  // 平底盤:熱氣到底部後橫向攤開,在整個盤面各半徑垂直均勻上升(不繞圈、不亂流),近風扇入口才收攏
  // 海星:熱氣沿旋轉脊間通道貼底向心,到各自的半徑 rc 後在整個烹調腔(各半徑)螺旋上升,近風扇入口才收攏;rc 各粒子不同,所以不會擠成一束
  const starRise = (rc: number): Poly => route([[0.93, 0.24], [(0.93 + rc) / 2, 0.21], [rc, 0.22], [rc, 0.36], [rc, 1.55], [0.12, 1.92], [0.1, 2.25], [0.12, 2.2]], [0.71, 0.5, 0.5, 0.7, 0.5, 1.6, 1.4, 1])
  const flatRise = (rr: number): Poly => route([[0.93, 0.32], [rr, 0.34], [rr, 1.62], [0.12, 1.91], [0.1, 2.25], [0.12, 2.2]], [0.9, 0.8, 0.5, 1.6, 1.4, 1])
  // 海星中央路線(約 4 成)的旋轉:肋條通道內 dθ=κ·|dr|/r(對數螺旋,κ=tanα≈1.2,5 條肋條同向),出肋條後角動量近守恆再被黏滯衰減:Ω=COL_OM0·(0.26/r)·e^(-(y-0.27)/COL_DECAY)(rad/單位時間,風道流速=1),r 越小越快、設上限
  const COL_OM0 = 6, COL_DECAY = 1.1, COL_OM_MAX = 10
  const STAR_VORTEX = 0.65 // 海星熱氣/水氣走中央旋渦(半徑 0.1–0.5)的比例,其餘在外圈散開
  const STAR_CENTER_SHARE = 1 // 教學示意:海星導流的熱氣全部走旋渦路線(經旋轉的脊間通道向心,再沿中央柱螺旋上升)

  // ---------- 流線(水流感):沿與粒子完全相同的路線畫一條條面向相機的細帶,帶面用著色器做沿流向移動的亮帶 ----------
  // 曲線是用 stepHot / stepWetPath 預先模擬出來的(一次性),所以海星的旋渦、平底盤的垂直上升都和粒子一致。
  // 一個機器的熱氣流線合併成 1 個網格、水氣流線 1 個網格(各 1 個 draw call),亮帶由時間 uniform 推動(暫停/速度跟著走)。
  const streamTime = { value: 0 }
  const STREAM_W = 0.028 // 帶半寬(世界單位)
  const STREAM_FREQ = 0.9 // 亮帶密度(每單位弧長的亮帶數)
  type Curve = { p: number[]; seed: number }
  function curveHot(u: Unit, loop: Poly, th0: number, cj: number, seed: number): Curve {
    const h: HotP = { loop, s: 0, v: 1.4, th: th0, ctr: u.star, pr: -1, jr: 0, jy: 0, ch: 0, cj }
    const p: number[] = []
    for (let n = 0; n < 4000; n++) {
      const prev = h.s
      stepHot(u, h, 0.02)
      if (h.s < prev) break
      p.push(HOUT.x, HOUT.y, HOUT.z)
    }
    return { p, seed }
  }
  function curveWet(u: Unit, w: WetP, seed: number): Curve {
    const p: number[] = []
    for (let n = 0; n < 4000 && w.s < w.info.len - 1e-3; n++) {
      stepWetPath(u, w, 0.02)
      p.push(Math.cos(w.th) * tmp[0], tmp[1], Math.sin(w.th) * tmp[0])
    }
    return { p, seed }
  }
  function buildStreamMesh(curves: Curve[], color: [number, number, number]): THREE.Mesh {
    let verts = 0
    for (const c of curves) verts += (c.p.length / 3) * 2
    const pos = new Float32Array(verts * 3), tan = new Float32Array(verts * 3), info = new Float32Array(verts * 4)
    const idx: number[] = []
    let vi = 0
    for (const c of curves) {
      const n = c.p.length / 3
      if (n < 2) continue
      const sAbs = new Float32Array(n)
      for (let i = 1; i < n; i++) sAbs[i] = sAbs[i - 1] + Math.hypot(c.p[i * 3] - c.p[i * 3 - 3], c.p[i * 3 + 1] - c.p[i * 3 - 2], c.p[i * 3 + 2] - c.p[i * 3 - 1])
      const total = sAbs[n - 1] || 1
      const base = vi
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1)
        let tx = c.p[b * 3] - c.p[a * 3], ty = c.p[b * 3 + 1] - c.p[a * 3 + 1], tz = c.p[b * 3 + 2] - c.p[a * 3 + 2]
        const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl
        for (const side of [-1, 1]) {
          pos.set([c.p[i * 3], c.p[i * 3 + 1], c.p[i * 3 + 2]], vi * 3)
          tan.set([tx, ty, tz], vi * 3)
          info.set([side, sAbs[i], sAbs[i] / total, c.seed], vi * 4)
          vi++
        }
      }
      for (let i = 0; i < n - 1; i++) { const q = base + i * 2; idx.push(q, q + 1, q + 2, q + 2, q + 1, q + 3) }
    }
    const geo = track(new THREE.BufferGeometry())
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('aTan', new THREE.BufferAttribute(tan, 3))
    geo.setAttribute('aInfo', new THREE.BufferAttribute(info, 4))
    geo.setIndex(idx)
    const mat = track(new THREE.ShaderMaterial({
      uniforms: { uTime: streamTime, uWidth: { value: STREAM_W }, uFreq: { value: STREAM_FREQ }, uBright: { value: P_BRIGHT * 1.7 }, uColor: { value: new THREE.Vector3(...color) } },
      vertexShader: `
        attribute vec3 aTan; attribute vec4 aInfo;
        uniform float uWidth;
        varying float vSide; varying float vS; varying float vFrac; varying float vSeed;
        #include <clipping_planes_pars_vertex>
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          vec3 t = normalize((modelViewMatrix * vec4(aTan, 0.0)).xyz);
          vec2 n = normalize(vec2(-t.y, t.x) + vec2(1e-5));
          mvPosition.xy += n * aInfo.x * uWidth;
          vSide = aInfo.x; vS = aInfo.y; vFrac = aInfo.z; vSeed = aInfo.w;
          gl_Position = projectionMatrix * mvPosition;
          #include <clipping_planes_vertex>
        }`,
      fragmentShader: `
        uniform vec3 uColor; uniform float uTime; uniform float uBright; uniform float uFreq;
        varying float vSide; varying float vS; varying float vFrac; varying float vSeed;
        #include <clipping_planes_pars_fragment>
        void main() {
          #include <clipping_planes_fragment>
          float edge = smoothstep(0.0, 1.0, 1.0 - abs(vSide));
          float ph = fract(vS * uFreq - uTime * 0.8 + vSeed);
          float band = pow(0.5 + 0.5 * cos(6.28318 * ph), 4.0);
          float ends = smoothstep(0.0, 0.05, vFrac) * (1.0 - smoothstep(0.93, 1.0, vFrac));
          float a = (0.22 + 0.78 * band) * edge * ends * uBright;
          gl_FragColor = vec4(uColor * a, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, clipping: true,
    }))
    const m = new THREE.Mesh(geo, mat)
    m.frustumCulled = false
    m.visible = false
    return m
  }
  function buildStreams(u: Omit<Unit, 'flow'>, spawnWet: (w: WetP) => void): { streamHot: THREE.Mesh; streamWet: THREE.Mesh } {
    const uu = u as Unit
    const G = 0.61803
    const hot: Curve[] = []
    if (u.star) {
      for (let i = 0; i < 9; i++) hot.push(curveHot(uu, starRise(Math.sqrt(0.01 + ((i + 0.5) / 9) * 0.24)), TAU * ((i * G) % 1), (((i * G * 3) % 1) - 0.5) * 1.2, (i * G) % 1))
      for (let i = 0; i < 5; i++) hot.push(curveHot(uu, starRise(Math.sqrt(0.25 + ((i + 0.5) / 5) * 0.4556)), TAU * (((i + 9) * G) % 1), ((((i + 9) * G * 3) % 1) - 0.5) * 1.2, ((i + 9) * G) % 1))
    } else {
      for (let i = 0; i < 12; i++) hot.push(curveHot(uu, flatRise(0.12 + 0.72 * Math.sqrt((i + 0.5) / 12)), TAU * ((i * G) % 1), 0, (i * G) % 1))
    }
    const wet: Curve[] = []
    for (let i = 0, guard = 0; wet.length < 10 && guard < 200; guard++) {
      const w = {} as WetP
      spawnWet(w)
      if (w.kind === 'trap') continue
      w.s = 0
      wet.push(curveWet(uu, w, (i++ * G) % 1))
    }
    const streamHot = buildStreamMesh(hot, [0.95, 0.42, 0.06])
    const streamWet = buildStreamMesh(wet, [0.22, 0.68, 1.0])
    u.root.add(streamHot, streamWet)
    return { streamHot, streamWet }
  }

  function makeFlow(u: Omit<Unit, 'flow'>): Flow {
    const hotN = 300, wetN = 380, oilN = 36
    const hot = makePoints(hotN, 0.11), wet = makePoints(wetN, 0.1), oil = makePoints(oilN, 0.1)
    u.root.add(hot, wet, oil)
    const hotMist = mistOf(hot, 0.9, 0.1), wetMist = mistOf(wet, 0.75, 0.16)
    const hotTr = makeTrail(130, 30, 0.009), wetTr = makeTrail(140, 26, 0.0075)
    u.root.add(hotMist, wetMist, hotTr.ls, wetTr.ls)
    const H: HotP[] = [], W: WetP[] = [], O: OilP[] = []
    for (let i = 0; i < hotN; i++) {
      const ctr = u.star && Math.random() < STAR_CENTER_SHARE
      const rr = 0.12 + 0.72 * Math.sqrt(Math.random()) // 平底盤:出風沿整個盤面均勻上升(面積均勻分布)
      // 海星:65% 走中央旋渦(rc 0.1–0.5,面積均勻),35% 在外圈散開(rc 0.5–0.84)
      const rc = Math.random() < STAR_VORTEX ? Math.sqrt(0.01 + Math.random() * 0.24) : Math.sqrt(0.25 + Math.random() * 0.4556)
      const loop = !u.star ? flatRise(rr) : ctr ? starRise(rc) : LOOP_STAR_G
      H.push({ loop, s: rnd(0, 12) % loop.len, v: rnd(1.1, 1.8), th: rnd(0, TAU), ctr, pr: -1, jr: rnd(-0.05, 0.05), jy: rnd(-0.04, 0.04), ch: 0, cj: u.star ? rnd(-0.6, 0.6) : rnd(-0.08, 0.08) }) // 海星:通道內角度散開(±0.6 rad,通道寬 π/2),各粒子錯開相位
    }
    const spawnWet = (w: WetP): void => {
      const kind = Math.random() < 0.58 ? 'top' : 'bot'
      w.kind = kind; w.age = 0; w.s = 0; w.v = rnd(0.7, 1.1)
      const a = rnd(0, TAU), r0 = rnd(0.25, 0.78)
      if (kind === 'top') {
        w.th = a
        const rt = u.star ? (Math.random() < STAR_VORTEX ? Math.sqrt(0.01 + Math.random() * 0.24) : Math.sqrt(0.25 + Math.random() * 0.4556)) : r0 * 0.7
        w.info = polyInfo([[r0, u.top + 0.02], [rt, 0.95], [u.star ? rt : 0.12, 1.4], [0.12, 1.75], [0.1, 2.25], [0.14, 2.9], [0.2, 3.45]]); w.life = w.info.len / w.v
      } else if (u.star) {
        // 海星底面水氣:在肋條通道內(y 0.17–0.27)貼底向心,到 r≈0.26 後沿中央柱上升(同熱氣中央路線,不穿肋條與圓台)
        const rb = rnd(0.3, 0.75)
        const rcw = Math.random() < STAR_VORTEX ? Math.sqrt(0.01 + Math.random() * 0.24) : Math.sqrt(0.25 + Math.random() * 0.4556)
        w.ch = Math.floor(rnd(0, RIB_N)); w.cj = rnd(-0.08, 0.08)
        w.th = ribTheta(rb) + (w.ch + 0.5) * RIB_SEC + w.cj
        w.info = polyInfo([[rb, 0.17], [(rb + rcw) / 2, 0.2], [rcw, 0.24], [rcw, 0.4], [rcw, 1.4], [0.12, 1.75], [0.1, 2.25], [0.14, 2.9], [0.2, 3.45]]); w.life = w.info.len / w.v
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
    // 煙霧:另開兩組大而柔的雲狀點(共用粒子位置,一般混合、低不透明度),熱氣偏暖灰、水氣偏冷白;只在「煙霧」模式顯示
    const mkSmoke = (src: THREE.Points, n: number, rgb: [number, number, number], size: number, op: number): THREE.Points => {
      const g = track(new THREE.BufferGeometry())
      g.setAttribute('position', src.geometry.attributes.position)
      const c = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) c.set(rgb, i * 3)
      g.setAttribute('color', new THREE.BufferAttribute(c, 3))
      const p = new THREE.Points(g, track(new THREE.PointsMaterial({ size, map: CLOUD, vertexColors: true, transparent: true, opacity: op, depthWrite: false, sizeAttenuation: true })))
      p.frustumCulled = false
      p.visible = false
      return p
    }
    const smokeHot = mkSmoke(hot, hotN, [0.62, 0.58, 0.54], 2.4, 0.1)
    const smokeWet = mkSmoke(wet, wetN, [0.72, 0.8, 0.88], 1.8, 0.06)
    u.root.add(smokeHot, smokeWet)
    return { hot, wet, oil, H, W, O, spawnWet, spawnOil, hotMist, wetMist, hotTr, wetTr, smokeHot, smokeWet, ...buildStreams(u, spawnWet) }
  }

  const TRI_AMP = 0.24, TRI_TWIST = 1.1
  const HOUT = { x: 0, y: 0, z: 0, r: 0, rr: 0, ry: 0 } // stepHot 的輸出
  const tmp = [0, 0, 0] // sample() 的輸出;流線在建立單位時就會用到,所以放在 units 之前
  const SWIRL = 1.5
  const st = { focus: 'all' as Focus, flowStyle: 'particles' as FlowStyle, explode: 0, expTarget: 0, section: false, flow: true, play: true, speed: 1, layout: 'star' as Layout, fit: 0, only: null as string[] | null, ghost: [] as string[], cam: {} as Cam, camDir: null as THREE.Vector3 | null, tags: null as string[] | null, rate: 4, layers: { hot: true, wet: true, oil: true } }
  const partShown = (key: string): boolean => !st.only || st.only.includes(key)
  const ghostOf = (key: string): number => (st.ghost.includes(key) ? 0.12 : 1)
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
    for (const o of [u.flow.hot, u.flow.wet, u.flow.oil, u.flow.hotMist, u.flow.wetMist, u.flow.hotTr.ls, u.flow.wetTr.ls, u.flow.streamHot, u.flow.streamWet, u.flow.smokeHot, u.flow.smokeWet]) o.renderOrder = 2
  }
  const pale = new THREE.Color(0xeed39a), gold = new THREE.Color(0x9a4f12), cT = new THREE.Color(), cB = new THREE.Color(), cc0 = new THREE.Color()
  // 水氣粒子沿路徑一步(非 trap 型):更新 w.s、w.th,tmp 留下目前路徑上的 (r, y);粒子與流線共用
  // 海星的旋流軌道壓成三角形:半徑隨角度三瓣起伏(頂點外凸、邊中凹),三角形隨高度扭轉,看起來是三角形截面的螺旋柱
  function triWarp(r: number, y: number, th: number): number {
    if (r > 0.9 || y < 0.3 || y > 1.8) return 1
    const edge = Math.min(1, (y - 0.3) / 0.15, (1.8 - y) / 0.2, (0.9 - r) / 0.15)
    return 1 + TRI_AMP * edge * (Math.cos(3 * (th - TRI_TWIST * y)) - 0.3)
  }
  function stepWetPath(u: Unit, w: WetP, run: number): void {
    w.s = Math.min(w.info.len, w.s + w.v * run)
    sample(w.info, w.s, tmp)
    if (!u.star) w.th += (SWIRL * 0.6 / (tmp[0] + 0.3)) * run
    else if (tmp[1] < 0.31 && tmp[0] > 0.2 && tmp[0] < RIB_RT + 0.12) {
      // 肋條通道:角度貼肋條中心線(與熱氣同公式),粒子不會落在肋條實體上
      const target = ribTheta(tmp[0]) + (w.ch + 0.5) * RIB_SEC + w.cj
      const d = ((target - w.th + Math.PI) % TAU + TAU) % TAU - Math.PI
      w.th += d * Math.min(1, 30 * run)
    } else if (tmp[0] < 0.9 && tmp[1] > 0.3 && tmp[1] < 1.9) w.th += Math.min(COL_OM_MAX * 0.6, COL_OM0 * 0.6 * Math.exp(-Math.max(0, tmp[1] - 0.27) / COL_DECAY) * (0.26 / Math.max(tmp[0], 0.08))) * w.v * run * 0.7 // 與熱氣同向的旋渦(約 0.6 倍),中心快、外圍慢
    else w.th += (SWIRL * 0.6 / (tmp[0] + 0.3)) * run
  }
  // 熱氣粒子一步:更新 h(線上位置 s、角度 th)並把結果寫到 HOUT。粒子迴圈與流線曲線共用同一份,所以流線和粒子走一模一樣的路
  function stepHot(u: Unit, h: HotP, run: number): void {
        // 各段速度倍率來自氣流模擬(外送段快、風道上段 0.7、下段變窄加速、烹調腔上升慢、近風扇入口收攏加速)
        sample(h.loop, h.s, tmp) // 先取目前所在線段的速度倍率
        const prevS = h.s
        h.s = (h.s + h.v * run * h.loop.f![tmp[2]]) % h.loop.len
        if (h.s < prevS) h.pr = -1
        sample(h.loop, h.s, tmp)
        const turb = false && !u.star && tmp[1] < u.top + 0.3 && tmp[0] > 0.5 && tmp[0] < 0.9 // 平底盤改為均勻上升,不再亂流; 只作用在炸籃內(風道下段 r≈1.01 不算),對照才公平
        const dtc = h.v * run * 0.7 // 模擬時間單位(風道上段流速=1)
        if (h.ctr && tmp[1] < 0.31 && tmp[0] < RIB_RT + 0.12 && tmp[0] > 0.2) {
          // 肋條通道:進入時選最近的一條通道,之後角度貼著肋條中心線(同一組螺旋參數)加半個扇區,r 變小 θ 同向增加
          const base = ribTheta(tmp[0])
          if (h.pr < 0 || h.pr > RIB_RT + 0.12) h.ch = Math.round((h.th - base) / RIB_SEC - 0.5)
          const target = base + (h.ch + 0.5) * RIB_SEC + h.cj
          const d = ((target - h.th + Math.PI) % TAU + TAU) % TAU - Math.PI
          h.th += d * Math.min(1, 30 * run)
        } else if (h.ctr && tmp[0] < 0.9 && tmp[1] > 0.3 && tmp[1] < 1.75) {
          // 中央上升柱(食物環中心孔,r≈0.3 以內):同向續轉,Ω=COL_OM0·(0.26/r)·e^(-(y-0.27)/COL_DECAY)(受 COL_OM_MAX 限制),r 越小越快、隨高度衰減
          h.th += Math.min(COL_OM_MAX, COL_OM0 * Math.exp(-Math.max(0, tmp[1] - 0.27) / COL_DECAY) * (0.26 / Math.max(tmp[0], 0.08))) * dtc
        }
        else if (!u.star && tmp[0] < 0.9) { /* 平底盤:烹調腔內不繞圈,垂直均勻上升 */ }
        else h.th += (SWIRL / (tmp[0] + 0.3)) * run * (turb ? 0.2 : tmp[0] > 0.8 && tmp[1] > 0.7 ? 0.05 : 0.4) // 非肋條導流的氣流只剩風扇殘餘旋轉;風道內少繞圈,避免軌跡斜劃過烹調腔
        h.pr = tmp[0]
        if (turb) { h.th += rnd(-1, 1) * 0.5 * run; h.jr = Math.max(-0.14, Math.min(0.14, h.jr + rnd(-0.02, 0.02))); h.jy = Math.max(-0.1, Math.min(0.1, h.jy + rnd(-0.015, 0.015))) }
        // 風道壓縮權重:r 0.8→0.95 平滑由 0 到 1(不硬切,位置與抖動都連續,trail 不會被判瞬移)
        const wd = Math.min(1, Math.max(0, (tmp[0] - 0.8) / 0.15)), wg = wd * wd * (3 - 2 * wd)
        let r = Math.max(0.02, tmp[0] + h.jr * (1 - 0.6 * wg))
        if (u.star && h.ctr) r *= triWarp(tmp[0], tmp[1], h.th)
        const y = tmp[1] + h.jy
        if (false && u.star && y > u.bottom - 0.03 && y < u.top + 0.04 && r > 0.3 && r < 0.78) r = r < 0.54 ? 0.29 : 0.78 // 食物環(r≈0.3–0.74)不穿透:被推到內側中央柱或外側窄縫
        // 風道內的熱氣只放在保留的後半邊,且靠近切面兩側(|z|≤0.55r):切掉的前半邊沒有牆,不該有粒子飄在腔體前面;兩側風道才讀得出是通道
        // 壓縮方向與原方向按 wg 混合,連續過渡
        const sn = Math.abs(Math.sin(h.th)) * 0.55, cs = Math.sqrt(1 - sn * sn) * (Math.cos(h.th) < 0 ? -1 : 1)
        HOUT.x = (Math.cos(h.th) + (cs - Math.cos(h.th)) * wg) * r; HOUT.y = y; HOUT.z = (Math.sin(h.th) + (-sn - Math.sin(h.th)) * wg) * r; HOUT.r = r; HOUT.rr = tmp[0]; HOUT.ry = tmp[1]
  }
  function updateUnit(u: Unit, dt: number): void {
    const k = 1 - Math.min(1, st.explode * 6)
    // 粒子在機殼內:非剖面時機殼不透明看不到;展開時已隱藏。只有氣流+剖面+未展開才更新/繪製
    const vis = st.flow && st.section && k > 0.02
    const f = u.flow
    // 內襯與斷面蓋掛在 body/housing 群組下、隨外殼位移;與粒子同為剖面且 k>0.02 才顯示(只有粒子吃 st.flow)
    const shell = st.section && k > 0.02
    liners.get(u)!.visible = shell
    for (const g of wallCaps.get(u)!) g.visible = shell
    const fsv = st.flowStyle
    const showP = fsv === 'particles' || fsv === 'both', showS = fsv === 'streams' || fsv === 'both', showSm = fsv === 'smoke', showH = fsv === 'heat'
    f.hot.visible = f.hotTr.ls.visible = vis && st.layers.hot && showP
    f.wet.visible = f.wetTr.ls.visible = vis && st.layers.wet && showP
    f.hotMist.visible = vis && st.layers.hot && (showP || showH)
    f.wetMist.visible = vis && st.layers.wet && (showP || showH)
    f.streamHot.visible = vis && st.layers.hot && showS
    f.streamWet.visible = vis && st.layers.wet && showS
    f.smokeHot.visible = vis && st.layers.hot && showSm
    f.smokeWet.visible = vis && st.layers.wet && showSm
    f.oil.visible = vis && st.layers.oil
    const run = st.play ? dt * st.speed : 0
    if (st.play && st.flow) {
      u.topCrisp = Math.min(1, u.topCrisp + run * 0.04)
      u.botCrisp = Math.min(1, u.botCrisp + run * (u.star ? 0.036 : 0.004))
    }
    const upd = vis && (showP || showSm || showH)
    if (upd) {
      const pos = f.hot.geometry.attributes.position, col = f.hot.geometry.attributes.color
      for (let i = 0; i < f.H.length; i++) {
        const h = f.H[i]
        stepHot(u, h, run)
        const y = HOUT.y, r = HOUT.r
        pos.setXYZ(i, HOUT.x, y, HOUT.z)
        const tmpR = HOUT.rr, tmpY = HOUT.ry
        const heat = Math.min(1, Math.max(0.35, (y - 0.9) / 1.3 + 0.35))
        const sb = tmpR > 0.8 && tmpY > 0.7 ? (tmpY > 2.0 ? 0.5 : 1.8) : 1 // 側邊風道段提亮;頂部罩內橫向段降亮
        const cb = h.ctr && r < 0.4 && y < 1.5 ? 1.35 : 1 // 中央旋轉柱粒子略亮,方便看出螺旋
        col.setXYZ(i, k * P_BRIGHT * 0.85 * sb * cb, k * P_BRIGHT * (0.2 + 0.3 * (1 - heat)) * sb * cb, k * P_BRIGHT * 0.03 * sb * cb)
      }
      pos.needsUpdate = col.needsUpdate = true
    }
    if (upd) {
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
          stepWetPath(u, w, run)
          const tw = u.star ? triWarp(tmp[0], tmp[1], w.th) : 1
          x = Math.cos(w.th) * tmp[0] * tw; z = Math.sin(w.th) * tmp[0] * tw; y = tmp[1]; b = fade
        }
        pos.setXYZ(i, x, y, z)
        col.setXYZ(i, k * P_BRIGHT * 0.24 * b, k * P_BRIGHT * 0.78 * b, k * P_BRIGHT * 1.0 * b)
      }
      pos.needsUpdate = col.needsUpdate = true
    }
    if (upd && showP) {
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
    for (const key of ['body', 'housing']) for (const m of u.parts[key].userData.ghosts as THREE.Material[]) { const o = ghost * ghostOf(key); m.opacity = o; m.depthWrite = o > 0.95 }
    u.parts.blades.rotation.y += (st.play ? run : 0) * 9
  }

  // ---------- 版面 / 相機 ----------
  let W = 1, H = 1
  // 畫面上只有一台機身(st.layout 選哪一種底盤);另一種底盤的零件只在爆炸展開時擺在機身左側,方便對照
  const PLATE_GAP = -2.6
  const activeUnit = (): Unit => (st.layout === 'flat' ? units[0] : units[1])
  const otherUnit = (): Unit => (st.layout === 'flat' ? units[1] : units[0])
  function applyLayout(): void {
    const act = activeUnit(), oth = otherUnit()
    act.root.position.x = 0
    oth.root.position.x = PLATE_GAP
    st.fit = 1.5
  }
  // 零件顯示:only 列出的才顯示(沒寫就全部);另一種底盤只在展開時出現,且要 plate 沒被隱藏
  const syncOther = (): void => {
    const act = activeUnit(), oth = otherUnit()
    oth.root.visible = st.explode > 0.2 && partShown('plate')
    act.root.visible = true
    for (const [key, g] of Object.entries(act.parts)) g.visible = partShown(key)
    for (const [key, g] of Object.entries(oth.parts)) g.visible = key === 'plate'
  }
  // 淡化(ghost)的零件:只留輪廓般的半透明,方便把其他零件講清楚;body/housing 的透明度由 updateUnit 每格乘上 ghostOf
  const applyGhost = (): void => {
    for (const u of units) for (const [key, g] of Object.entries(u.parts)) {
      if (key === 'body' || key === 'housing') continue
      const f = ghostOf(key)
      g.traverse((o) => {
        const m = o as THREE.Mesh
        if (!m.isMesh) return
        for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
          const x = mat as THREE.Material & { opacity: number }
          if (f < 1) { x.transparent = true; x.opacity = f; x.depthWrite = false } else { x.opacity = 1; x.depthWrite = true; x.transparent = false }
          x.needsUpdate = true
        }
      })
    }
  }
  const DIR = new THREE.Vector3(0.28, 0.22, 1).normalize()
  // 零件鏡頭用的半高(框住那一層需要的垂直範圍);沒列到的 0.7
  const HALF: Record<string, number> = { panel: 0.5, pcb: 0.5, cfan: 0.6, motor: 0.7, shield: 0.7, coil: 0.6, blades: 0.6, guard: 0.5, housing: 1.0, body: 1.2, basket: 0.8, plate: 0.6, drawer: 0.8, base: 0.5 }
  const LEGACY_FOCUS: Record<string, string> = { fan: 'fan', basket: 'basket', plate: 'plate', drawer: 'drawer' }
  let camK = 0.15
  function fitCamera(snap: boolean): void {
    const e = st.explode
    let wide = Math.min(1, e) // 展開時多留左邊給另一種底盤;推近到某一層時只看機身這一層,不留
    let topY = 3.3 + 3.4 * e + 0.5, botY = -0.35 - 2.8 * e
    // 腳本講到某個零件時:鏡頭推近到那一層(cam.at,或舊的 focus:風扇組、炸籃、底盤、抽屜);沒展開時也能用
    const at = st.cam.at ?? (st.focus !== 'all' ? LEGACY_FOCUS[st.focus] : undefined)
    if (at) {
      let fy: number, half: number
      if (at === 'fan') { fy = 2.15; half = 1.3 } else { fy = (MIDY[at] ?? 1.0) + (OFFS[at] ?? 0) * e; half = HALF[at] ?? 0.7 }
      // 舊 focus 只在拉開後才推近;cam.at 隨時推近
      const m = st.cam.at ? 1 : Math.min(1, Math.max(0, (e - 0.3) / 0.4))
      topY += (fy + half - topY) * m; botY += (fy - half - botY) * m
      if (at !== 'plate') wide *= 1 - m
    }
    const zoom = Math.max(0.2, st.cam.zoom ?? 1)
    const w = 3.6 + 3.6 * wide
    const h = topY - botY
    const cy = (topY + botY) / 2, a = camera.aspect, tf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const d = (Math.max(h / 2 / tf, w / 2 / (tf * a)) * 1.18) / zoom
    const target = new THREE.Vector3(PLATE_GAP / 2 * wide, cy, 0)
    const dir = camera.position.clone().sub(controls.target).normalize()
    if (snap) dir.copy(st.camDir ?? DIR)
    else if (st.camDir) dir.lerp(st.camDir, camK).normalize()
    controls.target.lerp(target, snap ? 1 : camK)
    const cur = camera.position.distanceTo(controls.target)
    const nd = snap ? d : cur + (d - cur) * camK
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
  const titles = [mk('title', '平底盤'), mk('title', '海星導流底盤')]
  const otherTag = mk('tag', '')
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
    const act = activeUnit(), oth = otherUnit()
    units.forEach((u, i) => {
      const vis = u === act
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
    const lab = act
    for (const k of Object.keys(partTags)) partTags[k].style.display = 'none'
    otherTag.style.display = 'none'
    if (oth.root.visible) {
      otherTag.textContent = (oth.star ? '海星導流底盤' : '平底盤') + '（另一種）'
      otherTag.style.opacity = String(Math.min(1, (e - 0.2) * 3))
      if (proj(oth.root.position.x, MIDY.plate + OFFS.plate * e - 0.5, 0, otherTag)) otherTag.style.display = ''
    }
    // 標籤:腳本用 tags 指定要標哪些(沒展開也標);沒指定就是展開後全標
    const want = st.tags ?? (e > 0.4 ? Object.keys(partTags) : [])
    const fade = st.tags ? 1 : Math.min(1, (e - 0.4) * 3)
    for (const k of want) {
      const t = partTags[k]
      if (!t || !partShown(k)) continue
      t.textContent = k === 'plate' ? (lab.star ? '海星導流底盤' : '平底盤') : NAMES[k]
      t.style.opacity = String(fade)
      const side = lab.root.position.x + 1.5
      if (proj(side, MIDY[k] + OFFS[k] * e, 0, t)) t.style.display = ''
    }
  }

  // ---------- UI ----------
  const listeners: [EventTarget, string, EventListener][] = []
  const on = (t: EventTarget, type: string, fn: EventListener): void => { t.addEventListener(type, fn); listeners.push([t, type, fn]) }
  // 氣流表現切換:粒子 / 流線 / 兩者。「兩者」時粒子與其霧氣、尾線只畫一半(用 drawRange,不重建),避免和流線疊太亮
  const setFlowStyle = (v: FlowStyle): void => {
    st.flowStyle = v
    heatPass.enabled = v === 'heat'
    fsBtns.forEach((b) => b.classList.toggle('on', b.dataset.fs === v))
    const half = v === 'both'
    for (const u of units) {
      const f = u.flow
      for (const p of [f.hot, f.hotMist]) p.geometry.setDrawRange(0, half ? f.H.length >> 1 : Infinity)
      for (const p of [f.wet, f.wetMist]) p.geometry.setDrawRange(0, half ? f.W.length >> 1 : Infinity)
      f.hotTr.ls.geometry.setDrawRange(0, half ? (f.hotTr.count >> 1) * (f.hotTr.T - 1) * 6 : Infinity)
      f.wetTr.ls.geometry.setDrawRange(0, half ? (f.wetTr.count >> 1) * (f.wetTr.T - 1) * 6 : Infinity)
      f.hotTr.primed = f.wetTr.primed = false
    }
  }
  // 展示零件(only 列出零件、或 cam.at 指向零件)時零件要完整:剖面切面暫時不套用,不然只剩一半;回到整台(only/cam.at 清掉)就恢復剖面
  const clipNow = (): boolean => st.section && !st.only && !st.cam?.at && !(st.focus !== 'all' && st.explode > 0.3)
  const setSection = (v: boolean): void => { st.section = v; renderer.clippingPlanes = clipNow() ? [secPlane] : []; renderer.localClippingEnabled = false; bSec.classList.toggle('on', v) }
  on(bExp, 'click', () => { st.expTarget = st.expTarget > 0.5 ? 0 : 1; bExp.classList.toggle('on', st.expTarget > 0.5); rExp.value = String(st.expTarget) })
  on(rExp, 'input', () => { st.expTarget = st.explode = +rExp.value; st.fit = 1.5; bExp.classList.toggle('on', st.expTarget > 0.5) })
  on(bSec, 'click', () => setSection(!st.section))
  setSection(true) // 預設就是剖面
  for (const b of fsBtns) on(b, 'click', () => setFlowStyle(b.dataset.fs as FlowStyle))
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
    if (Math.abs(st.explode - st.expTarget) > 0.001) { st.explode += (st.expTarget - st.explode) * Math.min(1, dt * st.rate); st.fit = Math.max(st.fit, 1.5); rExp.value = String(st.explode) }
    else st.explode = st.expTarget
    camK = 1 - Math.exp(-st.rate * 2.4 * dt)
    { const want = clipNow(); if (want !== (renderer.clippingPlanes.length > 0)) renderer.clippingPlanes = want ? [secPlane] : [] }
    if (st.fit > 0) { fitCamera(false); st.fit -= dt; if (st.fit <= 0) st.camDir = null }
    if (st.play) streamTime.value += dt * st.speed
    syncOther()
    units.forEach((u) => updateUnit(u, dt))
    controls.update()
    if (heatPass.enabled) {
      heatUni.uTime.value += dt * st.speed
      // 各機器腔體在畫面上的範圍(正規化座標,y 向上):用機器根節點的包圍盒投影
      const rects = [heatUni.uR0.value, heatUni.uR1.value]
      units.forEach((u, i) => {
        const r = rects[i]
        if (u !== activeUnit()) { r.set(0, 0, 0, 0); return }
        const x = u.root.position.x
        let x0 = 9, y0 = 9, x1 = -9, y1 = -9
        for (const px of [x - 1.1, x + 1.1]) for (const py of [0.3, 2.3]) for (const pz of [-1.1, 1.1]) {
          const v = new THREE.Vector3(px, py, pz).project(camera)
          x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y)
        }
        r.set((x0 + 1) / 2, (y0 + 1) / 2, (x1 + 1) / 2, (y1 + 1) / 2)
      })
    }
    composer.render()
    updateLabels()
  }
  raf = requestAnimationFrame(loop)

  return {
    // 腳本控制:把狀態套到畫面(和學員按按鈕同一條路);沒寫的欄位不動
    set(v) {
      const lay: Layout | undefined = v.layout === 'both' ? 'star' : v.layout // 舊腳本的 both(並排)改成預設的海星底盤
      if (lay && lay !== st.layout) { layBtns.forEach((x) => x.classList.toggle('on', x.dataset.l === lay)); st.layout = lay; applyLayout() }
      if (v.ms !== undefined) st.rate = 3 / Math.max(0.2, v.ms / 1000) // 轉場時間:約 ms 毫秒走完 95%(展開與鏡頭共用)
      if (v.explode !== undefined) {
        const x = typeof v.explode === 'number' ? Math.min(1, Math.max(0, v.explode)) : v.explode ? 1 : 0
        st.expTarget = x; st.fit = Math.max(st.fit, 1.5, (v.ms ?? 0) / 1000 * 1.2); bExp.classList.toggle('on', x > 0.5); rExp.value = String(x)
      }
      if (v.only !== undefined) st.only = v.only && v.only.length ? v.only : null
      if (v.ghost) { st.ghost = v.ghost; applyGhost() }
      if (v.only !== undefined || v.ghost) { st.fit = Math.max(st.fit, 1.5); syncOther() }
      if (v.tags !== undefined) st.tags = v.tags && v.tags.length ? v.tags : null
      if (v.cam !== undefined) {
        const c = v.cam ?? {}
        st.cam = c
        controls.autoRotate = !!c.spin
        controls.autoRotateSpeed = (c.spin ?? 0) / 6 // OrbitControls:2 = 每圈 30 秒 = 12 度/秒
        if (c.yaw !== undefined || c.pitch !== undefined) {
          const y = THREE.MathUtils.degToRad(c.yaw ?? 0), pt = THREE.MathUtils.degToRad(c.pitch ?? 12)
          st.camDir = new THREE.Vector3(Math.sin(y) * Math.cos(pt), Math.sin(pt), Math.cos(y) * Math.cos(pt)).normalize()
        } else st.camDir = null
        st.fit = Math.max(st.fit, 1.5, (v.ms ?? 0) / 1000 * 1.2)
      }
      if (v.speed !== undefined) { st.speed = v.speed; rSpd.value = String(v.speed) }
      if (v.play !== undefined && v.play !== st.play) { st.play = v.play; bPlay.textContent = st.play ? '暫停' : '播放'; bPlay.classList.toggle('on', st.play) }
      if (v.crisp !== undefined) units.forEach((u) => { u.topCrisp = u.botCrisp = Math.min(1, Math.max(0, v.crisp as number)) })
      if (v.style) setFlowStyle(v.style)
      if (v.ui !== undefined) { top.style.display = bot.style.display = v.ui ? '' : 'none' }
      if (v.section !== undefined && v.section !== st.section) setSection(v.section)
      if (v.flow !== undefined && v.flow !== st.flow) { st.flow = v.flow; bFlow.classList.toggle('on', v.flow) }
      if (v.focus && v.focus !== st.focus) { st.focus = v.focus; st.fit = Math.max(st.fit, 1.5) }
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
