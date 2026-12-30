// 聖誕花圈手作課封面的主視覺:形狀全部自己建(不用外部素材),多個光源方向各畫一張再平均,得到柔和的影子。
// 用法見 render.mjs。單位:花圈中線半徑 = 1,z 朝向鏡頭。
import * as THREE from 'three'

const q = new URLSearchParams(location.search)
const W = Number(q.get('w') ?? 1600)
const H = Math.round((W * 9) / 16)
const FRAMES = Number(q.get('n') ?? 32)
const TAU = Math.PI * 2
const { sin, cos, abs, sqrt, exp, max, min, PI } = Math

let seed = 20261230
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const span = (a, b) => a + (b - a) * rnd()
const clamp = (x, a = 0, b = 1) => min(b, max(a, x))
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }

const scene = new THREE.Scene()

// ---------- 材質 ----------
/** 黏土表面:細顆粒加上大片的手壓起伏 */
function clayBump() {
  const c = document.createElement('canvas')
  c.width = c.height = 1024
  const g = c.getContext('2d')
  g.fillStyle = '#808080'
  g.fillRect(0, 0, 1024, 1024)
  const dot = (x, y, r, v, a) => {
    for (const dx of [0, -1024, 1024]) for (const dy of [0, -1024, 1024]) {
      if (x + dx < -r || x + dx > 1024 + r || y + dy < -r || y + dy > 1024 + r) continue
      const f = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r)
      f.addColorStop(0, `rgba(${v},${v},${v},${a})`)
      f.addColorStop(1, `rgba(${v},${v},${v},0)`)
      g.fillStyle = f
      g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2)
    }
  }
  for (let i = 0; i < 260; i++) dot(rnd() * 1024, rnd() * 1024, span(30, 90), rnd() < 0.5 ? 40 : 215, 0.16)
  for (let i = 0; i < 9000; i++) dot(rnd() * 1024, rnd() * 1024, span(1.5, 5), rnd() < 0.55 ? 60 : 190, 0.35)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}
const bump = clayBump()
const clay = (color, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.74, bumpMap: bump, bumpScale: 1.6, specularIntensity: 0.55, ...extra })
const shift = (hex, dh, ds, dl) => new THREE.Color(hex).offsetHSL(dh, ds, dl)

