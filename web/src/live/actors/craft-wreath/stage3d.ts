// 花圈手作的 3D 畫面(Three.js):紙盤、黏土、掛繩、展示的門牆窗。畫面只由傳入的 Shot 決定。
// WebGL context 和 print3d-design 共用一個(gl.ts 的 paint):畫一張、貼到演員自己的 2D canvas。
import * as THREE from 'three'
import { kit } from '../../kit'
import { paint } from '../print3d-design/gl'
import { formShape, LEAF_H, N, RAD, SIZE, TAU, type DecoKind, type Form, type ItemKind } from './clay'
import { bandOf, BANDS, HOLE_IN, HOLE_X, type Band, type Deco, type Design, type Leaf, type Piece, type Place, type Ring } from './model'
import { arcSolid, ball, cordSolid, decoParts, discSolid, glueSolid, leafSolid, plateSolid, plateZ, sprigSolid, UV_SPAN, type Solid, type V3 } from './solid'

/** 編輯台上黏土放大幾倍 */
export const CLAY = 1.2
/** 掛起來時花圈縮小幾倍、釘子的高度 */
export const HUNG = 0.8
export const NAIL_Y = 470
export type Group = Band | 'plate'

/** 鏡頭:看著 at,離多遠由 reach(畫面上下要裝得下的半徑)決定;shift 把主體往左挪,右邊放標籤 */
export type Camera = { yaw: number; tilt: number; at: V3; reach: number; shift: number; wall: boolean }
/** 花圈上的一個東西這一刻的樣子 */
export type Pose = { piece: Piece; x: number; y: number; z: number; rot: number; size: number; lean: number }
export type Shot = {
  camera: Camera
  /** 花圈或紙盤;null = 不畫 */
  ring: Ring | null
  /** 剪到哪:hole 洞的半徑,drop 圓片掉下去的進度;line 鉛筆線畫了多少、snip 剪線剪了多少、slit 從中心剪出去多少;flip 翻面的角度(弧度) */
  /** bowl 當模板的碗離桌面多遠(0 扣在紙盤上、1 拿開;null 不畫);punch 打好幾個洞(0–2,可有小數) */
  cut: { hole: number; drop: number; line: number; snip: number; slit: number; flip: number; bowl: number | null; punch: number; tool: 'pencil' | 'scissors' | 'punch' | null; open: number } | null
  poses: readonly Pose[]
  /** 各層往上拉開多少、多透明 */
  lift: Record<Group, number>
  fade: Record<Group, number>
  /** 掛繩穿到哪(0–1,1 是打好結);tug 往上拉多少(0–1) */
  cord: { part: number; tug: number } | null
  /** 編輯台上的黏土 */
  clay: { what: ItemKind; form: Form; from: Form; mix: number; vein: number; r: readonly number[]; tone: 0 | 1 } | null
  /** 手指:在 deg 方向、離中心 far */
  finger: { deg: number; far: number; wide: boolean } | null
  /** 掛起來(0–1)、擺動(弧度) */
  hung: number
  swing: number
  place: Place | null
  /** 每顆燈泡的亮度;null = 沒開 */
  bulbs: readonly number[] | null
  snow: number
}

const tint = (hex: string, by: number): THREE.Color => new THREE.Color(hex).lerp(new THREE.Color(by < 0 ? '#120b06' : '#ffffff'), Math.abs(by))
const toGeo = (s: Solid): THREE.BufferGeometry => {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(s.uv, 2))
  geo.setIndex(s.idx)
  geo.computeVertexNormals()
  return geo
}

