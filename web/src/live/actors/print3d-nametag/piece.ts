// 名牌吊飾的 3D 物件(底板挖掛繩孔 + 凸字),可以只顯示到某個高度;工作區和印表機畫面都用它。
import * as THREE from 'three'
import { CELLS, extrude, rasterize } from './glyph'
import { BASE, HOLE_R, LAYER, RAISE, layoutOf, type Design } from './tag'

export type Look = {
  /** 只顯示到這個高度 mm */
  upto: number
  /** 切片:把目前這一層塗成橘色 */
  mark: boolean
  /** 還沒印到的部分畫成淡影 */
  ghost: boolean
  badText: boolean
  badHole: boolean
}

function outline(tag: Design['tag'], width: number, depth: number): THREE.Shape {
  const s = new THREE.Shape()
  const [w, d] = [width / 2, depth / 2]
  if (tag === 'circle') {
    s.absarc(0, 0, w, 0, Math.PI * 2, false)
    return s
  }
  const r = tag === 'round' ? Math.min(6, d) : 0.01
  s.moveTo(-w + r, -d)
  s.lineTo(w - r, -d)
  s.absarc(w - r, -d + r, r, -Math.PI / 2, 0, false)
  s.lineTo(w, d - r)
  s.absarc(w - r, d - r, r, 0, Math.PI / 2, false)
  s.lineTo(-w + r, d)
  s.absarc(-w + r, d - r, r, Math.PI / 2, Math.PI, false)
  s.lineTo(-w, -d + r)
  s.absarc(-w + r, -d + r, r, Math.PI, Math.PI * 1.5, false)
  return s
}

export function createPiece() {
  const group = new THREE.Group()
  const clip = [new THREE.Plane(new THREE.Vector3(0, 0, -1), 100)]
  const flat = (color: string, clipped = true, extra: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, clippingPlanes: clipped ? clip : null, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, ...extra })
  const baseTop = flat('#8fdbcd')
  const baseSide = flat('#2b968a')
  const letterTop = flat('#14655d')
  const letterSide = flat('#0d4c46')
  const ink = new THREE.LineBasicMaterial({ color: '#0f5f58', clippingPlanes: clip })
  const faint = new THREE.LineBasicMaterial({ color: '#3d8f86', transparent: true, opacity: 0.35 })
  const cap = flat('#f5a524', false)
  const ring = flat('#d9382b', false)

  const base = new THREE.Mesh(new THREE.BufferGeometry(), [baseTop, baseSide])
  const baseEdges = new THREE.LineSegments(new THREE.BufferGeometry(), ink)
  const ghost = new THREE.LineSegments(new THREE.BufferGeometry(), faint)
  const letters = new THREE.Mesh(new THREE.BufferGeometry(), [letterTop, letterSide])
  const baseCap = new THREE.Mesh(new THREE.BufferGeometry(), cap)
  const letterCap = new THREE.Mesh(new THREE.BufferGeometry(), cap)
  const warn = new THREE.Mesh(new THREE.RingGeometry(HOLE_R, HOLE_R + 1.4, 40), ring)
  group.add(base, baseEdges, ghost, letters, baseCap, letterCap, warn)

  let key = ''
  const rebuild = (d: Design) => {
    const l = layoutOf(d)
    const shape = outline(d.tag, l.width, l.depth)
    const hole = new THREE.Path()
    hole.absarc(l.hole[0], l.hole[1], HOLE_R, 0, Math.PI * 2, true)
    shape.holes.push(hole)
    for (const m of [base, baseEdges, ghost, letters, baseCap, letterCap]) m.geometry.dispose()
    base.geometry = new THREE.ExtrudeGeometry(shape, { depth: BASE, bevelEnabled: false, curveSegments: 24 })
    baseEdges.geometry = new THREE.EdgesGeometry(base.geometry, 30)
    ghost.geometry = baseEdges.geometry.clone()
    baseCap.geometry = new THREE.ShapeGeometry(shape, 24)
    const grid = rasterize(d.name)
    const body = new THREE.BufferGeometry()
    const tops: number[] = []
    if (grid) {
      const all = extrude(grid)
      // 頂面和牆分兩組,用不同深淺
      const walls: number[] = []
      for (let i = 0; i < all.length; i += 9) (all[i + 2] === 1 && all[i + 5] === 1 && all[i + 8] === 1 ? tops : walls).push(...all.subarray(i, i + 9))
      body.setAttribute('position', new THREE.Float32BufferAttribute([...tops, ...walls], 3))
      body.addGroup(0, tops.length / 3, 0)
      body.addGroup(tops.length / 3, walls.length / 3, 1)
    }
    letters.geometry = body
    const flatTop = new THREE.BufferGeometry()
    flatTop.setAttribute('position', new THREE.Float32BufferAttribute(tops.map((v, i) => (i % 3 === 2 ? 0 : v)), 3))
    letterCap.geometry = flatTop
    const unit = d.size / CELLS
    letters.position.set(l.text[0], l.text[1], BASE)
    letters.scale.set(unit, unit, RAISE)
    letterCap.position.set(l.text[0], l.text[1], 0)
    letterCap.scale.set(unit, unit, 1)
    letters.visible = !!grid
    warn.position.set(l.hole[0], l.hole[1], BASE + 0.05)
  }

  return {
    group,
    update(d: Design, look: Look) {
      const next = JSON.stringify([d.name, d.tag, d.size, d.side, d.inset])
      if (next !== key) {
        key = next
        rebuild(d)
      }
      // 裁切面是世界座標:物件整個抬高時(取件)跟著抬
      clip[0].constant = look.upto + group.position.z + 1e-3
      const z = Math.max(0, look.upto)
      const onLetters = z > BASE + 1e-6
      baseCap.visible = z > 0 && !onLetters && z < BASE + RAISE
      baseCap.position.z = z
      ;(baseCap.material as THREE.MeshBasicMaterial).color.set(look.mark ? '#f5a524' : '#8fdbcd')
      letterCap.visible = onLetters && letters.visible && z < BASE + RAISE - LAYER / 2 + (look.mark ? 1 : 0)
      letterCap.position.z = z + 0.02
      ghost.visible = look.ghost
      letterTop.color.set(look.badText ? '#d9382b' : '#14655d')
      letterSide.color.set(look.badText ? '#9c241a' : '#0d4c46')
      warn.visible = look.badHole
    },
  }
}
