// skill-agent 的道具(技能文件、思考泡泡、任務卡/成果卡)的立體畫法:像 3D 圖示集/黏土玩具,
// 圓角、有厚度的紙(ExtrudeGeometry + 倒角)、柔和打光與接觸陰影、略微俯視。
// 做法和 buddy.ts 一樣:整個模組只有一個 WebGL context 和一份場景,每次把要畫的東西擺好、畫一張、
// drawImage 到呼叫者自己的 2D canvas。畫面只由傳入的參數決定(不自己跑動畫);canvas 背景透明、物件置中。
// 文字貼圖都用 canvas 即時產生,不載入外部檔案。
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export type PropIcon = 'list' | 'check' | 'megaphone' | 'brush' | 'chart' | 'coin' | 'box' | 'search' | 'book' | 'user' | 'bolt' | 'flag' | 'doc' | 'file'
export const PROP_ICONS: readonly PropIcon[] = ['list', 'check', 'megaphone', 'brush', 'chart', 'coin', 'box', 'search', 'book', 'user', 'bolt', 'flag', 'doc', 'file']

/** 標題頭(切下來的那一條)另外的位移:x、y 以文件寬為單位(右、上為正),rot 為度(逆時針為正) */
export interface HeadOffset {
  x?: number
  y?: number
  scale?: number
  rot?: number
  opacity?: number
}
export interface DocFrame {
  /** 文件名稱:寫在標題頭上 */
  label?: string
  /** 斜貼標籤上的字(建議 2 個字) */
  tag: string
  color: string
  icon: PropIcon
  /** 0 完整;0~0.5 剪線由左往右畫出;0.5~1 標題頭往右上掀開;1 已分離 */
  cut?: number
  /** 只畫標題頭或只畫本體(標題頭飛走時,外面另開一張 canvas 畫它);預設 all */
  part?: 'all' | 'body' | 'head'
  head?: HeadOffset
  /** -1~1:左右傾的擺動 */
  tilt?: number
  /** 弧度:繞垂直軸轉(加在預設的斜角上) */
  spin?: number
  /** 0~1:被選中時浮起放大 */
  lift?: number
  /** 0~1:身後的光暈 */
  glow?: number
}
export interface BubbleFrame {
  /** 泡泡裡的圖示;沒有就只畫「…」三顆點 */
  icon?: PropIcon | null
  color?: string
  /** 0~1:三顆點 → 圖示 */
  reveal?: number
  /** 毫秒:雲朵微微起伏(不給就靜止) */
  t?: number
}
export interface CardFrame {
  icon: PropIcon
  color: string
  /** wide:圖示在左、字在右(任務卡);tall:圖示在上、字在下(成果卡) */
  layout?: 'wide' | 'tall'
  title?: string
  text?: string
  tilt?: number
  spin?: number
  lift?: number
  glow?: number
}

// ---------- 純函式(好測) ----------

export const INK = '#2b3a67'
const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo))
const seg = (p: number, a: number, b: number): number => clamp((p - a) / (b - a))
const easeOut = (k: number): number => 1 - (1 - k) * (1 - k) * (1 - k)

/** 把 #rgb / #rrggbb 轉成 [r,g,b];格式不對回傳 null */
export function parseHex(hex: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const s = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1]
  const n = parseInt(s, 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}
/** a 往 b 混 k(0~1),回傳 #rrggbb;a 格式不對就用灰色 */
export function mixHex(a: string, b: string, k: number): string {
  const ca = parseHex(a) ?? [136, 136, 136]
  const cb = parseHex(b) ?? ca
  const t = clamp(k)
  return '#' + ca.map((v, i) => Math.round(v + (cb[i] - v) * t).toString(16).padStart(2, '0')).join('')
}
/** 一個主色衍生出的整組顏色:紙面(淡)、側面與倒角(深,當描邊)、圖示的深淺 */
export function propColors(color: string): { main: string; paper: string; side: string; deep: string; light: string } {
  const main = parseHex(color) ? mixHex(color, color, 0) : '#888888'
  return {
    main,
    paper: mixHex(main, '#ffffff', 0.72),
    side: mixHex(main, INK, 0.5),
    deep: mixHex(main, INK, 0.28),
    light: mixHex(main, '#ffffff', 0.5),
  }
}

/** 文件的尺寸(世界單位) */
export const DOC = { w: 2.2, h: 2.8, t: 0.32, ear: 0.55, cutY: 0.42 }
/** 預設斜角:往後仰、右邊朝前,看得到右側與底邊的厚度 */
const BASE = { pitch: -0.34, yaw: -0.5 }

