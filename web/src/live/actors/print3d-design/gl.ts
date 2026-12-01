// print3d-design 的 3D 畫面(Three.js):工作平面、模型、選取外框。整個模組只有一個 WebGL context:
// 每次畫一張、貼到呼叫者自己的 2D canvas,畫面只由傳入的資料決定。
// 模型的三角形來自 shapes/mesh.ts,平面上色(依面的朝向分深淺,不打光);鏡頭用 scene.ts 算好的那一個。
import * as THREE from 'three'
import { normal, type ShapeParams } from '../../../shapes/mesh'
import { DIST, PLATE, corners, type Box, type View } from './scene'
import { solidMesh } from './solid'

export type Frame3d = {
  p: ShapeParams
  box: Box
  view: View
  wire: boolean
  /** 換形狀時淡出淡入 */
  opacity: number
}

export const lines = (points: number[], color: string) => {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  return new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color, transparent: true }))
}

function build() {
  const scene = new THREE.Scene()
  scene.add(workPlane(PLATE))

  const skin = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
  const ink = new THREE.LineBasicMaterial({ color: '#0f5f58', transparent: true })
  const model = new THREE.Mesh(new THREE.BufferGeometry(), skin)
  const edges = new THREE.LineSegments(new THREE.BufferGeometry(), ink)
  scene.add(model, edges)
  // 選取外框
  const select = lines(new Array(72).fill(0), '#1683d8')
  scene.add(select)

  const dark = new THREE.Color('#2b968a')
  const light = new THREE.Color('#9be2d4')
  const sun = new THREE.Vector3(-0.35, -0.55, 0.76).normalize()
  const shade = new THREE.Color()
  let key = ''

  const rebuild = (p: ShapeParams, wire: boolean) => {
    const tris = solidMesh(p)
    const position = new Float32Array(tris.length * 9)
    const color = new Float32Array(tris.length * 9)
    tris.forEach((t, i) => {
      const n = normal(t)
      shade.copy(dark).lerp(light, Math.max(0, n[0] * sun.x + n[1] * sun.y + n[2] * sun.z))
      t.forEach((v, j) => {
        position.set(v, i * 9 + j * 3)
        color.set([shade.r, shade.g, shade.b], i * 9 + j * 3)
      })
    })
    model.geometry.dispose()
    model.geometry = new THREE.BufferGeometry()
    model.geometry.setAttribute('position', new THREE.BufferAttribute(position, 3))
    model.geometry.setAttribute('color', new THREE.BufferAttribute(color, 3))
    edges.geometry.dispose()
    // 線框畫出所有三角形的邊;平常只畫轉折超過 30 度的稜線
    edges.geometry = wire ? new THREE.WireframeGeometry(model.geometry) : new THREE.EdgesGeometry(model.geometry, 30)
  }

  const cam = new THREE.PerspectiveCamera()

  return (renderer: THREE.WebGLRenderer, f: Frame3d) => {
    const next = JSON.stringify([f.p, f.wire])
    if (next !== key) {
      key = next
      rebuild(f.p, f.wire)
    }
    skin.opacity = (f.wire ? 0.12 : 1) * f.opacity
    skin.depthWrite = !f.wire
    ink.opacity = f.opacity

    const c = corners(f.box)
    const at = select.geometry.getAttribute('position') as THREE.BufferAttribute
    // 12 條邊:角的編號只差一個位元的兩個角
    let n = 0
    for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) if (!(a & bit)) for (const v of [c[a], c[a | bit]]) at.setXYZ(n++, ...v)
    at.needsUpdate = true
    select.geometry.computeBoundingSphere()
    ;(select.material as THREE.LineBasicMaterial).opacity = 0.75 * f.opacity

    aim(cam, f.view)
    renderer.render(scene, cam)
  }
}

let shared: THREE.WebGLRenderer | null = null
/** 建立失敗過就不再試 */
let failed = false
/** context 遺失期間沒畫到的畫布 → 回復後要呼叫的重畫 */
const waiting = new Map<HTMLCanvasElement, () => void>()

/**
 * 用共用的 WebGL context 畫一張、貼到 target(2D canvas)。print3d-design、print3d-nametag 共用。
 * WebGL 不能用回傳 false;context 暫時遺失回傳 null,回復後呼叫 onRestored
 */
export function paint(target: HTMLCanvasElement, draw: (renderer: THREE.WebGLRenderer) => void, onRestored?: () => void): boolean | null {
  if (failed) return false
  if (!shared) {
    try {
      shared = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
      shared.setPixelRatio(1)
      shared.localClippingEnabled = true
      shared.domElement.addEventListener('webglcontextrestored', () => {
        const redraws = [...waiting.values()]
        waiting.clear()
        for (const redraw of redraws) redraw()
      })
    } catch (e) {
      console.warn('WebGL 無法使用', e)
      failed = true
      return false
    }
  }
  if (shared.getContext().isContextLost()) {
    if (onRestored) waiting.set(target, onRestored)
    return null
  }
  const g = target.getContext('2d')
  if (!g) return false
  if (shared.domElement.width !== target.width || shared.domElement.height !== target.height) shared.setSize(target.width, target.height, false)
  draw(shared)
  g.clearRect(0, 0, target.width, target.height)
  g.drawImage(shared.domElement, 0, 0)
  return true
}

let design: ReturnType<typeof build> | null = null
export const drawDesign = (target: HTMLCanvasElement, frame: Frame3d, onRestored?: () => void): boolean | null => paint(target, (renderer) => (design ??= build())(renderer, frame), onRestored)

/** 把 scene.ts 算好的鏡頭套到 three 的相機 */
export function aim(cam: THREE.PerspectiveCamera, v: View) {
  cam.position.set(...v.eye)
  cam.up.set(...v.up)
  cam.lookAt(...v.target)
  cam.updateMatrixWorld()
  const near = 50
  const per = near / (v.scale * DIST)
  const left = v.center[0] * v.scale - v.width / 2
  const top = v.center[1] * v.scale - v.height / 2
  cam.projectionMatrix.makePerspective(left * per, (left + v.width) * per, -top * per, -(top + v.height) * per, near, 4000)
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
}

/** 工作平面:淺色半透明,每 10 mm 一格,每 30 mm 一條深一點的線 */
export function workPlane(half: number): THREE.Group {
  const group = new THREE.Group()
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, half * 2), new THREE.MeshBasicMaterial({ color: '#dcefff', side: THREE.DoubleSide, transparent: true, opacity: 0.7, depthWrite: false }))
  plate.position.z = -0.2
  plate.renderOrder = -2
  group.add(plate)
  const minor: number[] = []
  const major: number[] = []
  for (let v = -half; v <= half; v += 10) ((v + half) % 30 === 0 ? major : minor).push(v, -half, 0, v, half, 0, -half, v, 0, half, v, 0)
  for (const grid of [lines(minor, '#a9cbe4'), lines(major, '#5f97bf')]) {
    grid.renderOrder = -1
    group.add(grid)
  }
  return group
}
