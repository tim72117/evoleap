// print3d-nametag 的兩種 3D 畫面:工作區(工作平面上的吊牌)與印表機(沿用 print3d-layers 的列印機,吊牌放在熱床上)。
import * as THREE from 'three'
import { aim, paint, workPlane } from '../print3d-design/gl'
import type { View } from '../print3d-design/scene'
import { drawPrinter } from '../print3d-layers/gl'
import { EXTENT, bounds, camera } from '../print3d-layers/scene'
import { createPiece, type Look } from './piece'
import type { Design } from './tag'

/** 工作平面的半寬 mm */
export const PLATE = 45

let studio: { scene: THREE.Scene; cam: THREE.PerspectiveCamera; piece: ReturnType<typeof createPiece> } | null = null

export function drawBench(target: HTMLCanvasElement, view: View, design: Design, look: Look, onRestored?: () => void): boolean | null {
  return paint(
    target,
    (renderer) => {
      if (!studio) {
        studio = { scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(), piece: createPiece() }
        studio.scene.add(workPlane(PLATE), studio.piece.group)
      }
      studio.piece.update(design, look)
      aim(studio.cam, view)
      renderer.localClippingEnabled = true
      renderer.autoClear = true
      renderer.render(studio.scene, studio.cam)
    },
    onRestored,
  )
}

export type PrinterFrame = {
  yaw: number
  pitch: number
  design: Design
  upto: number
  /** 吊牌拿起來的高度 mm */
  lift: number
  nozzle: { x: number; z: number; hot: boolean }
  bedY: number
  spin: number
  heat: number
  lcd: string
}

let onBed: ReturnType<typeof createPiece> | null = null
let holder: THREE.Group | null = null

export function drawMachine(target: HTMLCanvasElement, f: PrinterFrame, onRestored?: () => void): boolean | null {
  if (!onBed || !holder) {
    onBed = createPiece()
    holder = new THREE.Group()
    holder.add(onBed.group)
  }
  onBed.group.position.z = f.lift
  onBed.update(f.design, { upto: f.upto, mark: false, ghost: false, badText: false, badHole: false })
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