export interface DocPose {
  pitch: number
  yaw: number
  roll: number
  scale: number
  rise: number
  /** 剪線畫到幾成 0~1 */
  sweep: number
  /** 標題頭分開幾成 0~1 */
  apart: number
  head: { x: number; y: number; rot: number; scale: number; opacity: number }
  shadow: { scale: number; opacity: number }
  glow: number
  /** 是不是一整塊(沒切、沒位移):用一整片紙畫,沒有接縫 */
  whole: boolean
}
export function docPose(f: DocFrame): DocPose {
  const cut = clamp(f.cut ?? 0)
  const lift = clamp(f.lift ?? 0)
  const sweep = seg(cut, 0, 0.5)
  const apart = easeOut(seg(cut, 0.5, 1))
  const h = f.head ?? {}
  const hx = Number.isFinite(h.x) ? (h.x as number) : 0
  const hy = Number.isFinite(h.y) ? (h.y as number) : 0
  const hr = Number.isFinite(h.rot) ? (h.rot as number) : 0
  const hs = Number.isFinite(h.scale) ? Math.max(0, h.scale as number) : 1
  const ho = clamp(h.opacity ?? 1)
  const part = f.part ?? 'all'
  return {
    pitch: BASE.pitch + 0.08 * lift,
    yaw: BASE.yaw + (Number.isFinite(f.spin) ? (f.spin as number) : 0),
    roll: clamp(f.tilt ?? 0, -1, 1) * 0.14,
    scale: 1 + 0.14 * lift,
    rise: 0.4 * lift,
    sweep,
    apart,
    head: {
      x: (0.04 * apart + hx) * DOC.w,
      y: (0.13 * apart + hy) * DOC.w,
      rot: ((9 * apart + hr) * Math.PI) / 180,
      scale: hs,
      opacity: ho,
    },
    shadow: { scale: 1 - 0.3 * lift, opacity: 0.5 * (1 - 0.5 * lift) },
    glow: clamp(f.glow ?? 0),
    whole: cut === 0 && part === 'all' && hx === 0 && hy === 0 && hr === 0 && hs === 1 && ho === 1,
  }
}

/** 透視相機要退多遠,才能讓 boxW×boxH(世界單位)的範圍剛好放進 aspect(寬/高)的畫布 */
export function fitDistance(boxW: number, boxH: number, aspect: number, fovDeg: number): number {
  const tan = Math.tan((fovDeg * Math.PI) / 360)
  const a = aspect > 0 && Number.isFinite(aspect) ? aspect : 1
  return Math.max(boxH / 2 / tan, boxW / 2 / (tan * a))
}

const FOV = 22
/** 相機往下看的角度(略微俯視) */
const ELEV = (12 * Math.PI) / 180
/** 每種道具的取景框(世界單位):含陰影、光暈與浮起的留邊 */
const FRAMES = {
  doc: { w: 4.0, h: 4.9, cx: 0, cy: 0.2 },
  bubble: { w: 4.0, h: 3.3, cx: -0.2, cy: -0.25 },
  wide: { w: 3.9, h: 2.1, cx: 0, cy: -0.05 },
  tall: { w: 2.5, h: 2.45, cx: 0, cy: -0.05 },
}
type FrameKey = keyof typeof FRAMES

export function propCamera(kind: FrameKey, aspect: number): THREE.PerspectiveCamera {
  const cam = new THREE.PerspectiveCamera(FOV, aspect > 0 ? aspect : 1, 0.5, 80)
  aimCamera(cam, kind, aspect)
  return cam
}
function aimCamera(cam: THREE.PerspectiveCamera, kind: FrameKey, aspect: number): void {
  const fr = FRAMES[kind]
  const d = fitDistance(fr.w, fr.h, aspect, FOV)
  cam.fov = FOV
  cam.aspect = aspect > 0 ? aspect : 1
  cam.position.set(fr.cx, fr.cy + Math.sin(ELEV) * d, Math.cos(ELEV) * d)
  cam.lookAt(fr.cx, fr.cy, 0)
  cam.updateProjectionMatrix()
  cam.updateMatrixWorld()
}

/** 把文件姿勢套到一個 Object3D(render 與 docHeadAnchor 共用) */
function poseDocRoot(o: THREE.Object3D, p: DocPose): void {
  o.position.set(0, p.rise, 0)
  o.rotation.set(p.pitch, p.yaw, p.roll, 'YXZ')
  o.scale.setScalar(p.scale)
}

/**
 * 標題頭中心在畫布裡的位置(0~1,左上為 0,0)與標題頭寬度佔畫布寬的比例。
 * 給外面做「標題頭飛走」的動畫:先在這裡把 head canvas 疊好,再把它移到目的地。純數學,不需要 WebGL。
 */
export function docHeadAnchor(f: DocFrame, width: number, height: number): { x: number; y: number; w: number } {
  const p = docPose(f)
  const cam = propCamera('doc', width / height)
  const root = new THREE.Object3D()
  poseDocRoot(root, p)
  root.updateMatrixWorld(true)
  const hy = (DOC.cutY + DOC.h / 2) / 2
  const local = (x: number): THREE.Vector3 => {
    // 與 build 裡 headPivot 的轉法相同:以剪線左端為軸
    const v = new THREE.Vector3(x + DOC.w / 2, hy - DOC.cutY, DOC.t / 2).multiplyScalar(p.head.scale)
    v.applyAxisAngle(new THREE.Vector3(0, 0, 1), p.head.rot)
    v.add(new THREE.Vector3(-DOC.w / 2 + p.head.x, DOC.cutY + p.head.y, 0))
    return v.applyMatrix4(root.matrixWorld).project(cam)
  }
  const c = local(0)
  const l = local(-DOC.w / 2)
  const r = local(DOC.w / 2)
  return { x: (c.x + 1) / 2, y: (1 - c.y) / 2, w: Math.abs(r.x - l.x) / 2 }
}

// ---------- 以下是 3D 場景 ----------

const FONT = '"PingFang TC", "Noto Sans TC", "Microsoft JhengHei", -apple-system, sans-serif'

