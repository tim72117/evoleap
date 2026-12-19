// skill-agent 的主角:一顆珍珠光澤的淡藍白大圓球,臉直接長在球面上,頭頂一根細天線頂著會亮的小星星,
// 兩側是水滴形的短手(一隻垂著、一隻舉起來揮),底下兩隻圓圓的腳。
// 做法和 print3d-layers/gl.ts 一樣:整個模組只有一個 WebGL context 和一份場景,每次把姿勢擺好、畫一張、
// 貼到呼叫者自己的 2D canvas。畫面只由傳入的 BuddyFrame 決定(不自己跑動畫)。
import * as THREE from 'three'

export type BuddyMood = 'idle' | 'think' | 'happy' | 'absorb'
export interface BuddyFrame {
  /** 毫秒:驅動待機浮動、眨眼、揮手、天線搖擺 */
  t: number
  /** 眼睛看向:x 右為正、y 上為正,各 -1~1 */
  look?: { x: number; y: number }
  mood?: BuddyMood
  /** 這個表情做到幾成(0~1,預設 1);用來從 idle 漸漸換過去 */
  amount?: number
  /** 吸收瞬間的光暈強度 0~1(任何表情都會畫光暈;absorb 另外帶動身體與星星) */
  pulse?: number
  /** 走路(可以和任何表情疊加)。沒給、或 speed 與 face 都是 0 時,畫面和站著完全一樣 */
  walk?: BuddyWalk
}
export interface BuddyWalk {
  /** 步伐相位(弧度):每 π 一步、每 2π 左右腳各一步。通常是「已走距離 ÷ 步長 × π」,腳步才對得上位移 */
  phase: number
  /** 走多大步 0~1:0 是站著,1 是全幅(起步、停下時由呼叫者漸變) */
  speed: number
  /** 面向:-1 朝畫面左、1 朝畫面右、0 正面(可連續值;整隻繞垂直軸轉過去)。站著也可以轉頭看旁邊 */
  face: number
}

/** 一格的姿勢:全部由 BuddyFrame 算出來的數字(純函式,好測) */
export interface BuddyPose {
  /** 整隻往上的位移(待機浮動 + 開心小跳) */
  y: number
  /** 整隻的大小(吸收時鼓起來) */
  scale: number
  /** 壓扁拉長:正的是拉長變瘦 */
  stretch: number
  /** 臉在球面上轉的角度(弧度);headRoll 是整顆球歪頭 */
  headYaw: number
  headPitch: number
  headRoll: number
  /** 眼睛張開的程度(眨眼時接近 0) */
  eyeOpen: number
  /** 眼睛放大(吃東西時睜大) */
  eyeSize: number
  /** 眼睛彎成弧(開心)0~1 */
  eyeArc: number
  pupilX: number
  pupilY: number
  /** 微笑的弧度 0~1 */
  smile: number
  /** 小小的 o 嘴 0~1 */
  open: number
  /** 張開笑的嘴 0~1 */
  grin: number
  /** 兩隻手一起舉高 0~1 */
  armLift: number
  /** 右手舉著揮 0~1(待機是 1,想事情時放下) */
  wave: number
  /** 揮手的擺動(弧度) */
  armSwing: number
  antennaSway: number
  /** 星星的亮度 0~1 */
  antennaGlow: number
  /** 星星的光從淡藍變成淡金 0~1(吸收時) */
  starWarm: number
  /** 身後的光暈 0~1 */
  halo: number
  /** 整隻繞垂直軸轉向(弧度):正的是臉朝畫面右邊 */
  yaw: number
  /** 走路時身體(不含腳)隨步伐彈起的高度:每一步一次 */
  bodyBob: number
  /** 走路時身體往支撐腳那一側挪(左右搖擺);正的是角色自己的 +x 側 */
  swayX: number
  /** 兩隻腳 [−x 側, +x 側]:抬起的高度、前後位置(正的是往前)、腳尖的俯仰(正的是腳尖朝下) */
  footLift: [number, number]
  footSwing: [number, number]
  footPitch: [number, number]
  /** 手臂前後擺(弧度):−x 側的手往後是正的,另一隻相反 */
  armStride: number
  /** 天線前後倒(弧度):負的是往後拖 */
  antennaLean: number
}

