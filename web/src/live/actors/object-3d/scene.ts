// object-3d 的 three.js 場景:透明背景的 WebGL(canvas 疊在別的演員上),只在 draw 被呼叫時畫一張,沒有自己的動畫迴圈,
// 所以畫面只由姿態與時間決定(暫停、拖進度條、截圖都一致)。載入 three 在這個檔案裡,演員出場時才動態下載。
import {
  AmbientLight, Box3, BoxGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, Group, HemisphereLight, IcosahedronGeometry, Mesh,
  MeshStandardMaterial, OctahedronGeometry, PerspectiveCamera, Scene, SphereGeometry, TorusGeometry, Vector3, WebGLRenderer,
  type BufferGeometry,
} from 'three'
import { DEFAULT_COLOR, type Pose, type Shape } from './pose'

export type SceneOptions = { shape: Shape; color: string; flat: boolean; spin: number; fov: number; model?: Group }
export type SceneHandle = { draw(pose: Pose, ms: number): void; resize(w: number, h: number): void; dispose(): void }

const RAD = Math.PI / 180

function geometryOf(shape: Shape, flat: boolean): BufferGeometry {
  switch (shape) {
    case 'cube': return new BoxGeometry(1.5, 1.5, 1.5)
    case 'sphere': return flat ? new IcosahedronGeometry(1, 1) : new SphereGeometry(1, 32, 20)
    case 'cone': return new ConeGeometry(1, 2, flat ? 6 : 32)
    case 'cylinder': return new CylinderGeometry(0.9, 0.9, 1.8, flat ? 8 : 32)
    case 'torus': return new TorusGeometry(0.9, 0.35, flat ? 8 : 20, flat ? 12 : 40)
    case 'gem': return new OctahedronGeometry(1.1, 0)
  }
}

/** 把載入的模型放進單位大小(外接球半徑 1)並移到原點,回傳一個新的群組(模型本身是快取共用的,不改它) */
function normalize(model: Group): Group {
  const root = model.clone(true)
  const wrap = new Group()
  wrap.add(root)
  const box = new Box3().setFromObject(root)
  if (!box.isEmpty()) {
    const size = box.getSize(new Vector3())
    root.position.sub(box.getCenter(new Vector3()))
    wrap.scale.setScalar(1 / (Math.max(size.x, size.y, size.z) / 2 || 1))
  }
  return wrap
}

export function startObject3d(host: HTMLElement, opt: SceneOptions): SceneHandle {
  const canvas = document.createElement('canvas')
  canvas.className = 'o3-c'
  host.appendChild(canvas)
  // alpha + 透明清除色:疊在別的演員上看得到底下;preserveDrawingBuffer 讓截圖讀得到畫面
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true })
  renderer.setClearColor(0x000000, 0)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  const scene = new Scene()
  const camera = new PerspectiveCamera(opt.fov, 1, 0.1, 100)

  // 光從左上來(和低多邊形美術風格的明暗方向一致)
  scene.add(new HemisphereLight(0xffffff, 0x8a8f9a, 0.85))
  scene.add(new AmbientLight(0xffffff, 0.25))
  const sun = new DirectionalLight(0xffffff, 2.2)
  sun.position.set(-3, 5, 4)
  scene.add(sun)

  const owned: { dispose(): void }[] = []
  const rig = new Group() // 位置、縮放、旋轉都套在這一層
  scene.add(rig)
  const tintable: MeshStandardMaterial[] = []
  if (opt.model) {
    rig.add(normalize(opt.model))
  } else {
    const geo = geometryOf(opt.shape, opt.flat)
    const mat = new MeshStandardMaterial({ color: new Color(opt.color || DEFAULT_COLOR), flatShading: opt.flat, roughness: 0.75, metalness: 0.05 })
    owned.push(geo, mat)
    tintable.push(mat)
    rig.add(new Mesh(geo, mat))
  }
  const baseColor = new Color(opt.color || DEFAULT_COLOR)

  const tmp = new Vector3()
  const right = new Vector3()
  const up = new Vector3()
  let w = 1
  let h = 1

  return {
    resize(nw, nh) {
      w = Math.max(1, Math.floor(nw))
      h = Math.max(1, Math.floor(nh))
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    },
    draw(pose, ms) {
      const { az, el, dist } = pose.cam
      const a = az * RAD
      const e = el * RAD
      camera.position.set(Math.sin(a) * Math.cos(e) * dist, Math.sin(e) * dist, Math.cos(a) * Math.cos(e) * dist)
      camera.lookAt(0, 0, 0)
      camera.updateMatrixWorld(true)
      // 位置:把物件放在視野內的 (pos.x, pos.y)(-1..1),在原點所在的那個深度
      const halfH = dist * Math.tan((camera.fov * RAD) / 2)
      const halfW = halfH * camera.aspect
      right.setFromMatrixColumn(camera.matrixWorld, 0)
      up.setFromMatrixColumn(camera.matrixWorld, 1)
      tmp.set(0, 0, 0).addScaledVector(right, pose.pos[0] * halfW).addScaledVector(up, pose.pos[1] * halfH)
      rig.position.copy(tmp)
      rig.scale.setScalar(pose.scale)
      // 旋轉:腳本的姿態,再加上 props.spin(度/秒)繞 Y 軸的恆定自轉(由影片時間算,不是即時計時)
      rig.rotation.set(pose.rot[0] * RAD, (pose.rot[1] + opt.spin * (ms / 1000)) * RAD, pose.rot[2] * RAD)
      if (tintable.length) for (const m of tintable) m.color.set(pose.color ?? baseColor)
      renderer.render(scene, camera)
    },
    dispose() {
      // 內建形狀的幾何與材質是這裡建的;載入的模型是快取共用的,不在這裡釋放
      for (const o of owned) o.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