/** 圓角多邊形(每個角各自的半徑) */
function roundedPoly(pts: [number, number][], radii: number[]): THREE.Shape {
  const s = new THREE.Shape()
  const n = pts.length
  for (let i = 0; i < n; i++) {
    const [px, py] = pts[(i + n - 1) % n]
    const [cx, cy] = pts[i]
    const [nx, ny] = pts[(i + 1) % n]
    const r = radii[i] ?? 0
    const d1 = Math.hypot(px - cx, py - cy) || 1
    const d2 = Math.hypot(nx - cx, ny - cy) || 1
    const ax = cx + ((px - cx) / d1) * r
    const ay = cy + ((py - cy) / d1) * r
    const bx = cx + ((nx - cx) / d2) * r
    const by = cy + ((ny - cy) / d2) * r
    if (i === 0) s.moveTo(ax, ay)
    else s.lineTo(ax, ay)
    if (r > 0) s.quadraticCurveTo(cx, cy, bx, by)
  }
  s.closePath()
  return s
}
const roundRect = (w: number, h: number, r: number): THREE.Shape =>
  roundedPoly(
    [
      [-w / 2, -h / 2],
      [w / 2, -h / 2],
      [w / 2, h / 2],
      [-w / 2, h / 2],
    ],
    [r, r, r, r],
  )

type Paint = (color: string, gloss?: number) => THREE.MeshPhysicalMaterial
function makePaint(cache: Map<string, THREE.MeshPhysicalMaterial> | null): Paint {
  return (color, gloss = 0.35) => {
    const key = `${color}|${gloss}`
    const hit = cache?.get(key)
    if (hit) return hit
    const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.55 - 0.25 * gloss, metalness: 0, clearcoat: gloss, clearcoatRoughness: 0.35 })
    cache?.set(key, m)
    return m
  }
}
const sharedPaint = makePaint(new Map())

/** 有厚度、倒角的板子:正面在 z = total/2、背面在 -total/2;倒角與側面用 side 色(當描邊) */
function slab(shape: THREE.Shape, total: number, front: THREE.Material, side: THREE.Material, bevel = Math.min(0.07, total * 0.3)): THREE.Mesh {
  const depth = Math.max(0.001, total - 2 * bevel)
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.85, bevelSegments: 4, curveSegments: 14 })
  geo.translate(0, 0, -depth / 2)
  return new THREE.Mesh(geo, [front, side])
}

/** 兩點之間的圓頭棒(勾勾、線條用),平放在 z 平面上 */
function stick(a: [number, number], b: [number, number], r: number, m: THREE.Material): THREE.Mesh {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1])
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 14), m)
  mesh.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0)
  mesh.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2
  return mesh
}
function checkMark(m: THREE.Material, size = 1, r = 0.07): THREE.Group {
  const g = new THREE.Group()
  g.add(stick([-0.26 * size, 0.02 * size], [-0.08 * size, -0.17 * size], r, m))
  g.add(stick([-0.08 * size, -0.17 * size], [0.27 * size, 0.2 * size], r, m))
  return g
}

/** 文字貼圖:字放在 w×h 的透明畫布上,自動縮到放得下 */
function textTexture(
  lines: { text: string; color: string; size: number; weight?: number; stroke?: string; strokeW?: number }[],
  w: number,
  h: number,
  align: 'center' | 'left' = 'center',
): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  if (g) {
    const pad = Math.round(h * 0.06)
    const total = lines.reduce((s, l) => s + l.size * 1.22, 0)
    let y = (h - total) / 2
    for (const l of lines) {
      let size = l.size
      g.font = `${l.weight ?? 800} ${size}px ${FONT}`
      const room = w - pad * 2 - (l.strokeW ?? 0)
      const tw = g.measureText(l.text).width
      if (tw > room) {
        size = Math.floor((size * room) / tw)
        g.font = `${l.weight ?? 800} ${size}px ${FONT}`
      }
      g.textAlign = align
      g.textBaseline = 'middle'
      const x = align === 'center' ? w / 2 : pad + (l.strokeW ?? 0) / 2
      const cy = y + (l.size * 1.22) / 2
      if (l.stroke && l.strokeW) {
        g.lineJoin = 'round'
        g.lineWidth = l.strokeW
        g.strokeStyle = l.stroke
        g.strokeText(l.text, x, cy)
      }
      g.fillStyle = l.color
      g.fillText(l.text, x, cy)
      y += l.size * 1.22
    }
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}
/** 貼在表面上的字(微微打光,和紙一起亮暗) */
function textPlane(tex: THREE.Texture, w: number, h: number): THREE.Mesh {
  const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m)
  mesh.renderOrder = 2
  return mesh
}

/** 中心亮、往外淡掉的圓(光暈、影子) */
function softDisc(stops: [number, number][]): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  if (g) {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [at, a] of stops) grad.addColorStop(at, `rgba(255,255,255,${a})`)
    g.fillStyle = grad
    g.fillRect(0, 0, 128, 128)
  }
  return new THREE.CanvasTexture(c)
}

// ---------- 小圖示:大約 1×1、底部貼在 z=0、往 +z 凸出 ----------