const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo))
const mix = (a: number, b: number, k: number): number => a + (b - a) * k
/** 把 -0 變成 0(站著時的姿勢才會和沒給 walk 完全相等) */
const z = (v: number): number => v + 0
/** 面向轉到底的角度(約 36°):臉朝行進方向,兩隻眼睛都還看得到 */
export const FACE_YAW = 0.63

/** 眨眼:每 3.4 秒一次,偶爾連眨兩下;回傳眼睛張開的程度 0~1 */
export function blinkAt(t: number): number {
  const PERIOD = 3400
  const n = Math.floor(t / PERIOD)
  const local = t - n * PERIOD
  const one = (at: number): number => {
    const d = Math.abs(local - at) / 90
    return d >= 1 ? 1 : d * d
  }
  // 每三輪有一輪連眨兩下
  return Math.min(one(2600), ((n % 3) + 3) % 3 === 1 ? one(2900) : 1)
}

export function buddyPose(f: BuddyFrame): BuddyPose {
  const t = Number.isFinite(f.t) ? f.t : 0
  const mood = f.mood ?? 'idle'
  const a = mood === 'idle' ? 0 : clamp(f.amount ?? 1)
  const pulse = clamp(f.pulse ?? 0)
  const think = mood === 'think' ? a : 0
  const happy = mood === 'happy' ? a : 0
  const gulp = mood === 'absorb' ? a * pulse : 0
  const lx = clamp(f.look?.x ?? 0, -1, 1)
  const ly = clamp(f.look?.y ?? 0, -1, 1)
  // 想事情時眼睛往右上飄
  const lookX = clamp(lx + 0.45 * think, -1, 1)
  const lookY = clamp(ly + 0.75 * think, -1, 1)
  const hopWave = Math.abs(Math.sin(t * 0.0085))
  const hop = happy * hopWave * 0.16
  // 走路:ph 每 2π 兩步。cos(ph) > 0 時 −x 側的腳在空中往前跨,另一隻腳撐地;cos(2ph) 是每一步一次的彈跳
  const ph = Number.isFinite(f.walk?.phase) ? (f.walk?.phase ?? 0) : 0
  const sp = clamp(f.walk?.speed ?? 0)
  const face = clamp(f.walk?.face ?? 0, -1, 1)
  const side = Math.cos(ph)
  const bounce = Math.cos(2 * ph)
  const foot = (s: number) => {
    const swing = s * Math.sin(ph) * -1
    const up = Math.max(0, -s * side)
    return { lift: z(sp * 0.2 * up * up * (3 - 2 * up)), swing: z(sp * 0.3 * swing), pitch: z(sp * (0.5 * up * -swing + 0.22 * -swing)) }
  }
  const feet = [foot(-1), foot(1)]
  return {
    // 走路時腳要踩在地上:待機的整隻浮動收小
    y: Math.sin(t * 0.0026) * 0.05 * (1 - 0.8 * sp) + hop,
    scale: 1 + 0.1 * gulp,
    // 跳起來拉長、落地壓扁;吞東西時先扁一下;走路每一步落地也扁一點
    stretch: happy * (hopWave - 0.5) * 0.07 - 0.04 * gulp + Math.sin(t * 0.0026 + 1) * 0.01 + sp * (0.035 * bounce - 0.01),
    headYaw: lookX * 0.22,
    headPitch: -lookY * 0.2,
    // 走路時像企鵝一樣往撐地的那隻腳歪
    headRoll: Math.sin(t * 0.0013) * 0.025 + 0.15 * think - 0.05 * happy * Math.sin(t * 0.0085) - sp * 0.085 * side,
    eyeOpen: Math.min(1, blinkAt(t) + gulp),
    eyeSize: 1 + 0.28 * gulp,
    eyeArc: happy,
    pupilX: lookX,
    pupilY: lookY,
    smile: mix(0.7, 1, happy) * (1 - 0.5 * think),
    open: clamp(Math.max(0.85 * think, gulp)),
    grin: happy,
    armLift: clamp(happy + 0.2 * gulp),
    // 走路時揮著的手放下來,改成跟著步伐前後擺
    wave: (1 - think) * (1 - sp),
    armSwing: Math.sin(t * 0.0052) * 0.2 * (1 - happy) + happy * Math.sin(t * 0.017) * 0.1,
    // 天線有慣性:比身體的搖擺慢一拍
    antennaSway: Math.sin(t * 0.0031) * 0.12 + 0.1 * happy * Math.sin(t * 0.017) + sp * 0.3 * Math.cos(ph - 1.1),
    antennaGlow: clamp(Math.max(0.22 + 0.08 * Math.sin(t * 0.004), think * (0.7 + 0.3 * Math.sin(t * 0.011)), 0.6 * happy, mood === 'absorb' ? a * pulse : 0.5 * pulse)),
    starWarm: clamp(gulp * 2.5),
    halo: pulse,
    yaw: z(face * FACE_YAW),
    bodyBob: z(sp * 0.085 * (0.5 + 0.5 * bounce)),
    swayX: z(sp * 0.07 * side),
    footLift: [feet[0].lift, feet[1].lift],
    footSwing: [feet[0].swing, feet[1].swing],
    footPitch: [feet[0].pitch, feet[1].pitch],
    armStride: z(sp * 0.55 * Math.sin(ph)),
    antennaLean: z(sp * (-0.2 + 0.12 * Math.cos(2 * ph - 1.3))),
  }
}

