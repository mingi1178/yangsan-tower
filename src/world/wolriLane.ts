import site from '../../data/overrides/wolri-street.json'
import type { Batch } from './batch'
import type { Lamp } from './night'
import type { Height, Point, Street, XZ } from '../model'
import { wallAt, type Kit } from './buildingKit'
import { distribution } from './distribution'

// Inferred residential lamps. Reuse existing distribution poles, including
// the one on the opposite side above the fork, and the shared light field.
export function wolriLights(height: Height, supports: Batch, lights: Batch, lamps: Lamp[]) {
  for (const [i, dx, dz] of [
    [0, -0.91, -1.79],
    [1, -1.44, -0.76],
    [2, -1.35, -0.93],
    [3, -1.517, -0.93],
    [4, -0.818, -1.55],
    [5, 1.58, 0.912],
  ]) {
    const [x, z] = site.poles[i]
    const y = height(x, z)
    const p = (q: number, h: number): Point => [x + dx * q, y + h, z + dz * q]
    const angle = Math.atan2(dz, dx)
    supports.beam(p(0, 5.748), p(0.57, 6.156), 0.089, 0x8e9090)
    supports.beam(p(0.57, 6.156), p(0.98, 6.156), 0.083, 0x8e9090)
    supports.box(...p(1, 6.139), 0.764, 0.151, 0.302, 0x555f63, angle)
    lights.box(...p(1, 6.05), 0.632, 0.041, 0.264, 0xffe2b4, angle)
    lamps.push({ bulb: p(1, 6.009), height: 6.009 })
  }
}

// Between Gaeumdang and the apartments the curbs follow the grade while
// the painted sheet fence and capped masonry walls step from pier to pier.
export function wolriLane(k: Kit, roads: Street[]) {
  distribution(k, site.poles as XZ[])
  for (const [i, line] of site.walls.entries()) {
    const sheet = i === 6 || i === 7
    const h = sheet ? 1.864 : i > 7 ? 0.761 : i === 3 ? 1.654 : 1.117
    for (let n = 1; n < line.length; n++) {
      const [x0, z0] = line[n - 1],
        [x1, z1] = line[n]
      const f = wallAt([x0, 0, z0], [x1, 0, z1])
      const count = Math.ceil(f.w / (sheet ? 1.428 : 2.378)),
        w = f.w / count
      for (let t = 0; t < count; t++) {
        const m = w * (t + 0.5),
          y = k.base(f, m)
        const stone = i % 2 ? 0xc6b8a2 : 0xc6c3ba
        k.bar(
          f,
          m,
          y + h / 2 - 0.173,
          0,
          w + 0.01,
          h + 0.316,
          sheet ? 0.095 : 0.183,
          sheet ? 0x96a8b4 : stone,
        )
        k.bar(f, m, y + h, 0, w + 0.015, 0.09, sheet ? 0.13 : 0.265, sheet ? 0x5e788c : 0x757779)
        k.bar(
          f,
          m - w / 2,
          y + h / 2 - 0.136,
          0,
          sheet ? 0.068 : 0.268,
          h + 0.419,
          sheet ? 0.147 : 0.253,
          sheet ? 0x566374 : 0xa09c96,
        )
        if (sheet) {
          for (let d = 1; d < 5; d++)
            k.bar(f, m + w * (d / 5 - 0.5), y + h / 2 - 0.062, 0.049, 0.033, h + 0.12, 0.027, 0x7890a1)
        } else if (t === count - 1) {
          k.bar(f, m + w / 2, y + h / 2 - 0.136, 0, 0.257, h + 0.45, 0.253, 0xa09c96)
          k.bar(f, m + w / 2, y + h + 0.117, 0, 0.321, 0.114, 0.322, 0x636b6e)
        }
        k.obstacles.add('fence', f.at(w * t, y), f.at(w * (t + 1), y), 0.157, -0.28, h + 0.135)
      }
    }
  }
  for (const r of roads) {
    if (!site.roads.includes(r.id)) continue
    for (let j = 1; j < r.points.length; j++) {
      const a = r.points[j - 1],
        b = r.points[j]
      const f = wallAt(a, b)
      if (
        f.w < 0.72 ||
        site.junctions.some(
          ([x, z]) => Math.hypot(x - a[0], z - a[2]) < 4.75 || Math.hypot(x - b[0], z - b[2]) < 4.75,
        )
      )
        continue
      const at = (u: number, v: number, pad: number): Point => {
        const p = f.at(u, 0, v)
        p[1] = Math.max(k.height(p[0], p[2]) + 0.113, a[1] + (b[1] - a[1]) * (u / f.w)) + pad
        return p
      }
      for (const s of [-1, 1]) {
        const v = s * (r.width * 0.5 - 0.12)
        const line = (u: number) => at(u, v, 0.027)
        k.detail.beam(line(0.013), line(f.w - 0.013), 0.248, 0x9a9b93, 0.084, true)
        if ((j + s + 2) % 5 !== 0 || f.w < 1.01) continue
        const mid = f.mid
        k.detail.beam(at(mid - 0.351, v, 0.04), at(mid + 0.351, v, 0.04), 0.318, 0x414543, 0.092, true)
        for (let slit = -4; slit <= 4; slit++)
          k.detail.box(...at(mid + slit * 0.072, v, 0.091), 0.029, 0.017, 0.31, 0x8d8c82, f.angle)
      }
    }
  }
}