function buildIcon(key: PropIcon, color: string, P: Paint): THREE.Group {
  const c = propColors(color)
  const g = new THREE.Group()
  const main = P(c.main, 0.45)
  const deep = P(c.deep, 0.35)
  const white = P('#fffdf7', 0.3)
  const add = <T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0): T => {
    o.position.set(o.position.x + x, o.position.y + y, o.position.z + z)
    g.add(o)
    return o
  }
  const rbox = (w: number, h: number, d: number, r: number, m: THREE.Material): THREE.Mesh => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m)
  switch (key) {
    case 'megaphone': {
      // 喇叭:圓錐朝右上、喇叭口一圈、後面小圓筒、把手、兩道聲波
      const horn = new THREE.Group()
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.13, 0.62, 36, 1, false), main)
      cone.rotation.z = -Math.PI / 2
      horn.add(cone)
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.06, 14, 40), deep)
      rim.rotation.y = Math.PI / 2
      rim.position.x = 0.31
      horn.add(rim)
      const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.3, 36), P(c.light, 0.2))
      mouth.rotation.y = Math.PI / 2
      mouth.position.x = 0.3
      horn.add(mouth)
      const back = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.16, 28), deep)
      back.rotation.z = -Math.PI / 2
      back.position.x = -0.36
      horn.add(back)
      const handle = rbox(0.12, 0.26, 0.14, 0.05, deep)
      handle.position.set(-0.12, -0.24, 0)
      handle.rotation.z = 0.2
      horn.add(handle)
      horn.rotation.z = 0.32
      add(horn, -0.08, 0, 0.36)
      for (const [r, a] of [
        [0.5, 0.75],
        [0.7, 0.62],
      ] as [number, number][]) {
        const wave = new THREE.Mesh(new THREE.TorusGeometry(r, 0.045, 10, 24, a * 2), main)
        wave.rotation.z = -a + 0.32
        add(wave, -0.08, 0.0, 0.14)
      }
      break
    }
    case 'brush': {
      // 畫筆:斜放,筆桿 + 金屬箍 + 筆尖,下面一灘顏料
      const b = new THREE.Group()
      const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.55, 6, 18), main)
      handle.position.y = 0.3
      b.add(handle)
      const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.17, 24), P('#c9cfdb', 0.8))
      b.add(ferrule)
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 24), P(INK, 0.4))
      tip.rotation.x = Math.PI
      tip.position.y = -0.22
      tip.scale.set(1, 1, 1)
      b.add(tip)
      b.rotation.z = 0.75
      add(b, 0.12, 0.1, 0.16)
      const blob = new THREE.Mesh(new THREE.SphereGeometry(0.22, 28, 16), main)
      blob.scale.set(1.25, 0.75, 0.28)
      add(blob, -0.18, -0.33, 0.04)
      break
    }
    case 'chart': {
      // 長條圖:底座 + 三根由低到高的柱子 + 一枚硬幣
      add(rbox(0.95, 0.12, 0.3, 0.05, deep), 0, -0.4, 0.15)
      const hs = [0.32, 0.5, 0.74]
      hs.forEach((h, i) => add(rbox(0.22, h, 0.24, 0.07, [P(mixHex(c.main, '#ffffff', 0.3), 0.45), main, deep][i]), -0.3 + i * 0.3, -0.34 + h / 2, 0.15))
      break
    }
    case 'coin': {
      // 兩枚硬幣疊著,正面有凸起的 $
      for (const [x, y, z] of [
        [0.14, -0.12, 0.08],
        [-0.08, 0.08, 0.26],
      ] as [number, number, number][]) {
        const coin = new THREE.Group()
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.14, 40), P('#f2b938', 0.7))
        body.rotation.x = Math.PI / 2
        coin.add(body)
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.035, 10, 40), P('#d9962a', 0.6))
        rim.position.z = 0.07
        coin.add(rim)
        const s = textPlane(textTexture([{ text: '$', color: '#c4801c', size: 120, weight: 900 }], 128, 128), 0.42, 0.42)
        s.position.z = 0.075
        coin.add(s)
        add(coin, x, y, z)
      }
      break
    }
    case 'list': {
      // 夾板:紙 + 夾子 + 兩行打勾
      add(slab(roundRect(0.78, 0.94, 0.12), 0.14, P('#fffdf7', 0.3), deep), 0, -0.04, 0.07)
      add(rbox(0.36, 0.14, 0.14, 0.05, main), 0, 0.42, 0.16)
      for (let k = 0; k < 2; k++) {
        const y = 0.12 - k * 0.34
        const ck = checkMark(main, 0.62, 0.055)
        add(ck, -0.18, y, 0.17)
        add(stick([0.04, y], [0.24, y], 0.045, P(c.light, 0.2)), 0, 0, 0.17)
      }
      break
    }
    case 'check': {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.16, 40), main)
      disc.rotation.x = Math.PI / 2
      add(disc, 0, 0, 0.08)
      add(checkMark(white, 1.1, 0.075), 0, 0.02, 0.2)
      break
    }
    case 'box': {
      // 紙箱:圓角方塊 + 封箱膠帶
      const box = rbox(0.72, 0.62, 0.5, 0.08, P('#e0a96d', 0.3))
      add(box, 0, -0.06, 0.25)
      add(rbox(0.16, 0.64, 0.52, 0.04, main), 0, -0.06, 0.25)
      break
    }
    case 'search': {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.075, 16, 40), main)
      add(ring, -0.08, 0.08, 0.1)
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.22, 32), new THREE.MeshPhysicalMaterial({ color: '#d8f0ff', roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.7 }))
      add(lens, -0.08, 0.08, 0.1)
      add(stick([0.1, -0.1], [0.36, -0.36], 0.08, deep), 0, 0, 0.1)
      break
    }
    case 'book': {
      add(slab(roundRect(0.7, 0.9, 0.08), 0.12, main, deep), 0.03, -0.02, 0.06)
      add(rbox(0.6, 0.84, 0.12, 0.03, P('#fffdf7', 0.2)), 0.06, -0.02, 0.15)
      add(slab(roundRect(0.7, 0.9, 0.08), 0.1, main, deep), 0.03, -0.02, 0.24)
      add(stick([-0.1, 0.18], [0.22, 0.18], 0.04, P(c.light, 0.3)), 0, 0, 0.3)
      break
    }
    case 'user': {
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 20), main)
      add(head, 0, 0.18, 0.2)
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.34, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2), main)
      body.scale.set(1, 0.85, 0.6)
      add(body, 0, -0.38, 0.12)
      break
    }
    case 'bolt': {
      const s = roundedPoly(
        [
          [0.08, 0.48],
          [-0.3, -0.04],
          [-0.02, -0.04],
          [-0.1, -0.48],
          [0.3, 0.06],
          [0.02, 0.06],
        ],
        [0.05, 0.04, 0.02, 0.05, 0.04, 0.02],
      )
      add(slab(s, 0.2, P('#f2b938', 0.6), P('#c4801c', 0.5)), 0, 0, 0.1)
      break
    }
    case 'flag': {
      add(stick([-0.3, -0.45], [-0.3, 0.45], 0.05, deep), 0, 0, 0.08)
      add(slab(roundedPoly([[-0.27, 0.42], [0.36, 0.42], [0.2, 0.18], [0.36, -0.06], [-0.27, -0.06]], [0.04, 0.04, 0.02, 0.04, 0.04]), 0.12, main, deep), 0, 0, 0.1)
      break
    }
    default: {
      // doc / file:小張紙 + 兩條線
      add(slab(roundRect(0.68, 0.86, 0.1), 0.12, P('#fffdf7', 0.3), deep), 0, 0, 0.06)
      for (let k = 0; k < 3; k++) add(stick([-0.18, 0.2 - k * 0.2], [k === 2 ? 0.05 : 0.18, 0.2 - k * 0.2], 0.04, main), 0, 0, 0.14)
    }
  }
  return g
}