// ---------- 以下是 3D 場景 ----------

const COLORS = {
  /** 手腳:比身體深一點的淡藍 */
  limb: '#bcd3ee',
  foot: '#aac6e6',
  stem: '#9db9de',
  star: '#a9dcff',
  starGlow: '#7fd0ff',
  starWarm: '#ffc65c',
  face: '#2f66c8',
  blush: '#78aaf2',
  tongue: '#8fc4ff',
  halo: '#e9a23b',
}
/** 身體這顆球的半徑 */
const R = 1.25
/** 畫面看得到的高度(世界單位):角色約 3.45 高,其餘留給光暈 */
const VIEW = 5
/** 腳底的高度:壓扁拉長、鼓起來都以這裡為基準 */
const FEET_Y = -1.68

/** 小畫布:環境反射、眼睛、光暈這些貼圖都是現場畫的(不載入外部檔案) */
function paint(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  if (g) draw(g)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function build(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene()
  // 環境反射:上面亮白、下面偏藍灰,散幾團淡粉、淡紫、淡藍——珍珠的虹彩反光就是照到這些顏色
  const envSrc = paint(256, 128, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 128)
    sky.addColorStop(0, '#ffffff')
    sky.addColorStop(0.42, '#eef3fb')
    sky.addColorStop(0.7, '#c3d2ea')
    sky.addColorStop(1, '#9fb4d6')
    g.fillStyle = sky
    g.fillRect(0, 0, 256, 128)
    const blob = (x: number, y: number, r: number, color: string): void => {
      for (const dx of [-256, 0, 256]) {
        const rg = g.createRadialGradient(x + dx, y, 0, x + dx, y, r)
        rg.addColorStop(0, color)
        rg.addColorStop(1, 'rgba(255,255,255,0)')
        g.fillStyle = rg
        g.fillRect(0, 0, 256, 128)
      }
    }
    blob(40, 74, 52, 'rgba(255,176,222,0.85)')
    blob(118, 84, 50, 'rgba(190,168,255,0.8)')
    blob(196, 70, 54, 'rgba(150,222,255,0.85)')
    blob(236, 96, 40, 'rgba(255,200,226,0.7)')
    blob(150, 20, 46, 'rgba(255,255,255,0.95)')
  })
  envSrc.mapping = THREE.EquirectangularReflectionMapping
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromEquirectangular(envSrc).texture
  pmrem.dispose()
  envSrc.dispose()

  scene.add(new THREE.HemisphereLight('#ffffff', '#b9c6e0', 0.35))
  const key = new THREE.DirectionalLight('#fffaf2', 0.9)
  key.position.set(-3.5, 6, 6)
  scene.add(key)

  /** 珍珠軟膠:亮面透明漆 + 一點虹彩與絨光 */
  const pearl = (color: string, extra: THREE.MeshPhysicalMaterialParameters = {}) =>
    new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.42,
      metalness: 0,
      clearcoat: 0.8,
      clearcoatRoughness: 0.4,
      iridescence: 0.7,
      iridescenceIOR: 1.35,
      iridescenceThicknessRange: [180, 520],
      sheen: 0.5,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color('#e6dcff'),
      envMapIntensity: 0.62,
      ...extra,
    })
  const flat = (color: string, extra: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ color, ...extra })
  const ball = new THREE.SphereGeometry(1, 48, 32)
  const add = <T extends THREE.Object3D>(parent: THREE.Object3D, o: T): T => {
    parent.add(o)
    return o
  }
  const sphere = (parent: THREE.Object3D, material: THREE.Material, x: number, y: number, z: number, sx: number, sy = sx, sz = sx): THREE.Mesh => {
    const m = new THREE.Mesh(ball, material)
    m.position.set(x, y, z)
    m.scale.set(sx, sy, sz)
    return add(parent, m)
  }
  /** 中心亮、往外淡掉的白色圓(光暈、影子、腮紅用;顏色由材質決定) */
  const soft = (color: string, stops: [number, number][], extra: THREE.MeshBasicMaterialParameters = {}): THREE.MeshBasicMaterial => {
    const map = paint(128, 128, (g) => {
      const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
      for (const [at, alpha] of stops) grad.addColorStop(at, `rgba(255,255,255,${alpha})`)
      g.fillStyle = grad
      g.fillRect(0, 0, 128, 128)
    })
    return new THREE.MeshBasicMaterial({ map, color, transparent: true, depthWrite: false, ...extra })
  }
  const plane = new THREE.PlaneGeometry(1, 1)

  // 身後的光暈、腳下的影子(都朝向鏡頭)
  const halo = add(scene, new THREE.Mesh(plane, soft(COLORS.halo, [[0, 0.9], [0.4, 0.5], [0.8, 0.07], [1, 0]])))
  // 鏡頭略微俯視,放在後面的光暈要往下挪一點才會對在角色正中
  halo.position.set(0, -0.19, -2.4)
  const shadow = add(scene, new THREE.Mesh(plane, soft('#4a5670', [[0, 0.5], [0.55, 0.2], [1, 0]])))
  shadow.position.set(0, FEET_Y + 0.04, -0.5)

  const root = add(scene, new THREE.Group())

  // ---------- 腳:短短的腿 + 圓頭鞋 ----------
  const footMat = pearl(COLORS.foot)
  const LEG = { y: -1.28, z: 0.08 }
  const SHOE = { y: -1.47, z: 0.22 }
  const feet = [-1, 1].map((s) => ({
    leg: sphere(root, footMat, s * 0.44, LEG.y, LEG.z, 0.23, 0.3, 0.23),
    shoe: sphere(root, footMat, s * 0.45, SHOE.y, SHOE.z, 0.29, 0.21, 0.37),
  }))

  // ---------- 會歪頭的部分:球、臉、天線、手 ----------
  const tilt = add(root, new THREE.Group())
  // 球的顏色:頂點色做出上白、下藍灰、兩側帶淡粉淡紫的漸層(珍珠的底色)
  const bodyGeo = new THREE.SphereGeometry(R, 72, 48)
  {
    const pos = bodyGeo.attributes.position
    const col = new Float32Array(pos.count * 3)
    const base = new THREE.Color('#d4e0f0')
    const top = new THREE.Color('#eaf1fa')
    const low = new THREE.Color('#a9bfe0')
    const pink = new THREE.Color('#f2d2ea')
    const lilac = new THREE.Color('#d3ccf6')
    const aqua = new THREE.Color('#c6e6fa')
    const c = new THREE.Color()
    const smooth = (v: number): number => {
      const k = clamp(v)
      return k * k * (3 - 2 * k)
    }
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) / R
      const y = pos.getY(i) / R
      const z = pos.getZ(i) / R
      c.copy(base)
      c.lerp(top, smooth(y * 0.9 + 0.25))
      c.lerp(low, smooth(-y * 1.1 - 0.05) * 0.85)
      c.lerp(pink, smooth(x * 0.9 - y * 0.5 - 0.15) * 0.5)
      c.lerp(lilac, smooth(-x * 0.9 - y * 0.4 - 0.2) * 0.5)
      c.lerp(aqua, smooth(x * 0.7 + y * 0.6 - 0.35 + z * 0.1) * 0.35)
      col[i * 3] = c.r
      col[i * 3 + 1] = c.g
      col[i * 3 + 2] = c.b
    }
    bodyGeo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  }
  add(tilt, new THREE.Mesh(bodyGeo, pearl('#ffffff', { vertexColors: true })))

  // 手:水滴形(肩膀細、手掌圓),支點在肩膀
  const armGeo = new THREE.SphereGeometry(1, 32, 24)
  {
    const pos = armGeo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const k = 0.72 + 0.28 * (1 - pos.getY(i)) * 0.5
      pos.setX(i, pos.getX(i) * k)
      pos.setZ(i, pos.getZ(i) * k)
    }
    armGeo.scale(0.21, 0.36, 0.2).translate(0, -0.27, 0)
    armGeo.computeVertexNormals()
  }
  const limb = pearl(COLORS.limb)
  const arms = [-1, 1].map((s) => {
    const g = add(tilt, new THREE.Group())
    g.position.set(s * 1.19, -0.02, 0.16)
    g.add(new THREE.Mesh(armGeo, limb))
    return g
  })

  // 天線:支點在球頂,細細一根,頂端是星星
  const antenna = add(tilt, new THREE.Group())
  antenna.position.set(0, R - 0.03, 0)
  const stem = add(antenna, new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.3, 6, 12), pearl(COLORS.stem)))
  stem.position.y = 0.16
  const starShape = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const ang = Math.PI / 2 + (i * Math.PI) / 5
    const r = i % 2 === 0 ? 1 : 0.56
    if (i === 0) starShape.moveTo(Math.cos(ang) * r, Math.sin(ang) * r)
    else starShape.lineTo(Math.cos(ang) * r, Math.sin(ang) * r)
  }
  starShape.closePath()
  const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.3, bevelEnabled: true, bevelSize: 0.2, bevelThickness: 0.2, bevelSegments: 4, curveSegments: 4 }).center()
  const starMat = new THREE.MeshStandardMaterial({ color: COLORS.star, roughness: 0.35, emissive: COLORS.starGlow, emissiveIntensity: 0.3 })
  const STAR_Y = 0.42
  const star = add(antenna, new THREE.Mesh(starGeo, starMat))
  star.position.y = STAR_Y
  const spark = add(antenna, new THREE.Mesh(plane, soft(COLORS.starGlow, [[0, 0.85], [0.3, 0.42], [1, 0]])))
  spark.position.set(0, STAR_Y, 0.2)

  // ---------- 臉:東西都貼在球面上;整張臉繞球心轉,眼睛就沿著球面移動 ----------
  const face = add(tilt, new THREE.Group())
  const at = new THREE.Vector3()
  const normal = new THREE.Vector3()
  const FRONT = new THREE.Vector3(0, 0, 1)
  /** 球面上 (x, y) 那一點往外 lift */
  const surface = (x: number, y: number, lift: number, out: THREE.Vector3): THREE.Vector3 => {
    const z = Math.sqrt(Math.max(0.02, R * R - x * x - y * y))
    normal.set(x, y, z).normalize()
    return out.copy(normal).multiplyScalar(R + lift)
  }
  /** 把東西擺到球面並朝外 */
  const stick = (o: THREE.Object3D, x: number, y: number, lift = 0): void => {
    surface(x, y, lift, at)
    o.position.copy(at)
    o.quaternion.setFromUnitVectors(FRONT, normal)
  }
  const ink = flat(COLORS.face)
  // 眼睛:亮藍色的小圓,上深下淺,帶白色高光
  const eyeMat = new THREE.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: paint(128, 128, (g) => {
      const grad = g.createLinearGradient(0, 6, 0, 122)
      grad.addColorStop(0, '#2466dc')
      grad.addColorStop(0.5, '#3a90f0')
      grad.addColorStop(1, '#63c4ff')
      g.fillStyle = grad
      g.beginPath()
      g.arc(64, 64, 60, 0, Math.PI * 2)
      g.fill()
      const glow = g.createRadialGradient(66, 92, 0, 66, 92, 40)
      glow.addColorStop(0, 'rgba(160,232,255,0.75)')
      glow.addColorStop(1, 'rgba(160,232,255,0)')
      g.fillStyle = glow
      g.beginPath()
      g.arc(64, 64, 60, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#ffffff'
      g.beginPath()
      g.arc(52, 42, 15, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = 'rgba(255,255,255,0.75)'
      g.beginPath()
      g.arc(84, 82, 6, 0, Math.PI * 2)
      g.fill()
    }),
  })
  const EYE = { x: 0.47, y: 0.06, r: 0.135 }
  const MOUTH_Y = -0.13
  const disc = new THREE.CircleGeometry(1, 40)
  const eyes = [-1, 1].map((s) => ({ s, mesh: add(face, new THREE.Mesh(disc, eyeMat)) }))
  const blushMat = soft(COLORS.blush, [[0, 0.62], [0.5, 0.3], [1, 0]])
  for (const s of [-1, 1]) {
    const b = add(face, new THREE.Mesh(plane, blushMat))
    stick(b, s * 0.72, -0.17, 0.02)
    b.scale.set(0.46, 0.27, 1)
  }

  /** 貼在臉上的圓頭線條(微笑、彎彎的眼睛):點有變才重建 */
  const stroke = (material: THREE.Material, radius: number) => {
    const mesh = add(face, new THREE.Mesh(new THREE.BufferGeometry(), material))
    const caps = [sphere(face, material, 0, 0, 0, radius), sphere(face, material, 0, 0, 0, radius)]
    let last = ''
    return (visible: boolean, points: [number, number][]): void => {
      mesh.visible = caps[0].visible = caps[1].visible = visible
      if (!visible) return
      const keyOf = points.map(([x, y]) => `${x.toFixed(3)},${y.toFixed(3)}`).join(' ')
      if (keyOf === last) return
      last = keyOf
      const pts = points.map(([x, y]) => surface(x, y, radius * 0.3, new THREE.Vector3()))
      mesh.geometry.dispose()
      mesh.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, radius, 10)
      caps[0].position.copy(pts[0])
      caps[1].position.copy(pts[pts.length - 1])
    }
  }
  const arcs = eyes.map(() => stroke(ink, 0.034))
  const smileLine = stroke(ink, 0.024)
  // o 嘴與張開笑的嘴
  const oMouth = add(face, new THREE.Mesh(disc, ink))
  const grin = add(face, new THREE.Group())
  add(grin, new THREE.Mesh(new THREE.CircleGeometry(1, 40, Math.PI, Math.PI), ink)).scale.set(0.17, 0.16, 1)
  const tongue = add(grin, new THREE.Mesh(new THREE.CircleGeometry(1, 32, Math.PI, Math.PI), flat(COLORS.tongue)))
  tongue.scale.set(0.09, 0.07, 1)
  tongue.position.set(0, -0.085, 0.003)
  // 嘴的上緣收成圓角
  const lip = add(grin, new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.34, 4, 12).rotateZ(Math.PI / 2), ink))
  lip.position.z = 0.001

  const cam = new THREE.PerspectiveCamera(20, 1, 1, 60)
  const dist = VIEW / 2 / Math.tan((20 * Math.PI) / 360)
  // 往下看一點點,角色的中心仍在畫面正中
  cam.position.set(0, 1.1, dist)
  cam.lookAt(0, 0, 0)
  const starCool = new THREE.Color(COLORS.starGlow)
  const starWarm = new THREE.Color(COLORS.starWarm)
  const starBase = new THREE.Color(COLORS.star)
  const starGold = new THREE.Color('#fff0c4')

  return (f: BuddyFrame) => {
    const p = buddyPose(f)
    root.scale.set(p.scale * (1 - p.stretch * 0.6), p.scale * (1 + p.stretch), p.scale * (1 - p.stretch * 0.6))
    // 腳留在原地附近:縮放的基準在腳底
    root.position.y = p.y - (root.scale.y - 1) * FEET_Y
    root.rotation.y = p.yaw
    tilt.rotation.z = p.headRoll
    tilt.position.set(p.swayX, p.bodyBob, 0)
    face.rotation.set(p.headPitch, p.headYaw, 0)
    antenna.rotation.set(p.antennaLean, 0, p.antennaSway)
    // 腳:抬起、前後跨;腿跟著腳走一半,才不會和身體脫開
    feet.forEach((ft, i) => {
      ft.shoe.position.set(ft.shoe.position.x, SHOE.y + p.footLift[i], SHOE.z + p.footSwing[i])
      ft.shoe.rotation.x = p.footPitch[i]
      ft.leg.position.set(ft.leg.position.x, LEG.y + p.footLift[i] * 0.6, LEG.z + p.footSwing[i] * 0.55)
    })

    // 手:左手垂著,右手舉著揮;開心時兩隻都舉高
    const DOWN = 0.42
    arms[0].rotation.z = -mix(DOWN, 2.45, p.armLift) - p.armSwing * p.armLift
    const up = Math.max(p.armLift, p.wave)
    arms[1].rotation.z = mix(DOWN, mix(2.2, 2.45, p.armLift), up) + p.armSwing * up
    // 走路時前後擺(和同側的腳相反);手舉高時不擺
    arms[0].rotation.x = p.armStride * (1 - p.armLift)
    arms[1].rotation.x = -p.armStride * (1 - up)

    const arcOn = p.eyeArc > 0.5
    eyes.forEach((e, i) => {
      const squeeze = arcOn ? 0 : 1 - 2 * p.eyeArc
      e.mesh.visible = !arcOn
      stick(e.mesh, e.s * EYE.x, EYE.y, 0.012)
      // 眨眼:縮成扁橢圓
      const r = EYE.r * p.eyeSize
      e.mesh.scale.set(r * (1 + 0.12 * (1 - p.eyeOpen)), r * Math.max(0.12, p.eyeOpen * squeeze), 1)
      // 彎彎的眼睛:往上拱的弧
      const grow = arcOn ? 0.75 + 0.25 * (p.eyeArc - 0.5) * 2 : 1
      const pts: [number, number][] = []
      for (let k = 0; k <= 8; k++) {
        const th = Math.PI * (0.12 + 0.76 * (k / 8))
        pts.push([e.s * EYE.x - Math.cos(th) * 0.16 * grow, EYE.y - 0.06 + Math.sin(th) * 0.14 * grow])
      }
      arcs[i](arcOn, pts)
    })

    // 嘴:微笑線 → 變小變成 o;或張開笑
    const lineOn = p.grin < 0.5 && p.open < 0.6
    const half = 0.15 * (1 - 0.75 * p.open) * (1 - p.grin)
    const depth = 0.1 * p.smile * (1 - p.open)
    const pts: [number, number][] = []
    for (let k = 0; k <= 8; k++) {
      const u = (k / 8) * 2 - 1
      pts.push([u * half, MOUTH_Y + depth * (u * u - 0.5)])
    }
    smileLine(lineOn && half > 0.02, pts)
    oMouth.visible = !lineOn && p.grin < 0.5
    if (oMouth.visible) {
      stick(oMouth, 0, MOUTH_Y - 0.02, 0.012)
      const k = 0.6 + 0.5 * p.open
      oMouth.scale.set(0.058 * k, 0.07 * k, 1)
    }
    grin.visible = p.grin >= 0.5
    if (grin.visible) {
      stick(grin, 0, MOUTH_Y + 0.05, 0.022)
      const k = 0.7 + 0.3 * (p.grin - 0.5) * 2
      grin.scale.set(k, k, 1)
    }

    // 星星:平常淡藍微亮;吸收時全亮並轉成淡金
    starMat.color.copy(starBase).lerp(starGold, p.starWarm)
    starMat.emissive.copy(starCool).lerp(starWarm, p.starWarm)
    starMat.emissiveIntensity = 0.15 + 0.7 * p.antennaGlow
    star.scale.setScalar(0.12 * (1 + 0.22 * p.antennaGlow))
    star.rotation.z = -p.antennaSway * 0.6
    const sparkMat = spark.material as THREE.MeshBasicMaterial
    sparkMat.color.copy(starCool).lerp(starWarm, p.starWarm)
    sparkMat.opacity = clamp(0.25 + p.antennaGlow * 0.75)
    spark.scale.setScalar(0.55 + 0.95 * p.antennaGlow + 0.35 * p.starWarm)

    halo.visible = p.halo > 0.01
    halo.scale.setScalar(VIEW * (0.72 + 0.24 * p.halo))
    ;(halo.material as THREE.MeshBasicMaterial).opacity = 0.75 * p.halo
    const lifted = Math.max(0, p.y) + p.bodyBob * 0.5
    shadow.scale.set(2.3 * (1 - lifted * 1.2) * p.scale, 0.36 * (1 - lifted * 1.2), 1)
    ;(shadow.material as THREE.MeshBasicMaterial).opacity = 0.42 - lifted * 0.8

    renderer.render(scene, cam)
  }
}

