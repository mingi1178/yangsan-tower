import { atTower, entryFrame, towerSite } from './towerSite'
import { volumes } from './frontage'
import { Vector3 } from 'three'
import { flue, link, squareFlue, tanks, tankRadius } from './plantLayout'
import type { Data, Height, Point, XZ } from '../model'

type Hull = {
  kind: string
  x: number
  y: number
  z: number
  ux: number
  uz: number
  length: number
  radius: number
  slope: number
  bottom: number
  top: number
  mark: number
}
const scale = 1 / 32
const cell = (x: number, z: number) => x * 1024 + z
/** Broad phase in plan, narrow phase in the sloping surface's local coordinates.
 * Layers are independent. A bridge above the viewer never becomes their floor. */
export class Obstacles {
  private grid = new Map<number, Hull[]>()
  private tag = 0
  private height: Height
  last = ''
  constructor(data: Data) {
    this.height = data.height
    for (const b of data.city.buildings.flatMap(volumes)) {
      const h = b.use === 'plant' ? 33 : b.h + (b.home ? 2.54 : 0)
      const outline = b.rings[0]
      for (let j = 0; j < outline.length; j++) {
        const a = outline[j],
          q = outline[(j + 1) % outline.length]
        // The face lies at the outside of the panels. Keep the landing
        // usable on the narrow side of the door.
        const front = b.id === '471335245' ? Math.max(entryFrame(...a)[1], entryFrame(...q)[1]) : 0
        this.add(
          'wall',
          [a[0], b.base, a[1]],
          [q[0], b.base, q[1]],
          front > 11 ? 0.148 : 0.56,
          b.suspended ? 0 : -2,
          h - b.base + 1.7,
        )
      }
      this.roof(outline, h, b.suspended ? b.base - h : -1.3)
    }
    this.add('pier', atTower(-4.82, 0, 11.36), atTower(-4.82, 0, 14.08), 0.82, 0, 4.85)
    this.add('pier', atTower(4.82, 0, 13.143), atTower(4.82, 0, 14.08), 0.82, 0, 4.85)
    this.add('canopy', atTower(-5.8, 0, 13.1), atTower(5.8, 0, 13.1), 4.54, 4.71, 6.46)
    for (const [rad, low, high] of [
      [6.4, 0, 106],
      [7.6, 105, 110],
      [13.9, 109, 132],
      [6.45, 132, 136],
      [3.46, 134, 160],
    ]) {
      const { x, z } = towerSite
      this.add('tower', [x - rad, 0, z], [x + rad, 0, z], rad * 2, low, high)
    }
    const { x, z, radius, top } = flue
    this.add('stack', [x - radius, 0, z], [x + radius, 0, z], radius * 2, 0, top + 1)
    const { x: sx, z: sz, top: high } = squareFlue
    this.add('square-flue', [sx - 5.64, 0, sz], [sx + 5.64, 0, sz], 11.28, 0, high + 1)
    this.add('service-bridge', link[0], link[1], 3.78, -0.29, 3.5)
    const r = tankRadius + 1.18
    for (const { x, z, id } of tanks) {
      const tank = data.city.buildings.find((b) => b.id === id)
      if (tank) this.add('silo', [x - r, 0, z], [x + r, 0, z], r * 2, 0, tank.h + 1.28)
    }
  }
  exterior(outline: XZ[], base: number, top: number) {
    this.roof(outline, top, -1.3)
    for (const [i, [x, z]] of outline.entries()) {
      const [nx, nz] = outline[(i + 1) % outline.length]
      this.add('wall', [x, base, z], [nx, base, nz], 0.56, -2, top - base + 1.7)
    }
  }