// ---------- 技能文件 ----------

interface DocObj {
  root: THREE.Group
  whole: THREE.Mesh
  bodyPaper: THREE.Mesh
  bodyDeco: THREE.Group
  headPivot: THREE.Group
  headSlab: THREE.Mesh
  dashes: THREE.Mesh[]
  headMats: THREE.Material[]
}

function buildDoc(f: DocFrame): DocObj {
  const c = propColors(f.color)
  const P = sharedPaint
  const { w: W, h: H, t: T, ear: E, cutY } = DOC
  const L = -W / 2
  const R = W / 2
  const TOP = H / 2
  const BOT = -H / 2
  const root = new THREE.Group()
  const paper = P(c.paper, 0.3)
  const side = P(c.side, 0.25)

  // 完整的一整張(沒切時用,沒有接縫)
  const whole = slab(
    roundedPoly(
      [
        [L, BOT],
        [R, BOT],
        [R, TOP - E],
        [R - E, TOP],
        [L, TOP],
      ],
      [0.3, 0.3, 0.12, 0.12, 0.3],
    ),
    T,
    paper,
    side,
  )
  root.add(whole)

  // 本體(剪線以下)
  const bodyPaper = slab(
    roundedPoly(
      [
        [L, BOT],
        [R, BOT],
        [R, cutY],
        [L, cutY],
      ],
      [0.3, 0.3, 0.03, 0.03],
    ),
    T,
    paper,
    side,
  )
  root.add(bodyPaper)
  const bodyDeco = new THREE.Group()
  root.add(bodyDeco)
  const Z = T / 2
  // 斜貼的標籤:有厚度的圓角色塊 + 白字深藍邊
  const tag = new THREE.Group()
  tag.add(slab(roundRect(1.36, 0.58, 0.16), 0.16, P(c.main, 0.5), side, 0.05))
  const tagText = textPlane(textTexture([{ text: f.tag, color: '#ffffff', size: 92, weight: 900, stroke: INK, strokeW: 22 }], 320, 136), 1.2, 0.51)
  tagText.position.z = 0.085
  tag.add(tagText)
  tag.position.set(-0.22, 0.0, Z + 0.08)
  tag.rotation.z = 0.13
  bodyDeco.add(tag)
  // 凸起的勾選清單行
  const bars = [0.6, 0.36]
  bars.forEach((len, k) => {
    const y = -0.6 - k * 0.38
    const box = slab(roundRect(0.28, 0.28, 0.08), 0.1, P(c.main, 0.5), side, 0.035)
    box.position.set(L + 0.33, y, Z + 0.05)
    bodyDeco.add(box)
    const ck = checkMark(P('#ffffff', 0.3), 0.42, 0.032)
    ck.position.set(L + 0.33, y, Z + 0.11)
    bodyDeco.add(ck)
    const bar = slab(roundRect(len, 0.17, 0.085), 0.08, P('#ffffff', 0.25), P(c.light, 0.2), 0.03)
    bar.position.set(L + 0.58 + len / 2, y, Z + 0.04)
    bodyDeco.add(bar)
  })
  // 領域圖示
  const icon = buildIcon(f.icon, f.color, P)
  icon.scale.setScalar(0.86)
  icon.position.set(R - 0.5, -0.8, Z)
  bodyDeco.add(icon)

  // 標題頭:以剪線左端為軸,子物件位移回原處
  const HP = makePaint(null)
  const headPaper = HP(c.paper, 0.3)
  const headSide = HP(c.side, 0.25)
  const headPivot = new THREE.Group()
  headPivot.position.set(L, cutY, 0)
  root.add(headPivot)
  const head = new THREE.Group()
  head.position.set(-L, -cutY, 0)
  headPivot.add(head)
  const headSlab = slab(
      roundedPoly(
        [
          [L, cutY],
          [R, cutY],
          [R, TOP - E],
          [R - E, TOP],
          [L, TOP],
        ],
        [0.03, 0.03, 0.12, 0.12, 0.3],
      ),
      T,
      headPaper,
      headSide,
    )
  head.add(headSlab)
  const headDeco = new THREE.Group()
  head.add(headDeco)
  // 折角
  const fold = slab(
    roundedPoly(
      [
        [R - E, TOP],
        [R - E, TOP - E],
        [R, TOP - E],
      ],
      [0.04, 0.1, 0.04],
    ),
    0.1,
    HP('#ffffff', 0.3),
    headSide,
    0.035,
  )
  fold.position.z = Z + 0.04
  headDeco.add(fold)
  // 名稱與一行說明
  const nameW = W - E - 0.32
  if (f.label) {
    const name = textPlane(textTexture([{ text: f.label, color: INK, size: 86, weight: 900 }], 512, 120, 'left'), nameW, nameW * (120 / 512))
    name.position.set(L + 0.16 + nameW / 2, cutY + 0.6, Z + 0.004)
    headDeco.add(name)
  }
  const desc = slab(roundRect(nameW - 0.25, 0.14, 0.07), 0.07, HP(c.light, 0.25), headSide, 0.025)
  desc.position.set(L + 0.24 + (nameW - 0.25) / 2, cutY + (f.label ? 0.26 : 0.45), Z + 0.03)
  headDeco.add(desc)
  if (!f.label) {
    const d2 = slab(roundRect(nameW * 0.5, 0.14, 0.07), 0.07, HP(c.light, 0.25), headSide, 0.025)
    d2.position.set(L + 0.24 + nameW * 0.25, cutY + 0.2, Z + 0.03)
    headDeco.add(d2)
  }

  // 剪線:一排短虛線,依進度由左往右出現
  const dashes: THREE.Mesh[] = []
  const N = 9
  const dashMat = P(INK, 0.3)
  for (let i = 0; i < N; i++) {
    const x0 = L - 0.1 + ((W + 0.2) * i) / N
    const d = stick([x0 + 0.04, cutY], [x0 + (W + 0.2) / N - 0.08, cutY], 0.035, dashMat)
    d.position.z = Z + 0.02
    root.add(d)
    dashes.push(d)
  }

  // 頭上的材質都獨立一份(HP 不快取),可以單獨淡出
  const headMats: THREE.Material[] = []
  head.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (!headMats.includes(m)) headMats.push(m)
    }
  })
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true
      o.receiveShadow = true
    }
  })
  return { root, whole, bodyPaper, bodyDeco, headPivot, headSlab, dashes, headMats }
}