// ---------- 畫在黏土上的壓紋(貼圖) ----------
const TEX = 512
function canvas(size = TEX, fill = '#fff'): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  g.fillStyle = fill
  g.fillRect(0, 0, size, size)
  return [c, g]
}
const texture = (c: HTMLCanvasElement, color: boolean): THREE.CanvasTexture => {
  const t = new THREE.CanvasTexture(c)
  if (color) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
let grainCanvas: HTMLCanvasElement | null = null
/** 黏土的細顆粒和幾枚淡淡的指紋(灰階高度) */
function grain(): HTMLCanvasElement {
  if (grainCanvas) return grainCanvas
  const [c, g] = canvas(TEX, '#808080')
  const rnd = kit.rand('grain')
  for (let i = 0; i < 5200; i++) {
    const v = Math.round(108 + rnd() * 40)
    g.fillStyle = `rgba(${v},${v},${v},.55)`
    g.beginPath()
    g.arc(rnd() * TEX, rnd() * TEX, 0.6 + rnd() * 2.2, 0, TAU)
    g.fill()
  }
  g.strokeStyle = 'rgba(92,92,92,.28)'
  g.lineWidth = 1.6
  for (const [x, y] of [[150, 190], [350, 330]]) for (let i = 1; i < 9; i++) {
    g.beginPath()
    g.ellipse(x, y, i * 5, i * 7, 0.5, 0, TAU)
    g.stroke()
  }
  return (grainCanvas = c)
}
/** 編輯台座標畫在貼圖上(y 往上;CanvasTexture 會上下翻,所以 canvas 的上就是 y 的上) */
const onTex = (x: number, y: number): [number, number] => [(x / UV_SPAN + 0.5) * TEX, (0.5 - y / UV_SPAN) * TEX]
type Stroke = { pts: [number, number][]; w: number; dark: number }
/** 一組劃痕 → 顏色貼圖(壓線處深一點)和高度貼圖(壓線處凹下去) */
function engrave(strokes: Stroke[], under?: (g: CanvasRenderingContext2D) => void): { map: THREE.Texture; bump: THREE.Texture } {
  const [mapC, m] = canvas()
  const [bumpC, b] = canvas()
  b.drawImage(grain(), 0, 0)
  under?.(m)
  for (const g of [m, b]) {
    g.lineCap = 'round'
    g.lineJoin = 'round'
    for (const s of strokes) {
      // 由寬到窄疊三次,凹槽的邊是斜的
      for (const [w, a] of [[1.8, 0.3], [1.2, 0.5], [0.6, 0.9]]) {
        g.strokeStyle = `rgba(${g === m ? '18,28,16' : '0,0,0'},${(a * s.dark).toFixed(2)})`
        g.lineWidth = (s.w * w * TEX) / UV_SPAN
        g.beginPath()
        s.pts.forEach(([x, y], i) => (i ? g.lineTo(...onTex(x, y)) : g.moveTo(...onTex(x, y))))
        g.stroke()
      }
    }
  }
  return { map: texture(mapC, true), bump: texture(bumpC, false) }
}
const curve = (a: [number, number], c: [number, number], b: [number, number]): [number, number][] =>
  Array.from({ length: 13 }, (_, i) => {
    const t = i / 12
    const q = 1 - t
    return [q * q * a[0] + 2 * q * t * c[0] + t * t * b[0], q * q * a[1] + 2 * q * t * c[1] + t * t * b[1]]
  })
/** 葉脈:vein 0–1 是牙籤劃到哪(先中間一條,再往兩邊) */
function veinStrokes(r: readonly number[], pairs: number, vein: number): Stroke[] {
  if (vein <= 0) return []
  const top = r[0] * 0.92
  const base = -r[N / 2] * 0.94
  const main = kit.clamp(vein * 1.8)
  const side = kit.clamp((vein - 0.5) * 2)
  const out: Stroke[] = [{ pts: curve([0, base], [6, (top + base) / 2], [0, kit.lerp(base, top, main)]), w: 15, dark: 0.8 }]
  if (side > 0) for (let i = 0; i < pairs; i++) {
    const y = kit.lerp(base * 0.62, top * 0.58, pairs === 1 ? 0.5 : i / (pairs - 1))
    for (const dir of [-1, 1]) {
      // 往葉尖斜出去,長度照那個方向的葉寬
      const a = Math.atan2(dir * 150, y + 90)
      const w = r[Math.round(((a + TAU) % TAU) / TAU * N) % N] * 0.72 * side
      const end: [number, number] = [Math.sin(a) * w, Math.max(Math.cos(a) * w, y + 26 * side)]
      out.push({ pts: curve([0, y], [end[0] * 0.55, y + 14], end), w: 8.5, dark: 0.6 })
    }
  }
  return out
}
/** 蝴蝶結的皺摺:圈的內側是暗的,摺線往中間收 */
function bowTex(): { map: THREE.Texture; bump: THREE.Texture } {
  const strokes: Stroke[] = []
  for (const d of [-1, 1]) {
    for (const [y, e] of [[26, 118], [-16, -62], [8, 152]]) strokes.push({ pts: curve([d * 46, y], [d * 104, y + (e - y) * 0.45], [d * 190, e]), w: 8, dark: 0.55 })
    strokes.push({ pts: curve([d * 34, -62], [d * 70, -150], [d * 150, -262]), w: 9, dark: 0.6 }, { pts: curve([d * 58, -66], [d * 110, -150], [d * 186, -250]), w: 6, dark: 0.4 })
  }
  return engrave(strokes, (g) => {
    for (const d of [-1, 1]) {
      g.fillStyle = 'rgba(40,6,4,.5)'
      g.filter = 'blur(5px)'
      g.beginPath()
      ;[[58, 0], [150, 66], [232, 62], [252, 6], [222, -38], [140, -30]].forEach(([x, y], i) => (i ? g.lineTo(...onTex(d * x, y)) : g.moveTo(...onTex(d * x, y))))
      g.fill()
      g.filter = 'none'
    }
  })
}
/** 木紋(門、層板) */
function woodTex(): THREE.Texture {
  const [c, g] = canvas(512, '#9a6644')
  const rnd = kit.rand('wood')
  for (let i = 0; i < 150; i++) {
    const x = rnd() * 512
    g.strokeStyle = `rgba(${rnd() > 0.5 ? '52,28,14' : '190,138,98'},${(0.08 + rnd() * 0.2).toFixed(2)})`
    g.lineWidth = 0.6 + rnd() * 2.4
    g.beginPath()
    g.moveTo(x, 0)
    g.bezierCurveTo(x + rnd() * 26 - 13, 170, x + rnd() * 26 - 13, 340, x, 512)
    g.stroke()
  }
  const t = texture(c, true)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}
/** 雪夜的窗外 */
function nightTex(): THREE.Texture {
  const [c, g] = canvas(1024)
  const sky = g.createLinearGradient(0, 0, 0, 1024)
  sky.addColorStop(0, '#14233a')
  sky.addColorStop(0.65, '#33506a')
  sky.addColorStop(1, '#6d8494')
  g.fillStyle = sky
  g.fillRect(0, 0, 1024, 1024)
  const hill = (y: number, amp: number, color: string): void => {
    g.fillStyle = color
    g.beginPath()
    g.moveTo(0, 1024)
    for (let x = 0; x <= 1024; x += 16) g.lineTo(x, y + Math.sin(x / 150 + y) * amp + Math.sin(x / 61) * amp * 0.2)
    g.lineTo(1024, 1024)
    g.fill()
  }
  hill(720, 34, '#9db2c0')
  const rnd = kit.rand('trees')
  for (let i = 0; i < 16; i++) {
    const [x, y, s] = [rnd() * 1024, 760 + rnd() * 90, 0.6 + rnd() * 0.8]
    g.fillStyle = i % 2 ? '#1c3a37' : '#254a42'
    for (let k = 0; k < 3; k++) {
      g.beginPath()
      g.moveTo(x, y - (170 - k * 44) * s)
      g.lineTo(x - (34 + k * 15) * s, y - (74 - k * 36) * s)
      g.lineTo(x + (34 + k * 15) * s, y - (74 - k * 36) * s)
      g.fill()
    }
  }
  hill(850, 26, '#e4ecf1')
  return texture(c, true)
}

export type Stage3d = {
  /** 畫一張;WebGL 不能用回傳 false,暫時遺失回傳 null */
  draw(target: HTMLCanvasElement, shot: Shot, design: Design, onRestored: () => void): boolean | null
  /** 世界座標 → 畫面比例(0–1) */
  project(at: V3): [number, number]
  /** 畫面比例 → 和 z 平面(花圈自己的座標)的交點;看不到平面回傳 null */
  onPlane(u: number, v: number, z: number): [number, number] | null
  /** 指到哪一個東西 */
  hit(u: number, v: number): { group: Group; id: number | null } | null
  /** 鏡頭的右邊(世界座標) */
  right(): V3
  destroy(): void
}

export function createStage(): Stage3d {
  const scene = new THREE.Scene()
  const cam = new THREE.PerspectiveCamera(28, 1, 60, 9000)
  scene.add(new THREE.HemisphereLight('#fffaf0', '#cdb894', 1.45))
  const sun = new THREE.DirectionalLight('#fff3dd', 2.5)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.radius = 5
  sun.shadow.normalBias = 2.5
  Object.assign(sun.shadow.camera, { left: -950, right: 950, top: 950, bottom: -950, near: 100, far: 4200 })
  scene.add(sun, sun.target)
  const fill = new THREE.DirectionalLight('#dfe9ff', 0.5)
  fill.position.set(900, -500, 900)
  scene.add(fill)

  const trash: { dispose(): void }[] = []
  const keep = <T extends { dispose(): void }>(x: T): T => {
    trash.push(x)
    return x
  }
  const matte = (color: THREE.ColorRepresentation, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.86, metalness: 0, ...extra }))
  const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat)
    m.castShadow = m.receiveShadow = true
    return m
  }
  /** 換掉一個 mesh 的形狀;同一個 key 不重算 */
  const shape = (m: THREE.Mesh, key: string, make: () => Solid): void => {
    if (m.userData.key === key) return
    m.userData.key = key
    m.geometry.dispose()
    m.geometry = toGeo(make())
  }
  const see = (mat: THREE.Material, o: number): void => {
    const clear = o < 0.995
    if (mat.transparent !== clear) {
      mat.transparent = clear
      mat.needsUpdate = true
    }
    mat.opacity = o
    mat.depthWrite = o > 0.4
  }

  // ---------- 桌面、花圈 ----------
  const table = new THREE.Mesh(keep(new THREE.PlaneGeometry(6000, 6000)), keep(new THREE.ShadowMaterial({ color: '#4a3417', opacity: 0.26 })))
  table.receiveShadow = true
  table.position.z = -12
  scene.add(table)
  /** 掛點(釘子)在原點,擺動繞著它;平放時不動 */
  const swing = new THREE.Group()
  const wreath = new THREE.Group()
  swing.add(wreath)
  scene.add(swing)
  const grainTex = keep(texture(grain(), false))
  grainTex.wrapS = grainTex.wrapT = THREE.RepeatWrapping
  const plateMat = matte('#faf5ea', { roughness: 0.94 })
  const plate = mesh(new THREE.BufferGeometry(), plateMat)
  const plateHolder = new THREE.Group()
  plateHolder.add(plate)
  wreath.add(plateHolder)
  const bands: Record<Band, THREE.Group> = { base: new THREE.Group(), top: new THREE.Group(), deco: new THREE.Group(), bow: new THREE.Group() }
  wreath.add(...BANDS.map((b) => bands[b]))
  const cordMats = [matte('#c2413b', { roughness: 0.55, side: THREE.DoubleSide }), matte('#c2413b', { roughness: 0.6, side: THREE.DoubleSide })]
  const cords = cordMats.map((m) => mesh(new THREE.BufferGeometry(), m))
  const cord = new THREE.Group()
  cord.add(...cords)
  // 綁在紙盤的兩個洞上:跟著紙盤翻面、拉開
  plateHolder.add(cord)

  // 剪紙盤的線與工具
  const cutLines = new THREE.Group()
  const pencilMat = matte('#4c524f')
  const slitMat = matte('#3b2f20')
  const [line, snip, slit] = [pencilMat, slitMat, slitMat].map((m) => {
    const x = mesh(new THREE.BufferGeometry(), m)
    x.castShadow = false
    cutLines.add(x)
    return x
  })
  const disc = mesh(new THREE.BufferGeometry(), matte('#faf5ea', { roughness: 0.94 }))
  plateHolder.add(cutLines)
  wreath.add(disc)
  const pencil = new THREE.Group()
  {
    const part = (geo: THREE.BufferGeometry, color: string, y: number): void => {
      const m = mesh(keep(geo), matte(color, { roughness: 0.6 }))
      m.position.y = y
      pencil.add(m)
    }
    part(new THREE.ConeGeometry(4, 12, 6).rotateX(Math.PI), '#2d2d2d', 6)
    part(new THREE.CylinderGeometry(13, 4, 28, 6), '#eed3a8', 26)
    part(new THREE.CylinderGeometry(13, 13, 210, 6), '#e8b33a', 145)
    part(new THREE.CylinderGeometry(13.5, 13.5, 16, 12), '#b9bfc0', 258)
    part(new THREE.CylinderGeometry(12.5, 12.5, 24, 12), '#d98b84', 278)
    pencil.rotation.set(0.75, 0, -0.5)
  }
  const scissors = new THREE.Group()
  const halves = [1, -1].map((d) => {
    const half = new THREE.Group()
    const blade = new THREE.Shape([[0, -5], [120, -12], [128, -2], [0, 14]].map(([x, y]) => new THREE.Vector2(x, y * d)))
    const m = mesh(keep(new THREE.ExtrudeGeometry(blade, { depth: 5, bevelEnabled: true, bevelSize: 1.5, bevelThickness: 1.5, bevelSegments: 1 })), matte('#c4cbce', { roughness: 0.3, metalness: 0.55 }))
    m.position.z = d * 4
    const loop = mesh(keep(new THREE.TorusGeometry(26, 8, 10, 28)), matte(d > 0 ? '#c2413b' : '#a8362f', { roughness: 0.5 }))
    loop.position.set(-56, d * 26, 0)
    const arm = mesh(keep(new THREE.CapsuleGeometry(7, 34, 4, 8).rotateZ(Math.PI / 2 - d * 0.42)), loop.material as THREE.Material)
    arm.position.set(-18, d * 8, 0)
    half.add(m, loop, arm)
    scissors.add(half)
    return half
  })
  // 畫圓用的碗(倒扣,碗口半徑 1)、打洞器(洞口在原點)、打好的洞
  const bowl = mesh(keep(new THREE.LatheGeometry([[0, 0.5], [0.34, 0.5], [0.36, 0.58], [0.44, 0.58], [0.46, 0.49], [0.72, 0.4], [0.9, 0.22], [0.98, 0.05], [0.985, 0]].reverse().map(([x, y]) => new THREE.Vector2(x, y)), 72).rotateX(Math.PI / 2)), matte('#c9dbe0', { roughness: 0.28, side: THREE.DoubleSide }))
  const puncher = new THREE.Group()
  const jaws = [1, -1].map((d) => {
    const jaw = new THREE.Group()
    const steel = matte(d > 0 ? '#c4cbce' : '#a9b2b6', { roughness: 0.32, metalness: 0.5 })
    const bar = mesh(keep(new THREE.BoxGeometry(42, 124, 13)), steel)
    bar.position.set(0, 42, d * 15)
    const grip = mesh(keep(new THREE.CapsuleGeometry(15, 170, 6, 12)), matte(d > 0 ? '#2f6b4f' : '#275a43', { roughness: 0.55 }))
    grip.position.set(0, 190, d * 34)
    grip.rotation.x = d * 0.16
    jaw.add(bar, grip)
    puncher.add(jaw)
    return jaw
  })
  const holeMat = matte('#6d5a3e')
  const holes = [-1, 1].map((d) => {
    const m = mesh(keep(new THREE.CylinderGeometry(11, 11, 1, 24).rotateX(Math.PI / 2)), holeMat)
    m.castShadow = false
    m.position.x = d * HOLE_X
    plateHolder.add(m)
    return m
  })
  // 斜著拿,從上面也看得出上下兩片
  puncher.rotation.set(0, 0.85, -0.42)
  wreath.add(pencil, scissors, bowl, puncher)

  // ---------- 黏土:形狀與材質照設計快取 ----------
  type LeafKit = { of: Leaf; geo: THREE.BufferGeometry; map: THREE.Texture; bump: THREE.Texture }
  let leafKit: LeafKit | null = null
  const leafFor = (leaf: Leaf): LeafKit => {
    if (leafKit && leafKit.of.r === leaf.r && leafKit.of.veins === leaf.veins) return leafKit
    if (leafKit) for (const x of [leafKit.geo, leafKit.map, leafKit.bump]) x.dispose()
    return (leafKit = { of: leaf, geo: toGeo(leafSolid(leaf.r, LEAF_H, 0, 1, 8)), ...engrave(veinStrokes(leaf.r, leaf.veins, 1)) })
  }
  type DecoKit = { r: readonly number[]; parts: { geo: THREE.BufferGeometry; shade: number; paint?: 'bow' }[] }
  const decoKits = new Map<string, DecoKit>()
  const decoFor = (kind: DecoKind, r: readonly number[], single: boolean): DecoKit => {
    const key = `${kind}${single ? '1' : ''}`
    const had = decoKits.get(key)
    if (had?.r === r) return had
    had?.parts.forEach((p) => p.geo.dispose())
    const next = { r, parts: decoParts(kind, r, single).map((p) => ({ geo: toGeo(p.solid), shade: p.shade, paint: p.paint })) }
    decoKits.set(key, next)
    return next
  }
  let bow: ReturnType<typeof bowTex> | null = null
  const bowOnce = (): ReturnType<typeof bowTex> => {
    if (!bow) {
      bow = bowTex()
      trash.push(bow.map, bow.bump)
    }
    return bow
  }
  /** 同一種東西共用一份材質(每層各自一份,才能單獨變淡) */
  const mats = new Map<string, THREE.MeshStandardMaterial>()
  const matFor = (key: string, color: THREE.Color, bumpScale: number, map: THREE.Texture | null, bump: THREE.Texture): THREE.MeshStandardMaterial => {
    let m = mats.get(key)
    if (!m) mats.set(key, (m = matte('#fff')))
    m.color.copy(color)
    if (!!m.map !== !!map) m.needsUpdate = true
    m.map = map
    m.bumpMap = bump
    m.bumpScale = bumpScale
    return m
  }
  /** 金屬感的黏土(鈴鐺、星星)亮一點 */
  const glossy = (kind: ItemKind): number => (kind === 'bell' ? 0.42 : kind === 'berry' ? 0.52 : kind === 'star' ? 0.66 : 0.88)

  function decoInto(host: THREE.Group, kind: DecoKind, deco: Deco, key: string, bumpScale: number, single: boolean): void {
    const kitOf = decoFor(kind, deco.r, single)
    while (host.children.length > kitOf.parts.length) host.remove(host.children[host.children.length - 1])
    kitOf.parts.forEach((p, i) => {
      const tex = p.paint ? bowOnce() : null
      const m = matFor(`${key}|${kind}|${i}`, tint(deco.color, p.shade), bumpScale, tex?.map ?? null, tex?.bump ?? grainTex)
      m.roughness = glossy(kind)
      const at = host.children[i] as THREE.Mesh | undefined
      if (!at) host.add(mesh(p.geo, m))
      else Object.assign(at, { geometry: p.geo, material: m })
    })
  }
  const glueMat = keep(new THREE.MeshPhysicalMaterial({ color: '#fbfcf8', roughness: 0.22, transparent: true, opacity: 0.86, clearcoat: 0.6 }))
  const glueGeos = new Map<ItemKind, THREE.BufferGeometry>()
  const glueGeo = (kind: ItemKind): THREE.BufferGeometry => {
    let g = glueGeos.get(kind)
    if (!g) glueGeos.set(kind, (g = keep(toGeo(glueSolid(kind)))))
    return g
  }

  function drawPieces(shot: Shot, d: Design): void {
    for (const band of BANDS) {
      const host = bands[band]
      const list = shot.poses.filter((p) => bandOf(p.piece) === band)
      host.position.z = shot.lift[band]
      host.visible = shot.fade[band] > 0.01
      while (host.children.length > list.length) host.remove(host.children[host.children.length - 1])
      list.forEach(({ piece, x, y, z, rot, size, lean }, i) => {
        let g = host.children[i] as THREE.Group | undefined
        if (!g) host.add((g = new THREE.Group()))
        const s = SIZE[piece.kind].s * size
        g.visible = size > 0.01
        g.userData.id = piece.id
        g.position.set(x, y, z)
        // 先立起葉尖(lean),再轉到圈上的方向
        g.rotation.set(0, 0, -rot * RAD)
        g.scale.setScalar(Math.max(0.001, s))
        let body = g.children[0] as THREE.Group | undefined
        if (!body || body.userData.kind !== piece.kind) {
          g.clear()
          body = new THREE.Group()
          body.userData.kind = piece.kind
          g.add(body, new THREE.Mesh(glueGeo(piece.kind), glueMat))
        }
        body.rotation.x = lean
        ;(g.children[1] as THREE.Mesh).visible = piece.glued && size > 0.3 && shot.lift[band] < 1
        if (piece.kind === 'leaf') {
          const k = leafFor(d.leaf)
          const color = piece.tone === 1 ? tint(d.leaf.color2, 0) : tint(d.leaf.color, piece.tone === 2 ? -0.22 : 0)
          const m = matFor(`${band}|leaf|${piece.tone}`, color, 5, k.map, k.bump)
          const at = body.children[0] as THREE.Mesh | undefined
          if (!at) body.add(mesh(k.geo, m))
          else Object.assign(at, { geometry: k.geo, material: m })
        } else decoInto(body, piece.kind, d.decos[piece.kind], band, 3, false)
      })
    }
    for (const [key, m] of mats) {
      const band = key.split('|')[0] as Band
      if (band in bands) see(m, shot.fade[band])
    }
  }

  // ---------- 編輯台的黏土 ----------
  const bench = new THREE.Group()
  const clayHost = new THREE.Group()
  const clayLeaf = mesh(new THREE.BufferGeometry(), matte('#fff'))
  let clayTex: { key: string; map: THREE.Texture; bump: THREE.Texture } | null = null
  const toothpick = mesh(keep(new THREE.CylinderGeometry(5, 1.5, 300, 10).translate(0, 150, 0)), matte('#dcb982'))
  toothpick.rotation.set(0.7, 0, -0.42)
  const finger = mesh(keep(new THREE.SphereGeometry(1, 28, 20)), keep(new THREE.MeshStandardMaterial({ color: '#e9b796', roughness: 0.7, transparent: true, opacity: 0.62 })))
  finger.castShadow = false
  bench.add(clayHost, clayLeaf, toothpick, finger)
  scene.add(bench)
  const seen = new WeakMap<object, number>()
  let count = 0
  const idOf = (o: object): number => {
    let n = seen.get(o)
    if (!n) seen.set(o, (n = ++count))
    return n
  }
  function drawBench(shot: Shot, d: Design): void {
    const c = shot.clay
    bench.visible = !!c
    if (!c) return
    const leaf = c.what === 'leaf'
    clayLeaf.visible = leaf
    clayHost.visible = !leaf
    toothpick.visible = false
    if (leaf) {
      const [a, b] = [formShape(c.from, d.leaf.r), formShape(c.form, d.leaf.r)]
      const h = kit.lerp(a.h, b.h, c.mix)
      const under = kit.lerp(a.under, b.under, c.mix)
      const curl = kit.lerp(Number(a.under === 0), Number(b.under === 0), c.mix)
      shape(clayLeaf, `${idOf(c.r)}|${h}|${under}|${curl}`, () => leafSolid(c.r, h, under, curl, 18))
      clayLeaf.scale.setScalar(CLAY)
      clayLeaf.position.z = h * under * CLAY - 10
      const vein = Math.round(c.vein * 40) / 40
      const key = `${idOf(c.r)}|${d.leaf.veins}|${vein}`
      if (clayTex?.key !== key) {
        clayTex?.map.dispose()
        clayTex?.bump.dispose()
        clayTex = { key, ...engrave(veinStrokes(c.r, d.leaf.veins, vein)) }
      }
      const m = clayLeaf.material as THREE.MeshStandardMaterial
      if (!m.map) m.needsUpdate = true
      Object.assign(m, { map: clayTex.map, bumpMap: clayTex.bump, bumpScale: 11 })
      m.color.set(c.tone ? d.leaf.color2 : d.leaf.color)
      if (vein > 0 && vein < 1) {
        toothpick.visible = true
        toothpick.position.set(0, kit.lerp(-c.r[N / 2] * 0.94, c.r[0] * 0.92, kit.clamp(vein * 1.8)) * CLAY, h * CLAY - 6)
      }
    } else {
      const what = c.what as DecoKind
      clayHost.scale.setScalar(CLAY)
      clayHost.position.z = -10
      decoInto(clayHost, what, { ...d.decos[what], r: c.r }, 'bench', 9, true)
    }
    finger.visible = !!shot.finger
    if (shot.finger) {
      const { deg, far, wide } = shot.finger
      finger.position.set(Math.sin(deg * RAD) * (far * CLAY + 14), Math.cos(deg * RAD) * (far * CLAY + 14), 34)
      finger.rotation.z = -deg * RAD
      finger.scale.set(wide ? 100 : 46, wide ? 52 : 46, wide ? 44 : 42)
    }
  }

  // ---------- 展示的地方 ----------
  const backs = new Map<Place, THREE.Group>()
  let wood: THREE.Texture | null = null
  const flakes = new THREE.Group()
  const sprigGeos = (seed: string): THREE.BufferGeometry => keep(toGeo(sprigSolid(seed)))
  function backdrop(place: Place): THREE.Group {
    const had = backs.get(place)
    if (had) return had
    const g = new THREE.Group()
    wood ??= keep(woodTex())
    const box = (w: number, h: number, dz: number, x: number, y: number, z: number, m: THREE.Material): void => {
      const b = mesh(keep(new THREE.BoxGeometry(w, h, dz)), m)
      b.position.set(x, y, z)
      g.add(b)
    }
    const berries = (list: V3[]): void => {
      for (const [x, y, z] of list) {
        const b = mesh(keep(toGeo(ball(20, [0, 0, 0]))), matte('#c2413b', { roughness: 0.5 }))
        b.position.set(x, y, z)
        g.add(b)
      }
    }
    const green = matte('#2f6b4f', { roughness: 0.9 })
    const twig = (seed: string, x: number, y: number, z: number, rot: number, s: number): void => {
      const m = mesh(sprigGeos(seed), green)
      m.position.set(x, y, z)
      m.rotation.set(0.35, 0, rot)
      m.scale.setScalar(s)
      g.add(m)
    }
    if (place === 'door') {
      const face = matte('#ffffff', { map: wood, roughness: 0.74 })
      const deep = matte('#d9c0ab', { map: wood, roughness: 0.8 })
      box(3400, 3000, 30, 0, 0, -66, deep)
      // 門框的橫直木條高出來,中間凹下去是門板
      for (const x of [-760, 760]) box(260, 3000, 46, x, 0, -46, face)
      for (const y of [-430, 1000]) box(1300, 190, 46, 0, y, -46, face)
      box(150, 1200, 46, 0, -1120, -46, face)
      for (const [x, y, w, h] of [[0, 285, 1080, 1060], [-330, -900, 400, 640], [330, -900, 400, 640]]) box(w, h, 24, x, y, -52, face)
      const knob = mesh(keep(new THREE.SphereGeometry(44, 28, 20)), matte('#d1a24b', { roughness: 0.28, metalness: 0.6 }))
      knob.position.set(770, -220, 26)
      g.add(knob)
    } else if (place === 'wall') {
      box(3800, 3000, 20, 0, 0, -42, matte('#f3eee2', { bumpMap: grainTex, bumpScale: 1.5 }))
      box(1900, 46, 240, 0, -560, 86, matte('#ffffff', { map: wood, roughness: 0.7 }))
      twig('a', -780, -522, 110, 0.12, 1.25)
      twig('b', -700, -526, 150, 0.5, 0.95)
      twig('c', 760, -522, 120, Math.PI - 0.1, 1.2)
      berries([[-560, -518, 170], [-516, -518, 142], [560, -518, 170]])
    } else {
      const glass = new THREE.Mesh(keep(new THREE.PlaneGeometry(2300, 1700)), keep(new THREE.MeshBasicMaterial({ map: keep(nightTex()) })))
      glass.position.set(0, 60, -130)
      const frame = matte('#f4eee0', { roughness: 0.7 })
      for (const x of [-900, 900]) box(120, 1700, 90, x, 60, -70, frame)
      for (const y of [-600, 860]) box(1920, 120, 90, 0, y, -70, frame)
      box(46, 1500, 50, 0, 60, -78, frame)
      box(1800, 46, 50, 0, 160, -78, frame)
      for (const x of [-1500, 1500]) box(1100, 3000, 40, x, 0, -100, matte('#d8cdb8'))
      box(2050, 50, 260, 0, -676, 60, frame)
      twig('d', -760, -636, 110, 0.1, 1.2)
      berries([[-520, -628, 150], [-478, -628, 124]])
      const dot = keep(new THREE.CircleGeometry(1, 10))
      const white = keep(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 }))
      const rnd = kit.rand('snow')
      for (let i = 0; i < 90; i++) {
        const f = new THREE.Mesh(dot, white)
        f.scale.setScalar(3 + rnd() * 6)
        f.userData = { x: rnd() * 1700 - 850, y: rnd() * 1500, v: 0.02 + rnd() * 0.05 }
        flakes.add(f)
      }
      g.add(glass, flakes)
    }
    const nail = mesh(keep(new THREE.SphereGeometry(14, 20, 14)), matte('#c79a45', { roughness: 0.3, metalness: 0.6 }))
    nail.position.set(0, NAIL_Y, 6)
    g.add(nail)
    backs.set(place, g)
    scene.add(g)
    return g
  }

  // ---------- 燈串 ----------
  const lamps = new THREE.Group()
  wreath.add(lamps)
  const halo = (): THREE.Texture => {
    const [c, g] = canvas(128, 'rgba(0,0,0,0)')
    g.clearRect(0, 0, 128, 128)
    const q = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    q.addColorStop(0, 'rgba(255,250,225,1)')
    q.addColorStop(0.2, 'rgba(255,214,120,.75)')
    q.addColorStop(1, 'rgba(255,190,70,0)')
    g.fillStyle = q
    g.fillRect(0, 0, 128, 128)
    return texture(c, true)
  }
  let glow: THREE.Texture | null = null
  function drawLamps(shot: Shot, ring: Ring): void {
    lamps.visible = !!shot.bulbs
    if (!shot.bulbs) return
    glow ??= keep(halo())
    if (!lamps.children.length) shot.bulbs.forEach(() => lamps.add(new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })))))
    const rnd = kit.rand('bulbs')
    shot.bulbs.forEach((on, i) => {
      const a = ((i + rnd() * 0.6) / shot.bulbs!.length) * TAU
      const q = kit.lerp(ring.inner + 30, ring.outer - 20, rnd())
      const s = lamps.children[i] as THREE.Sprite
      s.position.set(Math.sin(a) * q, Math.cos(a) * q, 88)
      s.scale.setScalar(96)
      s.material.opacity = on
    })
  }

  const v3 = new THREE.Vector3()
  function aim(c: Camera, aspect: number): void {
    cam.aspect = aspect
    const [y, t] = [c.yaw * RAD, c.tilt * RAD]
    // 桌上:從正上方往前傾;牆上:左右繞、上下看
    const eye = c.wall ? new THREE.Vector3(Math.sin(y) * Math.cos(t), Math.sin(t), Math.cos(y) * Math.cos(t)) : new THREE.Vector3(Math.sin(t) * Math.sin(y), -Math.sin(t) * Math.cos(y), Math.cos(t))
    const right = new THREE.Vector3(Math.cos(y), c.wall ? 0 : Math.sin(y), c.wall ? -Math.sin(y) : 0)
    cam.up.crossVectors(eye, right)
    const far = c.reach / Math.tan((cam.fov / 2) * RAD) / Math.min(1, aspect)
    const at = new THREE.Vector3(...c.at).addScaledVector(right, c.shift)
    cam.position.copy(at).addScaledVector(eye, far)
    cam.lookAt(at)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
  }

  function arrange(shot: Shot, d: Design): void {
    aim(shot.camera, cam.aspect)
    const wall = shot.camera.wall
    // 光從左上方來;拆開時往上抬,每一層的影子落在下一層
    const mid = shot.camera.at[2]
    sun.position.set(-760, wall ? 900 : 760, 1900 + mid)
    sun.target.position.set(0, 0, mid)
    sun.target.updateMatrixWorld()
    for (const [k, g] of backs) g.visible = k === shot.place && shot.hung > 0.02
    if (shot.place && shot.hung > 0.02) backdrop(shot.place).visible = true
    table.visible = !(shot.hung > 0.02)
    if (shot.place === 'night') flakes.children.forEach((f) => {
      const { x, y, v } = f.userData as { x: number; y: number; v: number }
      f.position.set(x + Math.sin(shot.snow / 900 + x) * 12, 800 - ((y + shot.snow * v) % 1500), -112)
    })

    const ring = shot.ring
    swing.visible = !!ring
    if (ring) {
      const len = d.cord.length
      const out = ring.outer
      if (wall) {
        swing.position.set(0, NAIL_Y, 24 + (1 - shot.hung) * 260)
        swing.rotation.z = shot.swing
        swing.scale.setScalar(HUNG)
        wreath.position.y = -(out + len)
      } else {
        swing.position.set(0, 0, 0)
        swing.rotation.z = 0
        swing.scale.setScalar(1)
        wreath.position.y = 0
      }
      const cut = shot.cut
      const hole = cut ? cut.hole : ring.inner
      shape(plate, JSON.stringify([ring, hole]), () => plateSolid(ring, hole))
      plateHolder.position.z = shot.lift.plate + (cut ? Math.sin(cut.flip) * 220 + (Math.cos(cut.flip) < 0 ? 30 : 0) : 0)
      plateHolder.rotation.y = cut?.flip ?? 0
      see(plateMat, shot.fade.plate)
      // 看不見的紙盤也不要留下影子
      const there = shot.fade.plate > 0.02
      plate.visible = there
      plate.castShadow = shot.fade.plate > 0.5
      const punched = cut ? cut.punch : 2
      holes.forEach((m, i) => {
        m.visible = there && punched >= i + 1
        m.position.y = out - HOLE_IN
        m.position.z = plateZ(out - HOLE_IN) - 3.5
        m.scale.z = 11
      })
      see(holeMat, shot.fade.plate)
      bowl.visible = !!cut && cut.bowl !== null
      puncher.visible = cut?.tool === 'punch'
      cutLines.visible = !!cut && (cut.line > 0 || cut.slit > 0)
      disc.visible = !!cut && cut.drop > 0 && cut.drop < 1
      pencil.visible = cut?.tool === 'pencil'
      scissors.visible = cut?.tool === 'scissors'
      if (cut) {
        // 線畫在背面(翻過來之後朝上的那一面)
        shape(line, `${ring.inner}|${cut.line.toFixed(3)}`, () => arcSolid(ring.inner, Math.max(0.004, cut.line), -1, 2.2))
        shape(snip, `${ring.inner}|${cut.snip.toFixed(3)}`, () => arcSolid(ring.inner, Math.max(0.004, cut.snip), -1, 3.4))
        shape(slit, cut.slit.toFixed(2), () => ball(1, [0, cut.slit / 2, -1], [4, Math.max(8, cut.slit / 2), 3]))
        snip.visible = cut.snip > 0
        slit.visible = cut.slit > 0
        // 翻過來之後左右相反:工具在桌面的座標
        const [part, r] = cut.tool === 'pencil' || cut.snip > 0 ? [cut.tool === 'pencil' ? cut.line : cut.snip, ring.inner] : [0, cut.slit]
        const [x, y] = [-Math.sin(part * TAU) * r, Math.cos(part * TAU) * r]
        if (cut.bowl !== null) {
          bowl.scale.setScalar(ring.inner)
          bowl.position.set(cut.bowl * 260, -cut.bowl * 900, 31 + Math.sin(cut.bowl * Math.PI) * 160)
        }
        if (cut.tool === 'punch') {
          // 一次打一個:夾下去、鬆開、移到下一個洞
          const at = Math.min(1, Math.floor(cut.punch))
          const bite = cut.punch - at
          puncher.position.set((at ? -1 : 1) * HOLE_X, out - HOLE_IN, 30 - plateZ(out - HOLE_IN) + 4)
          jaws.forEach((j, i) => (j.rotation.x = (i ? 1 : -1) * 0.12 * (1 - Math.sin(kit.clamp(bite) * Math.PI))))
        }
        pencil.position.set(x, y, 34)
        scissors.position.set(x, y, 42)
        scissors.rotation.z = cut.snip > 0 ? Math.PI + part * TAU : Math.PI / 2
        halves.forEach((h, i) => (h.rotation.z = (i ? 1 : -1) * cut.open))
        if (disc.visible) {
          shape(disc, `${ring.inner}`, () => discSolid(ring.inner - 2))
          disc.position.set(cut.drop * 60, -cut.drop * 760, 20 + Math.sin(cut.drop * Math.PI) * 150)
          disc.rotation.set(cut.drop * 1.2, 0, cut.drop * 0.8)
        }
      }
      cord.visible = !!shot.cord
      if (shot.cord) {
        const c = d.cord
        const part = Math.round(shot.cord.part * 24) / 24
        const key = `${c.type}|${c.length}|${part}`
        if (cords[0].userData.key !== key) {
          const { main, second } = cordSolid(c, len, part)
          shape(cords[0], key, () => main)
          shape(cords[1], key, () => second)
        }
        cordMats[0].color.copy(tint(c.color, 0))
        cordMats[1].color.copy(tint(c.color, c.type === 'yarn' ? 0.16 : -0.14))
        cordMats.forEach((m) => see(m, shot.fade.plate))
        cord.visible = there && part > 0
        for (const m of cords) m.castShadow = shot.fade.plate > 0.5
        // 貼著紙盤背面,從外緣露出來;往上拉時繃緊
        cord.position.set(0, out, -5)
        cord.scale.y = 1 + shot.cord.tug * 0.07
        if (wall) wreath.position.y += shot.cord.tug * 16
      }
      drawPieces(shot, d)
      drawLamps(shot, ring)
    }
    drawBench(shot, d)
  }

  const ray = new THREE.Raycaster()
  const shoot = (u: number, v: number): void => ray.setFromCamera(new THREE.Vector2(u * 2 - 1, 1 - v * 2), cam)
  return {
    draw: (target, shot, design, onRestored) =>
      paint(target, (renderer) => {
        const { enabled, type } = renderer.shadowMap
        renderer.shadowMap.enabled = true
        renderer.shadowMap.type = THREE.PCFShadowMap
        cam.aspect = target.width / Math.max(1, target.height)
        arrange(shot, design)
        renderer.render(scene, cam)
        Object.assign(renderer.shadowMap, { enabled, type })
      }, onRestored),
    project: (at) => {
      v3.set(...at).project(cam)
      return [(v3.x + 1) / 2, (1 - v3.y) / 2]
    },
    onPlane: (u, v, z) => {
      shoot(u, v)
      const p = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -z), new THREE.Vector3())
      return p ? [p.x, p.y] : null
    },
    hit: (u, v) => {
      if (!swing.visible) return null
      shoot(u, v)
      const found = ray.intersectObjects([plate, cord, ...BANDS.map((b) => bands[b])].filter((o) => o.visible), true)[0]
      if (!found) return null
      let id: number | null = null
      for (let o: THREE.Object3D | null = found.object; o; o = o.parent) {
        if (o.userData.id !== undefined) id = o.userData.id as number
        if (o === plate || o === cord) return { group: 'plate', id: null }
        for (const k of BANDS) if (o === bands[k]) return { group: k, id }
      }
      return null
    },
    right: () => {
      v3.setFromMatrixColumn(cam.matrixWorld, 0)
      return [v3.x, v3.y, v3.z]
    },
    destroy: () => {
      for (const x of trash) x.dispose()
      for (const k of decoKits.values()) k.parts.forEach((p) => p.geo.dispose())
      if (leafKit) for (const x of [leafKit.geo, leafKit.map, leafKit.bump]) x.dispose()
      clayTex?.map.dispose()
      clayTex?.bump.dispose()
      for (const m of [plate, ...cords, line, snip, slit, disc, clayLeaf]) m.geometry.dispose()
      sun.shadow.map?.dispose()
    },
  }
}

/** 花圈上的東西這一刻放在哪(還沒拆開):高度讓葉尖搭在前一片上,裝飾壓在葉子上 */
export function restPose(p: Piece, order: number, x: number, y: number): Pose {
  const band = bandOf(p)
  const under = plateZ(Math.hypot(x, y))
  // 同一層靠葉尖翹起來互相搭著;每個差一點點高度,不會兩面重疊閃爍
  const z = under + (band === 'base' ? (p.depth < 0.5 ? 25 : 18) : band === 'top' ? 40 : 46) + order * 0.22
  return { piece: p, x, y, z, rot: p.rot, size: 1, lean: band === 'deco' || band === 'bow' ? 0 : band === 'base' ? 0.15 : 0.1 }
}