  private roof(outline: XZ[], y: number, underside: number) {
    // Use 2 m horizontal slices for the filled roof, not a bounding box
    // covering streets outside an L-shaped footprint.
    const min = Math.min(...outline.map((a) => a[1])),
      max = Math.max(...outline.map((a) => a[1]))
    for (let z = min + 0.22; z < max; z += 2) {
      const crossings: number[] = []
      for (let j = 0; j < outline.length; j++) {
        const [x1, z1] = outline[j],
          [x2, z2] = outline[(j + 1) % outline.length]
        if (z1 > z !== z2 > z) crossings.push(x1 + ((x2 - x1) * (z - z1)) / (z2 - z1))
      }
      crossings.sort((a, b) => a - b)
      for (let k = 1; k < crossings.length; k += 2)
        this.add('roof', [crossings[k - 1], y, z], [crossings[k], y, z], 2.34, underside, 2.24)
    }
  }
  /** A round solid, as the octagon of the same area. */
  disc(kind: string, [x, y, z]: Point, r: number, bottom: number, top: number) {
    const apothem = 0.974 * r
    for (let i = 0; i < 4; i++) {
      const u = apothem * Math.cos((i * Math.PI) / 4),
        v = apothem * Math.sin((i * Math.PI) / 4)
      this.add(kind, [x - u, y, z - v], [x + u, y, z + v], 0.828 * apothem, bottom, top)
    }
  }
  /** A box on the line from a to b. `width` is its full size across the line,
   * and nothing extends past the two ends. */
  add(kind: string, a: Point, b: Point, width: number, bottom: number, top: number) {
    const dx = b[0] - a[0],
      dz = b[2] - a[2],
      length = Math.hypot(dx, dz)
    if (length < 0.001 || bottom >= top) return
    const radius = 0.5 * width
    const hull: Hull = {
      x: a[0],
      y: a[1],
      z: a[2],
      ux: dx / length,
      uz: dz / length,
      length,
      radius,
      slope: (b[1] - a[1]) / length,
      bottom,
      top,
      kind,
      mark: -1,
    }
    for (
      let i = Math.floor((Math.min(a[0], b[0]) - radius - 1.5) * scale);
      i <= Math.floor((Math.max(a[0], b[0]) + radius + 1.5) * scale);
      i++
    ) {
      for (
        let j = Math.floor((Math.min(a[2], b[2]) - radius - 1.5) * scale);
        j <= Math.floor((Math.max(a[2], b[2]) + radius + 1.5) * scale);
        j++
      ) {
        const id = cell(i, j),
          list = this.grid.get(id)
        if (list) list.push(hull)
        else this.grid.set(id, [hull])
      }
    }
  }
  /** Earliest contact fraction for a thick segment against static solids. */
  sweep(a: Vector3, b: Vector3, r = 0.25, sightLine = false) {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      dz = b.z - a.z
    let first = 1,
      t0 = 0,
      t1 = 1
    this.last = ''
    const slab = (q: number, v: number, lo: number, hi: number) => {
      if (Math.abs(v) < 1e-8) return q >= lo && q <= hi
      const start = (lo - q) / v,
        end = (hi - q) / v
      t0 = Math.max(t0, Math.min(start, end))
      t1 = Math.min(t1, Math.max(start, end))
      return t1 >= t0
    }
    this.tag++
    for (
      let i = Math.floor(Math.min(a.x, b.x) * scale);
      i <= Math.floor(Math.max(a.x, b.x) * scale);
      i++
    ) {
      for (
        let j = Math.floor(Math.min(a.z, b.z) * scale);
        j <= Math.floor(Math.max(a.z, b.z) * scale);
        j++
      ) {
        const slots = this.grid.get(cell(i, j))
        if (!slots) continue
        for (const h of slots) {
          // The wire envelope blocks camera travel, but it is mostly air.
          if (h.mark === this.tag || (sightLine && h.kind === 'catenary')) continue
          h.mark = this.tag
          const x = a.x - h.x,
            z = a.z - h.z
          const u = x * h.ux + z * h.uz,
            du = dx * h.ux + dz * h.uz
          t0 = 0
          t1 = first
          if (!slab(u, du, -r, h.length + r)) continue
          if (!slab(z * h.ux - x * h.uz, dz * h.ux - dx * h.uz, -h.radius - r, h.radius + r)) continue
          if (!slab(a.y - h.y - u * h.slope, dy - du * h.slope, h.bottom - r, h.top + r)) continue
          first = t0
          this.last = h.kind
          if (first === 0) return 0
        }
      }
    }
    // Terrain is a conditioned bilinear field, never the highest rendered surface.
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 1.15))
    for (let i = 0; i <= n; i++) {
      const q = i / n
      if (q > first) break
      if (a.y + dy * q - r <= this.height(a.x + dx * q, a.z + dz * q)) {
        first = Math.max(0, (i - 1) / n)
        this.last = 'ground'
        break
      }
    }
    return first
  }
}