// ---------- 思考泡泡 ----------

interface BubbleObj {
  root: THREE.Group
  puffs: { m: THREE.Mesh; hull: THREE.Mesh; base: THREE.Vector3; s: number }[]
  dots: THREE.Mesh[]
  badge: THREE.Group
  icons: Map<string, THREE.Group>
  badgeMat: THREE.MeshPhysicalMaterial
}
const PUFFS: [number, number, number][] = [
  [0, 0.2, 0.72],
  [-0.72, 0.02, 0.52],
  [0.74, 0.04, 0.54],
  [-0.38, -0.36, 0.52],
  [0.4, -0.34, 0.54],
  [-0.36, 0.5, 0.48],
  [0.42, 0.46, 0.52],
]
function buildBubble(): BubbleObj {
  const root = new THREE.Group()
  const ball = new THREE.SphereGeometry(1, 48, 32)
  const cream = sharedPaint('#fffdf8', 0.35)
  const rim = new THREE.MeshBasicMaterial({ color: '#cdbfa5', side: THREE.BackSide })
  const puffs: BubbleObj['puffs'] = []
  const addPuff = (x: number, y: number, r: number, zs = 0.62): void => {
    const m = new THREE.Mesh(ball, cream)
    const hull = new THREE.Mesh(ball, rim)
    const base = new THREE.Vector3(x, y, 0)
    m.position.copy(base)
    hull.position.copy(base)
    m.scale.set(r, r, r * zs)
    hull.scale.set(r + 0.045, r + 0.045, r * zs + 0.045)
    m.castShadow = m.receiveShadow = true
    root.add(m, hull)
    puffs.push({ m, hull, base, s: r })
  }
  for (const [x, y, r] of PUFFS) addPuff(x, y, r)
  addPuff(-1.08, -0.86, 0.2, 0.9)
  addPuff(-1.42, -1.22, 0.12, 0.9)
  const dots: THREE.Mesh[] = []
  const dotMat = sharedPaint('#b9ad96', 0.4)
  for (const x of [-0.34, 0, 0.34]) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 16), dotMat)
    d.position.set(x, 0.05, 0.5)
    d.castShadow = true
    root.add(d)
    dots.push(d)
  }
  const badge = new THREE.Group()
  badge.position.set(0, 0.05, 0.46)
  const badgeMat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.35 })
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 48), badgeMat)
  disc.rotation.x = Math.PI / 2
  disc.receiveShadow = true
  badge.add(disc)
  root.add(badge)
  return { root, puffs, dots, badge, icons: new Map(), badgeMat }
}

// ---------- 任務卡/成果卡 ----------

