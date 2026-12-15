import * as T from 'three'
import type { Data, Point } from '../model'
import { random, local, WATER, pick, ink } from './batch'

/** Place, direction of the water's edge and, along the creek, its level. */
export type Shore = [number, number, number, number?]

// Query only the few path sections that can intersect a clump of plants. Keep
// both the base and overhanging leaves out of the travelled surface.
export function clearOfTrail(data: Data) {
  type Section = { x: number; z: number; dx: number; dz: number; l2: number; r: number }
  const index = new Map<number, Section[]>()
  const cell = (x: number, z: number) => Math.floor(x / 16) + Math.floor(z / 16) * 256
  for (const road of data.city.roads) {
    if (road.raised || road.tunnel || road.lanes !== 0) continue
    for (let k = 1; k < road.points.length; k++) {
      const [x, , z] = road.points[k - 1],
        [a, , b] = road.points[k]
      const dx = a - x,
        dz = b - z,
        r = road.width / 2
      const section = { x, z, dx, dz, l2: dx * dx + dz * dz || 1, r }
      const lo = cell(Math.min(x, a) - r - 1, 0),
        hi = cell(Math.max(x, a) + r + 1, 0)
      for (let j = cell(0, Math.min(z, b) - r - 1); j <= cell(0, Math.max(z, b) + r + 1); j += 256)
        for (let i = lo; i <= hi; i++) {
          const id = i + j
          const list = index.get(id)
          if (list) list.push(section)
          else index.set(id, [section])
        }
    }
  }
  return (x: number, z: number, size: number) => {
    const near = index.get(cell(x, z))
    if (!near) return true
    for (const e of near) {
      const u = x - e.x,
        v = z - e.z,
        t = Math.max(0, Math.min(1, (u * e.dx + v * e.dz) / e.l2))
      if ((u - t * e.dx) ** 2 + (v - t * e.dz) ** 2 < (e.r + size) ** 2) return false
    }
    return true
  }
}

/** Stones along the edge of the water. */
export function riverbank(data: Data, low: boolean) {
  const clear = clearOfTrail(data)
  const stone = new T.IcosahedronGeometry(1, 0)
  stone.computeVertexNormals()
  const rock = new T.MeshLambertMaterial()
  return (id: number, shore: Shore[], parent: T.Group) => {
    if (!shore.length) return
    const rng = random(4511 + id)
    const stones = new T.InstancedMesh(stone, rock, shore.length * (low ? 2 : 4))
    const dummy = new T.Object3D()
    let count = 0
    for (const [x, z, angle, level = WATER] of shore) {
      const pt = (dx: number, dz: number): Point => {
        const [u, , v] = local(x, 0, z, angle, dx, dz)
        return [u, data.height(u, v), v]
      }
      const side = pt(0, 3)[1] > pt(0, -3)[1] ? 1 : -1
      for (let j = 0; j < (low ? 2 : 4); j++) {
        const [a, h, b] = pt((rng() - 0.5) * 2.85, side * (0.16 + 1.42 * rng()))
        const size = 0.08 + rng() * 0.38
        if (h < level - 0.46) continue
        dummy.scale.set(size, size * (0.48 + rng() * 0.31), size * (0.6 + rng() * 0.36))
        dummy.position.set(a, h - 0.05, b)
        dummy.rotation.set(rng() * 0.73, angle + rng(), rng() * 0.61 - 0.32)
        dummy.updateMatrix()
        const colour = ink(pick([0xa59d89, 0x959388, 0x8b877e, 0x808178, 0xaea894], rng()))
        if (!clear(a, b, size)) continue
        stones.setMatrixAt(count, dummy.matrix)
        stones.setColorAt(count++, colour)
      }
    }
    stones.count = count
    stones.name = 'river-gravel'
    stones.receiveShadow = true
    if (count) parent.add(stones)
  }
}
