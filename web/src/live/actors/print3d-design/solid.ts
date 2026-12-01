// 可以拿去列印的造形網格(畫面和匯出 STL 用同一份):外形和 shapes/mesh.ts 完全一樣;
// 挖空時內壁改成「每一圈往裡面平移壁厚」,方塊、星形的壁厚才和標示一致(mesh.ts 是整圈等比例縮小,研發基地的工具照舊用它)。
import { buildMesh, ringAt, ringsOf, type ShapeParams, type Tri, type Vec } from '../../../shapes/mesh'

type Ring = [number, number][]

/** 逆時針的多邊形每一邊往裡面平移 d;d 太大、邊會翻過去時回傳 null */
export function offsetRing(ring: Ring, d: number): Ring | null {
  const n = ring.length
  const normals = ring.map(([x, y], i) => {
    const [nx, ny] = ring[(i + 1) % n]
    const len = Math.hypot(nx - x, ny - y) || 1
    return [-(ny - y) / len, (nx - x) / len]
  })
  const out: Ring = []
  for (let i = 0; i < n; i++) {
    const a = normals[(i + n - 1) % n]
    const b = normals[i]
    const k = 1 + a[0] * b[0] + a[1] * b[1]
    if (k < 0.05) return null
    out.push([ring[i][0] + (d * (a[0] + b[0])) / k, ring[i][1] + (d * (a[1] + b[1])) / k])
  }
  const kept = out.every(([x, y], i) => {
    const [nx, ny] = out[(i + 1) % n]
    const [ox, oy] = ring[i]
    const [px, py] = ring[(i + 1) % n]
    return (nx - x) * (px - ox) + (ny - y) * (py - oy) > 1e-9
  })
  return kept ? out : null
}

/** 內圈:能平移就平移;這一圈太小(球的頂端、很厚的壁)就退回等比例縮小 */
function innerRing(ring: Ring, wall: number): Ring {
  const moved = offsetRing(ring, wall)
  if (moved) return moved
  const rmax = Math.max(...ring.map(([x, y]) => Math.hypot(x, y)))
  const k = Math.max(0.05, (rmax - wall) / rmax)
  return ring.map(([x, y]) => [x * k, y * k])
}

export function solidMesh(p: ShapeParams): Tri[] {
  if (!(p.wall > 0)) return buildMesh(p)
  const steps = ringsOf(p)
  const levels = (from: number) => [...Array(steps + 1)].map((_, j) => (j === steps ? p.height : from + ((p.height - from) * j) / steps))
  const at = (ring: Ring, z: number): Vec[] => ring.map(([x, y]) => [x, y, z])
  const outer = levels(0).map((z) => at(ringAt(p, z), z))
  // 壁厚是成品的 mm:整體縮放是最後才乘,這裡先除回去
  const wall = p.wall / (p.scale || 1)
  const floor = Math.min(Math.max(wall, 0.4), p.height * 0.5)
  const inner = levels(floor).map((z) => at(innerRing(ringAt(p, z), wall), z))
  const n = outer[0].length
  const tris: Tri[] = []
  for (let j = 0; j < steps; j++) {
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n
      tris.push([outer[j][i], outer[j][k], outer[j + 1][k]], [outer[j][i], outer[j + 1][k], outer[j + 1][i]])
      tris.push([inner[j][i], inner[j + 1][k], inner[j][k]], [inner[j][i], inner[j + 1][i], inner[j + 1][k]])
    }
  }
  const top = outer[steps]
  const rim = inner[steps]
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n
    tris.push([[0, 0, 0], outer[0][k], outer[0][i]], [[0, 0, floor], inner[0][i], inner[0][k]], [top[i], top[k], rim[k]], [top[i], rim[k], rim[i]])
  }
  return p.scale === 1 ? tris : tris.map((t) => t.map((v) => v.map((c) => c * p.scale)) as Tri)
}