// ---------- 形狀 ----------
/** rows × cols 的點 → 平滑曲面;wrap = 每列頭尾相接 */
function surface(rows, wrap = false, uvScale = 1.6) {
  const pos = []
  const uv = []
  const idx = []
  const n = rows[0].length
  for (const r of rows) for (const p of r) {
    pos.push(...p)
    uv.push(p[0] * uvScale + p[2] * 0.7, p[1] * uvScale + p[2] * 0.4)
  }
  for (let a = 0; a + 1 < rows.length; a++) for (let b = 0; b < (wrap ? n : n - 1); b++) {
    const [i, j] = [a * n + b, a * n + ((b + 1) % n)]
    idx.push(i, j, i + n, j, j + n, i + n)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
const add = (geo, mat, to) => {
  const m = new THREE.Mesh(geo, mat)
  m.castShadow = m.receiveShadow = true
  to.add(m)
  return m
}

/** 冬青葉:葉尖朝 +y、長 1;邊緣有尖刺,中脈與側脈是真的凹槽 */
function leafGeo({ width = 0.3, spikes = 4, bite = 0.42, curl = 0.1, cup = 0.1, thick = 0.05, veins = 4, wob = 0 }) {
  const rows = []
  const [nt, ns] = [120, 56]
  for (let i = 0; i <= nt; i++) {
    const t = i / nt
    const env = sin(PI * clamp(t * 0.97 + 0.015) ** 0.86) ** 0.8
    const u = (t * (spikes + 0.35)) % 1
    const half = max(0.004, width * env * (1 - bite * sqrt(max(0, 4 * u * (1 - u))) * smooth(0, 0.1, t)))
    const row = []
    for (let j = 0; j <= ns; j++) {
      const s = -cos((j / ns) * PI)
      const x = s * half
      const y = t - 0.5 + abs(s) ** 2 * 0.055 * env
      let z = thick * sqrt(max(0, 1 - abs(s) ** 3.2)) * min(1, sqrt(sin(PI * clamp(t, 0.002, 0.998)) * 3))
      z -= thick * 0.62 * exp(-((x / 0.012) ** 2)) * smooth(0, 0.06, t) * smooth(0.97, 0.86, t)
      const lane = (t - abs(x) * 0.85) * (veins + 1.4) - 0.5
      const near = abs(lane - Math.round(lane)) / (veins + 1.4)
      if (Math.round(lane) >= 0 && Math.round(lane) < veins) z -= thick * 0.36 * exp(-((near / 0.0085) ** 2)) * smooth(0.95, 0.6, abs(s)) * smooth(0, 0.015, abs(x))
      z += cup * (abs(x) / width) ** 1.6 * width + curl * (t - 0.35) ** 2 * 1.7
      z += wob * sin(t * 9 + s * 1.5) * abs(s) * 0.02
      row.push([x + wob * 0.05 * sin(t * 3), y, z])
    }
    rows.push(row)
  }
  return surface(rows)
}

/** 沿路徑掃出扁的緞帶(圓邊、有厚度) */
function ribbon(path, wide, th, { side = [0, 1, 0], notch = 0, wrinkle = () => 0 } = {}) {
  const n = 90
  const m = 48
  const P = Array.from({ length: n + 1 }, (_, i) => new THREE.Vector3(...path(i / n)))
  const rows = []
  const sideAt = typeof side === 'function' ? side : () => side
  for (let i = 0; i <= n; i++) {
    const u = i / n
    const T = P[min(n, i + 1)].clone().sub(P[max(0, i - 1)]).normalize()
    const S0 = new THREE.Vector3(...sideAt(u))
    const N = new THREE.Vector3().crossVectors(T, S0).normalize()
    const S = new THREE.Vector3().crossVectors(N, T).normalize()
    const hw = wide(u)
    const cap = i === 0 || i === n ? 0.02 : 1
    const ring = []
    for (let j = 0; j < m; j++) {
      const a = (j / m) * TAU
      const c = Math.sign(cos(a)) * abs(cos(a)) ** 0.55
      const s = Math.sign(sin(a)) * abs(sin(a)) ** 0.8
      const p = P[i].clone().addScaledVector(S, c * hw).addScaledVector(N, s * th * cap + wrinkle(u, c))
      if (notch) p.addScaledVector(T, notch * (abs(c) - 0.5) * smooth(0.55, 1, u))
      ring.push(p.toArray())
    }
    rows.push(ring)
  }
  return surface(rows, true)
}
const tube = (pts, r, closed = false, seg = 200) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), seg, r, 12, closed)

function star(size, h) {
  const rows = []
  for (let k = 0; k <= 40; k++) {
    const u = sin((k / 40) * (PI / 2))
    rows.push(Array.from({ length: 200 }, (_, j) => {
      const a = (j / 200) * TAU
      const f = abs((((a / TAU) * 5 + 0.5) % 1) - 0.5) * 2 // 0 = 尖角、1 = 凹角
      const r = size * (0.5 + 0.5 * (1 - f) ** 1.25) * u
      const z = h * (sqrt(max(0, 1 - u ** 6)) * (0.42 + 0.58 * (1 - u)) - 0.22 * u * smooth(0.25, 1, f)) + 0.0
      return [sin(a) * r, cos(a) * r, max(-0.02, z)]
    }))
  }
  return surface(rows, true)
}