let shared: { renderer: THREE.WebGLRenderer; draw: ReturnType<typeof build> } | null = null
/** 建立失敗過就不再試(不然每一格都重建一次 context) */
let failed = false

/**
 * 把這一格的角色畫到 target(2D canvas,透明底、角色置中,像素大小就是 target.width×height,建議正方形)。
 * WebGL 不能用(或 context 暫時遺失)時回傳 false,呼叫者改用自己的備用畫面。
 */
export function drawBuddy(target: HTMLCanvasElement, f: BuddyFrame): boolean {
  if (failed) return false
  if (!shared) {
    let renderer: THREE.WebGLRenderer | null = null
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true })
      renderer.setPixelRatio(1)
      renderer.setClearColor(0x000000, 0)
      shared = { renderer, draw: build(renderer) }
    } catch (e) {
      console.warn('WebGL 無法使用', e)
      failed = true
      renderer?.dispose()
      renderer?.forceContextLoss()
      return false
    }
  }
  const { renderer, draw } = shared
  if (renderer.getContext().isContextLost()) return false
  if (!target.width || !target.height) return false
  const g = target.getContext('2d')
  if (!g) return false
  if (renderer.domElement.width !== target.width || renderer.domElement.height !== target.height) renderer.setSize(target.width, target.height, false)
  draw(f)
  g.clearRect(0, 0, target.width, target.height)
  g.drawImage(renderer.domElement, 0, 0)
  return true
}
