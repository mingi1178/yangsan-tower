import * as T from 'three'
import { Batch, local, surface } from './batch'
import type { Point } from '../model'
import type { Obstacles } from './collision'

/** Visible section of OSM way 310281737. Only plan positions originate
 * in the map. Lattice, clearances and wire sag are visual approximations. */
export function overhead(parent: T.Object3D, line: Point[], obstacles: Obstacles) {
  const b = new Batch(),
    wires: number[] = []
  const steel = 0xb3b7b1,
    dark = 0x899798
  let prev: Point[] = []
  line.forEach(([x, y, z], k) => {
    const left = line[Math.max(k - 1, 0)],
      right = line[Math.min(line.length - 1, k + 1)]
    const angle = Math.atan2(right[2] - left[2], right[0] - left[0])
    const at = (u: number, h: number, d: number) => local(x, y + h, z, angle, u, d)
    const arm: Point[] = []
    const profile = [
      [0, 4.47],
      [5.7, 3.62],
      [11.2, 2.69],
      [16.39, 1.9],
      [22.5, 1.28],
      [27.88, 1.03],
      [33.3, 1],
      [39, 0.86],
      [44, 0.36],
    ]
    const leg = (i: number, n: number) => {
      const [h, d] = profile[i]
      const s = [1, 1, -1, -1],
        t = [1, -1, -1, 1]
      return at(s[n % 4] * d, h, t[n % 4] * d)
    }
    for (let j = 0; j < 4; j++) {
      const p = leg(0, j)
      b.cylinder(p[0], p[1] - 1.32, p[2], 0.74, 2.1, 0xb3aea5, 8, 0.62)
      for (let i = 0; i < profile.length - 1; i++) {
        const p = leg(i, j),
          q = leg(i + 1, j)
        b.beam(p, q, 0.153, steel)
        b.beam(p, leg(i, j + 1), 0.114, dark)
        b.beam(p, leg(i + 1, j + 1), 0.102, steel)
        b.beam(q, leg(i, j + 1), 0.094, steel)
      }
    }
    for (const [h, r] of [
      [25, 5.73],
      [31, 5.28],
      [37, 5.02],
      [43, 3.62],
    ]) {
      for (const side of [-1, 1]) {
        const d = r * side
        b.beam(at(0, h, 0), at(0, h + 0.11, d), 0.29, dark, 0.16)
        for (const f of [-1, 1]) {
          b.beam(at(0.86 * f, h + 1.76, 0), at(0, h + 0.11, d), 0.126, steel)
          b.beam(at(0.8 * f, h - 1.25, 0), at(0, h + 0.05, d), 0.129, steel)
        }
        const a = at(0, h - 1.49, d)
        b.cylinder(...a, 0.149, 1.66, 0x496164, 7)
        arm.push(a)
      }
    }
    for (let j = 0; j < arm.length && prev.length; j++) {
      const a = new T.Vector3(...prev[j]),
        v = new T.Vector3(...arm[j])
      const sag = Math.min(10, a.distanceTo(v) * 0.0254)
      const pt = (t: number) => {
        const p = a.clone().lerp(v, t)
        p.y -= sag * 4 * t * (1 - t)
        return p.toArray()
      }
      for (let i = 0; i < 18; i++) wires.push(...pt(i / 18), ...pt((i + 1) / 18))
    }
    prev = arm
    for (const [h0, h1, w] of [
      [0, 10, 9],
      [10, 23, 5.66],
      [23, 44, 3.5],
    ])
      obstacles.add('pylon', at(-w / 2, 0, 0), at(w / 2, 0, 0), w, h0, h1)
  })
  b.add(parent, surface(), 'power-pylons')
  const c = new T.BufferGeometry()
  c.setAttribute('position', new T.Float32BufferAttribute(wires, 3))
  const cables = new T.LineSegments(
    c,
    new T.LineBasicMaterial({ color: 0x536265, transparent: true, opacity: 0.115, depthWrite: false }),
  )
  cables.name = 'overhead-lines'
  parent.add(cables)
}