// ---------- 配件 ----------
const RED = '#b5302b'
const berryMat = [clay('#b92d2a', { roughness: 0.4, bumpScale: 0.7, clearcoat: 0.25, clearcoatRoughness: 0.4 }), clay('#a32324', { roughness: 0.42, bumpScale: 0.7, clearcoat: 0.25, clearcoatRoughness: 0.4 })]
const dark = clay('#3a1a12', { roughness: 0.9 })
function berry(to, x, y, z, r) {
  const g = new THREE.Group()
  const m = add(new THREE.SphereGeometry(r, 48, 32), berryMat[rnd() < 0.6 ? 0 : 1], g)
  m.scale.set(1, span(0.95, 1.02), 0.95)
  add(new THREE.SphereGeometry(r * 0.11, 16, 12), dark, g).position.set(r * span(-0.4, 0.4), r * span(0, 0.5), r * 0.86)
  g.position.set(x, y, z)
  to.add(g)
}
const polar = (deg, r) => [sin((deg * PI) / 180) * r, cos((deg * PI) / 180) * r]
function cluster(to, deg, r, z, size, n = 3) {
  const [cx, cy] = polar(deg, r)
  const off = span(0, TAU)
  for (let i = 0; i < n; i++) berry(to, cx + cos(off + (i / n) * TAU) * size * 1.12, cy + sin(off + (i / n) * TAU) * size * 1.12, z + span(-0.01, 0.03), size * span(0.92, 1.08))
}
function cone(to, size) {
  const g = new THREE.Group()
  const browns = ['#7a4a2c', '#8a5a38', '#69401f'].map((c) => clay(c, { roughness: 0.85 }))
  const lip = clay('#b98a5e', { roughness: 0.85 })
  add(new THREE.SphereGeometry(1, 32, 24), clay('#40250f'), g).scale.set(size * 0.5, size * 0.8, size * 0.5)
  const chip = new THREE.SphereGeometry(1, 20, 14)
  const COUNT = 96
  for (let i = 0; i < COUNT; i++) {
    const t = (i + 0.5) / COUNT
    const y = 1 - 2 * t // 1 = 尖端
    const wide = sin(PI * clamp(t * 0.88 + 0.1)) ** 0.75
    const a = i * 2.39996
    const s = new THREE.Group()
    const scale = size * (0.13 + 0.12 * wide)
    const m = add(chip, browns[i % 3], s)
    m.scale.set(scale, scale * 0.34, scale * 1.2)
    const e = add(chip, lip, s)
    e.scale.set(scale * 0.62, scale * 0.24, scale * 0.3)
    e.position.set(0, scale * 0.16, scale * 1.0)
    s.position.set(sin(a) * wide * size * 0.5, y * size * 0.86, cos(a) * wide * size * 0.5)
    s.rotation.set(-0.5 - y * 0.55, a, 0, 'YXZ')
    g.add(s)
  }
  to.add(g)
  return g
}
function bell(to, size) {
  const g = new THREE.Group()
  const gold = clay('#d29a2e', { roughness: 0.4, metalness: 0.18, bumpScale: 1, clearcoat: 0.3, clearcoatRoughness: 0.45 })
  const pts = [[0.0, 1.0], [0.16, 0.99], [0.32, 0.92], [0.43, 0.78], [0.49, 0.56], [0.53, 0.3], [0.6, 0.08], [0.73, -0.1], [0.82, -0.2], [0.84, -0.27], [0.79, -0.32], [0.68, -0.3], [0.5, -0.1], [0, 0.1]]
  const curve = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x * size, y * size)))
  const smoothPts = curve.getPoints(90).map((p) => new THREE.Vector2(max(0, p.x), p.y))
  add(new THREE.LatheGeometry(smoothPts.reverse(), 72), gold, g)
  for (const [y, r, w] of [[0.3, 0.545, 0.022], [0.2, 0.575, 0.03]]) {
    const b = add(new THREE.TorusGeometry(r * size, w * size, 12, 72), gold, g)
    b.rotation.x = PI / 2
    b.position.y = y * size
  }
  add(new THREE.SphereGeometry(0.2 * size, 32, 24), clay('#a8741c', { roughness: 0.45 }), g).position.y = -0.36 * size
  add(new THREE.TorusGeometry(0.13 * size, 0.045 * size, 12, 32), gold, g).position.y = 1.1 * size
  to.add(g)
  return g
}
function bow(to, size) {
  const g = new THREE.Group()
  const mat = clay(RED, { roughness: 0.6, bumpScale: 1.1, side: THREE.DoubleSide })
  const folds = (k) => (u, v) => 0.02 * cos(v * 9) * k(u)
  for (const d of [-1, 1]) {
    // 圈:從中間往外繞一圈回來,外側最寬;往前傾一點才看得到圈裡面
    const loop = new THREE.Group()
    add(ribbon((u) => [d * (0.05 + 0.8 * sin(PI * u) ** 0.85), 0.05 * sin(PI * u), 0.17 - 0.21 * cos(PI * u) * (0.3 + sin(PI * u))], (u) => 0.1 + 0.25 * sin(PI * u) ** 0.8, 0.026, { wrinkle: folds((u) => 1 - sin(PI * u) ** 0.6 * 0.85) }), mat, loop)
    loop.rotation.set(0.5, d * 0.2, d * 0.2)
    g.add(loop)
    // 尾巴
    add(ribbon((u) => [d * (0.03 + 0.5 * u ** 1.05), -0.04 - 0.86 * u, 0.1 - 0.13 * u + 0.055 * sin(u * 7 + (d > 0 ? 0.6 : 0))], (u) => 0.075 + 0.095 * u, 0.024, { side: [1, 0.5 * d, 0], notch: 0.17, wrinkle: folds((u) => (1 - u) ** 2) }), mat, g)
  }
  const knot = []
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * PI
    knot.push(Array.from({ length: 64 }, (_, j) => {
      const b = (j / 64) * TAU
      const p = 1 + 0.05 * cos(b * 7) * sin(a)
      return [sin(a) * cos(b) * 0.135 * p, cos(a) * 0.17, 0.2 + sin(a) * sin(b) * 0.13 * p]
    }))
  }
  add(surface(knot, true), mat, g)
  g.scale.setScalar(size)
  to.add(g)
  return g
}