function buildCard(f: CardFrame): THREE.Group {
  const c = propColors(f.color)
  const P = sharedPaint
  const wide = (f.layout ?? 'wide') === 'wide'
  const W = wide ? 3.0 : 1.62
  const H = wide ? 1.04 : 1.22
  const T = 0.24
  const root = new THREE.Group()
  root.add(slab(roundRect(W, H, wide ? 0.24 : 0.22), T, P('#fffdf8', 0.3), P(c.side, 0.25)))
  const Z = T / 2
  const badge = new THREE.Group()
  const disc = slab(roundRect(0.62, 0.62, 0.31), 0.1, P(c.paper, 0.3), P(c.main, 0.4), 0.035)
  badge.add(disc)
  const icon = buildIcon(f.icon, f.color, P)
  icon.scale.setScalar(0.5)
  icon.position.z = 0.05
  badge.add(icon)
  root.add(badge)
  const lines: Parameters<typeof textTexture>[0] = []
  if (f.title) lines.push({ text: f.title, color: c.main, size: wide ? 58 : 64, weight: 800 })
  if (f.text) lines.push({ text: f.text, color: '#2b2a27', size: wide ? 72 : 76, weight: 800 })
  if (wide) {
    badge.position.set(-W / 2 + 0.5, 0, Z + 0.05)
    const tw = W - 1.05
    if (lines.length) {
      const tp = textPlane(textTexture(lines, 768, 256, 'left'), tw, tw / 3)
      tp.position.set(-W / 2 + 0.92 + tw / 2, 0, Z + 0.004)
      root.add(tp)
    }
  } else {
    badge.position.set(0, 0.2, Z + 0.05)
    if (lines.length) {
      const tp = textPlane(textTexture(lines, 512, 128), W - 0.2, (W - 0.2) / 4)
      tp.position.set(0, -0.36, Z + 0.004)
      root.add(tp)
    }
  }
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true
      o.receiveShadow = true
    }
  })
  return root
}

// ---------- 共用的場景與 renderer ----------

function buildWorld(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = 0.45
  pmrem.dispose()
  scene.add(new THREE.HemisphereLight('#ffffff', '#efe2cc', 0.85))
  const key = new THREE.DirectionalLight('#fff4e6', 1.9)
  key.position.set(-3, 6, 5)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.camera.left = key.shadow.camera.bottom = -3
  key.shadow.camera.right = key.shadow.camera.top = 3
  key.shadow.camera.near = 1
  key.shadow.camera.far = 20
  key.shadow.bias = -0.0004
  key.shadow.normalBias = 0.02
  key.shadow.radius = 4
  scene.add(key)
  const rimLight = new THREE.DirectionalLight('#dfe8ff', 0.6)
  rimLight.position.set(4, 2, -2)
  scene.add(rimLight)

  const plane = new THREE.PlaneGeometry(1, 1)
  const halo = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: softDisc([[0, 0.9], [0.45, 0.5], [1, 0]]), transparent: true, depthWrite: false, color: '#f3b54f' }))
  halo.renderOrder = -1
  scene.add(halo)
  const shadow = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: softDisc([[0, 0.75], [0.5, 0.35], [1, 0]]), transparent: true, depthWrite: false, color: '#4a3a22' }))
  shadow.rotation.x = -Math.PI / 2
  scene.add(shadow)
  const stage = new THREE.Group()
  scene.add(stage)
  const cam = new THREE.PerspectiveCamera(FOV, 1, 0.5, 80)
  return { scene, key, halo, shadow, stage, cam }
}

let shared: { renderer: THREE.WebGLRenderer; world: ReturnType<typeof buildWorld> } | null = null
let failed = false
const docs = new Map<string, DocObj>()
const cards = new Map<string, THREE.Group>()
let bubbleObj: BubbleObj | null = null

function getShared(): typeof shared {
  if (failed) return null
  if (!shared) {
    let renderer: THREE.WebGLRenderer | null = null
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true })
      renderer.setPixelRatio(1)
      renderer.setClearColor(0x000000, 0)
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = THREE.PCFShadowMap
      shared = { renderer, world: buildWorld(renderer) }
    } catch (e) {
      console.warn('WebGL 無法使用', e)
      failed = true
      renderer?.dispose()
      renderer?.forceContextLoss()
      return null
    }
  }
  return shared
}

/** 擺好 stage 上的東西後,畫到 target。setup 回傳 false 代表不畫 */
function paint(target: HTMLCanvasElement, kind: FrameKey, setup: (w: ReturnType<typeof buildWorld>) => void): boolean {
  if (!target.width || !target.height) return false
  const s = getShared()
  if (!s) return false
  const { renderer, world } = s
  if (renderer.getContext().isContextLost()) return false
  const g = target.getContext('2d')
  if (!g) return false
  if (renderer.domElement.width !== target.width || renderer.domElement.height !== target.height) renderer.setSize(target.width, target.height, false)
  world.stage.clear()
  world.halo.visible = false
  world.shadow.visible = true
  setup(world)
  aimCamera(world.cam, kind, target.width / target.height)
  world.halo.quaternion.copy(world.cam.quaternion)
  renderer.render(world.scene, world.cam)
  g.clearRect(0, 0, target.width, target.height)
  g.drawImage(renderer.domElement, 0, 0)
  return true
}

