// print3d-design 的列印分頁畫面:沿用 print3d-layers 的印表機,熱床上放設計好的形狀(和 print3d-nametag 同一套做法)。
// 形狀用 solidMesh(和匯出 STL 同一份),可以只顯示到某個高度(一層層長出來)。
import * as THREE from 'three'
import { ringAt, type ShapeParams } from '../../../shapes/mesh'
import { drawPrinter } from '../print3d-layers/gl'
import { EXTENT, bounds, camera } from '../print3d-layers/scene'
import { solidMesh } from './solid'

const flat = (color: string, clipping: THREE.Plane[] | null, extra: THREE.MeshBasicMaterialParameters = {}) =>
  new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, clippingPlanes: clipping, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, ...extra })

function createPiece() {
  const group = new THREE.Group()
  const clip = [new THREE.Plane(new THREE.Vector3(0, 0, -1), 100)]
  const top = flat('#8fdbcd', clip)
  const side = flat('#2b968a', clip)
  const ink = new THREE.LineBasicMaterial({ color: '#0f5f58', clippingPlanes: clip })
  const cap = flat('#8fdbcd', null)
  const body = new THREE.Mesh(new THREE.BufferGeometry(), [top, side])
  const edges = new THREE.LineSegments(new THREE.BufferGeometry(), ink)
  const lid = new THREE.Mesh(new THREE.BufferGeometry(), cap)
  group.add(body, edges, lid)
  let key = ''
  let height = 1
  return {
    group,
    /** 只顯示到 upto mm;lift 是整個拿起來的高度 */
    update(p: ShapeParams, upto: number) {
      const next = JSON.stringify(p)
      if (next !== key) {
        key = next
        height = p.height * (p.scale || 1)
        const tops: number[] = []
        const sides: number[] = []
        for (const t of solidMesh(p)) {
          const [a, b, c] = t
          ;(a[2] === b[2] && b[2] === c[2] && a[2] > 0 ? tops : sides).push(...a, ...b, ...c)
        }
        body.geometry.dispose()
        body.geometry = new THREE.BufferGeometry()
        body.geometry.setAttribute('position', new THREE.Float32BufferAttribute([...tops, ...sides], 3))
        body.geometry.addGroup(0, tops.length / 3, 0)
        body.geometry.addGroup(tops.length / 3, sides.length / 3, 1)
        edges.geometry.dispose()
        edges.geometry = new THREE.EdgesGeometry(body.geometry, 30)
      }
      // 裁切面是世界座標:物件整個抬高時跟著抬
      clip[0].constant = upto + group.position.z + 1e-3
      // 還沒印完時,切開的那一面要補一片蓋子(實心形狀)
      const open = upto < height - 1e-6 && !(p.wall > 0)
      lid.visible = open && upto > 0
      if (lid.visible) {
        lid.geometry.dispose()
        lid.geometry = new THREE.ShapeGeometry(new THREE.Shape(ringAt(p, upto).map(([x, y]) => new THREE.Vector2(x * (p.scale || 1), y * (p.scale || 1)))))
        lid.position.z = upto + 0.02
      }
    },
  }
}

let onBed: ReturnType<typeof createPiece> | null = null
let holder: THREE.Group | null = null

export type PrintFrame = {
  yaw: number
  pitch: number
  p: ShapeParams
  /** 印到的高度 mm */
  upto: number
  /** 拿起來的高度 mm */
  lift: number
  nozzle: { x: number; z: number; hot: boolean }
  bedY: number
  spin: number
  heat: number
  lcd: string
}

export function drawPrintMachine(target: HTMLCanvasElement, f: PrintFrame, onRestored?: () => void): boolean | null {
  if (!onBed || !holder) {
    onBed = createPiece()
    holder = new THREE.Group()
    holder.add(onBed.group)
  }
  onBed.group.position.z = f.lift
  onBed.update(f.p, f.upto)
  onBed.group.visible = f.upto > 0
  const cam = camera({ yaw: f.yaw, pitch: f.pitch })
  const ext = bounds(cam, EXTENT)
  const [w, h] = [target.width, target.height]
  const k = Math.min(w / ext.w, h / ext.h) * 0.98
  const fit = { k, x: w / 2 - (ext.x + ext.w / 2) * k, y: h / 2 - (ext.y + ext.h / 2) * k }
  return drawPrinter(
    target,
    { camera: cam, fit, visible: { x: 0, y: 0, w, h }, shape: 'block', layers: [], contact: 0, opacity: 1, nozzle: f.nozzle, bedY: f.bedY, spin: f.spin, lcd: f.lcd, highlight: null, heat: f.heat, feed: 1, drop: 0, color: 'teal', piece: holder },
    onRestored,
  )
}