// ---------- 花圈 ----------
const wreath = new THREE.Group()
scene.add(wreath)
{
  // 紙盤底圈:外圍壓紋
  const rows = []
  for (let k = 0; k <= 44; k++) {
    const v = k / 44
    const r = 0.72 + 0.48 * v
    rows.push(Array.from({ length: 720 }, (_, j) => {
      const a = (j / 720) * TAU
      return [sin(a) * r, cos(a) * r, 0.03 + 0.05 * v * v + 0.011 * cos(a * 72) * smooth(0.4, 0.6, v) - (k === 0 || k === 44 ? 0.04 : 0)]
    }))
  }
  add(surface(rows, true), clay('#fbf6ec', { roughness: 0.95, bumpScale: 0.5, side: THREE.DoubleSide }), wreath)
}
const greens = {
  deep: ['#1f4d38', '#245640', '#1a4232'],
  mid: ['#2f6b4a', '#3a7750', '#2c6448'],
  light: ['#6f9d55', '#7fab62', '#639150'],
}
const mats = Object.fromEntries(Object.entries(greens).map(([k, list]) => [k, list.flatMap((c) => [0, 1].map(() => clay(shift(c, span(-0.012, 0.012), 0, span(-0.012, 0.018)), { side: THREE.DoubleSide })))]))
const kinds = Array.from({ length: 7 }, (_, i) => leafGeo({ width: span(0.25, 0.31), spikes: 3 + (i % 2), bite: span(0.34, 0.46), curl: span(0.05, 0.2), cup: span(0.02, 0.22), veins: 3 + (i % 3), wob: span(-1, 1) }))
/** 一層葉子:都朝順時針方向斜著鋪,越上層越靠中線 */
function layer(count, tone, r, z, size, lean, tip) {
  const start = span(0, 360)
  for (let i = 0; i < count; i++) {
    const deg = start + (i / count) * 360 + span(-4, 4)
    const out = i % 2 ? 1 : -1
    const rr = r + out * span(0.02, 0.09)
    const [x, y] = polar(deg, rr)
    const leaf = add(kinds[Math.floor(rnd() * kinds.length)], mats[tone][Math.floor(rnd() * 6)], wreath)
    leaf.scale.setScalar(size * span(0.9, 1.12))
    // 方向:沿著圓的切線,再往外或往內撇
    const face = -((deg + 90 - out * lean + span(-9, 9)) * PI) / 180
    leaf.rotation.set(0, 0, face)
    leaf.rotateX(tip + span(-0.05, 0.08))
    leaf.rotateY(span(-0.16, 0.16))
    leaf.position.set(x, y, z + size * 0.5 * sin(tip) * 0.8 + span(0, 0.035))
  }
}
layer(30, 'deep', 1.0, 0.1, 0.72, 50, 0.12)
layer(28, 'mid', 1.0, 0.17, 0.66, 38, 0.2)
layer(18, 'mid', 0.99, 0.22, 0.52, 30, 0.24)
layer(18, 'light', 0.98, 0.27, 0.47, 26, 0.28)