/** 畫一份技能文件。WebGL 不能用時回傳 false,呼叫者改用自己的備用畫面 */
export function drawDoc(target: HTMLCanvasElement, f: DocFrame): boolean {
  return paint(target, 'doc', (w) => {
    const key = `${f.color}|${f.tag}|${f.icon}|${f.label ?? ''}`
    let d = docs.get(key)
    if (!d) {
      d = buildDoc(f)
      docs.set(key, d)
    }
    const p = docPose(f)
    const part = f.part ?? 'all'
    poseDocRoot(d.root, p)
    d.whole.visible = p.whole
    d.bodyPaper.visible = !p.whole && part !== 'head'
    d.bodyDeco.visible = part !== 'head'
    // 完整時用整張紙,標題頭只留上面的字與折角
    d.headPivot.visible = part !== 'body' && p.head.opacity > 0.001
    d.headSlab.visible = !p.whole
    d.headPivot.position.set(-DOC.w / 2 + p.head.x, DOC.cutY + p.head.y, 0)
    d.headPivot.rotation.z = p.head.rot
    d.headPivot.scale.setScalar(p.head.scale)
    for (const m of d.headMats) {
      const tr = p.head.opacity < 1 || (m instanceof THREE.MeshStandardMaterial && !!m.map)
      if (m.transparent !== tr) {
        m.transparent = tr
        m.needsUpdate = true
      }
      m.opacity = p.head.opacity
    }
    const shown = part === 'all' && p.sweep > 0 && p.apart < 0.35
    d.dashes.forEach((m, i) => (m.visible = shown && i < Math.round(p.sweep * d!.dashes.length)))
    w.stage.add(d.root)
    w.shadow.visible = part !== 'head'
    w.shadow.position.set(0.15, -DOC.h / 2 - 0.12, 0.2)
    w.shadow.scale.set(3.0 * p.shadow.scale, 1.5 * p.shadow.scale, 1)
    ;(w.shadow.material as THREE.MeshBasicMaterial).opacity = p.shadow.opacity
    w.halo.visible = p.glow > 0.01 && part !== 'head'
    w.halo.position.set(0, p.rise, -1.2)
    w.halo.scale.setScalar(3.6 + 1.2 * p.glow)
    ;(w.halo.material as THREE.MeshBasicMaterial).opacity = 0.85 * p.glow
  })
}

/** 思考泡泡:3D 圓潤雲朵 + 兩顆小泡;reveal 由「…」變成圖示 */
export function drawBubble(target: HTMLCanvasElement, f: BubbleFrame = {}): boolean {
  return paint(target, 'bubble', (w) => {
    if (!bubbleObj) bubbleObj = buildBubble()
    const b = bubbleObj
    const t = Number.isFinite(f.t) ? (f.t as number) : 0
    b.puffs.forEach((p, i) => {
      const k = 1 + 0.025 * Math.sin(t * 0.003 + i * 1.7)
      p.m.scale.set(p.s * k, p.s * k, p.m.scale.z)
      p.hull.scale.set((p.s + 0.045) * k, (p.s + 0.045) * k, p.hull.scale.z)
    })
    const reveal = f.icon ? clamp(f.reveal ?? 1) : 0
    b.dots.forEach((d, i) => {
      d.scale.setScalar(Math.max(0.001, 1 - reveal) * (1 + 0.12 * Math.sin(t * 0.008 - i * 0.9)))
      d.visible = reveal < 1
    })
    b.badge.visible = reveal > 0
    b.badge.scale.setScalar(Math.max(0.001, easeBack(reveal)))
    for (const g of b.icons.values()) g.visible = false
    if (f.icon) {
      const color = f.color ?? '#5a7fb0'
      const key = `${f.icon}|${color}`
      let ic = b.icons.get(key)
      if (!ic) {
        ic = buildIcon(f.icon, color, sharedPaint)
        ic.scale.setScalar(0.62)
        ic.position.z = 0.05
        ic.traverse((o) => {
          if (o instanceof THREE.Mesh) o.castShadow = true
        })
        b.badge.add(ic)
        b.icons.set(key, ic)
      }
      ic.visible = true
      b.badgeMat.color.set(propColors(color).paper)
    }
    b.root.rotation.set(-0.12, -0.28, 0, 'YXZ')
    w.stage.add(b.root)
    w.shadow.position.set(-0.2, -1.55, 0)
    w.shadow.scale.set(3.2, 1.2, 1)
    ;(w.shadow.material as THREE.MeshBasicMaterial).opacity = 0.28
  })
}
const easeBack = (k: number): number => {
  const c = 1.7
  const x = clamp(k) - 1
  return 1 + (c + 1) * x * x * x + c * x * x
}

/** 任務卡/成果卡:有厚度的圓角卡片 + 圖示 + 字 */
export function drawCard(target: HTMLCanvasElement, f: CardFrame): boolean {
  const layout = f.layout ?? 'wide'
  return paint(target, layout, (w) => {
    const key = `${layout}|${f.icon}|${f.color}|${f.title ?? ''}|${f.text ?? ''}`
    let card = cards.get(key)
    if (!card) {
      card = buildCard(f)
      cards.set(key, card)
    }
    const lift = clamp(f.lift ?? 0)
    card.position.set(0, 0.25 * lift, 0)
    card.rotation.set(-0.3 + 0.06 * lift, (layout === 'wide' ? -0.32 : -0.42) + (Number.isFinite(f.spin) ? (f.spin as number) : 0), clamp(f.tilt ?? 0, -1, 1) * 0.12, 'YXZ')
    card.scale.setScalar(1 + 0.1 * lift)
    w.stage.add(card)
    const fr = FRAMES[layout]
    const h = layout === 'wide' ? 1.04 : 1.22
    w.shadow.position.set(0.1, -h / 2 - 0.2, 0.1)
    w.shadow.scale.set(fr.w * 0.85 * (1 - 0.25 * lift), 1.1, 1)
    ;(w.shadow.material as THREE.MeshBasicMaterial).opacity = 0.45 * (1 - 0.4 * lift)
    const glow = clamp(f.glow ?? 0)
    w.halo.visible = glow > 0.01
    w.halo.position.set(0, 0, -1)
    w.halo.scale.setScalar(fr.w * (0.9 + 0.3 * glow))
    ;(w.halo.material as THREE.MeshBasicMaterial).opacity = 0.8 * glow
  })
}