for (const [deg, r, n, s] of [[-52, 1.02, 3, 0.072], [-14, 0.93, 3, 0.066], [38, 1.05, 3, 0.072], [79, 0.92, 2, 0.066], [128, 1.0, 3, 0.07], [-100, 0.92, 3, 0.068], [-134, 1.16, 2, 0.064]]) cluster(wreath, deg, r, 0.47, s, n)

const gold = clay('#dda63a', { roughness: 0.55, bumpScale: 1.1 })
for (const [deg, r, s, turn] of [[14, 1.02, 0.2, 0.2], [-77, 1.06, 0.18, -0.3], [103, 1.04, 0.16, 0.5]]) {
  const m = add(star(s, s * 0.48), gold, wreath)
  const [x, y] = polar(deg, r)
  m.position.set(x, y, 0.45)
  m.rotation.set(0.05, 0.08, turn)
}
for (const [deg, r, s, turn] of [[-117, 1.0, 0.25, 0.95], [148, 1.03, 0.21, -2.1]]) {
  const c = cone(wreath, s)
  const [x, y] = polar(deg, r)
  c.position.set(x, y, 0.52)
  c.rotation.set(0.35, 0, turn)
}
{
  const b = bell(wreath, 0.21)
  const [x, y] = polar(60, 1.0)
  b.position.set(x, y, 0.55)
  b.rotation.set(0.12, 0, -0.38, 'ZXY')
}
{
  const b = bow(wreath, 0.56)
  const [x, y] = polar(181, 1.0)
  b.position.set(x, y + 0.02, 0.42)
}
{
  // 麻繩掛環:兩股絞在一起
  const jute = clay('#b98d5f', { roughness: 0.95, bumpScale: 3 })
  for (const phase of [0, PI]) {
    const pts = Array.from({ length: 260 }, (_, i) => {
      const t = i / 259
      const a = PI * (0.0 + t)
      const tw = t * 90 + phase
      return [-cos(a) * 0.2 * sin(a * 0.9 + 0.2) + 0.014 * cos(tw) + 0.02, 1.02 + sin(a) * 0.4 + 0.014 * sin(tw), 0.2 - 0.12 * sin(a) + 0.014 * sin(tw + 1)]
    })
    add(tube(pts, 0.017, false, 700), jute, wreath)
  }
}
wreath.position.set(0, 0, 0)

// ---------- 桌面與散落的材料 ----------
{
  const c = document.createElement('canvas')
  c.width = c.height = 1024
  const g = c.getContext('2d')
  g.fillStyle = '#e9dcc4'
  g.fillRect(0, 0, 1024, 1024)
  for (let i = 0; i < 1600; i++) {
    g.strokeStyle = rnd() < 0.5 ? 'rgba(150,120,80,.07)' : 'rgba(255,255,255,.16)'
    g.lineWidth = span(0.6, 1.6)
    const [x, y, a, l] = [rnd() * 1024, rnd() * 1024, rnd() * TAU, span(6, 22)]
    g.beginPath()
    g.moveTo(x, y)
    g.quadraticCurveTo(x + cos(a) * l, y + sin(a) * l, x + cos(a + 0.5) * l * 1.6, y + sin(a + 0.5) * l * 1.6)
    g.stroke()
  }
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.repeat.set(9, 9)
  const table = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ map, roughness: 1 }))
  table.receiveShadow = true
  scene.add(table)
}
const put = (o, x, y, z, rx, ry, rz, s = 1) => {
  o.position.set(x, y, z)
  o.rotation.set(rx, ry, rz)
  o.scale.multiplyScalar(s)
}
put(add(kinds[1], mats.light[1], scene), 1.62, -1.12, 0.03, 0, 0, 0.7, 0.5)
put(add(kinds[4], mats.mid[2], scene), 1.86, -0.78, 0.03, 0, 0, -0.3, 0.46)
put(add(kinds[2], mats.deep[2], scene), 1.72, 1.2, 0.03, 0, 0, -2.2, 0.5)
berry(scene, 1.5, -0.86, 0.07, 0.07)
berry(scene, 1.56, 1.02, 0.065, 0.066)
berry(scene, -1.02, -1.27, 0.07, 0.068)
berry(scene, -0.86, -1.33, 0.065, 0.062)
put(add(star(0.15, 0.08), gold, scene), 1.86, 0.93, 0.02, 0, 0, 0.35)

// ---------- 鏡頭與光 ----------
const cam = new THREE.PerspectiveCamera(20, W / H, 1, 60)
const tilt = 0.3
const dist = 9.3
const AT = new THREE.Vector3(-1.12, -0.13, 0.1)
cam.position.set(AT.x + 0.0, AT.y - sin(tilt) * dist, AT.z + cos(tilt) * dist)
cam.up.set(0, 1, 0)
cam.lookAt(AT)

const lamp = () => {
  const l = new THREE.DirectionalLight('#fff', 1)
  l.castShadow = true
  l.shadow.mapSize.set(4096, 4096)
  l.shadow.normalBias = 0.008
  l.shadow.bias = -0.0003
  l.shadow.radius = 1
  Object.assign(l.shadow.camera, { left: -3.6, right: 3.6, top: 3.6, bottom: -3.6, near: 1, far: 22 })
  scene.add(l, l.target)
  return l
}
const [key, dome] = [lamp(), lamp()]
key.color.set('#fff0da')
dome.color.set('#eaf0f7')
key.intensity = 2.5
dome.intensity = 1.75
scene.add(new THREE.AmbientLight('#f3e6d2', 0.35))

const gl = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true })
gl.setSize(W, H)
gl.shadowMap.enabled = true
gl.shadowMap.type = THREE.PCFShadowMap
const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, colorSpace: THREE.LinearSRGBColorSpace })
const sum = new Float64Array(W * H * 3)
const buf = new Float32Array(W * H * 4)
const halton = (i, b) => { let [f, r] = [1, 0]; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b) } return r }
for (let f = 0; f < FRAMES; f++) {
  const [a, b, c, d] = [halton(f + 1, 2), halton(f + 1, 3), halton(f + 1, 5), halton(f + 1, 7)]
  const r1 = sqrt(a) * 1.5
  key.position.set(-5.2 + r1 * cos(b * TAU), 5.4 + r1 * sin(b * TAU), 8.2)
  const r2 = sqrt(c) * 0.97
  dome.position.set(r2 * cos(d * TAU), r2 * sin(d * TAU), sqrt(1 - r2 * r2)).multiplyScalar(11)
  cam.setViewOffset(W, H, halton(f + 1, 11) - 0.5, halton(f + 1, 13) - 0.5, W, H)
  gl.setRenderTarget(rt)
  gl.render(scene, cam)
  gl.readRenderTargetPixels(rt, 0, 0, W, H, buf)
  for (let i = 0, j = 0; i < sum.length; i += 3, j += 4) {
    sum[i] += buf[j]
    sum[i + 1] += buf[j + 1]
    sum[i + 2] += buf[j + 2]
  }
}
const out = document.getElementById('out')
out.width = W
out.height = H
const g2 = out.getContext('2d')
const img = g2.createImageData(W, H)
const EXP = Number(q.get('e') ?? 1.18)
const tone = (x) => {
  x *= EXP
  const y = x < 0.6 ? x : 0.6 + 0.4 * (1 - exp(-(x - 0.6) / 0.4))
  return 255 * (y <= 0.0031308 ? 12.92 * y : 1.055 * y ** (1 / 2.4) - 0.055)
}
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const s = ((H - 1 - y) * W + x) * 3
  const o = (y * W + x) * 4
  for (let k = 0; k < 3; k++) img.data[o + k] = tone(sum[s + k] / FRAMES)
  img.data[o + 3] = 255
}
g2.putImageData(img, 0, 0)
document.title = 'done'
